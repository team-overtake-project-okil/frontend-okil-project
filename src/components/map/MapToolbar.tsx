import {
  ChatBubbleLeftRightIcon,
  Square3Stack3DIcon,
} from "@heroicons/react/24/outline";
import { useTranslation } from "react-i18next";
// Панель над картою: пошук адреси, пріоритети, маршрути і розгортання
import type { Ref } from "react";
import BusIcon from "../../icons/bus";
import Expand from "../../icons/arrows-pointing-out";
import Minimize2 from "../../icons/arrows-pointing-in";
import SlidersHorizontal from "../../icons/adjustments-horizontal";
import { AddressSearch } from "../address/AddressSearch";
import type { AddressSuggestion } from "../../services/geocoding";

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
  toggleRef,
  expandRef,
}: MapToolbarProps) {
  const { t } = useTranslation();
  return (
    <div className="map-toolbar">
      {!expanded && (
        <div className="inline-map-info">
          <div className="inline-map-title">{t("map.indexTitle")}</div>
          <div className="inline-text">{t("map.pickCell")}</div>
        </div>
      )}
      <AddressSearch
        selectedAddress={searchedLocation}
        onLocationChange={onAddressChange}
      />
      <button
        ref={toggleRef}
        className="secondary-button"
        aria-expanded={panelOpen}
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
      <button
        type="button"
        className="map-chat-toggle"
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
      <label className="route-toggle">
        <input
          type="checkbox"
          checked={routesEnabled}
          onChange={(event) => onRoutesChange(event.target.checked)}
        />{" "}
        <BusIcon aria-hidden="true" /> {t("map.routes")}
      </label>
      <button
        ref={expandRef}
        className={`expand-map-button ${expanded ? "map-exit" : ""}`}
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
