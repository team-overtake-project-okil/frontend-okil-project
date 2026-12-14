// Полотно Mapbox: камера Львова, оцінки ділянок, маршрути і порівняння
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import i18n from "../../i18n";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { cellToBoundary, cellToLatLng, isValidCell } from "h3-js";
import { coordsToH3 } from "../../lib/h3";
import { useRoutesByHex } from "../../lib/useRoutesByHex";
import {
  stopsInsideHex,
  useStopsByHex,
  type HexStopProperties,
} from "../../lib/useStopsByHex";
import type { Hexagon } from "../../lib/hexagonRating";
import { cityMovementBounds } from "./cityCamera";
import { handleMapClick } from "./mapClick";
import { createHexSelection } from "./hexSelection";
import { installCityLayers } from "./mapLayers";
import { comparisonLabelAppearance, mountComparison } from "./syncComparison";
import { clipRoutesAroundOrigin } from "./clipRoutesAroundOrigin";
import { createRatingsSkeleton } from "./ratingsSkeleton";
import { mountMobilityAnchors } from "./syncMobilityAnchors";
import { mountRouteBoardingPins } from "./routeBoardingPins";
import { revealRoutes } from "./revealRoutes";
import { whenMapSourceReady } from "./whenMapSourceReady";
import {
  cityBounds,
  GRID_BEARING,
  hexScoreIndex,
  isLvivHexagon,
  LVIV_LAT,
  LVIV_LNG,
  lvivHexes,
  SELECTION_ZOOM,
} from "./lvivGrid";
import type { MobilityAnchorMarker } from "../../lib/mobilityAnchors";
import type { HexagonRoutes } from "../../lib/hexagonAssessment";
import { isInLviv } from "../../services/lvivBoundary";
import { mapboxStyle, resolvedScheme, THEME_EVENT } from "../../lib/theme";

export const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN;

const overviewPadding = { top: 76, bottom: 44, left: 40, right: 40 };

const routeLayers = [["routes-casing", 0.24], ["routes-line", 0.95]] as const;
const assessmentRouteLayers = [
  ["assessment-routes-solid-casing", 0.9],
  ["assessment-routes-dashed-casing", 0.9],
  ["assessment-routes-solid-line", 0.95],
  ["assessment-routes-dashed-line", 0.95],
] as const;

function replaceRouteDrawing(
  map: mapboxgl.Map,
  layers: readonly (readonly [string, number])[],
  hasVisibleRoutes: boolean,
  draw: () => void,
) {
  const setOpacity = (visible: boolean, duration: number) => {
    for (const [layer, opacity] of layers) {
      map.setPaintProperty(layer, "line-opacity-transition", { duration, delay: 0 });
      map.setPaintProperty(layer, "line-opacity", visible ? opacity : 0);
    }
  };
  if (!hasVisibleRoutes || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    draw();
    setOpacity(true, 0);
    return;
  }
  setOpacity(false, 180);
  const timer = window.setTimeout(() => {
    draw();
    setOpacity(true, 140);
  }, 200);
  return () => window.clearTimeout(timer);
}
const overviewZoomMargin = 0.12;

interface UseMapboxMapArgs {
  hexagonFocus?: { id: string } | null;
  hexagons: Hexagon[];
  ratingsLoading: boolean;
  ratingsFailed: boolean;
  comparisonIds: readonly string[];
  comparisonRouteOriginId?: string | null;
  onAddToComparison?: () => void;
  comparisonActionLabel?: string;
  heroMapArrival?: Promise<void> | null;
  searchedLocation?: { lat: number; lng: number } | null;
  selectedHexId: string | null;
  onHexSelect?: (hexId: string | null) => void;
  clearSelectionKey?: number;
  routesEnabled: boolean;
  assessmentRoutes: HexagonRoutes | null;
  focusedRouteIndex?: number;
  onRouteFocusChange?: (index: number | null) => void;
  anchorPoints?: readonly MobilityAnchorMarker[];
  onAnchorPick?: ((location: { lat: number; lng: number }) => void) | null;
  onStopInPanel?: (stop: HexStopProperties) => boolean;
  onStopPanelDismiss?: () => void;
}

