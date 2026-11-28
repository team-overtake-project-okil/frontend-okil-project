// Полотно Mapbox: камера Львова, оцінки ділянок, маршрути і порівняння
import { useCallback, useEffect, useMemo, useRef } from "react";
import mapboxgl from "mapbox-gl";
import i18n, { appLanguage } from "../../i18n";
import "mapbox-gl/dist/mapbox-gl.css";
import { cellToBoundary, cellToLatLng } from "h3-js";
import { coordsToH3 } from "../../lib/h3";
import { useRoutesByHex } from "../../lib/useRoutesByHex";
import {
  stopsInsideHex,
  useStopsByHex,
  type HexStopProperties,
} from "../../lib/useStopsByHex";
import type { Hexagon } from "../../lib/hexagonRating";
import { handleMapClick } from "./mapClick";
import { bindStopHover, installCityLayers } from "./mapLayers";
import { mapboxStyle, resolvedScheme, THEME_EVENT } from "../../lib/theme";
import { mountComparison } from "./syncComparison";
import { mountMobilityAnchors } from "./syncMobilityAnchors";
import { whenMapSourceReady } from "./whenMapSourceReady";
import {
  cityBounds,
  GRID_BEARING,
  hexScoreIndex,
  LVIV_LAT,
  LVIV_LNG,
  lvivHexes,
  SELECTION_ZOOM,
} from "./lvivGrid";
import type { MobilityAnchorMarker } from "../../lib/mobilityAnchors";
import type { HexagonRoutes } from "../../lib/hexagonAssessment";
import { isInLviv } from "../../services/lvivBoundary";

export const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN;

const overviewPadding = { top: 76, bottom: 44, left: 40, right: 40 };

interface UseMapboxMapArgs {
  hexagons: Hexagon[];
  comparisonIds: readonly string[];
  searchedLocation?: { lat: number; lng: number } | null;
  selectedHexId: string | null;
  onHexSelect?: (
    hexId: string | null,
    highlight?: () => void,
  ) => boolean | void;
  clearSelectionKey?: number;
  routesEnabled: boolean;
  assessmentRoutes: HexagonRoutes | null;
  anchorPoints?: readonly MobilityAnchorMarker[];
  onAnchorPick?: ((location: { lat: number; lng: number }) => void) | null;
  onStopInPanel?: (stop: HexStopProperties) => boolean;
  onStopPanelDismiss?: () => void;
}

