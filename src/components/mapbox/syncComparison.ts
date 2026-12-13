// Контури і літери ділянок, доданих до порівняння
import mapboxgl from "mapbox-gl";
import { cellToBoundary, cellToLatLng } from "h3-js";
import {
  comparisonColors,
  comparisonLabels,
} from "../../lib/hexagonAssessment";
import { SELECTION_ZOOM } from "./lvivGrid";

export function comparisonLabelAppearance(zoom: number) {
  const scale = Math.min(1, 2 ** (zoom - SELECTION_ZOOM));
  const fade = Math.max(0, Math.min(1, (scale - 0.35) / 0.12));
  return {
    size: Math.max(12, 18 * scale),
    visibility: fade * fade * (3 - 2 * fade),
  };
}

export function mountComparison(map: mapboxgl.Map) {
  const sourceId = "h3-comparison";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const entries = new Map<string, ReturnType<typeof createEntry>>();
  let nextId = 0;
  let frame: number | undefined;
  let ids: readonly string[] = [];

  function createEntry(id: string, index: number) {
    const [lat, lng] = cellToLatLng(id);
    const element = document.createElement("span");
    element.className = "comparison-map-label";
    element.textContent = comparisonLabels[index];
    element.style.color = comparisonColors[index];
    element.style.opacity = "0";
    element.setAttribute("aria-hidden", "true");
    const marker = new mapboxgl.Marker({ element }).setLngLat([lng, lat]).addTo(map);
    return {
      marker,
      feature: {
        type: "Feature" as const,
        id: nextId++,
        properties: { color: comparisonColors[index] },
        geometry: { type: "Polygon" as const, coordinates: [cellToBoundary(id, true)] },
      },
      opacity: 0,
      from: 0,
      target: 0,
      since: 0,
    };
  }

  function resizeLabels() {
    const { size, visibility } = comparisonLabelAppearance(map.getZoom());
    for (const { marker } of entries.values()) {
      const element = marker.getElement();
      element.style.setProperty("--comparison-label-size", `${size}px`);
      element.style.setProperty("--comparison-label-visibility", String(visibility));
      element.hidden = visibility === 0;
    }
  }

  function syncFeatures() {
    map.getSource<mapboxgl.GeoJSONSource>(sourceId)?.setData({
      type: "FeatureCollection",
      features: [...entries.values()].map(({ feature }) => feature),
    });
  }

  function animate(now: number) {
    frame = undefined;
    let removed = false;
    let pending = false;
    for (const [key, entry] of entries) {
      const progress = reducedMotion.matches ? 1 : Math.max(0, Math.min(1, (now - entry.since) / 240));
      if (progress === 1 && entry.target === 0) {
        entry.marker.remove();
        map.removeFeatureState({ source: sourceId, id: entry.feature.id });
        entries.delete(key);
        removed = true;
        continue;
      }
      const opacity = entry.from + (entry.target - entry.from) * progress ** 2 * (3 - 2 * progress);
      if (opacity !== entry.opacity) {
        entry.opacity = opacity;
        entry.marker.getElement().style.opacity = String(opacity);
        map.setFeatureState({ source: sourceId, id: entry.feature.id }, { opacity });
      }
      pending ||= progress < 1;
    }
    if (removed) syncFeatures();
    if (pending) frame = requestAnimationFrame(animate);
  }

  function apply() {
    const now = performance.now();
    const selected = new Set<string>();
    let added = false;
    ids.forEach((id, index) => {
      const key = `${id}:${index}`;
      selected.add(key);
      if (entries.has(key)) return;
      entries.set(key, createEntry(id, index));
      added = true;
    });
    for (const [key, entry] of entries) {
      const target = selected.has(key) ? 1 : 0;
      if (entry.target === target) continue;
      entry.from = entry.opacity;
      entry.target = target;
      entry.since = now;
    }
    if (added) {
      syncFeatures();
      resizeLabels();
    }
    if (frame !== undefined) cancelAnimationFrame(frame);
    animate(now);
  }

  const onStyle = () => {
    if (!map.getSource(sourceId)) return;
    apply();
    for (const entry of entries.values()) {
      map.setFeatureState(
        { source: sourceId, id: entry.feature.id },
        { opacity: entry.opacity },
      );
    }
    syncFeatures();
  };

  map.on("zoom", resizeLabels);
  map.on("style.load", onStyle);
  return {
    set(next: readonly string[]) {
      ids = next;
      if (map.getSource(sourceId)) apply();
    },
    dispose() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      map.off("style.load", onStyle);
      map.off("zoom", resizeLabels);
      for (const { marker } of entries.values()) marker.remove();
      entries.clear();
    },
  };
}
