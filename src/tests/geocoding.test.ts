import { clearAddressRequestCache } from "../services/addressRequests";
import { formatStreetLabel, formatHouseNumber } from "../services/addressFormat";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { getAddressParts } from "../services/addressValidation";
import { searchAddresses } from "../services/geocoding";
import { addressKey } from "../services/addressQuery";

beforeEach(() => clearAddressRequestCache());

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("address completeness", () => {
  it.each(["Бандери", "вулиця 8 Березня", "вул. 23", " "])("does not treat %s as a complete address", (query) => {
    expect(getAddressParts(query).houseNumber).toBeUndefined();
  });
  it.each([
    ["вул. Залізнична, 7П", "7П"], ["Бандери 12/1", "12/1"],
    ["вулиця 8 Березня, 22", "22"], ["Бандери 12-А", "12-А"],
  ])("parses %s without confusing street digits with the house", (query, house) => {
    expect(getAddressParts(query).houseNumber).toBe(house);
  });
});

const building = {
  type: "Feature", id: "address-13",
  properties: { name: "13", categories: "adr_address", street: "В'ячеслава Чорновола",
    street_type: "просп.", settlement_id: "STL1NT7FL", settlement: "Львів" },
  geo_centroid: { type: "Point", coordinates: [24.025258, 49.846888] },
};
const street = {
  ...building, id: "street-chornovola",
  properties: { ...building.properties, name: "В'ячеслава Чорновола", categories: "adr_street", type: "просп." },
};
const englishBuilding = {
  ...building,
  properties: { ...building.properties, street: "V'yacheslava Chornovola", street_type: "ave." },
};

function mockResponse(data: unknown, status = 200, geoapify: unknown = { results: [] }, geoapifyStatus = 200) {
  const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input) => {
    const isGeoapify = String(input).includes("geoapify");
    const code = isGeoapify ? geoapifyStatus : status;
    return { ok: code === 200, status: code, json: async () => isGeoapify ? geoapify : data } as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("VITE_VISICOM_API_KEY", "test-key");
  vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");
  return fetchMock;
}