export function useMapboxMap({
  hexagons,
  comparisonIds,
  searchedLocation,
  selectedHexId,
  onHexSelect,
  clearSelectionKey,
  routesEnabled,
  assessmentRoutes,
  anchorPoints,
  onAnchorPick,
  onStopInPanel,
  onStopPanelDismiss,
}: UseMapboxMapArgs) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const onHexSelectRef = useRef(onHexSelect);
  const anchorPickRef = useRef(onAnchorPick);
  useEffect(() => {
    anchorPickRef.current = onAnchorPick;
  }, [onAnchorPick]);
  const onStopInPanelRef = useRef(onStopInPanel);
  const onStopPanelDismissRef = useRef(onStopPanelDismiss);
  const hexScoresRef = useRef(new Map<string, number | undefined>());
  const selectedHexIdRef = useRef(selectedHexId);
  useEffect(() => {
    selectedHexIdRef.current = selectedHexId;
  }, [selectedHexId]);
  const hexesRef = useRef<ReturnType<typeof lvivHexes> | null>(null);

  // Fetch routes only when enabled and a hexagon is selected.
  const routesQuery = useRoutesByHex(routesEnabled ? selectedHexId : null);
  const routes = routesQuery.data;
  const stopsQuery = useStopsByHex(routesEnabled ? selectedHexId : null);
  const stops = useMemo(
    () => stopsInsideHex(stopsQuery.data),
    [stopsQuery.data],
  );
  const stopsByIdRef = useRef(new Map<number, HexStopProperties>());
  const stopPopupRef = useRef<mapboxgl.Popup | null>(null);
  const stopNameTagRef = useRef<mapboxgl.Popup | null>(null);

  // Keep the latest callback without recreating the Mapbox map.
  // The workspace owns the selected hexagon and passes it back for routes.
  useEffect(() => {
    onHexSelectRef.current = onHexSelect;
  }, [onHexSelect]);

  useEffect(() => {
    onStopInPanelRef.current = onStopInPanel;
    onStopPanelDismissRef.current = onStopPanelDismiss;
  }, [onStopInPanel, onStopPanelDismiss]);

  // Use the same selection and camera behavior for addresses and map clicks.
  const selectHex = useCallback((lat: number, lng: number) => {
    const map = mapRef.current;
    if (!map) return;

    const source = map.getSource("h3-selected") as
      mapboxgl.GeoJSONSource | undefined;
    if (!source) return;

    const hexId = coordsToH3(lat, lng);
    // Only cells present in the city layer can be selected.
    if (!hexScoresRef.current.has(hexId)) return;
    const highlight = () => {
      const [centerLat, centerLng] = cellToLatLng(hexId);
      const score = hexScoresRef.current.get(hexId);

      source.setData({
        type: "Feature",
        properties: { id: hexId, ...(score !== undefined ? { score } : {}) },
        geometry: {
          type: "Polygon",
          coordinates: [cellToBoundary(hexId, true)],
        },
      });

      map.flyTo({
        center: [centerLng, centerLat],
        zoom: SELECTION_ZOOM,
        bearing: GRID_BEARING,
        padding: { top: 0, bottom: 0, left: 0, right: 0 },
      });
    };
    if (onHexSelectRef.current?.(hexId, highlight) !== false) highlight();
  }, []);

  useEffect(() => {
    if (!containerRef.current || !mapboxToken || mapRef.current) return;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      accessToken: mapboxToken,
      style: mapboxStyle(resolvedScheme()),
      language: appLanguage(),
      customAttribution: [
        '<a href="https://api.visicom.ua/" target="_blank" rel="noopener noreferrer">© Visicom</a>',
        'Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Geoapify</a>',
      ],
      projection: "mercator",
      center: [LVIV_LNG, LVIV_LAT],
      zoom: 12,
      minZoom: 7,
      bearing: GRID_BEARING,
      // Preserve the small grid rotation when zoom gestures finish.
      bearingSnap: 0,
      pitch: 0,
      maxPitch: 0,
      dragRotate: false,
      touchPitch: false,
    });

    mapRef.current = map;
    const limitOverview = () => {
      const camera = map.cameraForBounds(cityBounds, {
        padding: overviewPadding,
        bearing: GRID_BEARING,
      });
      if (camera?.zoom !== undefined) map.setMinZoom(camera.zoom);
    };
    const resize = new ResizeObserver(() => {
      map.resize();
      limitOverview();
    });
    resize.observe(containerRef.current);

    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();

    const canvas = map.getCanvas();
    canvas.style.cursor = "default";

    const onMouseDown = () => {
      canvas.style.cursor = "move";
    };
    const onMouseUp = () => {
      canvas.style.cursor = "default";
    };

    map.on("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);

    map.addControl(
      new mapboxgl.NavigationControl({ showCompass: false }),
      "bottom-right",
    );

    map.on("click", (event) => {
      if (anchorPickRef.current) {
        const { lat, lng } = event.lngLat;
        if (isInLviv(lng, lat)) anchorPickRef.current({ lat, lng });
        return;
      }
      handleMapClick(map, event, {
        stopsByIdRef,
        stopPopupRef,
        stopNameTagRef,
        onStopInPanelRef,
        onStopPanelDismissRef,
        selectHex,
      });
    });

    const applyMapLanguage = () => {
      map.setLanguage(appLanguage());
    };
    i18n.on("languageChanged", applyMapLanguage);
    bindStopHover(map, {
      stopsByIdRef,
      stopPopupRef,
      stopNameTagRef,
      canvas,
    });

    const schemeRef = { current: resolvedScheme() };
    let fitted = false;
    const install = () => {
      // style.load fires before tiles finish, so isStyleLoaded() is still false here.
      if (map.getSource("h3-hexes")) return;
      const refit = !fitted;
      fitted = true;
      installCityLayers(map, {
        hexes: hexesRef.current ?? lvivHexes([]),
        padding: overviewPadding,
        limitOverview,
        hexScoresRef,
        scheme: schemeRef.current,
        refit,
      });
    };
    const onStyle = () => {
      install();
      applyMapLanguage();
    };
    map.on("style.load", onStyle);
    if (map.isStyleLoaded()) onStyle();

    const onTheme = () => {
      const next = resolvedScheme();
      if (next === schemeRef.current) return;
      schemeRef.current = next;
      map.setStyle(mapboxStyle(next));
    };
    window.addEventListener(THEME_EVENT, onTheme);

    return () => {
      i18n.off("languageChanged", applyMapLanguage);
      window.removeEventListener(THEME_EVENT, onTheme);
      window.removeEventListener("mouseup", onMouseUp);
      resize.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [selectHex]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    return mountComparison(map, comparisonIds);
  }, [comparisonIds]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    return mountMobilityAnchors(map, anchorPoints ?? []);
  }, [anchorPoints]);

  // Push the routes of the selected hexagon into the map (empty when nothing is selected).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const data = (routesEnabled ? routes : undefined) ?? {
      type: "FeatureCollection" as const,
      features: [],
    };
    return whenMapSourceReady(map, "routes", () => {
      const source = map.getSource("routes") as
        mapboxgl.GeoJSONSource | undefined;
      source?.setData(data);
    });
  }, [routes, routesEnabled]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const data = assessmentRoutes ?? {
      type: "FeatureCollection" as const,
      features: [],
    };
    return whenMapSourceReady(map, "assessment-routes", () => {
      const source = map.getSource("assessment-routes") as
        mapboxgl.GeoJSONSource | undefined;
      source?.setData(data);
    });
  }, [assessmentRoutes]);

  useEffect(() => {
    const next = new Map<number, HexStopProperties>();
    for (const feature of stops.features) {
      next.set(feature.properties.id, feature.properties);
    }
    stopsByIdRef.current = next;
  }, [stops]);

  useEffect(() => {
    stopPopupRef.current?.remove();
    stopPopupRef.current = null;
    stopNameTagRef.current?.remove();
    stopNameTagRef.current = null;
    onStopPanelDismissRef.current?.();
  }, [selectedHexId, routesEnabled]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    return whenMapSourceReady(map, "stops", () => {
      const source = map.getSource("stops") as
        mapboxgl.GeoJSONSource | undefined;
      source?.setData(stops);
    });
  }, [stops]);

  useEffect(() => {
    const hexes = lvivHexes(hexagons);
    hexesRef.current = hexes;
    const map = mapRef.current;
    if (!map) return;

    const source = map.getSource("h3-hexes") as
      mapboxgl.GeoJSONSource | undefined;
    if (source) {
      source.setData(hexes);
      hexScoresRef.current = hexScoreIndex(hexes);
    }
  }, [hexagons]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const applySelection = () => {
      if (!map.getSource("h3-selected")) return;
      if (searchedLocation) {
        selectHex(searchedLocation.lat, searchedLocation.lng);
        return;
      }
      const source = map.getSource("h3-selected") as mapboxgl.GeoJSONSource;
      source.setData({ type: "FeatureCollection", features: [] });
      // Stop an unfinished selection flight without moving the camera.
      map.stop();
      onHexSelectRef.current?.(null);
    };
    const restoreAfterStyle = () => {
      if (!map.getSource("h3-selected")) return;
      if (searchedLocation) {
        selectHex(searchedLocation.lat, searchedLocation.lng);
        return;
      }
      const hexId = selectedHexIdRef.current;
      if (!hexId) return;
      const source = map.getSource("h3-selected") as mapboxgl.GeoJSONSource;
      const score = hexScoresRef.current.get(hexId);
      source.setData({
        type: "Feature",
        properties: { id: hexId, ...(score !== undefined ? { score } : {}) },
        geometry: {
          type: "Polygon",
          coordinates: [cellToBoundary(hexId, true)],
        },
      });
    };

    applySelection();
    map.on("style.load", restoreAfterStyle);
    return () => {
      map.off("style.load", restoreAfterStyle);
    };
  }, [searchedLocation, selectHex, clearSelectionKey]);

  return {
    refs: { containerRef },
    routesCount: routes?.features.length ?? 0,
    routesFetching: routesQuery.isFetching,
    routesError: routesQuery.isError,
    stopsFetching: stopsQuery.isFetching,
    stopsError: stopsQuery.isError,
    retryRoutes: () => routesQuery.refetch(),
    retryStops: () => stopsQuery.refetch(),
  };
}
