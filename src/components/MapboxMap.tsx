import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { Hexagon } from "../lib/hexagonRating";
import { RouteStatus, type DestinationRouteStatus } from "./mapbox/RouteStatus";
import { mapboxToken, useMapboxMap } from "./mapbox/useMapboxMap";
import type { HexStopProperties } from "../lib/useStopsByHex";
import type { MobilityAnchorMarker } from "../lib/mobilityAnchors";
import type { HexagonRoutes } from "../lib/hexagonAssessment";

interface MapboxMapProps {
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
  routesEnabled?: boolean;
  assessmentRoutes: HexagonRoutes | null;
  destinationStatus?: DestinationRouteStatus;
  focusedRouteIndex?: number;
  onRouteFocusChange?: (index: number | null) => void;
  anchorPoints?: readonly MobilityAnchorMarker[];
  onAnchorPick?: ((location: { lat: number; lng: number }) => void) | null;
  // Returns true when the open priorities panel takes the stop, so the map
  // card stays closed and the route list replaces the sliders.
  onStopInPanel?: (stop: HexStopProperties) => boolean;
  onStopPanelDismiss?: () => void;
}

export function MapboxMap({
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
  routesEnabled = true,
  onStopInPanel,
  onStopPanelDismiss,
  assessmentRoutes,
  destinationStatus,
  focusedRouteIndex,
  onRouteFocusChange,
  anchorPoints,
  onAnchorPick,
}: MapboxMapProps) {
  const { t } = useTranslation();
  const map = useMapboxMap({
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
    onStopInPanel,
    onStopPanelDismiss,
    assessmentRoutes,
    focusedRouteIndex,
    onRouteFocusChange,
    anchorPoints,
    onAnchorPick,
  });
  const { containerRef } = map.refs;

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest<HTMLElement>(".mapboxgl-ctrl-attrib-button");
      if (!button || !root.contains(button)) return;
      const card = button.closest<HTMLElement>(".mapboxgl-ctrl-attrib");
      if (!card) return;

      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const zoom = root.querySelector<HTMLElement>(
        ".mapboxgl-ctrl-group:has(.mapboxgl-ctrl-zoom-in)",
      );
      const fromTop = zoom?.getBoundingClientRect().top;
      const togglingNow =
        !card.classList.contains("mapboxgl-compact-show") || card.dataset.closing === "commit";
      if (togglingNow && zoom && fromTop != null && !reduce) {
        requestAnimationFrame(() => {
          const dy = fromTop - zoom.getBoundingClientRect().top;
          if (Math.abs(dy) < 1) return;
          zoom.style.zIndex = "2";
          zoom.style.transition = "none";
          zoom.style.transform = `translateY(${dy}px)`;
          zoom.getBoundingClientRect();
          zoom.style.transition = "transform 160ms ease-out";
          zoom.style.transform = "translateY(0)";
          const done = (ev: TransitionEvent) => {
            if (ev.target !== zoom || ev.propertyName !== "transform") return;
            zoom.removeEventListener("transitionend", done);
            zoom.style.transition = "";
            zoom.style.transform = "";
            zoom.style.zIndex = "";
          };
          zoom.addEventListener("transitionend", done);
        });
      }

      if (reduce || !card.classList.contains("mapboxgl-compact-show") || card.dataset.closing === "commit") {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      if (card.dataset.closing === "true") return;

      card.dataset.closing = "true";
      const finish = () => {
        if (card.dataset.closing !== "true") return;
        card.dataset.closing = "commit";
        button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
        delete card.dataset.closing;
      };
      const onEnd = (ev: TransitionEvent) => {
        if (ev.target !== card || ev.propertyName !== "opacity") return;
        card.removeEventListener("transitionend", onEnd);
        finish();
      };
      card.addEventListener("transitionend", onEnd);
      window.setTimeout(() => {
        card.removeEventListener("transitionend", onEnd);
        finish();
      }, 180);
    };

    root.addEventListener("click", onClick, true);
    return () => root.removeEventListener("click", onClick, true);
  }, [containerRef]);

  if (!mapboxToken) {
    return (
      <div
        className="text-block map-message text-muted-ink flex h-full flex-col items-center justify-center gap-4 p-6 text-center"
        role="alert"
      >
        {t("map.unavailable")}
      </div>
    );
  }

  return (
    <div className="mapbox-frame h-full w-full [&_.mapboxgl-ctrl-bottom-left]:bottom-1.5 [&_.mapboxgl-ctrl-bottom-left]:left-3 [&_.mapboxgl-ctrl-bottom-right]:right-3 [&_.mapboxgl-ctrl-bottom-right]:bottom-3 max-lg:[&_.mapboxgl-ctrl-bottom-right]:right-2.5 max-lg:[&_.mapboxgl-ctrl-bottom-right]:bottom-2.5 [&_.mapboxgl-ctrl-group]:overflow-hidden [&_.mapboxgl-ctrl-group]:rounded-[14px]! [&_.mapboxgl-ctrl-group]:shadow-[0_2px_12px_#34463a14]! [&_.mapboxgl-ctrl-attrib]:max-w-[min(560px,calc(100vw-70px))] [&_.mapboxgl-ctrl-attrib]:rounded-tl-[14px]! [&_.mapboxgl-ctrl-attrib]:border [&_.mapboxgl-ctrl-attrib]:border-line [&_.mapboxgl-ctrl-attrib]:bg-[#fbfcfcef]! dark:[&_.mapboxgl-ctrl-attrib]:bg-[#111113ee]! [&_.mapboxgl-ctrl-attrib:not(.mapboxgl-compact)]:px-3! [&_.mapboxgl-ctrl-attrib:not(.mapboxgl-compact)]:py-1.25! [&_.mapboxgl-ctrl-attrib]:text-[10px]! [&_.mapboxgl-ctrl-attrib]:leading-4.25! [&_.mapboxgl-ctrl-attrib]:whitespace-normal [&_.mapboxgl-ctrl-attrib]:text-[#727c75]! dark:[&_.mapboxgl-ctrl-attrib]:text-[#a1a1aa]! [&_.mapboxgl-ctrl-attrib_a]:font-normal [&_.mapboxgl-ctrl-attrib_a]:text-[#59655d]! dark:[&_.mapboxgl-ctrl-attrib_a]:text-[#a1a1aa]! [&_.mapboxgl-ctrl-attrib_a:hover]:text-[#343638]! dark:[&_.mapboxgl-ctrl-attrib_a:hover]:text-[#d4d4d8]! [&_.mapboxgl-ctrl-attrib_a:hover]:underline">
      <div
        ref={containerRef}
        className="h-full w-full overflow-hidden rounded-2xl"
      />
      {map.linkedHexagonUnavailable && (
        <p className="text-block map-message" role="status">
          {t("map.outside")}
        </p>
      )}
      <RouteStatus
        destinationStatus={destinationStatus}
        routesEnabled={routesEnabled}
        selectedHexId={selectedHexId}
        routesCount={map.routesCount}
        routesFetching={map.routesFetching}
        routesError={map.routesError}
        stopsFetching={map.stopsFetching}
        stopsError={map.stopsError}
        onRetryRoutes={map.retryRoutes}
        onRetryStops={map.retryStops}
      />
    </div>
  );
}
