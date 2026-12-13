import {
  ChatBubbleLeftRightIcon,
  SparklesIcon,
  Squares2X2Icon,
} from "@heroicons/react/24/outline";
// Панель над картою: пошук адреси, пріоритети, маршрути і розгортання
import { useEffect, useRef, useState, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import BusIcon from "../../icons/bus";
import CompareHexagonsIcon from "../../icons/compare-hexagons";
import Expand from "../../icons/arrows-pointing-out";
import Minimize2 from "../../icons/arrows-pointing-in";
import SlidersHorizontal from "../../icons/adjustments-horizontal";
import { AddressSearch } from "../address/AddressSearch";
import type { AddressSuggestion } from "../../services/geocoding";

// Re-enable once hexagon and destination routes use matching segment geometry.
const showHexagonRoutesToggle = false;

const toolsMenuMotion = {
  duration: 0.12,
  ease: "easeOut" as const,
};

interface MapToolbarProps {
  chatOpen: boolean;
  onToggleChat: () => void;
  assessmentOpen: boolean;
  onShowAssessment: () => void;
  comparisonActive: boolean;
  onToggleComparisonPanel: () => void;
  expanded: boolean;
  panelOpen: boolean;
  dirty: boolean;
  routesEnabled: boolean;
  searchedLocation: AddressSuggestion | null;
  onAddressChange: (address: AddressSuggestion | null) => void;
  onRoutesChange: (enabled: boolean) => void;
  onTogglePanel: () => void;
  onToggleExpanded: () => void;
  onDismissPanel?: () => void;
  compact?: boolean;
  toggleRef: Ref<HTMLButtonElement>;
  expandRef: Ref<HTMLButtonElement>;
}

export function MapToolbar({
  chatOpen,
  onToggleChat,
  assessmentOpen,
  onShowAssessment,
  comparisonActive,
  onToggleComparisonPanel,
  expanded,
  panelOpen,
  dirty,
  routesEnabled,
  searchedLocation,
  onAddressChange,
  onRoutesChange,
  onTogglePanel,
  onToggleExpanded,
  onDismissPanel,
  compact = false,
  toggleRef,
  expandRef,
}: MapToolbarProps) {
  const { t } = useTranslation();
  const [toolsOpen, setToolsOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const toolsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!toolsOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (toolsRef.current?.contains(event.target as Node)) return;
      setToolsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setToolsOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [toolsOpen]);

  const closeTools = () => setToolsOpen(false);
  return (
    <div className="map-toolbar pointer-events-none absolute inset-x-3 top-3 z-30 flex items-start gap-2 bg-transparent p-0 max-lg:inset-x-2.5 max-lg:top-2.5 *:pointer-events-auto">
      <AddressSearch
        selectedAddress={searchedLocation}
        onLocationChange={onAddressChange}
      />
      {compact && (
        <div className="map-tools" ref={toolsRef}>
          <button
            type="button"
            className="map-tools-button"
            aria-expanded={toolsOpen}
            aria-haspopup="menu"
            aria-controls="map-tools-menu"
            aria-label={dirty ? t("map.toolsDirty") : t("map.tools")}
            data-dirty={dirty ? "true" : undefined}
            onClick={() => setToolsOpen((open) => !open)}
          >
            <Squares2X2Icon aria-hidden="true" />
            <AnimatePresence>
              {dirty && (
                <motion.span
                  className="map-tools-dirty"
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.35 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.35 }}
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 520, damping: 24, mass: 0.5 }
                  }
                />
              )}
            </AnimatePresence>
          </button>
          <AnimatePresence>
            {toolsOpen && (
              <motion.div
                id="map-tools-menu"
                className="map-tools-menu"
                role="menu"
                initial={{ opacity: 0, y: reduceMotion ? 0 : -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reduceMotion ? 0 : -6 }}
                transition={reduceMotion ? { duration: 0 } : toolsMenuMotion}
              >
                <button
                  type="button"
                  role="menuitem"
                  aria-expanded={assessmentOpen}
                  onClick={() => {
                    closeTools();
                    onShowAssessment();
                  }}
                >
                  <SparklesIcon aria-hidden="true" />
                  {t("map.hexScore")}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  aria-expanded={panelOpen}
                  onClick={() => {
                    closeTools();
                    if (chatOpen) onToggleChat();
                    onTogglePanel();
                  }}
                >
                  <SlidersHorizontal aria-hidden="true" />
                  {t("map.priorities")}{dirty ? " •" : ""}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  aria-expanded={comparisonActive}
                  onClick={() => {
                    closeTools();
                    if (chatOpen) onToggleChat();
                    if (panelOpen) onDismissPanel?.();
                    onToggleComparisonPanel();
                  }}
                >
                  <CompareHexagonsIcon aria-hidden="true" />
                  {t("common.compare")}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  aria-pressed={chatOpen}
                  onClick={() => {
                    closeTools();
                    if (panelOpen) onDismissPanel?.();
                    onToggleChat();
                  }}
                >
                  <ChatBubbleLeftRightIcon aria-hidden="true" />
                  {t("map.assistant")}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
      {!compact && !panelOpen && (
        <button
          ref={toggleRef}
          className="secondary-button hidden! [.map-expanded_&]:inline-flex!"
          aria-expanded={false}
          aria-controls="weights-panel"
          onClick={onTogglePanel}
        >
          <SlidersHorizontal aria-hidden="true" />
          <span className="priorities-label">
            {t("map.priorities")}
            <span
              className={`priorities-mark ${dirty ? "is-on" : ""}`}
              aria-hidden={dirty ? undefined : true}
              aria-label={dirty ? t("map.unsaved") : undefined}
            >
              <span>
                <span className="priorities-mark-dot">•</span>
              </span>
            </span>
          </span>
        </button>
      )}
      {expanded && !compact && (
        <>
          <button
            type="button"
            className="map-chat-toggle"
            aria-pressed={chatOpen}
            aria-controls="okil-chat"
            onClick={onToggleChat}
          >
            <ChatBubbleLeftRightIcon aria-hidden="true" />
            <span>{t("map.assistant")}</span>
          </button>
          <button
            type="button"
            className="map-compare-toggle"
            aria-expanded={comparisonActive}
            onClick={onToggleComparisonPanel}
          >
            <CompareHexagonsIcon aria-hidden="true" />
            <span>{t("common.compare")}</span>
          </button>
        </>
      )}
      {showHexagonRoutesToggle && (
        <label className="route-toggle hidden items-center gap-2 font-sans text-[13px] leading-5 font-[450] text-ink [&_input]:size-4.25 [&_input]:accent-primary [&_svg]:size-4 [&_svg]:shrink-0">
          <input
            type="checkbox"
            checked={routesEnabled}
            onChange={(event) => onRoutesChange(event.target.checked)}
          />{" "}
          <BusIcon aria-hidden="true" /> {t("map.routes")}
        </label>
      )}
      <button
        ref={expandRef}
        className={`expand-map-button ml-auto inline-flex min-h-9 shrink-0 items-center justify-center gap-2 rounded-full px-3.5 py-2.5 text-xs font-semibold max-[420px]:gap-1.5 max-[420px]:px-3 max-[420px]:text-[11px] [&_svg]:size-3.5 [&_svg]:shrink-0 ${expanded ? "map-exit bg-primary text-white hover:bg-okil-hover" : "bg-fill text-on-fill hover:bg-fill-hover"}`}
        aria-label={expanded ? t("map.backToPage") : t("map.expand")}
        title={expanded ? t("map.backToPage") : t("map.expand")}
        aria-expanded={expanded}
        onClick={onToggleExpanded}
      >
        {expanded ? <Minimize2 /> : <Expand />}{" "}
        {!expanded && t("map.expand")}
      </button>
    </div>
  );
}
