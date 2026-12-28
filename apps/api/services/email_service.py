import base64
import os
import smtplib
from email.message import EmailMessage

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


def _get_smtp_config():
    email = (os.getenv("SMTP_EMAIL") or "").strip()
    password = (os.getenv("SMTP_PASSWORD") or "").replace(" ", "").strip()
    dept_default = (os.getenv("DEPT_EMAIL_DEFAULT") or email).strip()
    frontend_url = (os.getenv("FRONTEND_URL") or "https://resolve-x-inky-ten.vercel.app").rstrip("/")
    return email, password, dept_default, frontend_url


def _send_email(
    to_email: str,
    subject: str,
    body: str,
    image_url: str | None = None,
    ticket_code: str = "complaint",
    reply_to: str | None = None,
) -> bool:
    smtp_email, smtp_password, _, _ = _get_smtp_config()
    if not smtp_email or not smtp_password:
        print("[ResolveX Email] SMTP not configured — skipping email send.")
        return False

    recipient = (to_email or "").strip()
    if not recipient:
        print(f"[ResolveX Email] Empty recipient for {ticket_code} — skipping.")
        return False

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = smtp_email
    msg["To"] = recipient
    if reply_to:
        msg["Reply-To"] = reply_to
    msg.set_content(body.strip())

    # Always deliver a copy to your sender Gmail so you can verify it in Inbox/All Mail
    all_recipients = [recipient]
    if smtp_email.lower() != recipient.lower():
        msg["Bcc"] = smtp_email
        all_recipients.append(smtp_email)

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
            smtp.login(smtp_email, smtp_password)
            smtp.send_message(msg, from_addr=smtp_email, to_addrs=all_recipients)
        print(f"[ResolveX Email] SENT OK ticket={ticket_code} to={all_recipients}")
        return True
    except Exception as e:
        print(f"[ResolveX Email SMTP Error] to={recipient} ticket={ticket_code}: {e}")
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
    _, _, dept_default, frontend_url = _get_smtp_config()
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
    _, _, _, frontend_url = _get_smtp_config()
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