describe("Visicom geocoding", () => {
  it.each(["Viacheslava", "V'yacheslava"])("finds the full street name with %s", async (firstName) => {
    const fetchMock = mockResponse({
      ...street,
      properties: { ...street.properties, name: "V'yacheslava Chornovola", type: "ave." },
    });
    const results = await searchAddresses(firstName + " Chornovola", undefined, undefined, "en");
    expect(results.map(({ street }) => street)).toEqual(["V'yacheslava Chornovola Avenue"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(new URL(String(fetchMock.mock.calls[0][0])).searchParams.get("text")).toBe("chornovola*");
  });

  it.each(["en", "uk"] as const)("looks up a transliterated street with %s as the interface language", async (locale) => {
    const fetchMock = mockResponse({});
    fetchMock.mockImplementation(async (input) => {
      const { pathname } = new URL(String(input));
      return Response.json(pathname.includes("/en/") ? {
        ...street,
        properties: { ...street.properties, name: "V'yacheslava Chornovola", type: "ave." },
      } : {});
    });
    expect(await searchAddresses("Chornovola Ave.", undefined, undefined, locale)).toEqual([
      expect.objectContaining({ address: "V'yacheslava Chornovola Avenue" }),
    ]);
    expect(fetchMock.mock.calls.map(([input]) => {
      const url = new URL(String(input));
      return [url.pathname.split("/")[3], url.searchParams.get("text")];
    })).toEqual(locale === "en" ? [["en", "chornovola*"]] : [
      ["uk", "проспект chornovola*"], ["en", "chornovola*"],
    ]);
  });

  it("uses prefix search restricted to Lviv for Чорно", async () => {
    const fetchMock = mockResponse({ type: "FeatureCollection", features: [street] });
    expect(await searchAddresses("Чорно")).toEqual([expect.objectContaining({
      address: "просп. В'ячеслава Чорновола", isComplete: false, houseNumber: undefined,
    })]);
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.pathname).toBe("/data-api/4.0/uk/search/adr_street.json");
    expect(url.searchParams.get("text")).toBe("чорно*");
    expect(url.searchParams.get("intersect")).toBe("STL1NT7FL");
  });
  it("accepts a single Feature response for Чорновола 13", async () => {
    mockResponse(building);
    expect(await searchAddresses("чорновола 13")).toEqual([expect.objectContaining({
      houseNumber: "13", isComplete: true, lat: 49.846888, lng: 24.025258,
    })]);
  });
  it("uses Visicom address-prefix search for number completions", async () => {
    const fetchMock = mockResponse(building);
    await searchAddresses("Чорновола 13");
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.pathname).toBe("/data-api/4.0/uk/search/adr_address.json");
    expect(url.searchParams.get("text")).toBe("чорновола 13*");
  });
  it("accepts letter suffixes case-insensitively", async () => {
    mockResponse({ ...building, properties: { ...building.properties, street: "Залізнична", street_type: "вул.", name: "7П" } });
    expect(await searchAddresses("Залізнична 7п")).toEqual([expect.objectContaining({ houseNumber: "7П", isComplete: true })]);
  });
  it("rejects a street or venue fallback for Чорновола 1333", async () => {
    mockResponse({ type: "FeatureCollection", features: [street, {
      ...building, properties: { ...building.properties, name: "1333", categories: "poi_bank" },
    }] });
    expect(await searchAddresses("Чорновола 1333")).toEqual([]);
  });
  it("offers Вітряна 10 as an explicit completion for Вітряна 1", async () => {
    mockResponse({ ...building, properties: { ...building.properties, street: "Вітряна", name: "10" } });
    expect(await searchAddresses("Вітряна 1")).toEqual([expect.objectContaining({ houseNumber: "10", isComplete: true })]);
  });
  it("rejects another street with the same number", async () => {
    mockResponse({ ...building, properties: { ...building.properties, street: "Вітрякова", name: "1" } });
    expect(await searchAddresses("Вітряна 1")).toEqual([]);
  });
  it("rejects another settlement even inside the bounding area", async () => {
    mockResponse({ ...building, properties: { ...building.properties, settlement_id: "another-city" } });
    expect(await searchAddresses("Чорновола 13")).toEqual([]);
  });
  it("rejects coordinates outside Lviv", async () => {
    mockResponse({ ...building, geo_centroid: { type: "Point", coordinates: [30.5, 50.4] } });
    expect(await searchAddresses("Чорновола 13")).toEqual([]);
  });
  it("respects an explicit street type", async () => {
    mockResponse(street);
    expect(await searchAddresses("вул. Чорно")).toEqual([]);
  });
  it("deduplicates address records", async () => {
    mockResponse({ type: "FeatureCollection", features: [building, { ...building, id: "duplicate" }] });
    expect(await searchAddresses("Чорновола 13")).toHaveLength(1);
  });
  it.each([{}, { type: "FeatureCollection", features: [] }])("handles empty responses", async (data) => {
    mockResponse(data);
    expect(await searchAddresses("Чорновола 1333")).toEqual([]);
  });
  it.each([401, 429, 500])("reports HTTP %s instead of showing no matches", async (status) => {
    mockResponse({}, status);
    await expect(searchAddresses("Чорновола 13")).rejects.toThrow(`HTTP ${status}`);
  });
  it("does not request anything after cancellation", async () => {
    const fetchMock = mockResponse(building);
    const controller = new AbortController();
    controller.abort();
    await expect(searchAddresses("Чорновола 13", controller.signal)).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("requires the Visicom key for autocomplete", async () => {
    const fetchMock = mockResponse(building);
    vi.stubEnv("VITE_VISICOM_API_KEY", "");
    await expect(searchAddresses("Чорно")).rejects.toThrow("Visicom");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

function geoAddress(street = "Варшавська вулиця", housenumber = "13") {
  return { street, housenumber, city: "Львів", lat: 49.8562064, lon: 24.0139444,
    result_type: "building", rank: { confidence_street_level: 1, confidence_building_level: 1, match_type: "full_match" } };
}

describe("Visicom completion with Geoapify coordinates", () => {
  it.each([
    ["Вітовського", "Вітовського Д.", "вулиця Дмитра Вітовського", "вул. Дмитра Вітовського"],
    ["Гнатюка", "Гнатюка В., Акад.", "вулиця Академіка Гнатюка Володимира", "вул. Академіка Гнатюка Володимира"],
  ])("resolves provider initials for %s from the Ukrainian result", async (surname, short, full, label) => {
    const fetchMock = mockResponse({});
    fetchMock.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (!url.hostname.includes("geoapify")) return Response.json(url.pathname.includes("/uk/") ? {
        ...building, properties: { ...building.properties, street: surname, street_type: "вул.", name: "10" },
      } : {});
      const english = url.searchParams.get("lang") === "en";
      return Response.json({ results: [{ ...geoAddress(english ? short : full, "1"),
        lat: english ? 49.851 : 49.8511, city: english ? "Lviv" : "Львів" }] });
    });
    expect(await searchAddresses(surname + " 1", undefined, undefined, "en")).toEqual([
      expect.objectContaining({ address: label + ", 1", lat: 49.851 }),
    ]);
  });

  it.each(["Chornovola 13", "Viacheslava Chornovola 13", "V'yacheslava Chornovola 13"])(
    "merges the two transliterations returned for %s and keeps the exact coordinates",
    async (query) => {
      const geo = { ...geoAddress("Viacheslava Chornovola Avenue"), city: "Lviv" };
      mockResponse(englishBuilding, 200, { results: [geo] });
      expect(await searchAddresses(query, undefined, undefined, "en")).toEqual([
        expect.objectContaining({
          address: "V'yacheslava Chornovola Avenue, 13",
          lat: geo.lat, lng: geo.lon, needsGeocoding: false,
        }),
      ]);
    },
  );

  it("keeps different street types separate when merging English transliterations", async () => {
    const sameNameStreet = {
      ...englishBuilding, id: "street-13",
      properties: { ...englishBuilding.properties, street_type: "str." },
    };
    mockResponse({ features: [englishBuilding, sameNameStreet] }, 200, {
      results: [{ ...geoAddress("Viacheslava Chornovola Avenue"), city: "Lviv" }],
    });
    expect((await searchAddresses("Chornovola 13", undefined, undefined, "en"))
      .map(({ address }) => address)).toEqual([
      "V'yacheslava Chornovola Avenue, 13", "V'yacheslava Chornovola Street, 13",
    ]);
  });

  it.each([
    ["Чорновола 1", "Чорновола В., Просп.", "1", "просп. В’ячеслава Чорновола, 1"],
    ["Чорновола 21", "Чорновола В., Просп.", "21", "просп. В’ячеслава Чорновола, 21"],
    ["Бандери 12", "Бандери С.", "12", "вул. Степана Бандери, 12"],
    ["Грушевського 1", "Грушевського М.", "1", "вул. Михайла Грушевського, 1"],
    ["Шевченка 25", "Шевченка Т., Просп.", "25", "просп. Тараса Шевченка, 25"],
  ])("uses the full Ukrainian street name for %s", async (query, street, house, expected) => {
    mockResponse({}, 200, { results: [{ ...geoAddress(street, house), city: "Lviv" }] });
    expect((await searchAddresses(query, undefined, undefined, "en"))
      .map(({ address }) => address)).toEqual([expected]);
  });

  it("uses Geoapify for an address missing from Visicom, before prefix suggestions", async () => {
    mockResponse({ ...building, properties: { ...building.properties, street: "Варшавська", street_type: "вул.", name: "133" } },
      200, { results: [geoAddress()] });
    const results = await searchAddresses("Варшавська 13");
    expect(results.map((item) => item.houseNumber)).toEqual(["13", "133"]);
    expect(results[0]).toMatchObject({ needsGeocoding: false, lat: 49.8562064, lng: 24.0139444 });
    expect(results[1].needsGeocoding).toBe(true);
  });
  it("replaces Visicom coordinates with Geoapify for the same address", async () => {
    mockResponse(building, 200, { results: [geoAddress("проспект В'ячеслава Чорновола")] });
    const results = await searchAddresses("Чорновола 13");
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ needsGeocoding: false, lat: 49.8562064, lng: 24.0139444 });
  });
  it("does not call Geoapify without a house number", async () => {
    const fetchMock = mockResponse(street);
    await searchAddresses("Чорно");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("visicom.ua");
  });
  it("rejects a high street match when Geoapify reports zero building confidence", async () => {
    mockResponse({}, 200, { results: [{ ...geoAddress("проспект В'ячеслава Чорновола", "1333"),
      rank: { confidence_street_level: 0.9, confidence_building_level: 0, match_type: "full_match" } }] });
    expect(await searchAddresses("Чорновола 1333")).toEqual([]);
  });
  it.each([
    ["бальзака 2", "Оноре де Бальзака", "20", "вулиця Оноре де Бальзака", "2", "вул. Оноре де Бальзака, 2"],
    ["валова 1", "Валова", "11", "Валова вулиця", "1", "вул. Валова, 1"],
    ["липинського 1", "Липинського", "11", "вулиця Вʼячеслава Липинського", "1", "вул. В’ячеслава Липинського, 1"],
    ["вул. Щурата, 1", "Щурата", "10", "вулиця Василя Щурата", "1", "вул. Щурата, 1"],
  ])("keeps the street-level fallback for %s when Visicom corroborates the street",
    async (query, visicomStreet, completion, geoStreet, houseNumber, expected) => {
      mockResponse({ ...building, properties: {
        ...building.properties, street: visicomStreet, street_type: "вул.", name: completion,
      } }, 200, { results: [
        { ...geoAddress(geoStreet, houseNumber), rank: { confidence_building_level: 0 } },
      ] });
      const results = await searchAddresses(query);
      expect(results[0]?.address).toBe(expected);
      expect(results[1]?.houseNumber).toBe(completion);
    },
  );
  it("does not use a street completion to corroborate an avenue fallback", async () => {
    mockResponse({ ...building, properties: {
      ...building.properties, street: "Шевченка", street_type: "вул.", name: "130",
    } }, 200, { results: [
      { ...geoAddress("проспект Тараса Шевченка", "13"), rank: { confidence_building_level: 0 } },
    ] });
    expect((await searchAddresses("Шевченка 13")).map((item) => item.address))
      .toEqual(["вул. Тараса Шевченка, 130"]);
  });
  it("checks the short Visicom street name when only Geoapify recognizes the full name", async () => {
    const geoapify = { results: [
      { ...geoAddress("вулиця Василя Щурата", "1"), rank: { confidence_building_level: 0 } },
    ] };
    const visicom = { ...building, properties: {
      ...building.properties, street: "Щурата", street_type: "вул.", name: "10",
    } };
    const fetchMock = mockResponse({}, 200, geoapify);
    fetchMock.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.hostname.includes("geoapify")) return Response.json(geoapify);
      return Response.json(url.searchParams.get("text") === "вулиця щурата 1*" ? visicom : {});
    });
    expect((await searchAddresses("вул. Василя Щурата, 1"))[0]?.address).toBe("вул. Василя Щурата, 1");
  });
  it("keeps the verified Bandery building and rejects the unverified namesake", async () => {
    mockResponse({}, 200, { results: [
      { ...geoAddress("Бандери", "12"), rank: { confidence_building_level: 0 } },
      { ...geoAddress("вулиця Степана Бандери", "12"), rank: { confidence_building_level: 0.9 } },
    ] });
    expect((await searchAddresses("бандери 12")).map((item) => item.address))
      .toEqual(["вул. Степана Бандери, 12"]);
  });
  it("ranks an exact street name above a longer name with the same house number", async () => {
    mockResponse({}, 200, { results: [
      geoAddress("площа Старий Ринок", "1"),
      geoAddress("площа Ринок", "1"),
    ] });
    expect((await searchAddresses("Ринок 1")).map((item) => item.address))
      .toEqual(["пл. Ринок, 1", "пл. Старий Ринок, 1"]);
  });
  it("accepts shortened street names without requiring confidence exactly 1", async () => {
    mockResponse({}, 200, { results: [{ ...geoAddress("проспект В'ячеслава Чорновола"),
      rank: { confidence_street_level: 0.9, confidence_building_level: 0.9, match_type: "full_match" } }] });
    expect(await searchAddresses("Чорновола 13")).toEqual([expect.objectContaining({ needsGeocoding: false })]);
  });
  it("rejects another Geoapify street and another house number", async () => {
    mockResponse({}, 200, { results: [geoAddress("Вітрякова вулиця", "1"), geoAddress("Вітряна вулиця", "10")] });
    expect(await searchAddresses("Вітряна 1")).toEqual([]);
  });
  it("rejects results outside the city", async () => {
    mockResponse({}, 200, { results: [{ ...geoAddress(), city: "Винники" }, { ...geoAddress(), lat: 50.4, lon: 30.5 }] });
    expect(await searchAddresses("Варшавська 13")).toEqual([]);
  });
  it("keeps autocomplete usable when Geoapify fails", async () => {
    mockResponse(building, 200, {}, 503);
    expect(await searchAddresses("Чорновола 13")).toEqual([expect.objectContaining({ needsGeocoding: true })]);
  });
  it("finds a full address even if Visicom fails", async () => {
    mockResponse({}, 503, { results: [geoAddress()] });
    expect(await searchAddresses("Варшавська 13")).toEqual([expect.objectContaining({ needsGeocoding: false })]);
  });
  it("reports a geocoding outage instead of an invalid-address result", async () => {
    mockResponse({}, 200, {}, 503);
    await expect(searchAddresses("Варшавська 13")).rejects.toThrow("Geoapify");
  });
  it("matches a letter suffix with or without a hyphen", async () => {
    mockResponse({}, 200, { results: [geoAddress("вулиця Оноре де Бальзака", "1-А")] });
    const [result] = await searchAddresses("вул. Оноре де Бальзака, 1А");
    expect(result).toMatchObject({ houseNumber: "1А", needsGeocoding: false });
  });

  it("requires a house number from Geoapify and skips street-level results", async () => {
    const result = geoAddress("вулиця Степана Бандери");
    mockResponse({}, 200, { results: [
      { ...result, result_type: "street" },
      { ...result, housenumber: undefined, result_type: "amenity" },
    ] });
    expect(await searchAddresses("вул. Степана Бандери, 13")).toEqual([]);
  });
  it("uses an identical geocoding query for full and short street labels", async () => {
    const fetchMock = mockResponse({}, 200, { results: [geoAddress("вулиця Степана Бандери")] });
    await searchAddresses("вул. Степана Бандери, 13");
    await searchAddresses("вулиця Степана Бандери 13");
    const texts = fetchMock.mock.calls.filter(([url]) => String(url).includes("geoapify"))
      .map(([url]) => new URL(String(url)).searchParams.get("text"));
    expect(texts).toEqual(["вулиця Степана Бандери, 13, Львів"]);
  });
  it("normalizes pasted addresses with a city before or after the street and number", async () => {
    const fetchMock = mockResponse({}, 200, { results: [geoAddress("Валова вулиця", "1")] });
    for (const query of ["м. Львів, вул. Валова, 1", "вул. Валова, 1, Львів"]) {
      expect((await searchAddresses(query))[0]?.address).toBe("вул. Валова, 1");
    }
    const urls = fetchMock.mock.calls.map(([url]) => new URL(String(url)));
    expect(urls.map((url) => url.searchParams.get("text"))).toEqual([
      "вулиця валова 1*", "вулиця Валова, 1, Львів",
    ]);
  });

});

