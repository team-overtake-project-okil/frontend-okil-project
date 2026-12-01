import {
  ChatBubbleLeftRightIcon,
  Square3Stack3DIcon,
  Squares2X2Icon,
} from "@heroicons/react/24/outline";
import { useTranslation } from "react-i18next";
// Панель над картою: пошук адреси, пріоритети, маршрути і розгортання
import { useState, type Ref } from "react";
import BusIcon from "../../icons/bus";
import Expand from "../../icons/arrows-pointing-out";
import Minimize2 from "../../icons/arrows-pointing-in";
import SlidersHorizontal from "../../icons/adjustments-horizontal";
import { AddressSearch } from "../address/AddressSearch";
import { fillButton } from "./chrome";
import type { AddressSuggestion } from "../../services/geocoding";
import { cn } from "cn";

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
  onDismissPanel: () => void;
  compact: boolean;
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
  compact,
  toggleRef,
  expandRef,
}: MapToolbarProps) {
  const { t } = useTranslation();
  const [toolsOpen, setToolsOpen] = useState(false);
  return (
    <div className="map-toolbar pointer-events-none absolute inset-x-3 top-3 z-30 flex items-start justify-end gap-2 bg-transparent p-0 max-[700px]:inset-x-2.5 max-[700px]:top-2.5 *:pointer-events-auto">
      <AddressSearch
        className="hidden"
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
            aria-label={t("map.tools")}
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
              {t("map.priorities")}
              {dirty ? " •" : ""}
            </button>
            <label className="map-tools-route">
              <input
                type="checkbox"
                checked={routesEnabled}
                onChange={(event) => onRoutesChange(event.target.checked)}
              />
              <BusIcon aria-hidden="true" /> {t("map.routes")}
            </label>
            <button
              type="button"
              role="menuitem"
              popoverTarget="map-tools-menu"
              popoverTargetAction="hide"
              aria-expanded={comparisonActive}
              onClick={() => {
                if (chatOpen) onToggleChat();
                if (panelOpen) onDismissPanel();
                onToggleComparisonPanel();
              }}
            >
              <Square3Stack3DIcon aria-hidden="true" />
              {t("map.compare")}
            </button>
            <button
              type="button"
              role="menuitem"
              popoverTarget="map-tools-menu"
              popoverTargetAction="hide"
              aria-pressed={chatOpen}
              onClick={() => {
                if (panelOpen) onDismissPanel();
                onToggleChat();
              }}
            >
              <ChatBubbleLeftRightIcon aria-hidden="true" />
              {t("assessment.assistant")}
            </button>
          </div>
        </>
      )}
      <button
        ref={toggleRef}
        className="secondary-button hidden min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 text-[13px] font-medium text-ink hover:bg-wash [&_svg]:size-4 [&_svg]:shrink-0"
        aria-expanded={panelOpen}
        aria-controls="weights-panel"
        onClick={onTogglePanel}
      >
        <SlidersHorizontal aria-hidden="true" />
        <span className="priorities-label inline-flex min-w-0 items-center">
          {t("map.priorities")}
          <span
            className={`priorities-mark inline-grid grid-cols-[0fr] opacity-0 transition-[grid-template-columns,opacity] duration-200 ${dirty ? "is-on grid-cols-[1fr] opacity-100" : ""}`}
            aria-hidden={dirty ? undefined : true}
            aria-label={dirty ? t("map.unsaved") : undefined}
          >
            <span className="min-w-0 overflow-hidden">
              <span className="priorities-mark-dot block pl-[0.4em]">•</span>
            </span>
          </span>
        </span>
      </button>
      <button
        type="button"
        className="map-chat-toggle border-[light-dark(#425c49,#3e5c4b)]! bg-[light-dark(#425c49,#24382e)]! text-[light-dark(#fff,#e7f2eb)]! hover:bg-[light-dark(#344d3c,#315244)]! aria-pressed:border-assistant-border! aria-pressed:bg-assistant-soft! aria-pressed:text-assistant-ink!"
        aria-pressed={chatOpen}
        aria-controls="okil-chat"
        onClick={onToggleChat}
      >
        <ChatBubbleLeftRightIcon aria-hidden="true" />
        <span>{t("assessment.assistant")}</span>
      </button>
      <button
        type="button"
        className="map-compare-toggle"
        aria-expanded={comparisonActive}
        onClick={onToggleComparisonPanel}
      >
        <Square3Stack3DIcon aria-hidden="true" />
        <span>{t("map.compare")}</span>
      </button>
      <label className="route-toggle hidden items-center gap-2 font-sans text-[13px] leading-5 font-[450] text-ink [&_input]:size-4.25 [&_input]:accent-[#829b88] [&_svg]:size-4 [&_svg]:shrink-0">
        <input
          type="checkbox"
          checked={routesEnabled}
          onChange={(event) => onRoutesChange(event.target.checked)}
        />{" "}
        <BusIcon aria-hidden="true" /> {t("map.routes")}
      </label>
      <button
        ref={expandRef}
        className={cn(
          "expand-map-button",
          fillButton,
          "ml-auto min-h-9 shrink-0 px-3.5 text-xs font-semibold max-[420px]:gap-1.5 max-[420px]:px-3 max-[420px]:text-[11px] [&_svg]:size-3.5 [&_svg]:shrink-0",
          expanded && "map-exit",
        )}
        aria-label={expanded ? t("map.collapse") : t("map.expand")}
        title={expanded ? t("map.collapse") : t("map.expand")}
        aria-expanded={expanded}
        onClick={onToggleExpanded}
      >
        {expanded ? <Minimize2 /> : <Expand />} {!expanded && t("map.expand")}
      </button>
    </div>
  );
}
