// Шари карти: оцінки, вибрана ділянка, маршрути, порівняння і зупинки
import type { RefObject } from "react";
import mapboxgl from "mapbox-gl";
import { comfortPalette } from "../../lib/palette";
import {
  emptyStopsGeoJSON,
  type HexStopProperties,
} from "../../lib/useStopsByHex";
import { hexScoreIndex, lvivHexes } from "./lvivGrid";
import { installHexSelectionLayers } from "./hexSelection";
import { installRatingsSkeleton, RATINGS_FILL_LAYER } from "./ratingsSkeleton";
import {
  pointCoordinates,
  stopNameTagNode,
  stopPinImage,
  type StopHit,
} from "./stopPopup";

interface CityLayersOptions {
  hexes: ReturnType<typeof lvivHexes>;
  hexScoresRef: RefObject<Map<string, number | undefined>>;
  stopsByIdRef: RefObject<Map<number, HexStopProperties>>;
  stopPopupRef: RefObject<mapboxgl.Popup | null>;
  stopNameTagRef: RefObject<mapboxgl.Popup | null>;
  canvas: HTMLCanvasElement;
  scheme: "light" | "dark";
}

const stopInteractionBound = new WeakSet<mapboxgl.Map>();

export function installCityLayers(
  map: mapboxgl.Map,
  options: CityLayersOptions,
) {
  const {
    hexes,
    hexScoresRef,
    stopsByIdRef,
    stopPopupRef,
    stopNameTagRef,
    canvas,
    scheme,
  } = options;
  const dark = scheme === "dark";
  hexScoresRef.current = hexScoreIndex(hexes);

  map.addSource("h3-hexes", {
    type: "geojson",
    data: hexes,
  });

  // Keep roads and labels above the assessment overlay, so the pastel
  // cells never wash out street names or the road network.
  const baseLayers = map.getStyle().layers;
  const roadAnchor =
    baseLayers.find(
      (layer) => layer.type === "line" && /road|bridge|tunnel/.test(layer.id),
    )?.id ?? baseLayers.find((layer) => layer.type === "symbol")?.id;
  for (const layer of baseLayers) {
    if (layer.type !== "symbol" || !layer.layout?.["text-field"]) continue;

    const isStreet = /road|street/.test(layer.id);
    map.setPaintProperty(layer.id, "text-color", dark ? "#f2f2f2" : isStreet ? "#37423C" : "#252E29");
    map.setPaintProperty(layer.id, "text-halo-color", dark ? "#0a0a0a" : "#FFFFFF");
    map.setPaintProperty(layer.id, "text-halo-width", isStreet ? 1.15 : 1.4);
    map.setPaintProperty(layer.id, "text-halo-blur", 0.25);
  }
  map.addLayer(
    {
      id: RATINGS_FILL_LAYER,
      type: "fill",
      source: "h3-hexes",
      paint: {
        "fill-color": [
          "case",
          ["has", "score"],
          [
            "interpolate",
            ["linear"],
            ["get", "score"],
            0,
            comfortPalette[0],
            25,
            comfortPalette[1],
            50,
            comfortPalette[2],
            75,
            comfortPalette[3],
            100,
            comfortPalette[4],
          ],
          dark ? "#6e6e73" : "#D1D1D6",
        ],
        //є score - опасіті 0.5, немає - 0.28
        "fill-opacity": ["case", ["has", "score"], dark ? 0.58 : 0.48, dark ? 0.3 : 0.14],
      },
    },
    roadAnchor,
  );

  installRatingsSkeleton(map, roadAnchor);

  map.addLayer(
    {
      id: "h3-hexes-line",
      type: "line",
      source: "h3-hexes",
      paint: {
        "line-color": dark ? "#c7c7cc" : "#8e9690",
        "line-width": dark ? 1 : 0.6,
        "line-opacity": dark ? 0.72 : 0.35,
      },
    },
    roadAnchor,
  );

  // Routes of the selected hexagon. The source starts empty and is filled
  // after the backend request finishes.
  map.addSource("routes", {
    type: "geojson",
    data: { type: "FeatureCollection", features: [] },
  });

  const routeColor = getComputedStyle(map.getContainer())
    .getPropertyValue("--okil-green").trim() || "#365744";

  // A softly blurred casing keeps routes legible over the score colors.
  map.addLayer({
    id: "routes-casing",
    type: "line",
    source: "routes",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": routeColor,
      "line-opacity": 0.24,
      "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2.8, 16, 6.5],
      "line-blur": ["interpolate", ["linear"], ["zoom"], 10, 1, 16, 2.2],
    },
  });

  map.addLayer({
    id: "routes-line",
    type: "line",
    source: "routes",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": routeColor,
      "line-opacity": 0.95,
      "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1.1, 16, 3],
    },
  });

  map.addSource("assessment-routes", {
    type: "geojson",
    data: { type: "FeatureCollection", features: [] },
  });

  map.addLayer({
    id: "assessment-routes-solid-casing",
    type: "line",
    source: "assessment-routes",
    filter: ["==", ["get", "line_style"], "solid"],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": dark ? "#0a0a0a" : "#FFFFFF",
      "line-opacity": dark ? 0.8 : 0.9,
      "line-width": ["interpolate", ["linear"], ["zoom"], 10, 4, 16, 9],
    },
  });

  map.addLayer({
    id: "assessment-routes-dashed-casing",
    type: "line",
    source: "assessment-routes",
    filter: ["==", ["get", "line_style"], "dashed"],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": dark ? "#0a0a0a" : "#FFFFFF",
      "line-opacity": dark ? 0.8 : 0.9,
      "line-width": ["interpolate", ["linear"], ["zoom"], 10, 4, 16, 9],
      "line-dasharray": [2, 1.5],
    },
  });

  map.addLayer({
    id: "assessment-routes-solid-line",
    type: "line",
    source: "assessment-routes",
    filter: ["==", ["get", "line_style"], "solid"],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": ["get", "color"],
      "line-opacity": 0.95,
      "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2, 16, 5],
    },
  });

  map.addLayer({
    id: "assessment-routes-dashed-line",
    type: "line",
    source: "assessment-routes",
    filter: ["==", ["get", "line_style"], "dashed"],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": ["get", "color"],
      "line-opacity": 0.95,
      "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2, 16, 5],
      "line-dasharray": [2, 1.5],
    },
  });

  // Selection stays legible even where transit lines cross its boundary.
  installHexSelectionLayers(map);

  map.addSource("h3-comparison", {
    type: "geojson",
    data: { type: "FeatureCollection", features: [] },
  });
  map.addLayer({
    id: "h3-comparison-glow",
    type: "line",
    source: "h3-comparison",
    layout: { "line-join": "miter" },
    paint: {
      "line-color": ["get", "color"],
      "line-width": 10,
      "line-blur": 4,
      "line-opacity": ["*", 0.42, ["coalesce", ["feature-state", "opacity"], 0]],
    },
  });
  map.addLayer({
    id: "h3-comparison-outline",
    type: "line",
    source: "h3-comparison",
    layout: { "line-join": "miter" },
    paint: {
      "line-color": ["get", "color"],
      "line-width": 4,
      "line-opacity": ["coalesce", ["feature-state", "opacity"], 0],
    },
  });

  // Stops inside the selected hexagon. The request also returns the rest of each route.
  map.addSource("stops", {
    type: "geojson",
    data: emptyStopsGeoJSON(),
  });

  map.addImage("stop-pin", stopPinImage(), { pixelRatio: 2 });

  map.addLayer({
    id: "stops-pin",
    type: "symbol",
    source: "stops",
    layout: {
      "icon-image": "stop-pin",
      "icon-anchor": "center",
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
      "icon-size": [
        "interpolate",
        ["exponential", 1.5],
        ["zoom"],
        10,
        0.16,
        12,
        0.24,
        13.5,
        0.4,
        16,
        0.68,
        18,
        0.9,
      ],
    },
  });

  if (stopInteractionBound.has(map)) return;
  stopInteractionBound.add(map);

  let hoveredStopId: number | null = null;
  const hideNameTag = () => {
    stopNameTagRef.current?.remove();
    stopNameTagRef.current = null;
    hoveredStopId = null;
  };

  map.on("mousemove", "stops-pin", (event) => {
    canvas.style.cursor = "pointer";
    if (stopPopupRef.current) return;
    const feature = event.features?.[0] as unknown as StopHit | undefined;
    const stopId = Number(feature?.properties?.id);
    const stop = stopsByIdRef.current.get(stopId);
    const coordinates = feature ? pointCoordinates(feature.geometry) : null;
    if (!feature || !stop || !coordinates || hoveredStopId === stopId) return;
    hideNameTag();
    hoveredStopId = stopId;
    const nameTag = new mapboxgl.Popup({
      className: "stop-nametag",
      closeButton: false,
      closeOnClick: false,
      anchor: "bottom",
      offset: [0, -14],
      maxWidth: "180px",
    })
      .setLngLat(coordinates)
      .setDOMContent(stopNameTagNode(stop.name))
      .addTo(map);
    stopNameTagRef.current = nameTag;
  });
  map.on("mouseleave", "stops-pin", () => {
    canvas.style.cursor = "default";
    hideNameTag();
  });
}
