import type { Hexagon } from "../lib/hexagonRating";
import { RouteStatus, type DestinationRouteStatus } from "./mapbox/RouteStatus";
import { mapboxToken, useMapboxMap } from "./mapbox/useMapboxMap";
import type { HexStopProperties } from "../lib/useStopsByHex";
import type { MobilityAnchorMarker } from "../lib/mobilityAnchors";
import type { HexagonRoutes } from "../lib/hexagonAssessment";

interface MapboxMapProps {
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
  const map = useMapboxMap({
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

  if (!mapboxToken) {
    return (
      <div
        className="text-block map-message text-muted-ink flex h-full flex-col items-center justify-center gap-4 p-6 text-center"
        role="alert"
      >
        Карта тимчасово недоступна: не налаштовано доступ до картографічного
        сервісу.
      </div>
    );
  }

  return (
    <div className="mapbox-frame h-full w-full [&_.mapboxgl-ctrl-bottom-left]:bottom-1.5 [&_.mapboxgl-ctrl-bottom-left]:left-3 [&_.mapboxgl-ctrl-bottom-right]:right-3 [&_.mapboxgl-ctrl-bottom-right]:bottom-3 max-[700px]:[&_.mapboxgl-ctrl-bottom-right]:right-2.5 max-[700px]:[&_.mapboxgl-ctrl-bottom-right]:bottom-2.5 [&_.mapboxgl-ctrl-group]:overflow-hidden [&_.mapboxgl-ctrl-group]:rounded-[14px]! [&_.mapboxgl-ctrl-group]:shadow-[0_2px_12px_#34463a14]! [&_.mapboxgl-ctrl-attrib]:max-w-[min(560px,calc(100vw-70px))] [&_.mapboxgl-ctrl-attrib]:rounded-tl-[14px]! [&_.mapboxgl-ctrl-attrib]:border [&_.mapboxgl-ctrl-attrib]:border-line [&_.mapboxgl-ctrl-attrib]:bg-[#fbfcfcef]! [&_.mapboxgl-ctrl-attrib]:px-3! [&_.mapboxgl-ctrl-attrib]:py-1.25! [&_.mapboxgl-ctrl-attrib]:text-[10px]! [&_.mapboxgl-ctrl-attrib]:leading-4.25! [&_.mapboxgl-ctrl-attrib]:whitespace-normal [&_.mapboxgl-ctrl-attrib]:text-[#727c75]! [&_.mapboxgl-ctrl-attrib_a]:font-normal [&_.mapboxgl-ctrl-attrib_a]:text-[#59655d]! hover:[&_.mapboxgl-ctrl-attrib_a]:text-[#343638]! hover:[&_.mapboxgl-ctrl-attrib_a]:underline">
      <div
        ref={containerRef}
        className="h-full w-full overflow-hidden rounded-2xl"
      />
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
