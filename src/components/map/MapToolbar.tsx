import { ChatBubbleLeftRightIcon, Squares2X2Icon } from "@heroicons/react/24/outline";
// Панель над картою: пошук адреси, пріоритети, маршрути і розгортання
import { useState, type Ref } from "react";
import BusIcon from "../../icons/bus";
import CompareHexagonsIcon from "../../icons/compare-hexagons";
import Expand from "../../icons/arrows-pointing-out";
import Minimize2 from "../../icons/arrows-pointing-in";
import SlidersHorizontal from "../../icons/adjustments-horizontal";
import { AddressSearch } from "../address/AddressSearch";
import { secondaryButton } from "./chrome";
import type { AddressSuggestion } from "../../services/geocoding";

// Re-enable once hexagon and destination routes use matching segment geometry.
const showHexagonRoutesToggle = false;

interface MapToolbarProps {
  chatOpen: boolean;
  onToggleChat: () => void;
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
  const [toolsOpen, setToolsOpen] = useState(false);
  return (
    <div className="map-toolbar pointer-events-none absolute inset-x-3 top-3 z-30 flex items-start justify-end gap-2 bg-transparent p-0 max-[700px]:inset-x-2.5 max-[700px]:top-2.5 *:pointer-events-auto">
      <AddressSearch
        selectedAddress={searchedLocation}
        onLocationChange={onAddressChange}
      />
      {compact && (
        <>
          <button
            type="button"
            className="map-tools-button"
            popoverTarget="map-tools-menu"
            aria-expanded={toolsOpen}
            aria-haspopup="menu"
            aria-label="Інструменти мапи"
          >
            <Squares2X2Icon aria-hidden="true" />
          </button>
          <div
            id="map-tools-menu"
            className="map-tools-menu"
            popover="auto"
            role="menu"
            onKeyDown={(event) => {
              if (event.key === "Escape") event.stopPropagation();
            }}
            onToggle={(event) => setToolsOpen(event.newState === "open")}
          >
            <button
              type="button"
              role="menuitem"
              popoverTarget="map-tools-menu"
              popoverTargetAction="hide"
              aria-expanded={panelOpen}
              onClick={() => {
                if (chatOpen) onToggleChat();
                onTogglePanel();
              }}
            >
              <SlidersHorizontal aria-hidden="true" />
              Пріоритети{dirty ? " •" : ""}
            </button>
            <button
              type="button"
              role="menuitem"
              popoverTarget="map-tools-menu"
              popoverTargetAction="hide"
              aria-expanded={comparisonActive}
              onClick={() => {
                if (chatOpen) onToggleChat();
                if (panelOpen) onDismissPanel?.();
                onToggleComparisonPanel();
              }}
            >
              <CompareHexagonsIcon aria-hidden="true" />
              Порівняти
            </button>
            <button
              type="button"
              role="menuitem"
              popoverTarget="map-tools-menu"
              popoverTargetAction="hide"
              aria-pressed={chatOpen}
              onClick={() => {
                if (panelOpen) onDismissPanel?.();
                onToggleChat();
              }}
            >
              <ChatBubbleLeftRightIcon aria-hidden="true" />
              Помічник Okil
            </button>
          </div>
        </>
      )}
      {!compact && !panelOpen && (
        <button
          ref={toggleRef}
          className={`${secondaryButton} hidden! [.map-expanded_&]:inline-flex!`}
          aria-expanded={false}
          aria-controls="weights-panel"
          onClick={onTogglePanel}
        >
          <SlidersHorizontal aria-hidden="true" />
          <span className="priorities-label inline-flex min-w-0 items-center">
            Пріоритети
            <span
              className={`priorities-mark inline-grid grid-cols-[0fr] opacity-0 transition-[grid-template-columns,opacity] duration-200 ${dirty ? "is-on grid-cols-[1fr] opacity-100" : ""}`}
              aria-hidden={dirty ? undefined : true}
              aria-label={dirty ? "Є незастосовані зміни" : undefined}
            >
              <span className="min-w-0 overflow-hidden">
                <span className="priorities-mark-dot block pl-[0.4em]">•</span>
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
            <span>Помічник Okil</span>
          </button>
          <button
            type="button"
            className="map-compare-toggle"
            aria-expanded={comparisonActive}
            onClick={onToggleComparisonPanel}
          >
            <CompareHexagonsIcon aria-hidden="true" />
            <span>Порівняти</span>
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
          <BusIcon aria-hidden="true" /> Маршрути
        </label>
      )}
      <button
        ref={expandRef}
        className={`expand-map-button ml-auto inline-flex min-h-9 shrink-0 items-center justify-center gap-2 rounded-full px-3.5 py-2.5 text-xs font-semibold max-[420px]:gap-1.5 max-[420px]:px-3 max-[420px]:text-[11px] [&_svg]:size-3.5 [&_svg]:shrink-0 ${expanded ? "map-exit bg-primary text-white hover:bg-okil-hover" : "bg-fill text-on-fill hover:bg-fill-hover"}`}
        aria-label={expanded ? "Повернутися до сторінки" : "Розгорнути"}
        title={expanded ? "Повернутися до сторінки" : "Розгорнути"}
        aria-expanded={expanded}
        onClick={onToggleExpanded}
      >
        {expanded ? <Minimize2 /> : <Expand />}{" "}
        {!expanded && "Розгорнути"}
      </button>
    </div>
  );
}
