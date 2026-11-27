// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { useMapRatings } from "../lib/useMapRatings";

let client: QueryClient;
afterEach(() => {
  cleanup();
  client.clear();
  localStorage.clear();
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
  const setOffline = (value: boolean) => {
    offline = value;
  };
  return { wrapper, request, ratingsCalls, setOffline };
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

it("loads editable presets, retains their points in custom mode, and sends only the selected set", async () => {
  const { wrapper, ratingsCalls } = setup();
  const { result } = renderHook(() => useMapRatings(null), { wrapper });
  await waitFor(() => expect(ratingsCalls()).toHaveLength(1));
  act(() => result.current.setPersonalRoutesEnabled(true));
  act(() => result.current.selectPreset("polytechnic"));
  expect(result.current.selectedPresetId).toBe("polytechnic");
  expect(result.current.anchors).toHaveLength(2);
  expect(result.current.presetModified).toBe(false);
  expect(ratingsCalls()).toHaveLength(1);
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
  act(() => result.current.handleApply());
  await waitFor(() => expect(ratingsCalls()).toHaveLength(2));
  const query = new URL(String(ratingsCalls().at(-1)![0])).searchParams;
  expect(query.getAll("anchor_lat")).toEqual(
    result.current.anchors.map((point) => String(point.lat)),
  );
  act(() => result.current.setPersonalRoutesEnabled(false));
  expect(result.current.selectedPresetId).toBe("franko");
  act(() => result.current.handleReset());
  expect(result.current.selectedPresetId).toBeNull();
});

it("restores edited places by browser token and retries an offline deletion after reload", async () => {
  const { wrapper, request, setOffline } = setup();
  const storageKey = "okil.mobility.places.v1";
  const cached = () => JSON.parse(localStorage.getItem(storageKey) ?? "null");
  const first = renderHook(() => useMapRatings(null), { wrapper });
  expect(
    request.mock.calls.some(([url]) =>
      String(url).endsWith("/mobility/places"),
    ),
  ).toBe(false);

  act(() => {
    first.result.current.setPersonalRoutesEnabled(true);
    first.result.current.selectPreset("ucu");
  });
  const edited = { ...first.result.current.anchors[0], label: "New name" };
  act(() => first.result.current.saveAnchor(edited));
  await waitFor(() => expect(cached()?.pending).toBe(false));
  const { token } = cached();
  first.unmount();
  localStorage.setItem(
    storageKey,
    JSON.stringify({ token, snapshot: null, pending: false }),
  );

  const reloaded = renderHook(() => useMapRatings(null), { wrapper });
  await waitFor(() =>
    expect(reloaded.result.current.anchors[0]).toEqual(edited),
  );
  expect(reloaded.result.current.selectedPresetId).toBe("ucu");
  expect(reloaded.result.current.personalRoutesEnabled).toBe(true);
  expect(reloaded.result.current.appliedAnchors).toEqual([]);

  setOffline(true);
  act(() => reloaded.result.current.removeAnchor(edited.id));
  reloaded.unmount();
  const offlineReload = renderHook(() => useMapRatings(null), { wrapper });
  expect(offlineReload.result.current.anchors).toHaveLength(1);
  expect(cached()?.pending).toBe(true);
  setOffline(false);
  act(() => window.dispatchEvent(new Event("online")));
  await waitFor(() => expect(cached()?.pending).toBe(false));
  expect(offlineReload.result.current.anchors[0].id).not.toBe(edited.id);
});

it.each([false, true])(
  "discards places cached four hours ago on reload (pending: %s)",
  async (pending) => {
    const { wrapper, request, ratingsCalls } = setup();
    const storageKey = "okil.mobility.places.v1";
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        token: crypto.randomUUID(),
        pending,
        snapshot: {
          revision: Date.now() - 4 * 60 * 60 * 1000,
          anchors: [
            {
              id: "expired",
              label: "Work",
              lat: 49.84,
              lng: 24.02,
              source: "map",
            },
          ],
          selectedPresetId: "custom",
          personalRoutesEnabled: true,
        },
      }),
    );
    const { result } = renderHook(() => useMapRatings(null), { wrapper });
    await waitFor(() => expect(ratingsCalls()).toHaveLength(1));
    expect(result.current.anchors).toEqual([]);
    expect(localStorage.getItem(storageKey)).toBeNull();
    expect(request).toHaveBeenCalledTimes(1);
  },
);
