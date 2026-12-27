export async function uploadEvidence(
  file: File,
  folder: "images" | "audio" = "images",
  ext = "jpg"
): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (
    !url ||
    !anonKey ||
    url.includes("YOUR_PROJECT_REF") ||
    url.includes("YOUR_ACTUAL_REF") ||
    anonKey.includes("YOUR_SUPABASE_ANON_KEY") ||
    anonKey.includes("YOUR_ACTUAL_ANON_KEY")
  ) {
    console.warn("Supabase Storage skipped: set real keys in web/.env.local");
    return null;
  }

  const bucket = "evidence";
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  try {
    const res = await fetch(`${url}/storage/v1/object/${bucket}/${path}`, {
      method: "POST",
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        "Content-Type": file.type || "application/octet-stream",
        "x-upsert": "true",
      },
      body: file,
    });

    if (!res.ok) return null;
    return `${url}/storage/v1/object/public/${bucket}/${path}`;
  } catch {
    return null;
  }
}