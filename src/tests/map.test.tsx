// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Map } from "../components/map";
import { RouteStatus, type DestinationRouteStatus } from "../components/mapbox/RouteStatus";

// WebGL rendering is outside this test; retain the real controls, queries and fetcher.
vi.mock("../components/MapboxMap", () => ({
  MapboxMap: ({
    hexagons,
    ratingsLoading,
    ratingsFailed,
    selectedHexId,
    onHexSelect,
    destinationStatus,
  }: {
    hexagons: { h3_id: string; overall_rating: number }[];
    ratingsLoading: boolean;
    ratingsFailed: boolean;
    selectedHexId: string | null;
    onHexSelect: (id: string) => void;
    destinationStatus?: DestinationRouteStatus;
  }) => (
    <>
      <div
        data-testid="map-data"
        data-ratings={JSON.stringify(hexagons)}
        data-loading={ratingsLoading}
        data-failed={ratingsFailed}
        data-selected={selectedHexId}
      >
        {hexagons.map((hex) => hex.h3_id).join(",")}
      </div>
      <button type="button" onClick={() => onHexSelect("first")}>Select first</button>
      <button type="button" onClick={() => onHexSelect("second")}>Select second</button>
      <RouteStatus destinationStatus={destinationStatus} />
    </>
  ),
}));

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
let client: QueryClient;

beforeEach(() => {
  // jsdom 26 has no PointerEvent; Base UI dispatches pointer-based clicks.
  vi.stubGlobal("PointerEvent", MouseEvent);
  vi.stubEnv("VITE_BACKEND_URL", "https://ratings.example.test");
  fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json([{ h3_id: "initial-hex", overall_rating: 70 }]),
    );
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function renderMap() {
  render(
    <QueryClientProvider client={client}>
      <Map
        searchedLocation={null}
        onAddressChange={vi.fn()}
        clearSelectionKey={0}
      />
    </QueryClientProvider>,
  );
}

async function openPreferences() {
  const user = userEvent.setup();
  renderMap();
  await waitFor(() =>
    expect(screen.getByTestId("map-data").textContent).toBe("initial-hex"),
  );
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const initialRequest = new URL(String(fetchMock.mock.calls[0][0]));
  expect(initialRequest.pathname).toBe("/hexagons");
  expect(initialRequest.searchParams.get("weight_mobility")).toBe("0");
  expect(initialRequest.searchParams.has("anchor_lat")).toBe(false);
  await user.click(screen.getByRole("button", { name: "Розгорнути" }));
  return user;
}

describe("hexagon map data", () => {
  it("passes integer and zero ratings to the map layer", async () => {
    const ratings = [
      { h3_id: "891f2242c0fffff", overall_rating: 86.7 },
      { h3_id: "891f2242c0bffff", overall_rating: 0 },
    ];
    fetchMock.mockResolvedValueOnce(Response.json(ratings));
    renderMap();

    await waitFor(() =>
      expect(screen.getByTestId("map-data").getAttribute("data-ratings")).toBe(
        JSON.stringify([{ ...ratings[0], overall_rating: 86 }, ratings[1]]),
      ),
    );
  });

  it("replaces the city overview on selection, keeps categories open on a new cell, and clears selection on close", async () => {
    fetchMock.mockImplementation(async (url) =>
      Response.json(new URL(String(url)).pathname === "/hexagons"
        ? [{ h3_id: "initial-hex", overall_rating: 70 }]
        : { overall_rating: 70, categories: [] }),
    );
    const user = userEvent.setup();
    renderMap();

    expect(screen.queryByRole("complementary", { name: "Оцінка гексагону" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Select first" }));
    const assessment = screen.getByRole("complementary", { name: "Оцінка гексагону" });
    const categories = within(assessment).getByRole("button", { name: "Категорії" });
    await user.click(categories);
    expect(categories.getAttribute("aria-expanded")).toBe("true");

    await user.click(screen.getByRole("button", { name: "Select second" }));
    expect(categories.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("map-data").getAttribute("data-selected")).toBe("second");

    await user.click(within(assessment).getByRole("button", { name: "Закрити оцінки" }));
    expect(screen.getByTestId("map-data").hasAttribute("data-selected")).toBe(false);
    expect(screen.queryByRole("complementary", { name: "Оцінка гексагону" })).toBeNull();
  });

  it("shows a load error when the ratings response has an unexpected shape", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ ratings: [] }));
    renderMap();

    const error = await screen.findByText("Не вдалося завантажити оцінки.");
    expect(error.closest(".route-status")).toBeTruthy();
    expect(screen.getByTestId("map-data").getAttribute("data-failed")).toBe("true");
    expect(screen.getByTestId("map-data").getAttribute("data-ratings")).toBe(
      "[]",
    );

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
    await userEvent.setup().click(screen.getByRole("button", { name: "Select first" }));
    const assessment = screen.getByRole("complementary", { name: "Оцінка гексагону" });
    expect(within(assessment).queryByRole("alert")).toBeNull();
    expect(screen.getAllByText("Не вдалося завантажити оцінки.")).toHaveLength(1);
    expect(within(assessment).getByText("--")).toBeTruthy();
    expect(within(assessment).getByRole("button", { name: "Категорії" }).getAttribute("aria-expanded")).toBe("false");
  });

  it("shows the same error card when only the selected assessment fails", async () => {
    fetchMock.mockImplementation(async (url) => new URL(String(url)).pathname === "/hexagons"
      ? Response.json([{ h3_id: "initial-hex", overall_rating: 70 }])
      : new Response(null, { status: 503 }),
    );
    renderMap();
    await userEvent.setup().click(screen.getByRole("button", { name: "Select first" }));

    const assessment = screen.getByRole("complementary", { name: "Оцінка гексагону" });
    const error = await within(assessment).findByRole("alert");
    expect(error.textContent).toBe("Не вдалося завантажити оцінки.");
    expect(error.closest(".assessment-surface")).toBeNull();
    expect(within(assessment).getByText("--")).toBeTruthy();
    expect(screen.getByTestId("map-data").getAttribute("data-failed")).toBe("false");
  });
});