export function useMapboxMap({
  hexagonFocus,
  hexagons,
  ratingsLoading,
  ratingsFailed,
  comparisonIds,
  comparisonRouteOriginId,
  onAddToComparison,
  comparisonActionLabel,
  searchedLocation,
  heroMapArrival,
  selectedHexId,
  onHexSelect,
  clearSelectionKey,
  routesEnabled,
  assessmentRoutes,
  focusedRouteIndex,
  onRouteFocusChange,
  anchorPoints,
  onAnchorPick,
  onStopInPanel,
  onStopPanelDismiss,
}: UseMapboxMapArgs) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isLinkedHexagonOutsideMap = Boolean(hexagonFocus && !isLvivHexagon(hexagonFocus.id));
  const cityOverviewRef = useRef<mapboxgl.CameraOptions | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [uiLanguage, setUiLanguage] = useState(i18n.language);
  useEffect(() => {
    const sync = (language: string) => setUiLanguage(language);
    i18n.on("languageChanged", sync);
    return () => {
      i18n.off("languageChanged", sync);
    };
  }, []);
  const comparisonOverlayRef = useRef<ReturnType<typeof mountComparison> | null>(null);
  const hasVisibleRoutes = useRef(false);
  const hasVisibleAssessmentRoutes = useRef(false);
  const ratingsSkeletonRef = useRef<ReturnType<typeof createRatingsSkeleton> | null>(null);
  const hexSelectionRef = useRef<ReturnType<typeof createHexSelection> | null>(
    null,
  );
  const selectedFeatureRef = useRef<{
    type: "Feature";
    properties: { id: string };
    geometry: { type: "Polygon"; coordinates: [number, number][][] };
  } | null>(null);
  const onHexSelectRef = useRef(onHexSelect);
  const routeFocusRef = useRef(onRouteFocusChange);
  useEffect(() => {
    routeFocusRef.current = onRouteFocusChange;
  }, [onRouteFocusChange]);
  const anchorPickRef = useRef(onAnchorPick);
  useEffect(() => {
    anchorPickRef.current = onAnchorPick;
  }, [onAnchorPick]);
  const onStopInPanelRef = useRef(onStopInPanel);
  const onStopPanelDismissRef = useRef(onStopPanelDismiss);
  const hexScoresRef = useRef(new Map<string, number | undefined>());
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

  // Use the same selection and camera behavior for links, addresses and map clicks.
  const selectHexId = useCallback((hexId: string) => {
    const map = mapRef.current;
    const selection = hexSelectionRef.current;
    if (!map || !selection || !hexScoresRef.current.has(hexId)) return;
    const [centerLat, centerLng] = cellToLatLng(hexId);

    const feature = {
      type: "Feature" as const,
      properties: { id: hexId },
      geometry: {
        type: "Polygon" as const,
        coordinates: [cellToBoundary(hexId, true)],
      },
    };
    selectedFeatureRef.current = feature;
    selection.set(feature);

    map.flyTo({
      center: [centerLng, centerLat],
      zoom: SELECTION_ZOOM,
      bearing: GRID_BEARING,
      padding: { top: 0, bottom: 0, left: 0, right: 0 },
    });
    onHexSelectRef.current?.(hexId);
  }, []);

  const selectHex = useCallback((lat: number, lng: number) => {
    selectHexId(coordsToH3(lat, lng));
  }, [selectHexId]);

  useEffect(() => {
    if (!containerRef.current || !mapboxToken || mapRef.current) return;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      accessToken: mapboxToken,
      style: mapboxStyle(resolvedScheme()),
      language: i18n.language.startsWith("en") ? "en" : "uk",
      locale: {
        "Map.Title": i18n.t("nav.map"),
        "NavigationControl.ZoomIn": i18n.t("map.zoomIn"),
        "NavigationControl.ZoomOut": i18n.t("map.zoomOut"),
        "AttributionControl.ToggleAttribution": i18n.t("map.attribution"),
        "LogoControl.Title": i18n.t("map.mapboxHome"),
      },
      customAttribution: [
        '<a href="https://api.visicom.ua/" target="_blank" rel="noopener noreferrer">© Visicom</a>',
        `<span class="okil-map-credit">${i18n.t("map.basedOn")}</span> <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Geoapify</a>`,
      ],
      projection: "mercator",
      center: [LVIV_LNG, LVIV_LAT],
      zoom: 12,
      minZoom: 7,
      trackResize: false,
      bearing: GRID_BEARING,
      // Preserve the small grid rotation when zoom gestures finish.
      bearingSnap: 0,
      pitch: 0,
      maxPitch: 0,
      dragRotate: false,
      touchPitch: false,
    });

    mapRef.current = map;
    let overviewZoom: number | undefined;
    const resize = new ResizeObserver(updateCityOverview);
    function updateCityOverview() {
      const atOverview = overviewZoom === undefined || map.getZoom() <= overviewZoom + 0.02;
      map.resize();
      const { clientWidth, clientHeight } = map.getContainer();
      if (!clientWidth || !clientHeight) return;

      const camera = map.cameraForBounds(cityBounds, {
        padding: overviewPadding,
        bearing: GRID_BEARING,
      });
      if (!camera?.center || camera.zoom === undefined) return;

      const overview = {
        center: camera.center,
        zoom: camera.zoom - overviewZoomMargin,
        bearing: GRID_BEARING,
      };
      map.setMaxBounds(cityMovementBounds(overview, clientWidth, clientHeight));
      map.setMinZoom(overview.zoom);
      overviewZoom = overview.zoom;
      cityOverviewRef.current = overview;
      if (atOverview) map.jumpTo(overview);
    }
    updateCityOverview();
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

    const localizeChrome = () => {
      const root = map.getContainer();
      const improve = i18n.t("map.improveMap");
      const link = root.querySelector(".mapbox-improve-map");
      if (link && link.textContent !== improve) link.textContent = improve;
      const credit = root.querySelector(".okil-map-credit");
      if (credit) credit.textContent = i18n.t("map.basedOn");
      root.querySelector(".mapboxgl-ctrl-zoom-in")?.setAttribute("aria-label", i18n.t("map.zoomIn"));
      root.querySelector(".mapboxgl-ctrl-zoom-out")?.setAttribute("aria-label", i18n.t("map.zoomOut"));
      root.querySelector(".mapboxgl-ctrl-attrib-button")?.setAttribute("aria-label", i18n.t("map.attribution"));
      root.querySelector(".mapboxgl-ctrl-logo")?.setAttribute("aria-label", i18n.t("map.mapboxHome"));
      map.setLanguage(i18n.language.startsWith("en") ? "en" : "uk");
    };
    const localizeAttribution = () => {
      const link = map.getContainer().querySelector(".mapbox-improve-map");
      const improve = i18n.t("map.improveMap");
      if (link && link.textContent !== improve) link.textContent = improve;
    };
    map.on("idle", localizeAttribution);
    i18n.on("languageChanged", localizeChrome);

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

    const install = () => {
      if (map.getSource("h3-hexes")) return;
      installCityLayers(map, {
        hexes: hexesRef.current ?? lvivHexes([]),
        hexScoresRef,
        stopsByIdRef,
        stopPopupRef,
        stopNameTagRef,
        canvas,
        scheme: resolvedScheme(),
      });
      hexSelectionRef.current?.dispose();
      hexSelectionRef.current = createHexSelection(map);
      if (selectedFeatureRef.current) {
        hexSelectionRef.current.set(selectedFeatureRef.current);
      }
      ratingsSkeletonRef.current?.dispose();
      ratingsSkeletonRef.current = createRatingsSkeleton(map, resolvedScheme());
    };
    map.on("style.load", install);
    if (map.isStyleLoaded()) install();
    const comparisonOverlay = mountComparison(map);
    comparisonOverlayRef.current = comparisonOverlay;

    let scheme = resolvedScheme();
    const onTheme = () => {
      const next = resolvedScheme();
      if (next === scheme) return;
      scheme = next;
      map.setStyle(mapboxStyle(next));
    };
    window.addEventListener(THEME_EVENT, onTheme);

    return () => {
      window.removeEventListener(THEME_EVENT, onTheme);
      window.removeEventListener("mouseup", onMouseUp);
      map.off("idle", localizeAttribution);
      i18n.off("languageChanged", localizeChrome);
      resize.disconnect();
      ratingsSkeletonRef.current?.dispose();
      ratingsSkeletonRef.current = null;
      hexSelectionRef.current?.dispose();
      hexSelectionRef.current = null;
      comparisonOverlay.dispose();
      comparisonOverlayRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [selectHex]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    comparisonOverlayRef.current?.set(comparisonIds);
    const clearReady = whenMapSourceReady(map, "h3-selected", () => {
      hexSelectionRef.current?.setComparisonIds(comparisonIds);
    });
    return clearReady;
  }, [comparisonIds, selectHex]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onAddToComparison || onAnchorPick ||
        !selectedHexId || !isValidCell(selectedHexId)) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "map-comparison-add";
    button.setAttribute("aria-label", comparisonActionLabel ?? i18n.t("map.addToComparison"));
    button.textContent = comparisonActionLabel ?? i18n.t("map.addShort");
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      onAddToComparison();
    });

    const [lat, lng] = cellToLatLng(selectedHexId);
    const boundary = cellToBoundary(selectedHexId, true);
    const marker = new mapboxgl.Marker({ element: button, anchor: "bottom" })
      .setLngLat([lng, lat])
      .addTo(map);
    const placeAboveHexagon = () => {
      const center = map.project([lng, lat]);
      const top = Math.min(
        ...boundary.map(([lng, lat]) => map.project([lng, lat]).y),
      );
      marker.setOffset([0, top - center.y - 8]);
    };
    placeAboveHexagon();
    map.on("move", placeAboveHexagon);
    map.on("resize", placeAboveHexagon);
    return () => {
      map.off("move", placeAboveHexagon);
      map.off("resize", placeAboveHexagon);
      marker.remove();
    };
  }, [selectedHexId, onAddToComparison, comparisonActionLabel, onAnchorPick, uiLanguage]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    return mountMobilityAnchors(map, anchorPoints ?? [], focusedRouteIndex, (index) => routeFocusRef.current?.(index));
  }, [anchorPoints, focusedRouteIndex, uiLanguage]);

  // Push the routes of the selected hexagon into the map (empty when nothing is selected).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    let cancelReveal: (() => void) | undefined;
    let cancelReplacement: (() => void) | undefined;
    const cancelReady = whenMapSourceReady(map, "routes", () => {
      const source = map.getSource<mapboxgl.GeoJSONSource>("routes");
      if (!source) return;

      cancelReplacement = replaceRouteDrawing(map, routeLayers, hasVisibleRoutes.current, () => {
        if (routesEnabled && selectedHexId && routes) {
          cancelReveal = revealRoutes({
            setData: (data) => {
              hasVisibleRoutes.current = data.features.length > 0;
              source.setData(data);
            },
          }, routes, cellToLatLng(selectedHexId));
        } else {
          hasVisibleRoutes.current = false;
          source.setData({ type: "FeatureCollection", features: [] });
        }
      });
    });
    return () => {
      cancelReady?.();
      cancelReplacement?.();
      cancelReveal?.();
    };
  }, [routes, routesEnabled, selectedHexId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const data = assessmentRoutes ?? {
      type: "FeatureCollection" as const,
      features: [],
    };
    let frame: number | undefined;
    let cancelReveal: (() => void) | undefined;
    let cancelReplacement: (() => void) | undefined;
    let drawing = false;
    let visibleRoutes = data;
    const updateRoutes = () => {
      const source = map.getSource<mapboxgl.GeoJSONSource>("assessment-routes");
      if (!source) return;
      hasVisibleAssessmentRoutes.current = visibleRoutes.features.length > 0;

      const { size, visibility } = comparisonLabelAppearance(map.getZoom());
      const radius = comparisonRouteOriginId ? (size * 17 * visibility) / 18 : 0;
      source.setData(
        comparisonRouteOriginId && radius > 0
          ? clipRoutesAroundOrigin(map, visibleRoutes, comparisonRouteOriginId, radius)
          : visibleRoutes,
      );
    };
    const scheduleRouteUpdate = () => {
      if (!drawing || frame !== undefined) return;
      frame = requestAnimationFrame(() => {
        frame = undefined;
        updateRoutes();
      });
    };
    const cancel = whenMapSourceReady(map, "assessment-routes", () => {
      cancelReplacement = replaceRouteDrawing(map, assessmentRouteLayers, hasVisibleAssessmentRoutes.current, () => {
        drawing = true;
        const origin = comparisonRouteOriginId ?? selectedHexId;
        if (!origin || !isValidCell(origin)) {
          updateRoutes();
          return;
        }
        cancelReveal = revealRoutes({
          setData: (routes) => {
            visibleRoutes = routes;
            updateRoutes();
          },
        }, data, cellToLatLng(origin));
      });
    });

    if (comparisonRouteOriginId) map.on("zoom", scheduleRouteUpdate);
    return () => {
      cancel?.();
      cancelReplacement?.();
      cancelReveal?.();
      if (frame !== undefined) cancelAnimationFrame(frame);
      if (comparisonRouteOriginId) map.off("zoom", scheduleRouteUpdate);
    };
  }, [assessmentRoutes, comparisonRouteOriginId, selectedHexId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || focusedRouteIndex === undefined || !assessmentRoutes?.features.length) return;

    const bounds = new mapboxgl.LngLatBounds();
    for (const { geometry } of assessmentRoutes.features) {
      for (const coordinates of geometry.coordinates) bounds.extend(coordinates);
    }
    if (bounds.isEmpty()) return;

    const container = map.getContainer();
    const { clientWidth, clientHeight } = container;
    const margin = Math.min(96, Math.floor(Math.min(clientWidth, clientHeight) * 0.18));
    const priorities = container.closest(".map-workspace")?.querySelector("#weights-panel");
    const panelBounds = priorities?.getBoundingClientRect();
    const mapBounds = container.getBoundingClientRect();
    const panelInset = panelBounds && panelBounds.width < clientWidth / 3 &&
      panelBounds.left < mapBounds.left + margin
      ? Math.max(0, panelBounds.right - mapBounds.left)
      : 0;
    map.fitBounds(bounds, {
      pitch: map.getPitch(),
      bearing: map.getBearing(),
      padding: { top: margin, right: margin, bottom: margin, left: margin + panelInset },
      maxZoom: map.getZoom(),
      retainPadding: false,
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 650,
    });
  }, [assessmentRoutes, focusedRouteIndex]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !assessmentRoutes?.features.length) return;
    return mountRouteBoardingPins(map, assessmentRoutes, (index) => routeFocusRef.current?.(index));
  }, [assessmentRoutes, uiLanguage]);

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
    return whenMapSourceReady(map, "h3-hexes", () => {
      ratingsSkeletonRef.current?.setStatus(ratingsLoading, ratingsFailed);
    });
  }, [ratingsLoading, ratingsFailed]);

  useEffect(() => {
    if (selectedHexId === null) {
      selectedFeatureRef.current = null;
      hexSelectionRef.current?.set(null);
    }
  }, [selectedHexId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    let cancelled = false;
    const flyToAddress = () => {
      if (!cancelled && searchedLocation) {
        selectHex(searchedLocation.lat, searchedLocation.lng);
      }
    };
    const applySelection = () => {
      if (searchedLocation) {
        if (heroMapArrival) void heroMapArrival.then(flyToAddress);
        else flyToAddress();
      } else {
        selectedFeatureRef.current = null;
        hexSelectionRef.current?.set(null);
        // Stop an unfinished selection flight without moving the camera.
        map.stop();
        onHexSelectRef.current?.(null);
      }
    };

    if (searchedLocation && heroMapArrival && cityOverviewRef.current) {
      map.jumpTo(cityOverviewRef.current);
    }
    if (hexSelectionRef.current) applySelection();
    else map.once("load", applySelection);

    return () => {
      cancelled = true;
      map.off("load", applySelection);
    };
  }, [searchedLocation, heroMapArrival, selectHex, clearSelectionKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !hexagonFocus || isLinkedHexagonOutsideMap) return;

    const openLinkedHexagon = () => selectHexId(hexagonFocus.id);
    if (hexSelectionRef.current) openLinkedHexagon();
    else map.once("load", openLinkedHexagon);
    return () => {
      map.off("load", openLinkedHexagon);
    };
  }, [hexagonFocus, isLinkedHexagonOutsideMap, selectHexId]);

  return {
    refs: { containerRef },
    linkedHexagonUnavailable: isLinkedHexagonOutsideMap,
    routesCount: routes?.features.length ?? 0,
    routesFetching: routesQuery.isFetching,
    routesError: routesQuery.isError,
    stopsFetching: stopsQuery.isFetching,
    stopsError: stopsQuery.isError,
    retryRoutes: () => routesQuery.refetch(),
    retryStops: () => stopsQuery.refetch(),
  };
}
