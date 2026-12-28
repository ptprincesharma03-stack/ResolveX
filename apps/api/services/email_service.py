import base64
import os
import smtplib
from email.message import EmailMessage

SMTP_EMAIL = os.getenv("SMTP_EMAIL")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD")
DEPT_EMAIL_DEFAULT = os.getenv("DEPT_EMAIL_DEFAULT", SMTP_EMAIL)
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000").rstrip("/")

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


def _send_email(
    to_email: str,
    subject: str,
    body: str,
    image_url: str | None = None,
    ticket_code: str = "complaint",
    reply_to: str | None = None,
) -> bool:
    if not SMTP_EMAIL or not SMTP_PASSWORD:
        print("[ResolveX Email] SMTP not configured — skipping email send.")
        return False

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = SMTP_EMAIL
    msg["To"] = to_email
    if SMTP_EMAIL.lower() != (to_email or "").strip().lower():
        msg["Bcc"] = SMTP_EMAIL
    if reply_to:
        msg["Reply-To"] = reply_to
    msg.set_content(body.strip())

    # Attach uploaded base64 photo if present
    if image_url and image_url.startswith("data:image/"):
        try:
            header, encoded = image_url.split(",", 1)
            subtype = header.split(";")[0].split("/")[1].lower()
            if subtype == "jpeg":
                subtype = "jpg"
            img_bytes = base64.b64decode(encoded)
            msg.add_attachment(
                img_bytes,
                maintype="image",
                subtype=subtype,
                filename=f"{ticket_code}.{subtype}",
            )
        except Exception as e:
            print(f"[ResolveX Email Attachment Error] {e}")

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=20) as smtp:
            smtp.login(SMTP_EMAIL, SMTP_PASSWORD)
            smtp.send_message(msg)
        return True
    except Exception as e:
        print(f"[ResolveX Email SMTP Error] to={to_email} ticket={ticket_code}: {e}")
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
    cat_key = (category or "").strip().lower()
    recipient = (
        (to_email or "").strip()
        or DEPARTMENT_EMAILS.get(cat_key)
        or DEPT_EMAIL_DEFAULT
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
{FRONTEND_URL}/officer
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
    subject = f"[ResolveX] Complaint Received — {ticket_code}"
    body = f"""
Thank you for reporting your grievance on ResolveX.

Ticket Code : {ticket_code}
Issue       : {title}
Department  : {category}
Target SLA  : {sla_due_at}

You can track live status updates anytime here:
{FRONTEND_URL}/track
"""
    print(f"[ResolveX Email] Sending citizen receipt {ticket_code} -> {citizen_email}")
    return _send_email(citizen_email, subject, body, ticket_code=ticket_code)
