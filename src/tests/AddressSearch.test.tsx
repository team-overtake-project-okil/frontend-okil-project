// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AddressSearch } from "../components/address/AddressSearch";
import i18n from "../i18n";
import { clearAddressRequestCache } from "../services/addressRequests";

const address = "просп. В'ячеслава Чорновола, 13";
const result = {
  street: "проспект В'ячеслава Чорновола",
  housenumber: "13",
  city: "Львів",
  lat: 49.846888,
  lon: 24.025258,
  place_id: "house-13",
};
let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("IntersectionObserver", class {
    observe() {}
    disconnect() {}
  });
  clearAddressRequestCache();
  vi.stubEnv("VITE_VISICOM_API_KEY", "test-visicom");
  vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify");
  fetchMock = vi
    .fn<typeof fetch>()
    .mockImplementation(async (input) =>
      Response.json(
        String(input).includes("geoapify") ? { results: [result] } : {},
      ),
    );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage("uk");
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function enterAddress(value = "Чорновола 13") {
  const input = screen.getByRole("combobox");
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value } });
  return input;
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("address search API integration", () => {
  it("keeps the entered house number on Enter when only prefixes are found", async () => {
    fetchMock.mockImplementation(async (input) => Response.json(String(input).includes("visicom") ? {
      type: "Feature", id: "franka-127",
      properties: { name: "127", street: "Івана Франка", street_type: "вул.",
        categories: "adr_address", settlement_id: "STL1NT7FL" },
      geo_centroid: { type: "Point", coordinates: [24.031953, 49.821878] },
    } : {}));
    const onLocationChange = vi.fn();
    render(<AddressSearch onLocationChange={onLocationChange} />);
    const input = enterAddress("вул. Івана Франка 1");
    fireEvent.keyDown(input, { key: "Enter" });
    await advance(650);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(input).toHaveProperty("value", "вул. Івана Франка 1");
    expect(onLocationChange).not.toHaveBeenCalled();
    expect(screen.getByRole("option", { name: /127$/ })).toBeTruthy();
  });

  it.each([false, true])("completes a street on Enter (suggestions visible: %s)", async (visible) => {
    await i18n.changeLanguage("en");
    fetchMock.mockImplementation(async () => Response.json({
      type: "Feature", id: "sykhivska",
      properties: { name: "Sykhivs'ka", type: "str.", categories: "adr_street", settlement_id: "STL1NT7FL" },
      geo_centroid: { type: "Point", coordinates: [24.065, 49.797] },
    }));
    const onLocationChange = vi.fn();
    render(<AddressSearch onLocationChange={onLocationChange} />);
    const input = enterAddress("Sykhi");
    if (visible) {
      await advance(700);
      expect(screen.getByRole("option")).toBeTruthy();
    }
    fireEvent.keyDown(input, { key: "Enter" });
    await advance(0);
    expect(input).toHaveProperty("value", "Sykhivs'ka Street, ");
    expect(input.getAttribute("aria-invalid")).toBe("false");
    fireEvent.blur(input);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(onLocationChange).not.toHaveBeenCalled();
  });

  it("retries a Ukrainian address in both providers after the English search is empty", async () => {
    await i18n.changeLanguage("en");
    fetchMock.mockImplementation(async (input) => {
      const url = new URL(String(input));
      return Response.json({
        results: url.searchParams.get("lang") === "uk" ? [result] : [],
      });
    });
    render(<AddressSearch onLocationChange={vi.fn()} />);
    enterAddress();
    await advance(700);
    expect(screen.getByRole("status").textContent).toBe("Searching addresses…");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await advance(600);
    expect(fetchMock.mock.calls.map(([input]) => {
      const url = new URL(String(input));
      const provider = url.hostname.split(".").at(-2);
      return [provider, url.searchParams.get("lang") ?? url.pathname.split("/")[3]];
    })).toEqual([
      ["visicom", "en"], ["geoapify", "en"], ["visicom", "uk"], ["geoapify", "uk"],
    ]);
    expect(screen.getByRole("option", { name: address })).toBeTruthy();
  });

  it("debounces typing, sends provider parameters and confirms selected coordinates", async () => {
    const onLocationChange = vi.fn();
    render(<AddressSearch onLocationChange={onLocationChange} />);
    enterAddress("Чорновола 1");
    await advance(500);
    enterAddress();
    await advance(699);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toBe("Пошук адрес…");
    await advance(1);
    const visicom = new URL(String(fetchMock.mock.calls[0][0]));
    expect(visicom.pathname).toBe("/data-api/4.0/uk/search/adr_address.json");
    expect(visicom.searchParams.get("text")).toBe("чорновола 13*");
    expect(visicom.searchParams.get("intersect")).toBe("STL1NT7FL");
    await advance(600);
    const geoapify = new URL(String(fetchMock.mock.calls[1][0]));
    expect(geoapify.pathname).toBe("/v1/geocode/search");
    expect(geoapify.searchParams.get("text")).toBe("Чорновола, 13, Львів");
    expect(geoapify.searchParams.get("filter")).toContain(
      "countrycode:ua|rect:",
    );
    expect(screen.queryByRole("status")).toBeNull();
    expect(onLocationChange).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByRole("option", { name: address }));
    });
    expect(onLocationChange).toHaveBeenCalledWith(
      expect.objectContaining({
        address,
        lat: result.lat,
        lng: result.lon,
        isComplete: true,
      }),
    );
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("keeps the visible and highlighted option when Geoapify updates its coordinates", async () => {
    fetchMock.mockImplementation(async (input) => Response.json(
      String(input).includes("geoapify")
        ? { results: [result] }
        : {
            type: "Feature",
            id: "visicom-13",
            properties: {
              name: "13",
              street: "Вʼячеслава Чорновола",
              street_type: "просп.",
              categories: "adr_address",
              settlement_id: "STL1NT7FL",
            },
            geo_centroid: { type: "Point", coordinates: [24.025, 49.847] },
          },
    ));
    const onLocationChange = vi.fn();
    render(<AddressSearch onLocationChange={onLocationChange} />);
    const input = enterAddress();
    await advance(700);
    const option = screen.getByRole("option", { name: "просп. Вʼячеслава Чорновола, 13" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-activedescendant")).toBe(option.id);

    await advance(600);
    expect(screen.getByRole("option", { name: "просп. Вʼячеслава Чорновола, 13" })).toBe(option);
    expect(option.getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByRole("status")).toBeNull();

    await act(async () => { fireEvent.submit(input.closest("form")!); });
    expect(onLocationChange).toHaveBeenCalledWith(expect.objectContaining({ lat: result.lat, lng: result.lon }));
  });

  it.each([
    ["3", "3", ["вул. Єрошенка, 3"]],
    ["1", "10", ["вул. Єрошенка, 1", "вул. Єрошенка, 10"]],
  ])("keeps the visible label when Geoapify returns a longer street name for Єрошенка %s",
    async (requestedHouse, visicomHouse, labels) => {
    fetchMock.mockImplementation(async (input) => Response.json(
      String(input).includes("geoapify")
        ? { results: [{
            ...result,
            street: "вулиця Василя Єрошенка",
            housenumber: requestedHouse,
            result_type: "building",
            rank: { confidence_building_level: requestedHouse === visicomHouse ? 1 : 0 },
          }] }
        : {
            type: "Feature",
            id: "visicom-10",
            properties: {
              name: visicomHouse,
              street: "Єрошенка",
              street_type: "вул.",
              categories: "adr_address",
              settlement_id: "STL1NT7FL",
            },
            geo_centroid: { type: "Point", coordinates: [24.025, 49.847] },
          },
    ));
    render(<AddressSearch onLocationChange={vi.fn()} />);
    const input = enterAddress(`єрошенка ${requestedHouse}`);
    await advance(700);
    const name = `вул. Єрошенка, ${visicomHouse}`;
    const option = screen.getByRole("option", { name });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    await advance(600);
    expect(screen.getAllByRole("option").map((item) => item.textContent)).toEqual(labels);
    expect(screen.getByRole("option", { name })).toBe(option);
    expect(input.getAttribute("aria-activedescendant")).toBe(option.id);
  });

  it.each(["button", "early submit"])(
    "confirms the first hero suggestion on %s",
    async (trigger) => {
      const onLocationChange = vi.fn();
      render(<AddressSearch variant="hero" onLocationChange={onLocationChange} />);
      const input = enterAddress();
      if (trigger === "button") {
        await advance(1300);
        fireEvent.blur(input);
        fireEvent.click(screen.getByRole("button", { name: "Знайти" }));
      } else {
        fireEvent.submit(input.closest("form")!);
        fireEvent.blur(input);
        expect(input.closest("form")?.getAttribute("aria-busy")).toBe("true");
        expect(screen.getByRole("status")).toBeDefined();
      }
      await advance(1300);
      expect(onLocationChange).toHaveBeenCalledOnce();
      expect(onLocationChange).toHaveBeenCalledWith(
        expect.objectContaining({ address, lat: result.lat, lng: result.lon }),
      );
    },
  );

  it.each(["highlighted Enter", "click"])(
    "accepts the Visicom option and cancels Geoapify on %s",
    async (trigger) => {
      const visicomCoordinates = [24.011, 49.853];
      const features = ["20", "22"].map((number) => ({
        type: "Feature",
        id: `visicom-${number}`,
        properties: {
          name: number,
          street: "Оноре де Бальзака",
          street_type: "вул.",
          categories: "adr_address",
          settlement_id: "STL1NT7FL",
        },
        geo_centroid: { type: "Point", coordinates: visicomCoordinates },
      }));
      let resolveGeoapify!: (response: Response) => void;
      const geoapifyResponse = new Promise<Response>((resolve) => { resolveGeoapify = resolve; });
      fetchMock.mockImplementation(async (input) => String(input).includes("geoapify")
        ? geoapifyResponse
        : Response.json({ type: "FeatureCollection", features }));
      const onLocationChange = vi.fn();
      render(<AddressSearch onLocationChange={onLocationChange} />);
      const input = enterAddress("бальзака 2");
      await advance(1300);
      if (trigger === "highlighted Enter") {
        fireEvent.keyDown(input, { key: "ArrowUp" });
        fireEvent.keyDown(input, { key: "Enter" });
      } else {
        fireEvent.click(screen.getByRole("option", { name: /20$/ }));
      }
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[1][1]?.signal?.aborted).toBe(true);
      await act(async () => { resolveGeoapify(Response.json({ results: [result] })); });
      const expected = `вул. Оноре де Бальзака, ${trigger === "highlighted Enter" ? "22" : "20"}`;
      expect(input).toHaveProperty("value", expected);
      expect(onLocationChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
        address: expected, lng: visicomCoordinates[0], lat: visicomCoordinates[1],
      }));
      expect(screen.queryByRole("listbox")).toBeNull();
    },
  );

  it.each(["early Enter", "visible Enter"])("waits for the exact building on %s", async (trigger) => {
    await i18n.changeLanguage("en");
    const street = "Akademika Romana Kuchera";
    fetchMock.mockImplementation(async (input) => {
      const url = new URL(String(input));
      return Response.json(url.hostname.includes("geoapify")
        ? { results: [{ ...result, street: street + " Street", housenumber: "1", city: "Lviv",
          result_type: "building", rank: { confidence_building_level: 0 } }] }
        : {
            type: "Feature", properties: { name: "10", street, street_type: "str.",
              categories: "adr_address", settlement_id: "STL1NT7FL" },
            geo_centroid: { type: "Point", coordinates: [result.lon, result.lat] },
          });
    });
    const onLocationChange = vi.fn();
    render(<AddressSearch onLocationChange={onLocationChange} />);
    const input = enterAddress("Kuchera Street 1");
    if (trigger === "visible Enter") {
      await advance(700);
      expect(screen.getByRole("option", { name: /10$/ })).toBeDefined();
    }
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onLocationChange).not.toHaveBeenCalled();
    await advance(600);
    expect(onLocationChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ houseNumber: "1" }));
  });

  it.each([true, false])(
    "waits for an exact house before submitting a prefix completion (exact result: %s)",
    async (hasExactResult) => {
      fetchMock.mockImplementation(async (input) => Response.json(
        String(input).includes("geoapify")
          ? { results: hasExactResult ? [result] : [] }
          : {
              type: "Feature",
              id: "house-133",
              properties: {
                name: "133",
                street: "В'ячеслава Чорновола",
                street_type: "просп.",
                categories: "adr_address",
                settlement_id: "STL1NT7FL",
              },
              geo_centroid: { type: "Point", coordinates: [result.lon, result.lat] },
            },
      ));
      const onLocationChange = vi.fn();
      render(<AddressSearch variant="hero" onLocationChange={onLocationChange} />);
      const input = enterAddress();
      await advance(700);
      expect(screen.getByRole("option", { name: /133$/ })).toBeDefined();
      fireEvent.submit(input.closest("form")!);
      expect(onLocationChange).not.toHaveBeenCalled();
      await advance(600);
      if (hasExactResult) {
        expect(onLocationChange).toHaveBeenCalledWith(expect.objectContaining({ address }));
      } else {
        expect(onLocationChange).not.toHaveBeenCalled();
        await act(async () => { fireEvent.click(screen.getByRole("option", { name: /133$/ })); });
        expect(onLocationChange).toHaveBeenCalledWith(expect.objectContaining({ houseNumber: "133" }));
      }
    },
  );

  it("shows an empty result for successful responses without matches", async () => {
    fetchMock.mockImplementation(async () => Response.json({}));
    render(<AddressSearch onLocationChange={vi.fn()} />);
    const input = enterAddress();
    await advance(1300);
    expect(screen.getByRole("status").textContent).toContain(
      "Адресу не знайдено",
    );
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.queryByRole("option")).toBeNull();
  });

  it.each([404, 503])(
    "handles HTTP %s and allows a successful retry",
    async (status) => {
      fetchMock.mockImplementation(async () => new Response(null, { status }));
      const onLocationChange = vi.fn();
      render(<AddressSearch onLocationChange={onLocationChange} />);
      const input = enterAddress();
      await advance(1300);
      expect(screen.getByRole("alert").textContent).toContain(
        "Не вдалося виконати пошук",
      );
      expect(onLocationChange).not.toHaveBeenCalled();
      fetchMock.mockImplementation(async (url) =>
        Response.json(
          String(url).includes("geoapify") ? { results: [result] } : {},
        ),
      );
      fireEvent.submit(input.closest("form")!);
      await advance(600);
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.getByRole("option", { name: address })).toBeTruthy();
    },
  );

  it("clearing an in-flight search aborts it and ignores a late response", async () => {
    let resolveResponse!: (response: Response) => void;
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveResponse = resolve;
        }),
    );
    const onLocationChange = vi.fn();
    render(<AddressSearch onLocationChange={onLocationChange} />);
    const input = enterAddress("Чорно");
    await advance(700);
    const signal = fetchMock.mock.calls[0][1]?.signal;
    fireEvent.click(screen.getByRole("button", { name: "Очистити адресу" }));
    expect(signal?.aborted).toBe(true);
    await act(async () => {
      resolveResponse(Response.json({}));
    });
    expect((input as HTMLInputElement).value).toBe("");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(onLocationChange).toHaveBeenCalledWith(null);
  });
});
