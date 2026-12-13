import type { Locale } from "../i18n";
import { requestAddressJson } from "./addressRequests";
import { formatHouseNumber, formatStreetLabel } from "./addressFormat";
import { normalizeHouseNumber } from "./addressValidation";
import {
  addressKey,
  describeStreet,
  normalize,
  normalizeStreetName,
  parseAddressQuery,
  streetTypes,
  type AddressSuggestion,
} from "./addressQuery";
import { isInLviv } from "./lvivBoundary";

type VisicomFeature = {
  type: "Feature";
  id?: string;
  properties?: {
    name?: string;
    categories?: string;
    type?: string;
    street?: string;
    street_id?: string;
    street_type?: string;
    settlement_id?: string;
    settlement?: string;
  };
  geo_centroid?: { type?: string; coordinates?: number[] };
};

type VisicomResponse = VisicomFeature | {
  type?: "FeatureCollection";
  features?: VisicomFeature[];
  status?: string;
};

// Visicom's stable settlement ID scopes both endpoints to Lviv.
const LVIV_ID = "STL1NT7FL";

async function request(
  endpoint: "search/adr_street" | "search/adr_address",
  text: string,
  locale: Locale,
  signal?: AbortSignal,
): Promise<VisicomFeature[]> {
  const key = import.meta.env.VITE_VISICOM_API_KEY;
  if (!key) throw new Error("Не налаштовано ключ пошуку адрес Visicom.");
  const params = new URLSearchParams({ text, intersect: LVIV_ID, limit: "20", key });
  const data = await requestAddressJson<VisicomResponse>(
    `https://api.visicom.ua/data-api/4.0/${locale}/${endpoint}.json?${params}`, "Visicom", signal,
  );
  signal?.throwIfAborted();
  if (data.type === "Feature") return [data];
  if (data.status) throw new Error("Сервіс пошуку адрес тимчасово недоступний.");
  return data.features ?? [];
}

type VisicomSuggestion = AddressSuggestion & { streetId?: string };

export async function fetchUkrainianStreet(streetId: string, signal?: AbortSignal) {
  const key = import.meta.env.VITE_VISICOM_API_KEY;
  const params = new URLSearchParams({ key });
  const feature = await requestAddressJson<VisicomFeature>(
    `https://api.visicom.ua/data-api/4.0/uk/feature/${encodeURIComponent(streetId)}.json?${params}`,
    "Visicom", signal,
  );
  const props = feature.properties;
  if (feature.id === streetId && props?.settlement_id === LVIV_ID && props.name) {
    return formatStreetLabel(props.name, props.type);
  }
}

export async function autocompleteVisicom(query: string, locale: Locale, signal?: AbortSignal): Promise<VisicomSuggestion[]> {
  const address = query.trim();
  if (address.length < 3) return [];
  signal?.throwIfAborted();
  const { houseNumber, terms, wantedType } = parseAddressQuery(address);
  if (!terms.length) return [];

  // Both street names and house numbers can be unfinished while typing.
  // A full suggestion is confirmed only by an explicit selection in the UI.
  const searchTerms = terms.filter((term) => !(
    (term === "тараса" && terms.some((word) => "шевченка".startsWith(word))) ||
    (term === "вячеслава" && terms.some((word) => "липинського".startsWith(word))) ||
    (locale === "en" && term === "viacheslava" && terms.some((word) => "chornovola".startsWith(word)))
  ));
  // Visicom's English prefix search matches the street name by itself.
  // The result's type is still checked below when the user specified one.
  const searchStreet = [locale === "uk" ? wantedType : undefined, searchTerms.join(" ")].filter(Boolean).join(" ");
  const results = houseNumber
    ? await request("search/adr_address", `${searchStreet} ${normalizeHouseNumber(houseNumber)}*`, locale, signal)
    : await request("search/adr_street", `${searchStreet}*`, locale, signal);
  const unique = new Map<string, VisicomSuggestion>();
  const matchesStreet = (street: string) => {
    const streetWords = normalizeStreetName(street).split(" ");
    return terms.every((term) => streetWords.some((word) => word.startsWith(term)));
  };
  const matchesHouse = (house: string) => Boolean(houseNumber &&
    normalizeHouseNumber(house).startsWith(normalizeHouseNumber(houseNumber)));

  for (const result of results) {
    const props = result.properties;
    if (!props || props.settlement_id !== LVIV_ID) continue;
    const category = houseNumber ? "adr_address" : "adr_street";
    if (!props.categories?.split(",").includes(category)) continue;
    const streetName = houseNumber ? props.street : props.name;
    const streetType = houseNumber ? props.street_type : props.type;
    if (!streetName) continue;
    const street = formatStreetLabel(streetName, streetType);
    if (!matchesStreet(street)) continue;
    const foundType = streetTypes[normalize(streetType ?? "")] ?? describeStreet(street).wantedType;
    if (wantedType && foundType !== wantedType) continue;
    if (houseNumber && !matchesHouse(props.name ?? "")) continue;
    const coordinates = result.geo_centroid?.coordinates;
    if (result.geo_centroid?.type !== "Point" || !coordinates || coordinates.length !== 2) continue;
    const [lng, lat] = coordinates;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !isInLviv(lng, lat)) continue;
    const displayHouse = houseNumber ? formatHouseNumber(props.name ?? houseNumber) : undefined;
    const label = displayHouse ? `${street}, ${displayHouse}` : street;
    const key = addressKey({ street, houseNumber: displayHouse });
    if (!unique.has(key)) unique.set(key, {
      id: result.id ?? key, address: label, street,
      houseNumber: displayHouse,
      streetId: props.street_id,
      isComplete: Boolean(houseNumber), needsGeocoding: Boolean(houseNumber), lat, lng,
    });
  }
  return [...unique.values()];
}
