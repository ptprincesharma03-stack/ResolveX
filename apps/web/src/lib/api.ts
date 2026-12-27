const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "").replace(/\/api\/v1$/, "") + "/api/v1";

export async function createTicket(payload: {
  org_slug: string;
  title: string;
  description: string;
  location_text: string;
  language?: string;
}) {
  const res = await fetch(`${API_BASE}/tickets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function listTickets(orgSlug = "delhi-civic") {
  const res = await fetch(`${API_BASE}/tickets?org_slug=${orgSlug}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getTicket(ticketCode: string) {
  const res = await fetch(`${API_BASE}/tickets/${ticketCode}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function listClusters(orgSlug = "delhi-civic") {
  const res = await fetch(`${API_BASE}/clusters?org_slug=${orgSlug}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function draftCopilotReply(ticketId: string, tone = "empathetic", lang = "en") {
  const res = await fetch(`${API_BASE}/tickets/${ticketId}/copilot`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tone, lang }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function resolveTicket(ticketId: string, resolution_note: string, after_image_url: string) {
  const res = await fetch(`${API_BASE}/tickets/${ticketId}/resolve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resolution_note, after_image_url }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

