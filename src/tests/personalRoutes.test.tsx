// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { useMapRatings } from "../lib/useMapRatings";

let client: QueryClient;
const storageKey = "okil.mobility.places.v1";
const cachedPlaces = () =>
  JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
afterEach(() => {
  cleanup();
  client.clear();
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function setup() {
  vi.stubEnv("VITE_BACKEND_URL", "https://ratings.example.test");
  let saved: unknown = null;
  let offline = false;
  const request = vi
    .fn<typeof fetch>()
    .mockImplementation(async (url, init) => {
      if (new URL(String(url)).pathname !== "/mobility/places") {
        return Response.json([]);
      }
      if (offline) throw new Error("Offline");
      if (init?.method === "PUT") saved = JSON.parse(String(init.body));
      return Response.json(saved);
    });
  vi.stubGlobal("fetch", request);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const ratingsCalls = () =>
    request.mock.calls.filter(
      ([url]) => new URL(String(url)).pathname === "/hexagons",
    );
  const placeMethods = () =>
    request.mock.calls
      .filter(([url]) => new URL(String(url)).pathname === "/mobility/places")
      .map(([, init]) => init?.method ?? "GET");
  const setOffline = (value: boolean) => {
    offline = value;
  };
  return { wrapper, ratingsCalls, placeMethods, setOffline };
}

it("opts into personal trips only after a place is added, and retains places while disabled", async () => {
  const { wrapper, ratingsCalls } = setup();
  const { result } = renderHook(() => useMapRatings(null), { wrapper });
  await waitFor(() => expect(ratingsCalls()).toHaveLength(1));
  const lastQuery = () =>
    new URL(String(ratingsCalls().at(-1)![0])).searchParams;
  expect(result.current.personalRoutesEnabled).toBe(false);
  expect(result.current.anchors).toEqual([]);
  expect(result.current.dirty).toBe(false);
  expect(lastQuery().get("weight_mobility")).toBe("0");
  expect(lastQuery().has("anchor_lat")).toBe(false);

  act(() => result.current.setPersonalRoutesEnabled(true));
  expect(result.current.canApply).toBe(false);
  act(() => result.current.handleApply());
  expect(ratingsCalls()).toHaveLength(1);
  act(() =>
    result.current.saveAnchor({
      id: "work",
      label: "Робота",
      lat: 49.845,
      lng: 24.025,
      source: "map",
    }),
  );
  expect(result.current.canApply).toBe(true);
  act(() => result.current.handleApply());
  await waitFor(() => expect(ratingsCalls()).toHaveLength(2));
  expect(lastQuery().get("anchor_lat")).toBe("49.845");
  expect(lastQuery().get("weight_mobility")).toBe("1");
  expect(result.current.dirty).toBe(false);

  act(() => result.current.setPersonalRoutesEnabled(false));
  act(() => result.current.handleApply());
  await waitFor(() => expect(ratingsCalls()).toHaveLength(3));
  expect(lastQuery().has("anchor_lat")).toBe(false);
  expect(lastQuery().get("weight_mobility")).toBe("0");
  expect(result.current.anchors[0].label).toBe("Робота");
  expect(result.current.appliedAnchors).toEqual([]);

  act(() => result.current.setPersonalRoutesEnabled(true));
  act(() => result.current.handleApply());
  await waitFor(() => expect(result.current.appliedAnchors).toHaveLength(1));
  act(() => result.current.removeAnchor("work"));
  expect(result.current.anchors).toEqual([]);
  expect(result.current.canApply).toBe(false);
  act(() => result.current.handleReset());
  expect(result.current.personalRoutesEnabled).toBe(false);
  expect(result.current.canApply).toBe(true);
});

it("applies and saves presets immediately while keeping custom edits separate", async () => {
  const { wrapper, ratingsCalls, placeMethods } = setup();
  const { result } = renderHook(() => useMapRatings(null), { wrapper });
  await waitFor(() => expect(ratingsCalls()).toHaveLength(1));
  act(() => result.current.setPersonalRoutesEnabled(true));
  act(() => result.current.selectPreset("polytechnic"));
  expect(result.current.selectedPresetId).toBe("polytechnic");
  expect(result.current.anchors).toHaveLength(2);
  expect(result.current.presetModified).toBe(false);
  await waitFor(() => expect(ratingsCalls()).toHaveLength(2));
  expect(placeMethods()).toEqual(["PUT"]);
  expect(cachedPlaces().snapshot.selectedPresetId).toBe("polytechnic");
  const originalPoint = result.current.anchors[0];
  act(() =>
    result.current.saveAnchor({ ...originalPoint, label: "Мій корпус" }),
  );
  expect(result.current.presetModified).toBe(true);
  act(() => result.current.selectPreset("custom"));
  expect(result.current.anchors[0].label).toBe("Мій корпус");
  act(() => result.current.selectPreset("franko"));
  expect(result.current.anchors).toHaveLength(3);
  expect(
    result.current.anchors.every((point) =>
      point.id.startsWith("preset:franko:"),
    ),
  ).toBe(true);
  await waitFor(() => expect(ratingsCalls()).toHaveLength(3));
  expect(placeMethods()).toEqual(["PUT", "PUT"]);
  expect(cachedPlaces().snapshot.selectedPresetId).toBe("franko");
  const query = new URL(String(ratingsCalls().at(-1)![0])).searchParams;
  expect(query.getAll("anchor_lat")).toEqual(
    result.current.anchors.map((point) => String(point.lat)),
  );
  act(() => result.current.setPersonalRoutesEnabled(false));
  expect(result.current.selectedPresetId).toBe("franko");
  act(() => result.current.handleReset());
  expect(result.current.selectedPresetId).toBeNull();
});

it("stores only applied places and restores them only in the same tab", async () => {
  const { wrapper, placeMethods } = setup();
  const point = { id: "work", label: "Робота", lat: 49.845, lng: 24.025, source: "map" } as const;
  const first = renderHook(() => useMapRatings(null), { wrapper });
  act(() => {
    first.result.current.setPersonalRoutesEnabled(true);
    first.result.current.selectPreset("custom");
    first.result.current.saveAnchor(point);
  });
  expect(placeMethods()).toEqual([]);
  expect(cachedPlaces()).toBeNull();
  first.unmount();

  const sameTab = renderHook(() => useMapRatings(null), { wrapper });
  expect(sameTab.result.current.anchors).toEqual([]);
  expect(placeMethods()).toEqual([]);
  act(() => {
    sameTab.result.current.setPersonalRoutesEnabled(true);
    sameTab.result.current.selectPreset("custom");
    sameTab.result.current.saveAnchor(point);
  });
  const edited = { ...sameTab.result.current.anchors[0], label: "New name" };
  act(() => sameTab.result.current.saveAnchor(edited));
  expect(placeMethods()).toEqual([]);
  act(() => sameTab.result.current.handleApply());
  await waitFor(() => expect(cachedPlaces()?.pending).toBe(false));
  expect(placeMethods()).toEqual(["PUT"]);
  expect(localStorage.getItem(storageKey)).toBeNull();

  act(() => sameTab.result.current.removeAnchor(edited.id));
  expect(placeMethods()).toEqual(["PUT"]);
  const { token } = cachedPlaces();
  sameTab.unmount();
  sessionStorage.setItem(
    storageKey,
    JSON.stringify({ token, snapshot: null, pending: false }),
  );
  const reloaded = renderHook(() => useMapRatings(null), { wrapper });
  await waitFor(() =>
    expect(reloaded.result.current.anchors[0]).toEqual(edited),
  );
  expect(reloaded.result.current.selectedPresetId).toBe("custom");
  expect(reloaded.result.current.personalRoutesEnabled).toBe(true);
  expect(reloaded.result.current.appliedAnchors).toEqual([]);
  act(() => reloaded.result.current.handleApply());
  expect(placeMethods()).toEqual(["PUT", "GET"]);

  reloaded.unmount();
  sessionStorage.clear();
  const newTab = renderHook(() => useMapRatings(null), { wrapper });
  expect(newTab.result.current.anchors).toEqual([]);
  expect(placeMethods()).toEqual(["PUT", "GET"]);
});

it("retains an offline Apply in the tab and only retries on Apply", async () => {
  const { wrapper, placeMethods, setOffline } = setup();
  const first = renderHook(() => useMapRatings(null), { wrapper });
  act(() => first.result.current.selectPreset("ucu"));
  await waitFor(() => expect(cachedPlaces()?.pending).toBe(false));

  const deleted = first.result.current.anchors[0];
  setOffline(true);
  act(() => first.result.current.removeAnchor(deleted.id));
  act(() => first.result.current.handleApply());
  expect(cachedPlaces()?.pending).toBe(true);
  expect(placeMethods()).toEqual(["PUT", "PUT"]);
  first.unmount();

  setOffline(false);
  const reloaded = renderHook(() => useMapRatings(null), { wrapper });
  await act(async () => {
    window.dispatchEvent(new Event("online"));
  });
  expect(placeMethods()).toEqual(["PUT", "PUT", "GET"]);
  expect(reloaded.result.current.anchors).toHaveLength(1);
  expect(reloaded.result.current.anchors[0].id).not.toBe(deleted.id);
  expect(cachedPlaces()?.pending).toBe(true);
  act(() => reloaded.result.current.handleApply());
  await waitFor(() => expect(cachedPlaces()?.pending).toBe(false));
  expect(placeMethods()).toEqual(["PUT", "PUT", "GET", "PUT"]);
});

it("discards places cached two hours ago and clears the old persistent copy", () => {
  const { wrapper, placeMethods } = setup();
  const record = {
    token: crypto.randomUUID(),
    pending: true,
    snapshot: {
      anchors: [
        { id: "work", label: "Work", lat: 49.84, lng: 24.02, source: "map" },
      ],
      selectedPresetId: "custom",
      personalRoutesEnabled: true,
      revision: Date.now(),
    },
  };
  localStorage.setItem(storageKey, JSON.stringify(record));
  record.snapshot.revision -= 2 * 60 * 60 * 1000;
  sessionStorage.setItem(storageKey, JSON.stringify(record));

  const { result } = renderHook(() => useMapRatings(null), { wrapper });
  expect(result.current.anchors).toEqual([]);
  expect(cachedPlaces()).toBeNull();
  expect(localStorage.getItem(storageKey)).toBeNull();
  expect(placeMethods()).toEqual([]);
});