describe("consistent address labels", () => {
  it.each([
    ["Валова вулиця", undefined, "вул. Валова"],
    ["вулиця Валова", undefined, "вул. Валова"],
    ["вул. Валова", undefined, "вул. Валова"],
    ["Валова", "вул.", "вул. Валова"],
    ["Валова вулиця", "вул.", "вул. Валова"],
    ["проспект В’ячеслава Чорновола", undefined, "просп. В’ячеслава Чорновола"],
    ["Ринок площа", undefined, "пл. Ринок"],
    ["Тараса Шевченка бульвар", undefined, "бульв. Тараса Шевченка"],
  ])("formats %s consistently", (name, type, expected) => {
    expect(formatStreetLabel(name, type)).toBe(expected);
  });
  it("uses the same label for Geoapify results and Visicom completions", async () => {
    mockResponse({ ...building, properties: { ...building.properties, street: "Валова", street_type: "вул.", name: "11" } },
      200, { results: [geoAddress("Валова вулиця", "1")] });
    const results = await searchAddresses("вул. Валова, 1");
    expect(results.map(item => item.address)).toEqual(["вул. Валова, 1", "вул. Валова, 11"]);
    expect(results.every(item => item.street === "вул. Валова")).toBe(true);
  });
  it("uses one Lypynskoho label for both providers and searches Visicom by surname", async () => {
    const fetchMock = mockResponse({
      ...building, properties: { ...building.properties, street: "Липинського", street_type: "вул.", name: "11" },
    }, 200, { results: [geoAddress("вулиця Вʼячеслава Липинського", "11")] });
    const onSuggestions = vi.fn();
    const results = await searchAddresses("вул. В’ячеслава Липинського, 11", undefined, onSuggestions);
    const address = "вул. В’ячеслава Липинського, 11";
    expect(new URL(String(fetchMock.mock.calls[0][0])).searchParams.get("text")).toBe("вулиця липинського 11*");
    expect(onSuggestions).toHaveBeenCalledWith([expect.objectContaining({ address, needsGeocoding: true })]);
    expect(results).toEqual([expect.objectContaining({ address, needsGeocoding: false })]);
  });
  it.each([
    ["Єрошенка", "Василя Єрошенка"],
    ["Щурата", "Василя Щурата"],
    ["Рубчака", "Івана Рубчака"],
  ])("keeps the visible street label %s when Geoapify calls it %s", async (short, full) => {
    const features = ["1", "10"].map((name) => ({
      ...building, properties: { ...building.properties, street: short, street_type: "вул.", name },
    }));
    mockResponse({ type: "FeatureCollection", features }, 200, { results: [geoAddress(`вулиця ${full}`, "1")] });
    const onSuggestions = vi.fn();
    const results = await searchAddresses(`${short} 1`, undefined, onSuggestions);
    expect(results.map((item) => item.address)).toEqual([`вул. ${short}, 1`, `вул. ${short}, 10`]);
    expect(results.map(addressKey)).toEqual(onSuggestions.mock.calls[0][0].map(addressKey));
    expect(results[0].needsGeocoding).toBe(false);
  });
  it("keeps streets with conflicting full names when the short name is ambiguous", async () => {
    const visicom = { ...building, properties: {
      ...building.properties, street: "Франка", street_type: "вул.", name: "120",
    } };
    mockResponse(visicom, 200, { results: [
      geoAddress("вулиця Івана Франка", "12"), geoAddress("вулиця Петра Франка", "12"),
    ] });
    expect((await searchAddresses("Франка 12")).map((item) => item.address)).toEqual([
      "вул. Івана Франка, 12", "вул. Петра Франка, 12", "вул. Франка, 120",
    ]);
  });
  it("prefers the exact street name over another street with the same ending", async () => {
    const visicom = { ...building, properties: {
      ...building.properties, street: "Ринок", street_type: "пл.", name: "10",
    } };
    mockResponse(visicom, 200, { results: [
      geoAddress("площа Старий Ринок", "1"), geoAddress("площа Ринок", "1"),
    ] });
    expect((await searchAddresses("Ринок 1")).map((item) => item.address)).toEqual([
      "пл. Ринок, 1", "пл. Старий Ринок, 1", "пл. Ринок, 10",
    ]);
  });
});

