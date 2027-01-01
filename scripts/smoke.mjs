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
if (!html.includes('id="root"') || !/<title>okil<\/title>/i.test(html) || !entry) {
  throw new Error("Expected the built Okil page and its Vite entry script");
}
const script = await get(new URL(entry, site));
if (!script.headers.get("content-type")?.includes("javascript")) {
  throw new Error("The Vite entry script has an unexpected content type");
}
if (!(await script.text()).trim()) {
  throw new Error("The Vite entry script is empty");
}
console.log("OK: Okil HTML and JavaScript");

const readiness = await get(`${api}/readyz`);
if ((await readiness.text()).length > 0) {
  throw new Error("Expected an empty Okil readiness response");
}
const response = await get(`${api}/hexagons`, { Origin: site.origin });
if (response.headers.get("access-control-allow-origin") !== site.origin) {
  throw new Error(`Add ${site.origin} to CORS_ORIGINS on the API`);
}
if (!response.headers.get("content-type")?.includes("application/json")) {
  throw new Error("Expected JSON from /hexagons");
}
const hexagons = await response.json();
function isRatedHexagon(hexagon) {
  return typeof hexagon?.h3_id === "string" &&
    hexagon.h3_id.trim().length > 0 &&
    Number.isInteger(hexagon.overall_rating) &&
    hexagon.overall_rating >= 0 &&
    hexagon.overall_rating <= 100;
}
if (!Array.isArray(hexagons) || !hexagons.length || !hexagons.every(isRatedHexagon)) {
  throw new Error("Expected a non-empty list of hexagons with ratings from 0 to 100");
}
console.log("OK: API readiness, CORS and hexagon ratings");
