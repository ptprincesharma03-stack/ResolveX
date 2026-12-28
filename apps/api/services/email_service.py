import json
import os
import urllib.error
import urllib.request

DEPARTMENT_EMAILS = {
    "water": "grievances-djb@delhi.gov.in",
    "water works": "grievances-djb@delhi.gov.in",
    "sanitation": "mcd-ithelpdesk@mcd.nic.in",
    "sanitation & waste": "mcd-ithelpdesk@mcd.nic.in",
    "sanitation & drainage": "mcd-ithelpdesk@mcd.nic.in",
    "electrical": "mcd-ithelpdesk@mcd.nic.in",
    "electrical & streetlights": "mcd-ithelpdesk@mcd.nic.in",
    "streetlight & electrical": "mcd-ithelpdesk@mcd.nic.in",
    "roads": "mcd-ithelpdesk@mcd.nic.in",
    "roads & civil": "mcd-ithelpdesk@mcd.nic.in",
    "general": "cpgrams-darpg@nic.in",
    "general civic grievance": "cpgrams-darpg@nic.in",
    "visual triage pending": "cpgrams-darpg@nic.in",
}


def _get_email_config():
    api_key = (os.getenv("BREVO_API_KEY") or "").strip()
    email_from = (os.getenv("EMAIL_FROM") or "ptprincesharma04@gmail.com").strip()
    sender_name = (os.getenv("EMAIL_SENDER_NAME") or "ResolveX").strip()
    dept_default = (os.getenv("DEPT_EMAIL_DEFAULT") or "cpgrams-darpg@nic.in").strip()
    frontend_url = (
        os.getenv("FRONTEND_URL") or "https://resolve-x-inky-ten.vercel.app"
    ).rstrip("/")
    return api_key, email_from, sender_name, dept_default, frontend_url


def _send_email(
    to_email: str,
    subject: str,
    body: str,
    image_url: str | None = None,
    ticket_code: str = "complaint",
    reply_to: str | None = None,
) -> bool:
    api_key, email_from, sender_name, _, _ = _get_email_config()
    if not api_key:
        print("[ResolveX Email] BREVO_API_KEY not configured — skipping email send.")
        return False

    recipient = (to_email or "").strip()
    if not recipient:
        print(f"[ResolveX Email] Empty recipient for {ticket_code} — skipping.")
        return False

    payload = {
        "sender": {"name": sender_name, "email": email_from},
        "to": [{"email": recipient}],
        "subject": subject,
        "textContent": body.strip(),
    }

    if reply_to:
        payload["replyTo"] = {"email": reply_to.strip()}

    if image_url and image_url.startswith("data:image/"):
        try:
            header, encoded = image_url.split(",", 1)
            subtype = header.split(";")[0].split("/")[1].lower()
            if subtype == "jpeg":
                subtype = "jpg"
            payload["attachment"] = [
                {
                    "name": f"{ticket_code}.{subtype}",
                    "content": encoded,
                }
            ]
        except Exception as e:
            print(f"[ResolveX Email Attachment Error] {e}")

    req = urllib.request.Request(
        "https://api.brevo.com/v3/smtp/email",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "ResolveX/1.0",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            resp_body = resp.read().decode("utf-8")
            print(f"[ResolveX Email] SENT OK ticket={ticket_code} to={recipient} resp={resp_body}")
            return True
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="ignore")
        print(f"[ResolveX Email HTTP Error] {e.code} ticket={ticket_code} to={recipient}: {err_body}")
        return False
    except Exception as e:
        print(f"[ResolveX Email Error] ticket={ticket_code} to={recipient}: {e}")
        return False


def send_ticket_email(
    ticket_code: str,
    title: str,
    description: str,
    location_text: str,
    category: str = "General",
    to_email: str | None = None,
    image_url: str | None = None,
    citizen_email: str | None = None,
):
    _, _, _, dept_default, frontend_url = _get_email_config()
    cat_key = (category or "").strip().lower()
    recipient = (
        (to_email or "").strip()
        or DEPARTMENT_EMAILS.get(cat_key)
        or dept_default
    )

    evidence_line = (
        f"\nEvidence URL : {image_url}"
        if image_url and image_url.startswith(("http://", "https://"))
        else ""
    )

    subject = f"[ResolveX] New Complaint {ticket_code} — {category}"
    body = f"""
New Grievance Registered on ResolveX

Ticket Code : {ticket_code}
Department  : {category}
Title       : {title}
Location    : {location_text}{evidence_line}

Description:
{description}

Track or resolve this ticket in the Officer Workbench:
{frontend_url}/officer
"""
    print(f"[ResolveX Email] Routing {ticket_code} ({category}) -> {recipient}")
    return _send_email(
        recipient,
        subject,
        body,
        image_url=image_url,
        ticket_code=ticket_code,
        reply_to=citizen_email,
    )


def send_citizen_confirmation(
    citizen_email: str,
    ticket_code: str,
    title: str,
    category: str,
    sla_due_at: str,
):
    _, _, _, _, frontend_url = _get_email_config()
    subject = f"[ResolveX] Complaint Received — {ticket_code}"
    body = f"""
Thank you for reporting your grievance on ResolveX.

Ticket Code : {ticket_code}
Issue       : {title}
Department  : {category}
Target SLA  : {sla_due_at}

You can track live status updates anytime here:
{frontend_url}/track
"""
    print(f"[ResolveX Email] Sending citizen receipt {ticket_code} -> {citizen_email}")
    return _send_email(citizen_email, subject, body, ticket_code=ticket_code)
