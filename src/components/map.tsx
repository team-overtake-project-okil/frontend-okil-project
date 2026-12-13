import { CategoryScore } from "./map/CategoryScore";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MapPinIcon } from "@heroicons/react/24/outline";
import Expand from "../icons/arrows-pointing-out";
import { Chat, type HexChatContext } from "./Chat";
import {
  anchorRouteColors,
  categoryLabels,
  comparisonLabels,
  styleDestinationRoutes,
  hexagonAssessmentOptions,
  hexagonComparisonOptions,
} from "../lib/hexagonAssessment";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AddressSuggestion } from "../services/geocoding";
import { AssessmentCard } from "./map/AssessmentCard";
import { HexagonComparison } from "./map/HexagonComparison";
import { MapboxMap } from "./MapboxMap";
import type { DestinationRouteStatus } from "./mapbox/RouteStatus";
import { MapToolbar } from "./map/MapToolbar";
import { useMapControlOverlap } from "./map/useMapControlOverlap";
import { WeightsPanel } from "./map/WeightsPanel";
import { useMapRatings } from "../lib/useMapRatings";
import { useMapWorkspace } from "../lib/useMapWorkspace";
import {
  ComparisonPeekActions,
  MobileMapSheet,
  PrioritiesPeekActions,
  type MobileSheetFace,
} from "./map/MobileMapSheet";
import { useMatchMedia } from "../lib/useMatchMedia";
import { categoryName, comparisonLetter } from "../i18n/labels";
import { Toaster } from "./ui/toast";
import { displayPlaceLabel } from "../i18n/places";
import "./map/MapTypography.scss";

function MapOverlay({
  phone,
  face,
  assessmentExpanded,
  comparisonOpen,
  locked,
  peekActions,
  collapseToken,
  onAssessmentSnap,
  children,
}: {
  phone: boolean;
  face: MobileSheetFace;
  assessmentExpanded: boolean;
  comparisonOpen: boolean;
  locked: boolean;
  peekActions: ReactNode;
  collapseToken: number;
  onAssessmentSnap: (expanded: boolean) => void;
  children: ReactNode;
}) {
  if (!phone) return children;
  return (
    <MobileMapSheet
      face={face}
      assessmentExpanded={assessmentExpanded}
      comparisonOpen={comparisonOpen}
      locked={locked}
      peekActions={peekActions}
      collapseToken={collapseToken}
      onAssessmentSnap={onAssessmentSnap}
    >
      {children}
    </MobileMapSheet>
  );
}

export type { Hexagon, int } from "../lib/hexagonRating";

interface MapProps {
  initialHexagonId?: string | null;
  clearSelectionKey: number;
  heroMapArrival?: Promise<void> | null;
  searchedLocation: AddressSuggestion | null;
  onAddressChange: (address: AddressSuggestion | null) => void;
}

