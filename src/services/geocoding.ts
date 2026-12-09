import { waitForGeocoding } from "./addressRequests";
import { normalizeHouseNumber } from "./addressValidation";
import { describeStreet, parseAddressQuery, type AddressSuggestion } from "./addressQuery";
import { matchingStreetCompletions, mergeAddressSuggestions } from "./addressSuggestions";
import { searchGeoapify } from "./geoapifySearch";
import { autocompleteVisicom } from "./visicomSearch";

export type { AddressSuggestion };

// Visicom supplies completions and Geoapify can provide more precise coordinates.
export async function searchAddresses(
  query: string,
  signal?: AbortSignal,
  onSuggestions?: (items: AddressSuggestion[]) => void,
): Promise<AddressSuggestion[]> {
  const address = query.trim();
  if (address.length < 3) return [];
  signal?.throwIfAborted();
  const { houseNumber, terms } = parseAddressQuery(address);
  if (!houseNumber) return (await autocompleteVisicom(address, signal)).slice(0, 5);
  const requestedHouse = normalizeHouseNumber(houseNumber);
  const requestedStreet = terms.join(" ");
  const sortSuggestions = (items: AddressSuggestion[]) => items.map((item) => ({
    item,
    exactHouse: normalizeHouseNumber(item.houseNumber ?? "") === requestedHouse,
    exactStreet: describeStreet(item.street).terms.join(" ") === requestedStreet,
  })).sort((a, b) =>
    Number(b.exactHouse) - Number(a.exactHouse) ||
    Number(b.exactStreet) - Number(a.exactStreet) ||
    Number(Boolean(a.item.needsGeocoding)) - Number(Boolean(b.item.needsGeocoding)) ||
    (a.item.houseNumber ?? "").localeCompare(b.item.houseNumber ?? "", "uk", { numeric: true }),
  ).slice(0, 5).map(({ item }) => item);
  const completionPromise = autocompleteVisicom(address, signal).then((items) => {
    signal?.throwIfAborted();
    if (items.length) onSuggestions?.(sortSuggestions(items));
    return items;
  });
  const geocodingPromise = (async () => {
    // The UI already waits 700 ms. Geocode after 1300 ms of idle typing,
    // while immediate autocomplete remains available independently.
    if (onSuggestions) await waitForGeocoding(signal);
    return searchGeoapify(address, signal);
  })();
  const [completion, geocoding] = await Promise.allSettled([completionPromise, geocodingPromise]);
  signal?.throwIfAborted();
  let completions = completion.status === "fulfilled" ? completion.value : [];
  let suggestions = completions;
  if (geocoding.status === "fulfilled") {
    const { matches, streetFallbacks } = geocoding.value;
    const candidates = matches.length ? matches : streetFallbacks;
    if (!completions.length && candidates.length === 1 && terms.length > 1) {
      // Visicom can index a street by its shorter name while Geoapify has the full one.
      const [candidate] = candidates;
      const { wantedType } = describeStreet(candidate.street);
      const shortQuery = [wantedType, terms.at(-1), houseNumber].filter(Boolean).join(" ");
      const shortCompletions = await autocompleteVisicom(shortQuery, signal).catch(() => []);
      signal?.throwIfAborted();
      completions = matchingStreetCompletions(shortCompletions, candidate.street);
    }
    const hasExactCompletion = completions.some((item) => normalizeHouseNumber(item.houseNumber ?? "") === requestedHouse);
    const useStreetFallback = !matches.length && !hasExactCompletion;
    suggestions = mergeAddressSuggestions(completions, useStreetFallback ? streetFallbacks : matches, useStreetFallback);
  }
  if (!suggestions.length) {
    if (geocoding.status === "rejected") throw geocoding.reason;
    if (completion.status === "rejected") throw completion.reason;
  }
  return sortSuggestions(suggestions);
}