describe("category filter API integration", () => {
  it("shows the map skeleton and retains previous map data while filters load", async () => {
    const user = await openPreferences();
    let resolveResponse!: (response: Response) => void;
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveResponse = resolve;
        }),
    );
    await user.click(screen.getByRole("switch", { name: "Освіта" }));
    await user.click(screen.getByRole("button", { name: "Застосувати" }));
    await waitFor(() =>
      expect(screen.getByTestId("map-data").getAttribute("data-loading")).toBe("true"),
    );
    expect(await screen.findByText("Завантажуємо оцінки гексагонів…")).toBeTruthy();
    expect(screen.getByTestId("map-data").textContent).toBe("initial-hex");
    await act(async () => {
      resolveResponse(Response.json([]));
    });
    await waitFor(() =>
      expect(screen.getByTestId("map-data").getAttribute("data-loading")).toBe("false"),
    );
    expect(screen.getByTestId("map-data").textContent).toBe("");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    ["Освіта", "weight_study"],
    ["Здоров'я", "weight_health"],
    ["Щоденні потреби", "weight_daily"],
    ["Дозвілля", "weight_enjoyment"],
    ["Спорт", "weight_sport"],
    ["Їжа", "weight_food"],
  ])(
    "applies and restores the %s filter through the API",
    async (label, parameter) => {
      const user = await openPreferences();
      const toggle = screen.getByRole("switch", { name: label });
      expect(toggle.getAttribute("aria-checked")).toBe("true");
      await user.click(toggle);
      expect(toggle.getAttribute("aria-checked")).toBe("false");
      expect(fetchMock).toHaveBeenCalledTimes(1);
      fetchMock.mockImplementation(async () =>
        Response.json([{ h3_id: "filtered-hex", overall_rating: 80 }]),
      );
      await user.click(screen.getByRole("button", { name: "Застосувати" }));
      await waitFor(() =>
        expect(screen.getByTestId("map-data").textContent).toBe("filtered-hex"),
      );
      const params = new URL(String(fetchMock.mock.calls[1][0])).searchParams;
      expect(params.get(parameter)).toBe("0");
      expect(params.get("weight_security")).toBe("1");
      expect(params.get("weight_mobility")).toBe("0");
      expect(
        [...params.entries()]
          .filter(([key]) => key !== parameter && key !== "weight_mobility")
          .every(([, value]) => value === "1"),
      ).toBe(true);
      await user.click(toggle);
      await user.click(screen.getByRole("button", { name: "Застосувати" }));
      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
      expect(
        new URL(String(fetchMock.mock.calls[2][0])).searchParams.get(parameter),
      ).toBe("1");
    },
  );

  it("keeps the map usable on an API error and retries the applied filters", async () => {
    const user = await openPreferences();
    await user.click(screen.getByRole("switch", { name: "Освіта" }));
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));
    await user.click(screen.getByRole("button", { name: "Застосувати" }));
    expect(await screen.findByText("Не вдалося завантажити оцінки.")).toBeTruthy();
    expect(screen.getByTestId("map-data")).toBeTruthy();
    expect(
      screen
        .getByRole("switch", { name: "Освіта" })
        .getAttribute("aria-checked"),
    ).toBe("false");
    fetchMock.mockImplementation(async () =>
      Response.json([{ h3_id: "recovered-hex", overall_rating: 60 }]),
    );
    await user.click(screen.getByRole("button", { name: "Повторити" }));
    await waitFor(() =>
      expect(screen.getByTestId("map-data").textContent).toBe("recovered-hex"),
    );
    await waitFor(() => expect(screen.queryByText("Не вдалося завантажити оцінки.")).toBeNull());
    expect(
      new URL(String(fetchMock.mock.calls.at(-1)![0])).searchParams.get(
        "weight_study",
      ),
    ).toBe("0");
  });
});
