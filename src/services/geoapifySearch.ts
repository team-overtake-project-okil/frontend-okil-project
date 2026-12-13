import type { Locale } from "../i18n";
import { requestAddressJson } from "./addressRequests";
import { formatHouseNumber, formatStreetLabel } from "./addressFormat";
import { normalizeHouseNumber } from "./addressValidation";
import {
  addressKey,
  localizeStreetType,
  normalize,
  normalizeStreetName,
  parseAddressQuery,
  stripCityPrefix,
  streetTypes,
  type AddressSuggestion,
} from "./addressQuery";
import { isInLviv, lvivBbox } from "./lvivBoundary";

type GeoapifyResult = {
  place_id?: string;
  street?: string;
  housenumber?: string;
  city?: string;
  lat?: number;
  lon?: number;
  result_type?: string;
  rank?: { confidence_building_level?: number };
};

export async function searchGeoapify(query: string, locale: Locale, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const matches = new Map<string, AddressSuggestion>();
  const streetFallbacks = new Map<string, AddressSuggestion>();
  const { street, houseNumber, terms, wantedType } = parseAddressQuery(query);
  if (!houseNumber || !terms.length) return { matches: [], streetFallbacks: [] };
  const key = import.meta.env.VITE_GEOAPIFY_API_KEY;
  if (!key) throw new Error("Не налаштовано ключ пошуку адрес Geoapify.");
  // Normalize abbreviations but preserve the requested type: a street and an
  // avenue with the same name must not produce the same provider query.
  const streetText = stripCityPrefix(street)
    .replace(/(?:^|\s)\p{L}+\.?(?=\s|,|$)/gu, (word) => streetTypes[normalize(word)] ? " " : word)
    .replace(/[,]+$/u, "").replace(/\s+/g, " ").trim();
  const streetName = wantedType ? formatStreetLabel(streetText, wantedType).split(" ").slice(1).join(" ") : streetText;
  const streetType = localizeStreetType(wantedType, locale);
  const streetParts = locale === "en" ? [streetName, streetType] : [streetType, streetName];
  const qualifiedStreet = streetParts.filter(Boolean).join(" ");
  const city = locale === "en" ? "Lviv" : "Львів";
  const params = new URLSearchParams({
    lang: locale, format: "json", limit: "10", apiKey: key,
    filter: `countrycode:ua|rect:${lvivBbox()}`, bias: "proximity:24.0316,49.8429",
  });
  if (locale === "en" && wantedType) {
    // A free-form English address with a street type can resolve to the street
    // alone even when the query includes a house number.
    params.set("street", qualifiedStreet);
    params.set("housenumber", houseNumber);
    params.set("city", city);
  } else {
    params.set("text", `${qualifiedStreet}, ${houseNumber}, ${city}`);
  }
  const data = await requestAddressJson<{ results?: GeoapifyResult[] }>(
    `https://api.geoapify.com/v1/geocode/search?${params}`, "Geoapify", signal,
  );
  signal?.throwIfAborted();
  const ordered = [...(data.results ?? [])].sort((a, b) =>
    Number(a.result_type === "amenity") - Number(b.result_type === "amenity"));
  for (const result of ordered) {
    const { street: foundStreet, housenumber, lat, lon } = result;
    if (!foundStreet || !housenumber || result.result_type === "street") continue;
    const streetLevel = result.rank?.confidence_building_level === 0;
    if (streetLevel && result.result_type !== "building") continue;
    if (normalizeHouseNumber(housenumber) !== normalizeHouseNumber(houseNumber)) continue;
    const displayHouse = formatHouseNumber(housenumber);
    const displayStreet = formatStreetLabel(foundStreet);
    const streetWords = normalizeStreetName(displayStreet).split(" ");
    if (!terms.every((term) => streetWords.some((word) => word.startsWith(term)))) continue;
    if (wantedType && !streetWords.some((word) => streetTypes[word] === wantedType)) continue;
    if (!["львів", "lviv"].includes(normalize(result.city ?? ""))) continue;
    if (lat === undefined || lon === undefined || !Number.isFinite(lat) || !Number.isFinite(lon) || !isInLviv(lon, lat)) continue;
    const item: AddressSuggestion = {
      id: `geoapify:${result.place_id ?? `${foundStreet}:${displayHouse}`}`,
      address: `${displayStreet}, ${displayHouse}`, street: displayStreet, houseNumber: displayHouse,
      isComplete: true, needsGeocoding: false, lat, lng: lon,
    };
    const identity = addressKey(item);
    // Geoapify can echo the requested number at street coordinates.
    const candidates = streetLevel ? streetFallbacks : matches;
    if (!candidates.has(identity)) candidates.set(identity, item);
  }
  return { matches: [...matches.values()], streetFallbacks: [...streetFallbacks.values()] };
}
