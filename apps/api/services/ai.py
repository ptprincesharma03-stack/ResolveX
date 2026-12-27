import os
import json
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

def get_embedding(text: str) -> list[float]:
    """Generates a 768-dim embedding vector for pgvector semantic clustering."""
    res = client.models.embed_content(
        model="gemini-embedding-001",
        contents=text,
        config=types.EmbedContentConfig(output_dimensionality=768),
    )
    return res.embeddings[0].values

def triage_complaint(title: str, description: str, location: str = "") -> dict:
    """Extracts structured JSON triage metadata via Gemini."""
    prompt = f"""
You are ResolveX's AI triage engine for municipal and campus grievance portals.
Analyze this complaint and return STRICT JSON only with keys:
- category (string, e.g., Water Works, Electrical, Sanitation, Roads & Civil, IT & Wi-Fi, Security)
- urgency_score (integer 1 to 10)
- sentiment (one of: calm, frustrated, angry, critical)
- ai_summary (1 crisp sentence)
- is_spam (boolean)

Complaint Title: {title}
Description: {description}
Location: {location}
"""
    res = client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=prompt,
        config=types.GenerateContentConfig(response_mime_type="application/json"),
    )
    try:
        return json.loads(res.text)
    except Exception:
        return {
            "category": "General",
            "urgency_score": 5,
            "sentiment": "frustrated",
            "ai_summary": title,
            "is_spam": False,
        }

def draft_reply(title: str, description: str, tone: str = "empathetic", lang: str = "en") -> str:
    """Drafts a 1-click officer reply in English or Hindi."""
    language = "Hindi" if lang == "hi" else "English"
    prompt = f"""Draft a short, professional, {tone} citizen response in {language} for this complaint.
Title: {title}
Description: {description}
Keep it under 3 sentences. Mention that the relevant team is assigned."""
    res = client.models.generate_content(model="gemini-2.5-flash", contents=prompt)
    return res.text.strip()
