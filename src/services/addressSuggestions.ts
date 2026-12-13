import { addressKey, describeStreet, type AddressSuggestion } from "./addressQuery";
import { normalizeHouseNumber } from "./addressValidation";

const cyrillicInitial = /(?<![\p{L}\p{N}])([А-ЯІЇЄҐ])\.(?!\p{L})/giu;
const streetHonorifics = new Set(["акад", "академіка", "проф", "професора", "ген", "генерала"]);

export function hasStreetInitials(street: string) {
  return [...street.matchAll(cyrillicInitial)].some(([token]) => !describeStreet(token).wantedType);
}

export function expandStreetInitials(items: AddressSuggestion[], references: AddressSuggestion[]) {
  const expanded = items.map((item) => {
    if (!hasStreetInitials(item.street)) return item;
    const { terms, wantedType } = describeStreet(item.street);
    const initials = terms.filter((term) => term.length === 1).sort().join("");
    const names = terms.filter((term) => term.length > 1 && !streetHonorifics.has(term));
    if (!names.length) return item;

    const compatible = references.filter(({ street }) => {
      if (hasStreetInitials(street)) return false;
      const full = describeStreet(street);
      if (wantedType && full.wantedType !== wantedType) return false;
      const remaining = full.terms.filter((term) => !names.includes(term) && !streetHonorifics.has(term));
      return names.every((name) => full.terms.includes(name)) &&
        initials === remaining.map((word) => word[0]).sort().join("");
    });
    const matches = indexStreets(compatible);
    if (matches.length === 1) return withStreetLabel(item, matches[0].label);
    const nearby = indexStreets(compatible.filter((reference) => item.houseNumber && reference.houseNumber &&
      normalizeHouseNumber(item.houseNumber) === normalizeHouseNumber(reference.houseNumber) &&
      // About 30 metres at Lviv's latitude.
      Math.hypot((item.lat - reference.lat) * 111_000, (item.lng - reference.lng) * 72_000) <= 30));
    return nearby.length === 1 ? withStreetLabel(item, nearby[0].label) : item;
  });
  const unique = new Map<string, AddressSuggestion>();
  for (const item of expanded) {
    const key = addressKey(item);
    if (!unique.has(key)) unique.set(key, item);
  }
  return [...unique.values()];
}

function indexStreets(items: AddressSuggestion[]) {
  const streets = new Map<string, Street>();
  for (const { street: label } of items) {
    const street = streetIdentity(label);
    if (!streets.has(street.key)) streets.set(street.key, street);
  }
  return [...streets.values()];
}

type Street = {
  key: string;
  label: string;
  name: string;
  type?: string;
};

function streetIdentity(label: string): Street {
  const { terms, wantedType } = describeStreet(label);
  return { key: addressKey({ street: label }), label, name: terms.join(" "), type: wantedType };
}

function streetMatch(first: Street, second: Street): number {
  if (first.name === second.name) {
    if (first.type === second.type) return 3;
    return !first.type || !second.type ? 2 : 0;
  }
  if (!first.type || first.type !== second.type) return 0;
  return first.name.endsWith(` ${second.name}`) || second.name.endsWith(` ${first.name}`) ? 1 : 0;
}

function bestStreetMatch(street: Street, candidates: Street[]) {
  let bestRank = 0;
  let best: Street | undefined;
  for (const candidate of candidates) {
    const rank = streetMatch(street, candidate);
    if (rank > bestRank) {
      bestRank = rank;
      best = candidate;
    } else if (rank === bestRank) {
      best = undefined;
    }
  }
  return best;
}

export function matchingStreetCompletions(completions: AddressSuggestion[], label: string) {
  const target = streetIdentity(label);
  const match = bestStreetMatch(target, indexStreets(completions));
  if (!match) return [];
  // These completions were found on retry and have not been shown yet.
  return completions.filter(({ street }) => addressKey({ street }) === match.key)
    .map((item) => target.name.length > match.name.length ? withStreetLabel(item, label) : item);
}

export function mergeAddressSuggestions(
  completions: AddressSuggestion[],
  geocoded: AddressSuggestion[],
  useStreetFallback = false,
) {
  const completionStreets = indexStreets(completions);
  const geocodedStreets = indexStreets(geocoded);
  const matchedStreets = new Map<string, string>();
  for (const target of geocodedStreets) {
    const source = bestStreetMatch(target, completionStreets);
    // Exact names take precedence. A shorter name must resolve uniquely in both directions.
    if (!source || bestStreetMatch(source, geocodedStreets) !== target) continue;
    matchedStreets.set(target.key, source.label);
  }

  const supportedFallbacks = useStreetFallback
    ? geocoded.filter(({ street }) => matchedStreets.has(addressKey({ street })))
    : [];
  if (useStreetFallback && supportedFallbacks.length !== 1) return completions;

  const unique = new Map(completions.map((item) => [addressKey(item), item]));
  for (const item of useStreetFallback ? supportedFallbacks : geocoded) {
    const street = matchedStreets.get(addressKey({ street: item.street })) ?? item.street;
    const key = addressKey({ street, houseNumber: item.houseNumber });
    const existing = unique.get(key);
    // Keep the visible text while accepting the updated coordinates.
    unique.set(key, existing
      ? { ...item, street: existing.street, address: existing.address, houseNumber: existing.houseNumber }
      : withStreetLabel(item, street));
  }
  return [...unique.values()];
}

function withStreetLabel(item: AddressSuggestion, street: string): AddressSuggestion {
  if (street === item.street) return item;
  return { ...item, street, address: item.houseNumber ? `${street}, ${item.houseNumber}` : street };
}
