import os
import random
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

import asyncpg
from dotenv import load_dotenv
from fastapi import BackgroundTasks, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pgvector.asyncpg import register_vector
from pydantic import BaseModel

load_dotenv()

from services.ai import draft_reply, get_embedding, triage_complaint
from services.email_service import send_citizen_confirmation, send_ticket_email

pool: asyncpg.Pool | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global pool
    db_url = os.getenv("DATABASE_URL")
    if not db_url:
        raise RuntimeError("DATABASE_URL is not set in environment variables.")
    pool = await asyncpg.create_pool(db_url, min_size=1, max_size=5)
    async with pool.acquire() as conn:
        await register_vector(conn)
    yield
    if pool:
        await pool.close()


app = FastAPI(title="ResolveX API", version="1.0.0", lifespan=lifespan)

raw_origins = os.getenv("ALLOWED_ORIGINS", "*").strip()
allowed_origins = (
    ["*"] if raw_origins == "*" else [o.strip() for o in raw_origins.split(",") if o.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False if allowed_origins == ["*"] else True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class TicketCreate(BaseModel):
    org_slug: str = "delhi-civic"
    title: str
    description: str
    location_text: str = ""
    language: str = "en"
    image_url: str | None = None
    citizen_email: str | None = None


class ResolveRequest(BaseModel):
    resolution_note: str
    after_image_url: str


class CopilotRequest(BaseModel):
    tone: str = "empathetic"
    lang: str = "en"


def calc_breach_risk(created_at: datetime, sla_due_at: datetime, urgency: int) -> int:
    now = datetime.now(timezone.utc)
    total = max((sla_due_at - created_at).total_seconds(), 1)
    elapsed = max((now - created_at).total_seconds(), 0)
    time_ratio = min(elapsed / total, 1.0)
    return int(min(100, (time_ratio * 75) + ((urgency / 10) * 25)))


def _dispatch_notifications(
    ticket_code: str,
    title: str,
    description: str,
    location_text: str,
    category: str,
    sla_due_str: str,
    citizen_email: str | None,
    image_url: str | None = None,
):
    try:
        send_ticket_email(
            ticket_code=ticket_code,
            title=title,
            description=description,
            location_text=location_text,
            category=category,
            image_url=image_url,
        )
        if citizen_email:
            send_citizen_confirmation(
                citizen_email=citizen_email,
                ticket_code=ticket_code,
                title=title,
                category=category,
                sla_due_at=sla_due_str,
            )
    except Exception as e:
        print(f"[ResolveX Email Error] {e}")


@app.get("/api/v1/health")
async def health():
    return {"status": "online", "service": "ResolveX AI Engine"}


@app.post("/api/v1/tickets")
async def create_ticket(payload: TicketCreate, background_tasks: BackgroundTasks):
    async with pool.acquire() as conn:
        await register_vector(conn)
        org = await conn.fetchrow("SELECT id FROM organizations WHERE slug = $1", payload.org_slug)
        if not org:
            raise HTTPException(status_code=404, detail="Organization not found")
        org_id = org["id"]

        ai = triage_complaint(payload.title, payload.description, payload.location_text)
        embedding = get_embedding(f"{payload.title} {payload.description} {payload.location_text}")

        dept = await conn.fetchrow(
            "SELECT id, sla_hours FROM departments WHERE organization_id = $1 AND lower(name) LIKE $2 LIMIT 1",
            org_id,
            f"%{ai['category'].lower().split()[0]}%",
        )
        if not dept:
            dept = await conn.fetchrow(
                "SELECT id, sla_hours FROM departments WHERE organization_id = $1 LIMIT 1", org_id
            )
        if not dept:
            raise HTTPException(status_code=400, detail="No departments configured for this organization.")

        cluster = await conn.fetchrow(
            """
            SELECT id, title, 1 - (centroid_embedding <=> $1::vector) AS similarity
            FROM incident_clusters
            WHERE organization_id = $2 AND status != 'resolved'
            ORDER BY similarity DESC
            LIMIT 1
            """,
            embedding,
            org_id,
        )

        merged = False
        if cluster and cluster["similarity"] >= 0.82:
            cluster_id = cluster["id"]
            merged = True
            await conn.execute(
                """
                UPDATE incident_clusters
                SET affected_count = affected_count + 1,
                    priority_score = priority_score + 2,
                    updated_at = now()
                WHERE id = $1
                """,
                cluster_id,
            )
        else:
            cluster_id = await conn.fetchval(
                """
                INSERT INTO incident_clusters (
                    organization_id, department_id, title, summary, centroid_embedding, priority_score
                )
                VALUES ($1, $2, $3, $4, $5::vector, $6)
                RETURNING id
                """,
                org_id,
                dept["id"],
                payload.title,
                ai["ai_summary"],
                embedding,
                ai["urgency_score"],
            )

        ticket_code = f"RX-2026-{random.randint(1000, 9999)}"
        sla_due = datetime.now(timezone.utc) + timedelta(hours=dept["sla_hours"])

        ticket_id = await conn.fetchval(
            """
            INSERT INTO tickets (
                ticket_code, organization_id, department_id, cluster_id,
                title, description, language, image_url, location_text,
                category, urgency_score, sentiment, ai_summary, is_spam,
                embedding, status, sla_due_at, breach_risk_pct
            ) VALUES (
                $1, $2, $3, $4,
                $5, $6, $7, $8, $9,
                $10, $11, $12, $13, $14,
                $15::vector, 'triaged', $16, $17
            ) RETURNING id
            """,
            ticket_code,
            org_id,
            dept["id"],
            cluster_id,
            payload.title,
            payload.description,
            payload.language,
            payload.image_url,
            payload.location_text,
            ai["category"],
            ai["urgency_score"],
            ai["sentiment"],
            ai["ai_summary"],
            ai["is_spam"],
            embedding,
            sla_due,
            ai["urgency_score"] * 6,
        )

        event_msg = (
            f"Merged into existing Master Incident Cluster (similarity {round(cluster['similarity'], 2)})"
            if merged
            else f"AI triaged to {ai['category']} (Urgency {ai['urgency_score']}/10)"
        )
        await conn.execute(
            "INSERT INTO ticket_events (ticket_id, actor_role, event_type, message) VALUES ($1, 'system_ai', $2, $3)",
            ticket_id,
            "CLUSTERED" if merged else "TRIAGED",
            event_msg,
        )

        background_tasks.add_task(
            _dispatch_notifications,
            ticket_code=ticket_code,
            title=payload.title,
            description=payload.description,
            location_text=payload.location_text,
            category=ai.get("category", "General"),
            sla_due_str=sla_due.strftime("%d %b %Y, %I:%M %p UTC"),
            citizen_email=payload.citizen_email,
            image_url=payload.image_url,
        )

        return {
            "ticket_id": str(ticket_id),
            "ticket_code": ticket_code,
            "merged_into_cluster": merged,
            "cluster_id": str(cluster_id),
            "ai_triage": ai,
            "sla_due_at": sla_due.isoformat(),
        }


@app.get("/api/v1/tickets")
async def list_tickets(org_slug: str = Query("delhi-civic")):
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT t.id, t.ticket_code, t.title, t.category, t.urgency_score, t.sentiment,
                   t.status, t.breach_risk_pct, t.sla_due_at, t.created_at, t.cluster_id,
                   d.name AS department
            FROM tickets t
            JOIN organizations o ON o.id = t.organization_id
            LEFT JOIN departments d ON d.id = t.department_id
            WHERE o.slug = $1
            ORDER BY t.breach_risk_pct DESC, t.created_at DESC
            """,
            org_slug,
        )
        result = []
        for r in rows:
            item = dict(r)
            if r["sla_due_at"] and r["created_at"]:
                item["breach_risk_pct"] = calc_breach_risk(
                    r["created_at"], r["sla_due_at"], r["urgency_score"] or 5
                )
            item["id"] = str(item["id"])
            item["cluster_id"] = str(item["cluster_id"]) if item["cluster_id"] else None
            result.append(item)
        return result


@app.get("/api/v1/tickets/{ticket_code}")
async def get_ticket(ticket_code: str):
    async with pool.acquire() as conn:
        t = await conn.fetchrow("SELECT * FROM tickets WHERE ticket_code = $1", ticket_code.upper())
        if not t:
            raise HTTPException(status_code=404, detail="Ticket not found")
        events = await conn.fetch(
            "SELECT actor_role, event_type, message, created_at FROM ticket_events WHERE ticket_id = $1 ORDER BY created_at ASC",
            t["id"],
        )
        data = dict(t)
        data.pop("embedding", None)
        for key in ("id", "organization_id", "department_id", "cluster_id"):
            if data.get(key) is not None:
                data[key] = str(data[key])
        data["timeline"] = [dict(e) for e in events]
        return data


@app.post("/api/v1/tickets/{ticket_id}/copilot")
async def copilot_reply(ticket_id: str, payload: CopilotRequest):
    async with pool.acquire() as conn:
        t = await conn.fetchrow(
            "SELECT title, description FROM tickets WHERE id = $1::uuid", ticket_id
        )
        if not t:
            raise HTTPException(status_code=404, detail="Ticket not found")
        return {"reply": draft_reply(t["title"], t["description"], payload.tone, payload.lang)}


@app.post("/api/v1/tickets/{ticket_id}/resolve")
async def resolve_ticket(ticket_id: str, payload: ResolveRequest):
    if not payload.resolution_note.strip() or not payload.after_image_url.strip():
        raise HTTPException(
            status_code=400,
            detail="Proof-of-Resolution Gate: both note and after photo are required.",
        )
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            UPDATE tickets
            SET status = 'resolved',
                resolution_note = $1,
                after_image_url = $2,
                resolved_at = now()
            WHERE id = $3::uuid
            RETURNING id, cluster_id
            """,
            payload.resolution_note.strip(),
            payload.after_image_url.strip(),
            ticket_id,
        )
        if not row:
            raise HTTPException(status_code=404, detail="Ticket not found")

        await conn.execute(
            "INSERT INTO ticket_events (ticket_id, actor_role, event_type, message) VALUES ($1::uuid, 'officer', 'RESOLVED', $2)",
            ticket_id,
            f"Resolved with proof: {payload.resolution_note.strip()}",
        )

        if row["cluster_id"]:
            open_count = await conn.fetchval(
                "SELECT count(*) FROM tickets WHERE cluster_id = $1 AND status != 'resolved'",
                row["cluster_id"],
            )
            if open_count == 0:
                await conn.execute(
                    "UPDATE incident_clusters SET status = 'resolved', updated_at = now() WHERE id = $1",
                    row["cluster_id"],
                )

        return {"status": "resolved", "ticket_id": ticket_id}


@app.get("/api/v1/clusters")
async def list_clusters(org_slug: str = Query("delhi-civic")):
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT c.id, c.title, c.summary, c.affected_count, c.priority_score, c.status, d.name AS department
            FROM incident_clusters c
            JOIN organizations o ON o.id = c.organization_id
            LEFT JOIN departments d ON d.id = c.department_id
            WHERE o.slug = $1
            ORDER BY c.priority_score DESC, c.affected_count DESC
            """,
            org_slug,
        )
        return [{**dict(r), "id": str(r["id"])} for r in rows]