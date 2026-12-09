# Frontend integration tests (#78)

The test and coverage scripts explicitly use Node.js. jsdom is pinned to 26.1.0
because jsdom 31 failed during worker startup under Bun with an
`addEventListener` / `EventTarget` error. The map tests supply a MouseEvent-based
PointerEvent fallback for Base UI clicks, which jsdom 26 does not implement.
The component tests have also been checked by running Vitest directly under Bun.

Run the full suite with `bun run test --run`, or only these flows with:

```sh
bun run test --run src/tests/AddressSearch.test.tsx src/tests/map.test.tsx
```

The tests render real React components in jsdom. Only `fetch` responses and the
WebGL map renderer are replaced; search services, query caching, API request
builders, category switches and their event handlers run normally. API keys and
the backend URL use test-only values. No running backend or external API is needed.

## Address search

- Typing is debounced for 700 ms; Visicom receives the latest address and the Lviv
  settlement filter. Geoapify runs after its additional delay with the address
  and geographic filter.
- Loading, successful suggestions, explicit address selection and coordinate
  callbacks are checked.
- The provider merge prefers exact street names and links shorter names when
  they match a single street of the same type in both directions. Geoapify
  updates coordinates while preserving visible labels and keyboard selection.
  New house numbers on the matched street use the same label.
- Successful responses without matches display the empty-result message.
- HTTP 404 and 503 display an error and allow a successful retry. The current
  provider contract treats non-2xx responses as service errors; no matches are
  represented by successful empty responses.
- Clearing an in-flight search aborts the request and ignores its late response.
  This also covers a regression where restoring input focus reopened the list.

## Category filters

- All seven editable categories are tested individually, in both directions.
- A switch changes draft state; requests are made only after clicking Apply.
- Disabled categories send their corresponding `weight_*` parameter as `0`;
  enabled categories retain `1`, including the always-enabled security category.
- Successful responses update the data passed to the map renderer.
- Previous map data remains visible while an update is loading; an empty result
  clears the rendered data without showing an error.
- A failed update leaves controls usable; retry preserves the applied filters.

These checks cover the current UI: categories filter scoring through `/hexagons`.
There are no separate education/shelter/healthcare point-layer toggles here.
WebGL drawing and live provider/backend availability require separate checks.

## Address suggestions and building matches

Geoapify may echo the requested house number with zero building confidence.
Live checks observed this for `Бандери 1300`, `вулиця Шевченка 1000`, and
`Шевченка 1100`, as well as the extra `Бандери, 12` result. The frontend
requires a matching house number from Geoapify. When neither provider finds
an exact building, it can use one approximate Geoapify location if Visicom
offers house-number completions on the same street. Address availability still
depends on provider coverage. For queries with a house number, Enter accepts
the highlighted option or the first suggestion. The hero search button
requires an exact house number for automatic selection. Choosing an option
cancels pending provider requests and uses its available coordinates.