export const Map = ({
  initialHexagonId,
  searchedLocation,
  heroMapArrival,
  onAddressChange,
  clearSelectionKey,
}: MapProps) => {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const [panelMode, setPanelMode] = useState<"assessment" | "chat" | null>(
    null,
  );
  const [chatContext, setChatContext] = useState<HexChatContext | null>(null);
  const [hexagonFocus, setHexagonFocus] = useState<{ id: string } | null>(() =>
    initialHexagonId ? { id: initialHexagonId } : null,
  );
  const [chatHost, setChatHost] = useState<HTMLDivElement | null>(null);
  const [comparisonMode, setComparisonActive] = useState(false);
  const [anchorToPick, setPickingAnchor] = useState<string | null>(null);
  const [pickingAnchorLabel, setPickingAnchorLabel] = useState("");
  const workspace = useMapWorkspace();
  const isPhone = useMatchMedia("(width < 900px)");
  const [applyToken, setApplyToken] = useState(0);
  const phoneSheet = workspace.expanded && isPhone;
  const chatOpen = workspace.expanded && panelMode === "chat";
  const comparisonActive = workspace.expanded && comparisonMode;
  const pickingAnchor = workspace.expanded ? anchorToPick : null;
  const [applyReminder, setApplyReminder] = useState(0);
  const workspaceRef = useMapControlOverlap();
  const { sectionRef, expandRef, panelRef, toggleRef } = workspace.refs;
  const comparing = comparisonActive && workspace.comparisonOpen;
  const queryClient = useQueryClient();
  const ratings = useMapRatings(
    comparisonActive ? null : workspace.selectedHexId,
  );
  const comparison = useQuery(
    hexagonComparisonOptions(
      workspace.comparisonIds,
      ratings.assessmentWeights,
      ratings.appliedAnchors,
      comparing,
    ),
  );
  const [routeOriginId, setRouteOriginId] = useState<string | null>(null);
  const currentRouteOriginId =
    routeOriginId && workspace.comparisonIds.includes(routeOriginId)
      ? routeOriginId
      : null;
  const comparisonRoutes = useQuery({
    ...hexagonAssessmentOptions(
      comparing && !comparison.isPending && ratings.appliedAnchors.length > 0
        ? currentRouteOriginId
        : null,
      ratings.assessmentWeights,
      ratings.appliedAnchors,
    ),
    retry: false,
    staleTime: (query) =>
      query.state.data?.routes?.features.length ? Infinity : 0,
  });
  const selectedComparisonRoutes = comparisonRoutes.data?.routes;
  const hasComparisonRoutes = Boolean(
    selectedComparisonRoutes?.features.length,
  );
  const routePending = !hasComparisonRoutes && comparisonRoutes.isFetching;
  const clearComparison = () => {
    setRouteOriginId(null);
    workspace.clearComparison();
  };
  const endComparison = () => {
    clearComparison();
    setComparisonActive(false);
  };
  const rawAssessmentRoutes = comparing
    ? (selectedComparisonRoutes ?? null)
    : !comparisonActive &&
        ratings.personalRoutesEnabled &&
        ratings.appliedRoutesEnabled
      ? (ratings.assessmentData?.routes ?? null)
      : null;
  const assessmentRoutes = useMemo(
    () => styleDestinationRoutes(rawAssessmentRoutes),
    [rawAssessmentRoutes],
  );
  const routeColors = useMemo(
    () => anchorRouteColors(assessmentRoutes),
    [assessmentRoutes],
  );
  const [routeFocus, setRouteFocus] = useState<{
    routes: typeof assessmentRoutes;
    index: number;
  } | null>(null);
  const focusedRouteIndex =
    routeFocus?.routes === assessmentRoutes ? routeFocus?.index : undefined;
  const visibleAssessmentRoutes = useMemo(() => {
    if (!rawAssessmentRoutes || focusedRouteIndex === undefined)
      return assessmentRoutes;
    const selected = rawAssessmentRoutes.features.filter(
      ({ properties }) => properties.anchor_index === focusedRouteIndex,
    );
    const sectionKey = ({
      route_index,
      section_index,
    }: (typeof selected)[number]["properties"]) =>
      `${route_index}:${section_index}`;
    const fullSections = new Set(
      selected
        .filter(({ properties }) => properties.line_style === "label_only")
        .map(({ properties }) => sectionKey(properties)),
    );
    return styleDestinationRoutes({
      ...rawAssessmentRoutes,
      features: selected
        .filter(
          ({ properties }) =>
            properties.line_style === "label_only" ||
            !fullSections.has(sectionKey(properties)),
        )
        .map((feature) =>
          feature.properties.line_style === "label_only"
            ? {
                ...feature,
                properties: { ...feature.properties, line_style: "solid" },
              }
            : feature,
        ),
    });
  }, [assessmentRoutes, focusedRouteIndex, rawAssessmentRoutes]);
  const anchorPoints = useMemo(() => {
    if (!comparing && !ratings.personalRoutesEnabled) return [];
    const anchors = comparing ? ratings.appliedAnchors : ratings.anchors;
    const focusedAnchor =
      focusedRouteIndex === undefined
        ? undefined
        : ratings.appliedAnchors[focusedRouteIndex];
    const displayedAnchors = focusedAnchor
      ? [
          ...anchors.filter((anchor) => anchor.id !== focusedAnchor.id),
          focusedAnchor,
        ]
      : anchors;
    const withLabel = (anchor: (typeof anchors)[number]) => ({
      ...anchor,
      label: displayPlaceLabel(t, anchor),
    });
    if (routeColors.size === 0) return anchors.map(withLabel);
    return displayedAnchors.map((anchor) => {
      const index = ratings.appliedAnchors.findIndex(
        (applied) =>
          applied.id === anchor.id &&
          applied.lat === anchor.lat &&
          applied.lng === anchor.lng,
      );
      return {
        ...withLabel(anchor),
        routeColor: routeColors.get(index),
        routeIndex: routeColors.has(index) ? index : undefined,
      };
    });
  }, [
    routeColors,
    comparing,
    focusedRouteIndex,
    ratings.anchors,
    ratings.appliedAnchors,
    ratings.personalRoutesEnabled,
    t,
  ]);

  const selectedChatContext = useMemo<HexChatContext | null>(() => {
    if (
      !workspace.selectedHexId ||
      !ratings.assessmentData ||
      ratings.showAssessmentSkeleton ||
      ratings.isAssessmentError
    )
      return null;
    return {
      id: workspace.selectedHexId,
      score: ratings.assessmentData.overall_rating,
      categories: ratings.assessmentData.categories
        .filter((item) => item.enabled)
        .map((item) => ({
          title: categoryName(t, item.category),
          score: item.score,
        })),
    };
  }, [
    workspace.selectedHexId,
    ratings.assessmentData,
    ratings.showAssessmentSkeleton,
    ratings.isAssessmentError,
    t,
  ]);
  const setChatOpen = (open: boolean) => {
    if (open) {
      if (comparisonActive) endComparison();
      setChatContext(selectedChatContext);
    }
    setPanelMode(
      open ? "chat" : chatOpen && workspace.selectedHexId ? "assessment" : null,
    );
  };
  const mapRatingsFailed = ratings.isHexagonsError && !ratings.isFetching;
  const assessmentFailed =
    ratings.isAssessmentError && !ratings.showAssessmentSkeleton;
  const ratingsFailed = mapRatingsFailed || assessmentFailed;
  const mobilityApplied =
    workspace.expanded &&
    ratings.appliedRoutesEnabled &&
    (ratings.personalRoutesEnabled ||
      (comparing && currentRouteOriginId !== null));
  const loadingMapData = ratings.isFetching;
  const comparisonRatingsFailed =
    comparing &&
    !comparison.isFetching &&
    (comparison.isError ||
      (comparison.isSuccess &&
        workspace.comparisonIds.some(
          (id) => !comparison.data.some((item) => item.h3_id === id),
        )));
  const hasMapStatusError = mapRatingsFailed || comparisonRatingsFailed;
  const destinationPending =
    routePending ||
    Boolean(
      mobilityApplied &&
      !comparisonActive &&
      workspace.selectedHexId &&
      ratings.isAssessmentFetching,
    );
  const comparisonRouteFailed =
    comparing &&
    Boolean(currentRouteOriginId) &&
    !hasComparisonRoutes &&
    !routePending &&
    (comparisonRoutes.isError || comparisonRoutes.isSuccess);
  const destinationFailed =
    comparisonRouteFailed ||
    Boolean(
      mobilityApplied &&
      !comparisonActive &&
      workspace.selectedHexId &&
      ratings.assessmentData &&
      !ratings.isAssessmentFetching &&
      !ratings.isAssessmentError &&
      !rawAssessmentRoutes?.features.length,
    );
  const destinationStatus: DestinationRouteStatus | undefined =
    loadingMapData ||
    hasMapStatusError ||
    destinationPending ||
    destinationFailed
      ? {
          state:
            loadingMapData || (!hasMapStatusError && destinationPending)
              ? "loading"
              : "error",
          message: loadingMapData
            ? mobilityApplied
              ? t("map.loadingScoresRoutes")
              : t("map.loadingScores")
            : hasMapStatusError
              ? t("map.scoresFailed")
              : destinationPending
                ? t("map.loadingPlaceRoutes")
                : t("map.placeRoutesFailed"),
          onRetry: () => {
            if (mapRatingsFailed) void ratings.refetch();
            if (comparisonRatingsFailed) void comparison.refetch();
            if (comparisonRouteFailed) void comparisonRoutes.refetch();
            if (
              (mapRatingsFailed && assessmentFailed) ||
              (destinationFailed && !comparisonRouteFailed)
            ) {
              void ratings.refetchAssessment();
            }
          },
        }
      : undefined;
  const assessmentExpanded = workspace.assessmentExpanded && !ratingsFailed;
  const sheetFace: MobileSheetFace = !phoneSheet
    ? null
    : pickingAnchor !== null
      ? null
      : chatOpen
        ? "chat"
        : workspace.panelOpen
          ? "priorities"
          : comparisonActive
            ? "comparison"
            : panelMode === "assessment"
              ? "assessment"
              : null;
  const showWeights =
    workspace.expanded &&
    workspace.panelOpen &&
    pickingAnchor === null &&
    (!phoneSheet || sheetFace === "priorities");
  // On a phone the small (not expanded) map does not float the assessment card
  // over the map; the card lives in the sheet of the expanded map.
  const showAssessment =
    isPhone && !workspace.expanded
      ? false
      : !phoneSheet || sheetFace === "assessment" || sheetFace === "chat";
  const expandMap = () =>
    workspace.onToggleExpanded(
      !workspace.expanded && isPhone ? { keepPanelClosed: true } : undefined,
    );
  const showComparison =
    comparisonActive && (!phoneSheet || sheetFace === "comparison");
  const selectHex = (id: string | null) => {
    if (hexagonFocus && id && id !== hexagonFocus.id) setHexagonFocus(null);
    if (id === null) workspace.setAssessmentExpanded(false);
    if (id !== workspace.selectedHexId) {
      workspace.setOpenCategory(null);
    }
    workspace.setSelectedHexId(id);
    setPanelMode((mode) =>
      mode === "chat" ? "chat" : id ? "assessment" : null,
    );
  };
  const categoryDetails =
    workspace.selectedHexId &&
    !ratings.showAssessmentSkeleton &&
    !ratings.isAssessmentError ? (
      <div key={workspace.selectedHexId} className="assessment-category-body">
        <div className="assessment-details">
          {categoryLabels.map(([key]) => (
            <CategoryScore
              key={key}
              title={categoryName(t, key)}
              item={ratings.assessmentData?.categories.find(
                (item) => item.category === key,
              )}
              open={
                workspace.openCategory?.hexId === workspace.selectedHexId &&
                workspace.openCategory?.category === key
              }
              onToggle={() => workspace.onToggleCategory(key)}
            />
          ))}
        </div>
      </div>
    ) : null;
  return (
    <div
      ref={sectionRef}
      id="map"
      className={`map-section bg-page text-ink mx-auto w-full max-w-360 scroll-mt-17 px-10 pt-16 pb-18 max-lg:px-4 ${workspace.expanded ? "map-expanded" : ""} ${phoneSheet ? "map-phone" : ""} ${workspace.panelOpen ? "panel-open" : ""} ${comparing ? "comparison-table-open" : ""}`}
      role={workspace.expanded ? "dialog" : undefined}
      aria-modal={workspace.expanded ? true : undefined}
      aria-labelledby="map-heading"
    >
      <Chat
        assessmentWeights={ratings.assessmentWeights}
        appliedAnchors={ratings.appliedAnchors}
        open={chatOpen}
        onOpenChange={setChatOpen}
        host={chatHost}
        selectedContext={selectedChatContext}
        attachedContext={chatContext}
        onContextChange={setChatContext}
        onHexagonLink={(id) => setHexagonFocus({ id })}
      />
      <div className="map-heading flex items-end justify-between gap-5 pb-4 max-lg:flex-col max-lg:items-start max-lg:gap-2 max-lg:pb-3.5">
        <div className="min-w-0">
          <div className="text-block eyebrow text-[10px] font-[650] tracking-[0.12em] text-[#7b877e] uppercase">
            {t("map.exploreEyebrow")}
          </div>
          <div
            role="heading"
            aria-level={2}
            className="heading-2 text-ink pt-2 text-[clamp(24px,2.2vw,34px)] leading-[1.12] font-[750] tracking-[-1px]"
            id="map-heading"
          >
            {t("map.exploreTitle")}
          </div>
        </div>
        <div className="text-block text-muted-ink max-w-90 text-[13px] leading-relaxed max-lg:max-w-xl max-lg:text-xs max-lg:leading-snug">
          {t("map.exploreLead")}
        </div>
      </div>
      <div
        ref={workspaceRef}
        className="map-workspace border-line bg-map-canvas relative isolate h-115 min-h-75 overflow-hidden rounded-3xl border shadow-[0_18px_55px_#34463a0b] max-lg:h-105 max-lg:min-h-70 max-lg:rounded-[20px]"
      >
        <MapToolbar
          chatOpen={chatOpen}
          assessmentOpen={
            panelMode === "assessment" &&
            !chatOpen &&
            !comparisonActive &&
            !workspace.panelOpen
          }
          onShowAssessment={() => {
            if (comparisonActive) setComparisonActive(false);
            if (workspace.panelOpen) workspace.closePanel();
            setPanelMode("assessment");
          }}
          onToggleChat={() => {
            if (chatOpen) {
              setChatOpen(false);
            } else {
              if (comparisonActive) endComparison();
              setChatContext(null);
              setPanelMode("chat");
            }
          }}
          comparisonActive={comparisonActive}
          onToggleComparisonPanel={() => {
            if (comparisonActive) {
              endComparison();
            } else {
              workspace.prepareComparison();
              setPanelMode(workspace.selectedHexId ? "assessment" : null);
              setComparisonActive(true);
            }
          }}
          expanded={workspace.expanded}
          panelOpen={workspace.panelOpen}
          dirty={ratings.dirty}
          routesEnabled={workspace.routesEnabled}
          searchedLocation={searchedLocation}
          onAddressChange={onAddressChange}
          onRoutesChange={workspace.onRoutesChange}
          onTogglePanel={workspace.onTogglePanel}
          onDismissPanel={workspace.closePanel}
          compact={phoneSheet}
          onToggleExpanded={expandMap}
          toggleRef={toggleRef}
          expandRef={expandRef}
        />
        <div
          className="map-canvas h-full w-full"
          aria-busy={ratings.isFetching}
        >
          <MapboxMap
            hexagonFocus={hexagonFocus}
            hexagons={ratings.hexagonsData}
            ratingsLoading={ratings.isFetching}
            ratingsFailed={mapRatingsFailed}
            comparisonIds={comparisonActive ? workspace.comparisonIds : []}
            comparisonRouteOriginId={
              comparing && hasComparisonRoutes ? currentRouteOriginId : null
            }
            onAddToComparison={
              comparisonActive && workspace.canAddToComparison
                ? workspace.onAddToComparison
                : undefined
            }
            comparisonActionLabel={
              workspace.atComparisonLimit
                ? t("map.addInstead", {
                    letter: comparisonLetter(t, comparisonLabels.length - 1),
                  })
                : undefined
            }
            clearSelectionKey={clearSelectionKey}
            searchedLocation={searchedLocation}
            heroMapArrival={heroMapArrival}
            selectedHexId={workspace.selectedHexId}
            assessmentRoutes={
              workspace.expanded ? visibleAssessmentRoutes : null
            }
            destinationStatus={destinationStatus}
            focusedRouteIndex={focusedRouteIndex}
            onRouteFocusChange={(index) =>
              setRouteFocus((current) =>
                index === null ||
                (current?.routes === assessmentRoutes &&
                  current?.index === index)
                  ? null
                  : { routes: assessmentRoutes, index },
              )
            }
            anchorPoints={workspace.expanded ? anchorPoints : undefined}
            onAnchorPick={
              pickingAnchor !== null
                ? ({ lat, lng }) => {
                    const previous = ratings.anchors.find(
                      (point) => point.id === pickingAnchor,
                    );
                    ratings.saveAnchor({
                      id: previous?.id ?? crypto.randomUUID(),
                      label:
                        pickingAnchorLabel ||
                        previous?.label ||
                        t("map.placeOnMap", { n: ratings.anchors.length + 1 }),
                      lat,
                      lng,
                      source: "map",
                    });
                    setPickingAnchor(null);
                  }
                : null
            }
            onHexSelect={(id) => {
              if (
                workspace.expanded &&
                id &&
                !comparisonActive &&
                ratings.dirty &&
                ratings.canApply
              ) {
                if (!workspace.panelOpen || workspace.panelStop)
                  workspace.onTogglePanel();
                setApplyReminder((current) => current + 1);
              }
              selectHex(id);
            }}
            onStopInPanel={
              workspace.expanded ? workspace.takeStopInPanel : undefined
            }
            onStopPanelDismiss={workspace.clearStopPanel}
            routesEnabled={
              workspace.expanded && !comparisonActive && workspace.routesEnabled
            }
          />
          <AnimatePresence>
            {isPhone && !workspace.expanded && workspace.selectedHexId && (
              <motion.button
                type="button"
                className="map-rating-hint"
                aria-label={t("map.expandHint")}
                onClick={expandMap}
                initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{
                  opacity: 0,
                  y: reduceMotion ? 0 : 8,
                  pointerEvents: "none",
                }}
                transition={{
                  duration: reduceMotion ? 0 : 0.2,
                  ease: "easeOut",
                }}
              >
                <span className="map-rating-hint-heading">
                  <Expand aria-hidden="true" />
                  <span>{t("map.hexScore")}</span>
                </span>
                <span className="map-rating-hint-copy">
                  {t("map.expandHint")}
                </span>
              </motion.button>
            )}
            {pickingAnchor !== null && (
              <motion.div
                className="anchor-map-hint"
                initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{
                  opacity: 0,
                  y: reduceMotion ? 0 : 10,
                  pointerEvents: "none",
                }}
                transition={{
                  duration: reduceMotion ? 0 : 0.2,
                  ease: "easeOut",
                }}
              >
                <span className="anchor-map-hint-icon">
                  <MapPinIcon aria-hidden="true" />
                </span>
                <span className="anchor-map-hint-text" role="status">
                  {t("map.pickPlace")}
                </span>
                <button type="button" onClick={() => setPickingAnchor(null)}>
                  {t("common.cancel")}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <MapOverlay
          phone={phoneSheet}
          face={sheetFace}
          assessmentExpanded={assessmentExpanded}
          comparisonOpen={workspace.comparisonOpen}
          locked={
            ratings.showAssessmentSkeleton ||
            assessmentFailed ||
            ratings.assessmentData?.overall_rating == null
          }
          peekActions={
            sheetFace === "comparison" ? (
              <ComparisonPeekActions
                count={workspace.comparisonIds.length}
                open={workspace.comparisonOpen}
                onClear={clearComparison}
                onToggle={() => {
                  setRouteOriginId(null);
                  workspace.onToggleComparison();
                }}
              />
            ) : sheetFace === "priorities" && !workspace.panelStop ? (
              <PrioritiesPeekActions
                dirty={ratings.dirty}
                canApply={ratings.canApply}
                onReset={ratings.handleReset}
                onApply={() => {
                  setApplyReminder(0);
                  ratings.handleApply();
                  setApplyToken((token) => token + 1);
                }}
              />
            ) : undefined
          }
          collapseToken={applyToken}
          onAssessmentSnap={workspace.setAssessmentExpanded}
        >
          {showWeights && (
            <WeightsPanel
              selectedPresetId={ratings.selectedPresetId}
              presetModified={ratings.presetModified}
              onSelectPreset={ratings.selectPreset}
              personalRoutesEnabled={ratings.personalRoutesEnabled}
              onPersonalRoutesChange={ratings.setPersonalRoutesEnabled}
              canApply={ratings.canApply}
              anchors={ratings.anchors}
              onSaveAnchor={ratings.saveAnchor}
              onRemoveAnchor={ratings.removeAnchor}
              pickingAnchor={pickingAnchor}
              onPickAnchor={(id, label = "") => {
                setPickingAnchor(id);
                setPickingAnchorLabel(label);
              }}
              panelRef={panelRef}
              stop={workspace.panelStop}
              faceStop={workspace.faceStop}
              dirty={ratings.dirty}
              applyReminder={applyReminder}
              onApplyReminderEnd={() => setApplyReminder(0)}
              togglers={ratings.togglers}
              onTogglerChange={ratings.updateToggler}
              onClose={workspace.closePanel}
              onReset={ratings.handleReset}
              onApply={() => {
                ratings.handleApply();
                if (phoneSheet) setApplyToken((token) => token + 1);
              }}
              onStopClose={workspace.clearStopPanel}
            />
          )}
          {showAssessment && (
            <AssessmentCard
              hidden={
                comparisonActive ||
                (!workspace.expanded && !workspace.selectedHexId)
              }
              showOverview={workspace.expanded}
              canAsk={workspace.expanded}
              dismissibleOverview={phoneSheet}
              selectedHexId={workspace.selectedHexId}
              assessmentData={ratings.assessmentData}
              showAssessmentSkeleton={ratings.showAssessmentSkeleton}
              chatOpen={chatOpen}
              isHexAttached={
                chatOpen && chatContext?.id === workspace.selectedHexId
              }
              details={categoryDetails}
              assessmentExpanded={assessmentExpanded}
              setChatOpen={setChatOpen}
              onClose={() => (chatOpen ? setChatOpen(false) : selectHex(null))}
              ratingsFailed={assessmentFailed}
              retryRatings={
                !ratings.isHexagonsError && ratings.hexagonsData.length > 0
                  ? () => void ratings.refetchAssessment()
                  : undefined
              }
              setAssessmentExpanded={workspace.setAssessmentExpanded}
              setChatHost={setChatHost}
            />
          )}
          {workspace.expanded && (
            <AnimatePresence>
              {showComparison && (
                <HexagonComparison
                  key="comparison"
                  ids={workspace.comparisonIds}
                  onExit={endComparison}
                  onClear={clearComparison}
                  comparison={comparison}
                  showRouteControls={ratings.appliedAnchors.length > 0}
                  routeOriginId={currentRouteOriginId}
                  onRouteOriginChange={(id) => {
                    setRouteOriginId((current) => (current === id ? null : id));
                    if (phoneSheet) setApplyToken((token) => token + 1);
                  }}
                  routePending={routePending}
                  open={workspace.comparisonOpen}
                  onToggle={() => {
                    setRouteOriginId(null);
                    workspace.onToggleComparison();
                  }}
                  onRemove={(id) => {
                    const remaining = workspace.comparisonIds.filter(
                      (item) => item !== id,
                    );
                    const data = comparison.data;
                    if (data && remaining.length >= 2) {
                      const rows = remaining.flatMap((item) =>
                        data.filter((row) => row.h3_id === item),
                      );
                      if (rows.length === remaining.length) {
                        const next = hexagonComparisonOptions(
                          remaining,
                          ratings.assessmentWeights,
                          ratings.appliedAnchors,
                          true,
                        );
                        const cached = queryClient.getQueryState(next.queryKey);
                        if (
                          !cached?.data ||
                          cached.dataUpdatedAt < comparison.dataUpdatedAt
                        ) {
                          // Cache the scores; combined routes are tied to the original comparison.
                          queryClient.setQueryData(
                            next.queryKey,
                            rows.map((row) => ({
                              ...row,
                              routes: {
                                type: "FeatureCollection",
                                features: [],
                              },
                            })),
                            { updatedAt: comparison.dataUpdatedAt },
                          );
                        }
                      }
                    }
                    if (routeOriginId === id) setRouteOriginId(null);
                    workspace.onRemoveComparison(id);
                  }}
                />
              )}
            </AnimatePresence>
          )}
        </MapOverlay>
        <div className="map-legend">
          <div className="inline-text">{t("map.comfort")}</div>
          <div className="legend-ramp" />
          <div>
            <div className="inline-text">0</div>
            <div className="inline-text">50</div>
            <div className="inline-text">100</div>
          </div>
        </div>
      </div>
      <Toaster />
    </div>
  );
};
