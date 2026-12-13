import type { Locale } from "../i18n";
import { waitForGeocoding } from "./addressRequests";
import { normalizeHouseNumber } from "./addressValidation";
import { addressKey, describeStreet, parseAddressQuery, type AddressSuggestion } from "./addressQuery";
import { expandStreetInitials, hasStreetInitials, matchingStreetCompletions, mergeAddressSuggestions } from "./addressSuggestions";
import { searchGeoapify } from "./geoapifySearch";
import { autocompleteVisicom, fetchUkrainianStreet } from "./visicomSearch";

export type { AddressSuggestion };

const SUGGESTION_LIMIT = 5;

// Visicom supplies completions and Geoapify can provide more precise coordinates.
export async function searchAddresses(
  query: string,
  signal?: AbortSignal,
  onSuggestions?: (items: AddressSuggestion[]) => void,
  locale: Locale = "uk",
): Promise<AddressSuggestion[]> {
  const address = query.trim();
  if (address.length < 3) return [];
  signal?.throwIfAborted();
  let results = await searchInLocale(address, locale, signal, onSuggestions);
  signal?.throwIfAborted();
  const { houseNumber, street, terms, wantedType } = parseAddressQuery(address);
  const requestedHouse = houseNumber && normalizeHouseNumber(houseNumber);
  const isExact = (item: AddressSuggestion) => normalizeHouseNumber(item.houseNumber ?? "") === requestedHouse;
  const hasPreferredMatch = results.length > 0 && (!requestedHouse || results.some(isExact));
  const needsFullNames = locale === "en" && results.some((item) => hasStreetInitials(item.street));
  if (hasPreferredMatch && !needsFullNames) return results;

  try {
    // Visicom's Ukrainian index expects the native surname, including for the avenue.
    const fallbackAddress = locale === "en" && houseNumber && /^(?:tarasa )?shevchenka$/.test(terms.join(" "))
      ? [wantedType, "Тараса Шевченка", houseNumber].filter(Boolean).join(" ")
      : address;
    // Prefix completions remain visible while the other locale looks for the
    // exact number. Use secondary prefix completions only if the primary search was empty.
    const fallback = await searchInLocale(
      fallbackAddress, locale === "en" ? "uk" : "en", signal, results.length ? undefined : onSuggestions, false,
    );
    signal?.throwIfAborted();
    if (needsFullNames) {
      results = expandStreetInitials(results, fallback);
      if (requestedHouse && results.some((item) => hasStreetInitials(item.street))) {
        // The merged Ukrainian suggestions can keep Visicom's surname-only label.
        // Use the already-fetched Geoapify labels as references before that merge.
        const geocoded = await searchGeoapify(address, "uk", signal).catch(() => null);
        signal?.throwIfAborted();
        if (geocoded) {
          results = expandStreetInitials(results, [...geocoded.matches, ...geocoded.streetFallbacks]);
        }
      }
      if (results.some((item) => hasStreetInitials(item.street))) {
        const references = await autocompleteVisicom(street.replace(/,+$/u, ""), "uk", signal).catch(() => []);
        signal?.throwIfAborted();
        results = expandStreetInitials(results, references);
      }
    }
    if (hasPreferredMatch) return results;
    if (!results.length) return fallback;
    const merged = mergeAddressSuggestions(results, fallback.filter(isExact));
    return [...merged.filter(isExact), ...merged.filter((item) => !isExact(item))].slice(0, SUGGESTION_LIMIT);
  } catch (error) {
    signal?.throwIfAborted();
    if (!results.length) throw error;
    return results;
  }
}