describe("typing request scheduling", () => {
  it("shows Visicom suggestions before Geoapify and cancels the delayed request", async () => {
    const fetchMock = mockResponse(building);
    const controller = new AbortController();
    const onSuggestions = vi.fn();
    const pending = searchAddresses("Чорновола 13", controller.signal, onSuggestions);
    await vi.waitFor(() => expect(onSuggestions).toHaveBeenCalledWith([
      expect.objectContaining({ houseNumber: "13" }),
    ]));
    expect(fetchMock.mock.calls.every(([url]) => String(url).includes("visicom"))).toBe(true);
    controller.abort();
    await expect(pending).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("reuses completed autocomplete when returning to an earlier query", async () => {
    const fetchMock = mockResponse(street);
    await searchAddresses("Чорно");
    await searchAddresses("Чорнов");
    await searchAddresses("Чорно");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("does not cache failed requests", async () => {
    const fetchMock = mockResponse({}, 503);
    await expect(searchAddresses("Чорно")).rejects.toThrow();
    await expect(searchAddresses("Чорно")).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("uppercase house suffixes", () => {
  it("normalizes both providers' suggestions to uppercase", async () => {
    mockResponse({ ...building, properties: { ...building.properties, name: "67ба" } },
      200, { results: [geoAddress("проспект В'ячеслава Чорновола", "67б")] });
    const results = await searchAddresses("Чорновола 67б");
    expect(results.map(item => item.houseNumber)).toEqual(["67Б", "67БА"]);
    expect(results[0].address).toBe("просп. В'ячеслава Чорновола, 67Б");
  });
});

describe("house-number punctuation", () => {
  it.each([
    ["67-Ж", "67Ж"], ["67-ж", "67Ж"], ["67 – ж", "67Ж"],
    ["12-14", "12-14"], ["12/1", "12/1"],
  ])("formats %s as %s", (value, expected) => {
    expect(formatHouseNumber(value)).toBe(expected);
  });
});

describe("Lviv Shevchenko streets", () => {
  const shevchenkoStreet = { ...street, id: "street-shevchenko", properties: {
    ...street.properties, name: "Шевченка", type: "вул.",
  } };
  const shevchenkoAvenue = { ...street, id: "avenue-shevchenko", properties: {
    ...street.properties, name: "Шевченка", type: "просп.",
  } };
  it("keeps the street and avenue as two separate suggestions", async () => {
    mockResponse({ type: "FeatureCollection", features: [shevchenkoStreet, shevchenkoAvenue] });
    const results = await searchAddresses("шевченка");
    expect(results.map(item => item.street)).toEqual(["вул. Тараса Шевченка", "просп. Тараса Шевченка"]);
  });
  it("finds abbreviated provider names when the user enters Тараса Шевченка", async () => {
    const fetchMock = mockResponse({ type: "FeatureCollection", features: [shevchenkoStreet, shevchenkoAvenue] });
    expect(await searchAddresses("Тараса Шевченка")).toHaveLength(2);
    expect(new URL(String(fetchMock.mock.calls[0]?.[0])).searchParams.get("text")).toBe("шевченка*");
  });
  it("respects an explicitly requested avenue", async () => {
    mockResponse({ type: "FeatureCollection", features: [shevchenkoStreet, shevchenkoAvenue] });
    expect(await searchAddresses("просп. Шевченка")).toEqual([
      expect.objectContaining({ street: "просп. Тараса Шевченка" }),
    ]);
  });
  it("merges Шевченка and Тараса Шевченка from the two providers for the same street", async () => {
    mockResponse({ ...building, properties: { ...building.properties, name: "344", street: "Шевченка", street_type: "вул." } },
      200, { results: [geoAddress("вулиця Тараса Шевченка", "344")] });
    const results = await searchAddresses("вул. Шевченка, 344");
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ address: "вул. Тараса Шевченка, 344", needsGeocoding: false });
  });
  it("does not merge the same house number on the street and avenue", async () => {
    mockResponse({ type: "FeatureCollection", features: [
      { ...building, properties: { ...building.properties, street: "Шевченка", street_type: "вул." } },
      { ...building, id: "avenue-13", properties: { ...building.properties, street: "Шевченка", street_type: "просп." } },
    ] });
    const results = await searchAddresses("Шевченка 13");
    expect(results.map(item => item.street)).toEqual(["вул. Тараса Шевченка", "просп. Тараса Шевченка"]);
  });
});

describe("street type in provider requests", () => {
  it("keeps avenue in both requests for просп. Тараса Шевченка, 1", async () => {
    const fetchMock = mockResponse({}, 200, { results: [geoAddress("проспект Тараса Шевченка", "1")] });
    const results = await searchAddresses("просп. Тараса Шевченка, 1");
    expect(results[0]).toMatchObject({ address: "просп. Тараса Шевченка, 1", needsGeocoding: false });
    const urls = fetchMock.mock.calls.map(([url]) => new URL(String(url)));
    expect(urls.find(url => url.hostname.includes("visicom"))?.searchParams.get("text")).toBe("проспект шевченка 1*");
    expect(urls.find(url => url.hostname.includes("geoapify"))?.searchParams.get("text")).toBe("проспект Тараса Шевченка, 1, Львів");
  });
  it("does not reuse the avenue query when searching the same street number", async () => {
    const fetchMock = mockResponse({});
    await searchAddresses("просп. Тараса Шевченка, 1");
    await searchAddresses("вул. Тараса Шевченка, 1");
    const queries = fetchMock.mock.calls.filter(([url]) => String(url).includes("geoapify"))
      .map(([url]) => {
        const params = new URL(String(url)).searchParams;
        return params.get("text") ?? [params.get("street"), params.get("housenumber"), params.get("city")];
      });
    expect(queries).toEqual([
      "проспект Тараса Шевченка, 1, Львів", ["Тараса Шевченка avenue", "1", "Lviv"],
      "вулиця Тараса Шевченка, 1, Львів", ["Тараса Шевченка street", "1", "Lviv"],
    ]);
  });
  it("expands the short typed Shevchenko name before asking Geoapify", async () => {
    const fetchMock = mockResponse({}, 200, { results: [geoAddress("вулиця Тараса Шевченка", "1")] });
    const results = await searchAddresses("вул. Шевченка 1");
    expect(results[0]?.address).toBe("вул. Тараса Шевченка, 1");
    const url = new URL(String(fetchMock.mock.calls.find(([input]) => String(input).includes("geoapify"))?.[0]));
    expect(url.searchParams.get("text")).toBe("вулиця Тараса Шевченка, 1, Львів");
  });
});

describe("exact building in a localized search", () => {
  it("retries Shevchenka Avenue in Ukrainian with the avenue type intact", async () => {
    const fetchMock = mockResponse({});
    fetchMock.mockImplementation(async (input) => {
      const url = new URL(String(input));
      return Response.json(url.pathname.includes("/uk/search/") &&
        url.searchParams.get("text") === "проспект шевченка 1*"
        ? { ...building, properties: { ...building.properties, street: "Шевченка", street_type: "просп.", name: "1" } }
        : {});
    });
    expect((await searchAddresses("Shevchenka Avenue 1", undefined, undefined, "en"))[0]?.address)
      .toBe("просп. Тараса Шевченка, 1");
  });

  it.each([
    ["en", "Horodotska Street 1", "Horodots'ka Street, 1"],
    ["uk", "Городоцька 1", "вул. Городоцька, 1"],
  ] as const)("finds the verified Horodotska building and keeps the street type in %s", async (locale, query, expected) => {
    const streetId = "STR3K72H2V8N";
    const fetchMock = mockResponse({});
    fetchMock.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.hostname.includes("geoapify")) {
        return Response.json({ results: url.searchParams.get("lang") === "en" &&
          url.searchParams.get("text")?.startsWith("городоцька, 1") || url.searchParams.get("text") === "Городоцька, 1, Lviv"
          ? [{ ...geoAddress("Городоцька", "1"), city: "Lviv" }] : [] });
      }
      if (url.pathname.includes("/feature/")) {
        return Response.json({ id: streetId, properties: { name: "Городоцька", type: "вул.", settlement_id: "STL1NT7FL" } });
      }
      const english = url.pathname.includes("/en/");
      return Response.json({
        ...building, properties: { ...building.properties, street_id: streetId, name: "139",
          street: english ? "Horodots'ka" : "Городоцька", street_type: english ? "str." : "вул." },
      });
    });
    expect((await searchAddresses(query, undefined, undefined, locale))[0]?.address).toBe(expected);
  });

  it.each([
    ["Akademika Romana Kuchera Street", "Akademika Romana Kuchera"],
    ["Virmenska Street", "Virmenska"],
    ["Ruska Street", "Ruska"],
    ["Valova Street", "Valova"],
  ])("finds number 1 on %s with a structured geocoder query", async (label, street) => {
    const fetchMock = mockResponse({
      ...building, properties: { ...building.properties, street, street_type: "str.", name: "10" },
    });
    fetchMock.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.hostname.includes("visicom")) {
        return Response.json({
          ...building, properties: { ...building.properties, street, street_type: "str.", name: "10" },
        });
      }
      const structured = url.searchParams.get("street")?.toLowerCase() === label.toLowerCase() &&
        url.searchParams.get("housenumber") === "1" && url.searchParams.get("city") === "Lviv" &&
        !url.searchParams.has("text");
      return Response.json({ results: structured ? [
        { ...geoAddress(label, "1"), city: "Lviv", rank: { confidence_building_level: 0 } },
      ] : [{ street: label, city: "Lviv", result_type: "street" }] });
    });
    expect((await searchAddresses(label + ", 1", undefined, undefined, "en")).map(({ address }) => address))
      .toEqual([label + ", 1", label + ", 10"]);
  });

  it("uses the full name when English autocomplete resolves a partial street name unambiguously", async () => {
    const name = "Akademika Romana Kuchera";
    const visicom = { ...building, properties: { ...building.properties, street: name, street_type: "str.", name: "10" } };
    const fetchMock = mockResponse(visicom);
    fetchMock.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.hostname.includes("visicom")) return Response.json(visicom);
      return Response.json({ results: url.searchParams.get("street") === name + " street" ? [
        { ...geoAddress(name + " Street", "1"), city: "Lviv", rank: { confidence_building_level: 0 } },
      ] : [] });
    });
    expect((await searchAddresses("Kucher 1", undefined, undefined, "en")).map(({ houseNumber }) => houseNumber))
      .toEqual(["1", "10"]);
  });

  it.each(["Brativ Rohatyntsiv", "Rohatyntsiv Brothers"])(
    "matches Visicom and Geoapify names for %s Street",
    async (name) => {
      mockResponse({
        ...building, properties: { ...building.properties, street: "Brativ Rohatyntsiv", street_type: "str.", name: "10" },
      }, 200, {
        results: [{ ...geoAddress("Rohatyntsiv Brothers Street", "1"), city: "Lviv",
          rank: { confidence_building_level: 0 } }],
      });
      expect((await searchAddresses(name + " Street, 1", undefined, undefined, "en")).map(({ address }) => address))
        .toEqual(["Brativ Rohatyntsiv Street, 1", "Brativ Rohatyntsiv Street, 10"]);
    },
  );

  it("puts the exact building in the other locale before the preferred locale's prefix suggestions", async () => {
    const fetchMock = mockResponse({});
    fetchMock.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.hostname.includes("geoapify")) {
        return Response.json({ results: url.searchParams.get("lang") === "en"
          ? [{ ...geoAddress("Городоцька", "1"), city: "Lviv" }] : [] });
      }
      if (url.pathname.includes("/en/")) return Response.json({});
      return Response.json({
        ...building, properties: { ...building.properties, street: "Городоцька", street_type: "вул.", name: "10" },
      });
    });
    const interim = vi.fn();
    const results = await searchAddresses("Городоцька 1", undefined, interim, "uk");
    expect(results.map(({ houseNumber }) => houseNumber)).toEqual(["1", "10"]);
    expect(interim).toHaveBeenCalledExactlyOnceWith([expect.objectContaining({ houseNumber: "10" })]);
  });
});
