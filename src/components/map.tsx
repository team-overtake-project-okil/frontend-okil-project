import { CategoryScore } from "./map/CategoryScore";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Chat, type HexChatContext } from "./Chat";
import {
  anchorRouteColors,
  categoryLabels,
  hexagonComparisonOptions,
} from "../lib/hexagonAssessment";
import { useQuery } from "@tanstack/react-query";
import type { AddressSuggestion } from "../services/geocoding";
import { AssessmentCard } from "./map/AssessmentCard";
import { HexagonComparison } from "./map/HexagonComparison";
import { MapboxMap } from "./MapboxMap";
import { MapToolbar } from "./map/MapToolbar";
import { MobileMapSheet, type MobileSheetFace } from "./map/MobileMapSheet";
import { WeightsPanel } from "./map/WeightsPanel";
import { useMapRatings } from "../lib/useMapRatings";
import { useMapWorkspace } from "../lib/useMapWorkspace";
import { useMatchMedia } from "../lib/useMatchMedia";
import "./map/MapTypography.scss";

function MapOverlay({
  phone,
  face,
  assessmentExpanded,
  comparisonOpen,
  onAssessmentSnap,
  children,
}: {
  phone: boolean;
  face: MobileSheetFace;
  assessmentExpanded: boolean;
  comparisonOpen: boolean;
  onAssessmentSnap: (expanded: boolean) => void;
  children: ReactNode;
}) {
  if (!phone) return children;
  return (
    <MobileMapSheet
      face={face}
      assessmentExpanded={assessmentExpanded}
      comparisonOpen={comparisonOpen}
      onAssessmentSnap={onAssessmentSnap}
    >
      {children}
    </MobileMapSheet>
  );
}

export type { Hexagon, int } from "../lib/hexagonRating";

interface MapProps {
  clearSelectionKey: number;
  searchedLocation: AddressSuggestion | null;
  onAddressChange: (address: AddressSuggestion | null) => void;
}

