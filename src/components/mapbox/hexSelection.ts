import type { GeoJSONSource, Map as MapboxMap } from "mapbox-gl";
import { comparisonColors } from "../../lib/hexagonAssessment";
import type { lvivHexes } from "./lvivGrid";

const sourceId = "h3-selected";
const fadeDuration = 350;
const breathDuration = 3400;
const breathFrameInterval = 1000 / 30;
const restGlow = 0.38;
const outlineOpacity = 0.95;
// Use a single miter at each corner, including the closing vertex of the ring.
const hexJoin = { "line-join": "miter", "line-miter-limit": 2 } as const;

type HexagonFeature = Pick<ReturnType<typeof lvivHexes>["features"][number], "type" | "geometry"> & {
  properties: { id: string };
};
type ActiveHexagon = {
  feature: HexagonFeature;
  since: number;
};
type FadingHexagon = { feature: HexagonFeature; since: number; glow: number };

function breathingGlow(elapsed: number) {
  return restGlow - 0.09 * Math.cos((elapsed * 2 * Math.PI) / breathDuration);
}

export function installHexSelectionLayers(map: MapboxMap) {
  const green = getComputedStyle(map.getContainer()).getPropertyValue("--okil-green").trim() || "#365744";

  map.addSource(sourceId, {
    type: "geojson",
    promoteId: "id",
    data: { type: "FeatureCollection", features: [] },
  });

  map.addLayer({
    id: "h3-selected-glow",
    type: "line",
    source: sourceId,
    layout: hexJoin,
    paint: {
      "line-color": ["coalesce", ["get", "comparisonColor"], green],
      "line-width": ["interpolate", ["linear"], ["zoom"], 10.5, 7, 13.5, 24, 17, 42],
      "line-blur": ["interpolate", ["linear"], ["zoom"], 10.5, 3.5, 13.5, 11, 17, 20],
      "line-opacity": ["coalesce", ["feature-state", "glow"], 0],
    },
  });

  map.addLayer({
    id: "h3-hexes-selected",
    type: "line",
    source: sourceId,
    layout: hexJoin,
    paint: {
      "line-color": ["coalesce", ["get", "comparisonColor"], green],
      "line-width": ["interpolate", ["linear"], ["zoom"], 10.5, 1.4, 13.5, 2.5, 17, 3.5],
      "line-opacity": ["coalesce", ["feature-state", "outline"], 0],
    },
  });
}

export function createHexSelection(map: MapboxMap) {
  const source = map.getSource(sourceId) as GeoJSONSource;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fading = new Map<string, FadingHexagon>();
  let active: ActiveHexagon | null = null;
  let frame: number | undefined;
  let lastPaint = -Infinity;
  let comparisonIds: readonly string[] = [];

  function syncFeatures() {
    const features = Array.from(fading.values(), ({ feature }) => feature);
    if (active) features.push(active.feature);
    source.setData({
      type: "FeatureCollection",
      features: features.map((feature) => ({
        ...feature,
        properties: {
          ...feature.properties,
          comparisonColor: comparisonColors[comparisonIds.indexOf(feature.properties.id)] ?? null,
        },
      })),
    });
  }

  function showActive(now: number) {
    if (!active) return;
    lastPaint = now;
    const elapsed = now - active.since;
    map.setFeatureState(
      { source: sourceId, id: active.feature.properties.id },
      {
        outline: outlineOpacity,
        glow: reducedMotion.matches ? restGlow : breathingGlow(elapsed),
      },
    );
  }

  function animate() {
    frame = undefined;
    const now = performance.now();
    let removed = false;
    for (const [id, hexagon] of fading) {
      const progress = Math.min((now - hexagon.since) / fadeDuration, 1);
      if (progress === 1) {
        map.removeFeatureState({ source: sourceId, id });
        fading.delete(id);
        removed = true;
        continue;
      }
      const remaining = 1 - progress ** 2 * (3 - 2 * progress);
      map.setFeatureState(
        { source: sourceId, id },
        { outline: outlineOpacity * remaining, glow: hexagon.glow * remaining },
      );
    }
    if (removed) syncFeatures();
    // Keep transitions at display speed and repaint less often between clicks.
    if (fading.size || now - lastPaint >= breathFrameInterval) {
      showActive(now);
    }
    schedule();
  }

  function schedule() {
    if (frame === undefined && !reducedMotion.matches && (active || fading.size)) {
      frame = requestAnimationFrame(animate);
    }
  }

  function stopAnimation() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  }

  function onMotionChange() {
    const now = performance.now();
    stopAnimation();
    if (reducedMotion.matches) {
      for (const id of fading.keys()) {
        map.removeFeatureState({ source: sourceId, id });
      }
      fading.clear();
      syncFeatures();
    }
    if (active) active = { ...active, since: now };
    showActive(now);
    schedule();
  }

  reducedMotion.addEventListener("change", onMotionChange);

  return {
    setComparisonIds(ids: readonly string[]) {
      comparisonIds = ids;
      if (active || fading.size) syncFeatures();
    },
    set(feature: HexagonFeature | null) {
      if (feature?.properties.id === active?.feature.properties.id) return;
      const now = performance.now();
      if (active) {
        const id = active.feature.properties.id;
        if (reducedMotion.matches) {
          map.removeFeatureState({ source: sourceId, id });
        } else {
          fading.set(id, {
            feature: active.feature,
            since: now,
            glow: breathingGlow(now - active.since),
          });
        }
      }
      if (feature) fading.delete(feature.properties.id);
      active = feature ? { feature, since: now } : null;
      syncFeatures();
      showActive(now);
      schedule();
    },
    dispose() {
      stopAnimation();
      reducedMotion.removeEventListener("change", onMotionChange);
    },
  };
}