async function searchInLocale(
  address: string,
  locale: Locale,
  signal?: AbortSignal,
  onSuggestions?: (items: AddressSuggestion[]) => void,
  delayGeocoding = Boolean(onSuggestions),
): Promise<AddressSuggestion[]> {
  const { houseNumber, terms } = parseAddressQuery(address);
  if (!houseNumber) return (await autocompleteVisicom(address, locale, signal)).slice(0, SUGGESTION_LIMIT);
  const requestedHouse = normalizeHouseNumber(houseNumber);
  const isExact = (item: AddressSuggestion) => normalizeHouseNumber(item.houseNumber ?? "") === requestedHouse;
  const requestedStreet = terms.join(" ");
  const sortSuggestions = (items: AddressSuggestion[]) => items.map((item) => ({
    item,
    exactHouse: isExact(item),
    exactStreet: describeStreet(item.street).terms.join(" ") === requestedStreet,
  })).sort((a, b) =>
    Number(b.exactHouse) - Number(a.exactHouse) ||
    Number(b.exactStreet) - Number(a.exactStreet) ||
    Number(Boolean(a.item.needsGeocoding)) - Number(Boolean(b.item.needsGeocoding)) ||
    (a.item.houseNumber ?? "").localeCompare(b.item.houseNumber ?? "", locale, { numeric: true }),
  ).slice(0, SUGGESTION_LIMIT).map(({ item }) => item);
  const completionPromise = autocompleteVisicom(address, locale, signal).then((items) => {
    signal?.throwIfAborted();
    if (items.length) onSuggestions?.(sortSuggestions(items));
    return items;
  });
  const geocodingPromise = (async () => {
    // The UI already waits 700 ms. Geocode after 1300 ms of idle typing,
    // while immediate autocomplete remains available independently.
    if (delayGeocoding) await waitForGeocoding(signal);
    return searchGeoapify(address, locale, signal);
  })();
  const [completion, geocoding] = await Promise.allSettled([completionPromise, geocodingPromise]);
  signal?.throwIfAborted();
  let completions = completion.status === "fulfilled" ? completion.value : [];
  let suggestions = completions;
  if (geocoding.status === "fulfilled") {
    let { matches, streetFallbacks } = geocoding.value;
    const [firstCompletion] = completions;
    if (locale === "en" && firstCompletion && !completions.some(isExact) && !matches.length && !streetFallbacks.length) {
      // Use the completed name only when all suggestions refer to one street.
      // For example, Visicom can expand Kucher to Akademika Romana Kuchera.
      const { street } = firstCompletion;
      const completedName = describeStreet(street).terms;
      const key = addressKey({ street });
      if (terms.some((term) => !completedName.includes(term)) &&
        completions.every((item) => addressKey({ street: item.street }) === key)) {
        const completed = await searchGeoapify(`${street}, ${houseNumber}`, locale, signal).catch(() => null);
        signal?.throwIfAborted();
        if (completed) ({ matches, streetFallbacks } = completed);
      }
    }
    if (locale === "en" && firstCompletion?.streetId && !completions.some(isExact) &&
      !matches.length && !streetFallbacks.length &&
      completions.every((item) => item.streetId === firstCompletion.streetId)) {
      const nativeStreet = await fetchUkrainianStreet(firstCompletion.streetId, signal).catch(() => undefined);
      signal?.throwIfAborted();
      if (nativeStreet) {
        const native = describeStreet(nativeStreet);
        const name = native.terms.join(" ");
        const nativeResults = await searchGeoapify(`${name}, ${houseNumber}`, locale, signal).catch(() => null);
        signal?.throwIfAborted();
        // Accept a building match only for the full name from the same Visicom street.
        const verified = nativeResults?.matches.filter((item) => {
          const candidate = describeStreet(item.street);
          return candidate.terms.join(" ") === name && (!candidate.wantedType || candidate.wantedType === native.wantedType);
        });
        if (verified?.length === 1) {
          const [item] = verified;
          matches = [{ ...item, street: firstCompletion.street, address: `${firstCompletion.street}, ${item.houseNumber}` }];
        }
      }
    }
    const candidates = matches.length ? matches : streetFallbacks;
    if (!completions.length && candidates.length === 1 && terms.length > 1) {
      // Visicom can index a street by its shorter name while Geoapify has the full one.
      const [candidate] = candidates;
      const { wantedType } = describeStreet(candidate.street);
      const shortQuery = [wantedType, terms.at(-1), houseNumber].filter(Boolean).join(" ");
      const shortCompletions = await autocompleteVisicom(shortQuery, locale, signal).catch(() => []);
      signal?.throwIfAborted();
      completions = matchingStreetCompletions(shortCompletions, candidate.street);
    }
    const useStreetFallback = !matches.length && !completions.some(isExact);
    suggestions = mergeAddressSuggestions(completions, useStreetFallback ? streetFallbacks : matches, useStreetFallback);
  }
  if (!suggestions.length) {
    if (geocoding.status === "rejected") throw geocoding.reason;
    if (completion.status === "rejected") throw completion.reason;
  }
  return sortSuggestions(suggestions);
}
