import type { Locale } from "../i18n";
import { formatStreetLabel } from "./addressFormat";
import { getAddressParts, normalizeHouseNumber } from "./addressValidation";

export type AddressSuggestion = {
  id: string;
  address: string;
  street: string;
  houseNumber?: string;
  isComplete: boolean;
  needsGeocoding?: boolean;
  lat: number;
  lng: number;
};

// Normalize case, apostrophes, and punctuation for matching.
export function normalize(value: string): string {
  return value.toLocaleLowerCase("uk").normalize("NFKC")
    .replace(/[’ʼ`']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function normalizeStreetName(value: string): string {
  // Keep the providers' spelling variants equivalent without changing their display labels.
  return normalize(value)
    .replace(/(?<!\S)vyacheslava(?!\S)/gu, "viacheslava")
    .replace(/(?<!\S)(?:rohatyntsiv brothers|brothers rohatyntsiv)(?!\S)/gu, "brativ rohatyntsiv");
}

export const streetTypes: Record<string, string> = {
  вул: "вулиця", вулиця: "вулиця", просп: "проспект", пр: "проспект",
  проспект: "проспект", пл: "площа", площа: "площа", пров: "провулок",
  провулок: "провулок", бульв: "бульвар", бульвар: "бульвар", проїзд: "проїзд",
  узвіз: "узвіз", наб: "набережна", набережна: "набережна",
  st: "вулиця", str: "вулиця", street: "вулиця",
  ave: "проспект", avenue: "проспект", sq: "площа", square: "площа",
  ln: "провулок", lane: "провулок", blvd: "бульвар", boulevard: "бульвар",
  dr: "проїзд", drive: "проїзд", descent: "узвіз", embankment: "набережна",
};

const englishStreetTypes: Record<string, string> = {
  вулиця: "street", проспект: "avenue", площа: "square", провулок: "lane",
  бульвар: "boulevard", проїзд: "drive", узвіз: "descent", набережна: "embankment",
};

export function localizeStreetType(type: string | undefined, locale: Locale) {
  return type && (locale === "en" ? englishStreetTypes[type] : type);
}

export function addressKey(item: Pick<AddressSuggestion, "street" | "houseNumber">): string {
  // Street and avenue with the same name are different places.
  const street = normalizeStreetName(formatStreetLabel(item.street));
  return `${street}|${normalizeHouseNumber(item.houseNumber ?? "")}`;
}

export function describeStreet(street: string) {
  const words = normalizeStreetName(stripCityPrefix(street)).split(" ").filter(Boolean);
  const wantedType = words.map((word) => streetTypes[word]).find(Boolean);
  const terms = words.filter((word) => word !== "львів" && word !== "lviv" && !streetTypes[word]);
  return { terms, wantedType };
}

export function parseAddressQuery(query: string) {
  const { street, houseNumber } = getAddressParts(query);
  return { street, houseNumber, ...describeStreet(street) };
}

export function stripCityPrefix(street: string) {
  return street.replace(/^(?:(?:м\.\s*)?львів|lviv)(?:\s*,\s*|\s+)/iu, "");
}