export const Map = ({
  searchedLocation,
  onAddressChange,
  clearSelectionKey,
}: MapProps) => {
  const { t } = useTranslation();
  const [panelMode, setPanelMode] = useState<"assessment" | "chat" | null>(
    null,
  );
  const [chatContext, setChatContext] = useState<HexChatContext | null>(null);
  const chatOpen = panelMode === "chat";
  const [chatHost, setChatHost] = useState<HTMLDivElement | null>(null);
  const [comparisonActive, setComparisonActive] = useState(false);
  const [pickingAnchor, setPickingAnchor] = useState<string | null>(null);
  const [pickingAnchorLabel, setPickingAnchorLabel] = useState("");
  const workspace = useMapWorkspace();
  const isPhone = useMatchMedia("(max-width: 700px)");
  const phoneSheet = workspace.expanded && isPhone;
  const { sectionRef, expandRef, panelRef, toggleRef } = workspace.refs;
  const comparing = comparisonActive && workspace.comparisonOpen;
  const ratings = useMapRatings(comparing ? null : workspace.selectedHexId);
  const comparison = useQuery(
    hexagonComparisonOptions(
      workspace.comparisonIds,
      ratings.assessmentWeights,
      ratings.appliedAnchors,
      comparing,
    ),
  );
  const [anchorIndex, setAnchorIndex] = useState(0);
  const currentAnchorIndex = Math.min(
    anchorIndex,
    Math.max(0, ratings.appliedAnchors.length - 1),
  );
  const endComparison = () => {
    setAnchorIndex(0);
    setReplacement(null);
    workspace.endComparison();
    setComparisonActive(false);
  };
  const [replacement, setReplacement] = useState<{
    id: string;
    highlight?: () => void;
  } | null>(null);
  const selectHex = (id: string | null) => {
    setReplacement(null);
    if (phoneSheet && id) {
      workspace.setAssessmentExpanded(false);
      if (
        panelMode !== "chat" &&
        workspace.panelOpen &&
        !workspace.panelStop
      ) {
        workspace.closePanel();
      }
    }
    workspace.setSelectedHexId(id);
    setPanelMode((mode) =>
      mode === "chat" ? "chat" : id ? "assessment" : null,
    );
  };

  const assessmentRoutes = useMemo(
    () =>
      comparing
        ? {
            type: "FeatureCollection" as const,
            features: (comparison.data ?? []).flatMap((item) =>
              (item.routes?.features ?? []).filter(
                (feature) =>
                  feature.properties.anchor_index === currentAnchorIndex,
              ),
            ),
          }
        : ratings.personalRoutesEnabled && ratings.appliedRoutesEnabled
          ? (ratings.assessmentData?.routes ?? null)
          : null,
    [
      comparing,
      comparison.data,
      currentAnchorIndex,
      ratings.personalRoutesEnabled,
      ratings.appliedRoutesEnabled,
      ratings.assessmentData?.routes,
    ],
  );
  const anchorPoints = useMemo(() => {
    if (comparing) return ratings.appliedAnchors;
    if (!ratings.personalRoutesEnabled) return [];
    const colors = anchorRouteColors(assessmentRoutes);
    if (colors.size === 0) return ratings.anchors;
    return ratings.anchors.map((anchor) => {
      const index = ratings.appliedAnchors.findIndex(
        (applied) =>
          applied.id === anchor.id &&
          applied.lat === anchor.lat &&
          applied.lng === anchor.lng,
      );
      return { ...anchor, routeColor: colors.get(index) };
    });
  }, [
    assessmentRoutes,
    comparing,
    ratings.anchors,
    ratings.appliedAnchors,
    ratings.personalRoutesEnabled,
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
          title: t(`categories.${item.category}`, {
            defaultValue: item.category,
          }),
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
    if (open) setChatContext(selectedChatContext);
    setPanelMode(
      open ? "chat" : chatOpen && workspace.selectedHexId ? "assessment" : null,
    );
  };
  const hideMapControls =
    chatOpen ||
    (!comparisonActive &&
      panelMode === "assessment" &&
      Boolean(workspace.selectedHexId) &&
      workspace.assessmentExpanded);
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
            : panelMode === "assessment" && workspace.selectedHexId
              ? "assessment"
              : null;
  const showWeights =
    workspace.panelOpen &&
    pickingAnchor === null &&
    (!phoneSheet || sheetFace === "priorities");
  const showAssessment =
    panelMode !== null &&
    (!comparisonActive || chatOpen) &&
    (!phoneSheet || sheetFace === "assessment" || sheetFace === "chat");
  const showComparison =
    comparisonActive && (!phoneSheet || sheetFace === "comparison");
  const categoryDetails =
    workspace.selectedHexId &&
    workspace.assessmentExpanded &&
    !ratings.showAssessmentSkeleton &&
    !ratings.isAssessmentError ? (
      <div className="assessment-category-body">
        {workspace.selectedHexId &&
          !ratings.showAssessmentSkeleton &&
          !ratings.isAssessmentError && (
            <div className="assessment-details">
              {categoryLabels.map(([key]) => {
                const title = t(`categories.${key}`);
                const item = ratings.assessmentData?.categories.find(
                  (c) => c.category === key,
                );
                return (
                  <CategoryScore
                    key={key}
                    title={title}
                    item={item}
                    open={
                      workspace.openCategory?.hexId ===
                        workspace.selectedHexId &&
                      workspace.openCategory.category === key
                    }
                    onToggle={() => workspace.onToggleCategory(key)}
                  />
                );
              })}
            </div>
          )}
      </div>
    ) : null;
  return (
    <div
      ref={sectionRef}
      id="map"
      className={`map-section mx-auto w-full max-w-360 scroll-mt-17 bg-page px-10 text-ink max-[700px]:px-4 ${hideMapControls ? "map-details-open" : ""} ${workspace.expanded ? "map-expanded" : ""} ${phoneSheet ? "map-phone" : ""} ${workspace.panelOpen ? "panel-open" : ""} ${comparing ? "comparison-table-open" : ""}`}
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
      />
      <div className="map-heading flex items-end justify-between gap-5 pb-4 max-[860px]:flex-col max-[860px]:items-start max-[860px]:gap-2 max-[860px]:pb-3.5">
        <div className="min-w-0">
          <div className="text-block eyebrow text-[10px] font-[650] tracking-[0.12em] text-[#7b877e] uppercase">
            {t("map.eyebrow")}
          </div>
          <div
            role="heading"
            aria-level={2}
            className="heading-2 pt-2 text-[clamp(24px,2.2vw,34px)] leading-[1.12] font-[750] tracking-[-1px] text-ink"
            id="map-heading"
          >
            {t("map.title")}
          </div>
        </div>
        <div className="text-block max-w-90 text-[13px] leading-relaxed text-muted-ink max-[860px]:max-w-xl max-[700px]:text-xs max-[700px]:leading-snug">
          {t("map.lead")}
        </div>
      </div>
      <div className="map-workspace relative isolate h-115 min-h-75 overflow-hidden rounded-3xl border border-line bg-map-canvas shadow-[0_18px_55px_#34463a0b] max-[700px]:h-105 max-[700px]:min-h-70 max-[700px]:rounded-[20px]">
        <MapToolbar
          chatOpen={chatOpen}
          onToggleChat={() => {
            if (chatOpen) {
              setChatOpen(false);
            } else {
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
          onToggleExpanded={() =>
            workspace.onToggleExpanded(
              !workspace.expanded && isPhone
                ? { keepPanelClosed: true }
                : undefined,
            )
          }
          onDismissPanel={workspace.closePanel}
          compact={phoneSheet}
          toggleRef={toggleRef}
          expandRef={expandRef}
        />
        <div className="map-canvas h-full w-full">
          <MapboxMap
            hexagons={ratings.hexagonsData}
            comparisonIds={workspace.comparisonIds}
            clearSelectionKey={clearSelectionKey}
            searchedLocation={searchedLocation}
            selectedHexId={workspace.selectedHexId}
            assessmentRoutes={assessmentRoutes}
            anchorPoints={anchorPoints}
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
                        t("map.mapPlace", {
                          count: ratings.anchors.length + 1,
                        }),
                      lat,
                      lng,
                      source: "map",
                    });
                    setPickingAnchor(null);
                  }
                : null
            }
            onHexSelect={(id, highlight) => {
              if (
                id &&
                comparisonActive &&
                workspace.atComparisonLimit &&
                !workspace.comparisonIds.includes(id)
              ) {
                setReplacement({ id, highlight });
                return false;
              }
              selectHex(id);
            }}
            onStopInPanel={workspace.takeStopInPanel}
            onStopPanelDismiss={workspace.clearStopPanel}
            routesEnabled={!comparing && workspace.routesEnabled}
          />
          {pickingAnchor !== null && (
            <div
              className="anchor-map-hint absolute bottom-16 left-1/2 z-5 flex w-max max-w-[calc(100%-32px)] -translate-x-1/2 items-center gap-3 rounded-xl border border-[#d5dfd8] bg-[#fbfcfc] px-4 py-3 text-[13px] shadow-[0_4px_16px_#25392d14] max-[640px]:w-[calc(100%-24px)] max-[640px]:text-xs [&_button]:text-[#415e49] [&_button]:underline"
              role="status"
            >
              {t("map.pickPlace")}
              <button type="button" onClick={() => setPickingAnchor(null)}>
                {t("common.cancel")}
              </button>
            </div>
          )}
          {ratings.showSkeleton && (
            <div
              hidden
              className="map-data-status absolute top-3 left-1/2 z-5 flex max-w-[calc(100%-90px)] -translate-x-1/2 flex-col items-start gap-2 rounded-lg border border-line bg-surface! px-4 py-3 text-xs text-ink max-[700px]:top-27.5 max-[700px]:w-[calc(100%-32px)] max-[700px]:max-w-none"
              role="status"
            >
              {t("map.loadingScores")}
            </div>
          )}
          {ratings.isHexagonsError && !ratings.isFetching && (
            <div
              hidden
              className="map-data-status absolute top-3 left-1/2 z-5 flex max-w-[calc(100%-90px)] -translate-x-1/2 flex-col items-start gap-2 rounded-lg border border-line bg-surface! px-4 py-3 text-xs text-ink max-[700px]:top-27.5 max-[700px]:w-[calc(100%-32px)] max-[700px]:max-w-none"
              role="alert"
            >
              <div className="text-block">{t("map.scoresFailed")}</div>
              <button
                className="secondary-button inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-surface px-4.5 text-[13px] font-medium text-ink hover:bg-wash"
                onClick={() => void ratings.refetch()}
              >
                {t("map.retry")}
              </button>
            </div>
          )}
        </div>
        <MapOverlay
          phone={phoneSheet}
          face={sheetFace}
          assessmentExpanded={workspace.assessmentExpanded}
          comparisonOpen={workspace.comparisonOpen}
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
              togglers={ratings.togglers}
              onTogglerChange={ratings.updateToggler}
              onClose={workspace.closePanel}
              onReset={ratings.handleReset}
              onApply={ratings.handleApply}
              onStopClose={workspace.clearStopPanel}
            />
          )}
          {showAssessment && (
            <AssessmentCard
              selectedHexId={workspace.selectedHexId}
              assessmentData={ratings.assessmentData}
              showAssessmentSkeleton={ratings.showAssessmentSkeleton}
              isAssessmentError={ratings.isAssessmentError}
              assessmentError={ratings.assessmentError}
              chatOpen={chatOpen}
              isHexAttached={
                chatOpen && chatContext?.id === workspace.selectedHexId
              }
              details={categoryDetails}
              assessmentExpanded={workspace.assessmentExpanded}
              setChatOpen={setChatOpen}
              setAssessmentExpanded={workspace.setAssessmentExpanded}
              refetchAssessment={ratings.refetchAssessment}
              setChatHost={setChatHost}
            />
          )}
        <div
          className="map-legend pointer-events-none absolute bottom-7 left-3 z-2 w-32 rounded-xl border border-line bg-surface! px-2 py-1.5 text-[10px] text-ink max-[700px]:bottom-7 max-[700px]:left-2.5 max-[700px]:w-28 max-[700px]:text-[9px] [&_small]:text-[9px] [&_small]:text-muted-ink"
          hidden={hideMapControls || phoneSheet}
        >
          <div className="inline-text">{t("map.legend")}</div>
          <div className="legend-ramp h-1 rounded bg-[linear-gradient(90deg,#fba49e,#ffc29c,#ffe99d,#cae7ad,#a4dfbb)]" />
          <div className="flex justify-between text-[9px] leading-none">
            <div className="inline-text">0</div>
            <div className="inline-text">50</div>
            <div className="inline-text">100</div>
          </div>
        </div>
        {ratings.isFetching && !ratings.showSkeleton && (
          <div
            hidden
            className="text-block map-updating absolute bottom-13.5 left-1/2 z-12 -translate-x-1/2 rounded-full border border-line bg-surface! px-3 py-1.75 text-[11px] text-ink"
            role="status"
          >
            {t("map.updating")}
          </div>
        )}
        {showComparison && (
          <HexagonComparison
            ids={workspace.comparisonIds}
            selectedId={workspace.selectedHexId}
            onAdd={workspace.onAddToComparison}
            onExit={endComparison}
            replacementPending={Boolean(replacement)}
            onCancelReplacement={() => setReplacement(null)}
            onConfirmReplacement={() => {
              if (!replacement) return;
              workspace.replaceLastComparison(replacement.id);
              selectHex(replacement.id);
              replacement.highlight?.();
            }}
            comparison={comparison}
            anchorIndex={currentAnchorIndex}
            onAnchorChange={setAnchorIndex}
            anchors={ratings.appliedAnchors}
            open={workspace.comparisonOpen}
            onToggle={workspace.onToggleComparison}
            onRemove={(id) => {
              setReplacement(null);
              workspace.onRemoveComparison(id);
            }}
          />
        )}
        </MapOverlay>
      </div>
    </div>
  );
};
