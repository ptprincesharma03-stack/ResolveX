export async function reverseGeocode(lat: number, lon: number): Promise<string> {
  const latStr = lat.toFixed(5);
  const lonStr = lon.toFixed(5);

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latStr}&lon=${lonStr}&zoom=17&addressdetails=1`,
      { headers: { Accept: "application/json", "Accept-Language": "en" } }
    );
    if (res.ok) {
      const data = await res.json();
      const addr = data?.address || {};
      const parts = [
        addr.road || addr.pedestrian || addr.neighbourhood,
        addr.suburb || addr.quarter || addr.residential,
        addr.city_district || addr.city || addr.town || addr.county,
        addr.postcode,
      ].filter(Boolean);
      if (parts.length > 0) return Array.from(new Set(parts)).join(", ");
      if (data?.display_name) return String(data.display_name).split(",").slice(0, 4).join(",").trim();
    }
  } catch {}

  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latStr}&longitude=${lonStr}&localityLanguage=en`
    );
    if (res.ok) {
      const data = await res.json();
      const parts = [data.locality || data.city, data.principalSubdivision, data.postcode].filter(Boolean);
      if (parts.length > 0) return Array.from(new Set(parts)).join(", ");
    }
  } catch {}

  return `GPS ${latStr}, ${lonStr}`;
}
