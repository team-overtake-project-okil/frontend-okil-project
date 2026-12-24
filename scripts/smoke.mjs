const [siteUrl, apiUrl] = process.argv.slice(2);
if (!siteUrl || !apiUrl) {
  throw new Error("Usage: bun run smoke <deployment-url> <api-url>");
}

const site = new URL(siteUrl);
const api = apiUrl.replace(/\/+$/, "");

async function get(url, headers = {}) {
  const response = await fetch(url, {
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (response.status !== 200) {
    throw new Error(`${url}: HTTP ${response.status}`);
  }
  return response;
}

const html = await (await get(site)).text();
const entry = html.match(/<script\b[^>]*\bsrc="(\/assets\/index-[^"]+\.js)"/)?.[1];
if (!html.includes('id="root"') || !entry) {
  throw new Error("Expected the built Okil page and its Vite entry script");
}
const script = await get(new URL(entry, site));
if (!script.headers.get("content-type")?.includes("javascript")) {
  throw new Error("The Vite entry script has an unexpected content type");
}
await script.arrayBuffer();
console.log("OK: Okil HTML and JavaScript");

await get(`${api}/readyz`);
const response = await get(`${api}/hexagons`, { Origin: site.origin });
if (response.headers.get("access-control-allow-origin") !== site.origin) {
  throw new Error(`Add ${site.origin} to CORS_ORIGINS on the API`);
}
const hexagons = await response.json();
if (!Array.isArray(hexagons) || !hexagons.length ||
    typeof hexagons[0].h3_id !== "string" || !Number.isInteger(hexagons[0].overall_rating)) {
  throw new Error("Expected at least one rated hexagon");
}
console.log("OK: API readiness, CORS and hexagon ratings");
