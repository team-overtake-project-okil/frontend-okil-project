import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import { CategoryWeightSlider } from "./TogglerCard";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "cn";
import {
  ArrowRightIcon,
  MapPinIcon,
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { AddressSearch } from "../address/AddressSearch";
import { MAX_ANCHORS, type MobilityAnchor } from "../../lib/mobilityAnchors";
import type { AddressSuggestion } from "../../services/geocoding";
import { Switch } from "../ui/switch";
import { MobilityPresetPicker } from "./MobilityPresetPicker";
import { displayPlaceAddress, displayPlaceLabel, presetTitle } from "../../i18n/places";
import { useAnimatedDialog } from "../../lib/useAnimatedDialog";
import "./AnchorPoints.css";

export interface AnchorPointsProps {
  mobilityValue?: number;
  onMobilityValueChange?: (value: number) => void;
  personalRoutesEnabled: boolean;
  onPersonalRoutesChange: (enabled: boolean) => void;
  selectedPresetId: string | null;
  presetModified: boolean;
  onSelectPreset: (id: string) => void;
  anchors: MobilityAnchor[];
  onSaveAnchor: (anchor: MobilityAnchor) => void;
  onRemoveAnchor: (id: string) => void;
  pickingAnchor: string | null;
  onPickAnchor: (id: string | null, label?: string) => void;
}

export function AnchorPoints({
  mobilityValue = 20,
  onMobilityValueChange,
  personalRoutesEnabled,
  onPersonalRoutesChange,
  selectedPresetId,
  presetModified,
  onSelectPreset,
  anchors,
  onSaveAnchor,
  onRemoveAnchor,
  pickingAnchor,
  onPickAnchor,
}: AnchorPointsProps) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const [editing, setEditing] = useState<string | null>(null);
  const [choosingPreset, setChoosingPreset] = useState(false);
  const needsSetup = selectedPresetId === null && anchors.length === 0;
  const presetName =
    selectedPresetId && selectedPresetId !== "custom"
      ? presetTitle(t, selectedPresetId)
      : selectedPresetId === "custom"
        ? t("presets.custom.title")
        : undefined;
  const [label, setLabel] = useState("");
  const [address, setAddress] = useState<AddressSuggestion | null>(null);
  const [error, setError] = useState("");
  const { dialogRef: editorRef, closeDialog } = useAnimatedDialog(
    editing !== null && pickingAnchor === null,
  );
  const current = anchors.find((point) => point.id === editing);
  const start = (point?: MobilityAnchor) => {
    onPickAnchor(null);
    setEditing(point?.id ?? "new");
    setLabel(point?.label ?? "");
    setAddress(null);
    setError("");
  };
  const close = () => {
    setEditing(null);
    onPickAnchor(null);
    setError("");
  };
  const save = () => {
    const location = address ?? current;
    if (!location) {
      setError(t("map.placeMissing"));
      return;
    }
    const point: MobilityAnchor = {
      id: current?.id ?? crypto.randomUUID(),
      label:
        label.trim() || address?.address || current?.label || t("map.mapPlaceFallback"),
      lat: location.lat,
      lng: location.lng,
      source: address ? "address" : (current?.source ?? "address"),
      address: address?.address ?? current?.address,
    };
    closeDialog(() => {
      onSaveAnchor(point);
      close();
    });
  };
  return (
    <section
      className={needsSetup ? "anchor-section needs-setup" : "anchor-section"}
      aria-labelledby="anchor-heading"
    >
      <div
        className={cn(
          "anchor-heading",
          !needsSetup && !personalRoutesEnabled && "opacity-50",
        )}
      >
        <div>
          <h3 id="anchor-heading" className="weight-category-title">
            {t("categories.mobility")}
          </h3>
          <p
            className="weight-category-description text-xs"
            id="anchor-description"
          >
            {t("map.routesToPlaces")}
          </p>
        </div>
        <div className="anchor-heading-controls">
          {!personalRoutesEnabled && anchors.length > 0 && (
            <TooltipProvider delay={300}>
              <Tooltip>
                <TooltipTrigger
                  className="anchor-saved"
                  aria-label={t("map.placesSaved")}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 3h12l4 4v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2Z"
                    />
                    <path strokeLinejoin="round" d="M7 3v6h10V3M7 21v-8h10v8" />
                    <path strokeLinecap="round" d="M14 5v2" />
                  </svg>
                </TooltipTrigger>
                <TooltipContent>{t("map.placesSaved")}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          {needsSetup ? (
            <button
              type="button"
              className="assessment-ask assessment-ask-inline"
              aria-haspopup="dialog"
              onClick={() => setChoosingPreset(true)}
            >
              {t("map.choose")} <ArrowRightIcon aria-hidden="true" />
            </button>
          ) : (
            <Switch
              checked={personalRoutesEnabled}
              onCheckedChange={onPersonalRoutesChange}
              aria-labelledby="anchor-heading"
              aria-describedby="anchor-description"
            />
          )}
        </div>
      </div>
      <CategoryWeightSlider
        value={mobilityValue}
        disabled={!personalRoutesEnabled}
        title={t("categories.mobility")}
        onValueChange={(value) => onMobilityValueChange?.(value)}
      />
      {choosingPreset && (
        <MobilityPresetPicker
          selectedPresetId={selectedPresetId}
          hasPlaces={anchors.length > 0}
          onClose={() => setChoosingPreset(false)}
          onSelect={(id) => {
            onSelectPreset(id);
            if (needsSetup) onPersonalRoutesChange(true);
            setChoosingPreset(false);
            setEditing(null);
            onPickAnchor(null);
          }}
        />
      )}
      {personalRoutesEnabled ? (
        <div className="anchor-feature-content">
          <div className="anchor-locations-heading">
            <button
              type="button"
              className="anchor-preset-trigger"
              onClick={() => setChoosingPreset(true)}
              aria-label={
                presetName ? t("map.changeSet", { title: presetName }) : t("map.chooseSet")
              }
              title={
                presetModified
                  ? t("map.setEdited")
                  : t("map.changePlaces")
              }
            >
              <span>
                <motion.span
                  key={presetName ?? "custom"}
                  initial={{ opacity: reduceMotion ? 1 : 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: reduceMotion ? 0 : 0.18 }}
                >
                  {presetName ?? t("map.chooseSet")}
                </motion.span>
                {presetModified && (
                  <span className="anchor-preset-modified">{t("map.edited")}</span>
                )}
              </span>
              <PencilSquareIcon aria-hidden="true" />
            </button>
            <span
              className="anchor-count"
              aria-label={t("map.ofPlaces", { count: anchors.length, total: MAX_ANCHORS })}
            >
              {anchors.length}/{MAX_ANCHORS}
            </span>
          </div>
          {anchors.length === 0 && editing === null && (
            <div className="anchor-empty">
              <MapPinIcon aria-hidden="true" />
              <strong>{t("map.placesTitle")}</strong>
              <p>{t("map.placesLead")}</p>
            </div>
          )}
          <motion.ul layout={!reduceMotion} className="anchor-list">
            <AnimatePresence initial={false} mode="popLayout">
            {anchors.map((point) => (
              <motion.li
                key={point.id}
                layout={reduceMotion ? false : "position"}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.18 }}
              >
                <span className="anchor-pin">
                  <MapPinIcon aria-hidden="true" />
                </span>
                <div className="anchor-details">
                  <strong>{displayPlaceLabel(t, point)}</strong>
                  <span>
                    {displayPlaceAddress(t, point) ??
                      (point.source === "preset"
                        ? t("map.fromSet")
                        : point.source === "default"
                          ? t("map.startingPoint")
                          : point.source === "map"
                            ? t("map.pickedOnMap")
                            : t("map.pickedByAddress"))}
                  </span>
                </div>
                <button
                  type="button"
                  className="anchor-icon"
                  aria-label={t("map.editPlace", { label: displayPlaceLabel(t, point) })}
                  onClick={() => start(point)}
                >
                  <PencilSquareIcon />
                </button>
                <button
                  type="button"
                  className="anchor-icon"
                  aria-label={t("map.deletePlace", { label: displayPlaceLabel(t, point) })}
                  title={t("map.deletePlaceTitle")}
                  onClick={() => {
                    onRemoveAnchor(point.id);
                    if (editing === point.id) close();
                  }}
                >
                  <TrashIcon />
                </button>
              </motion.li>
            ))}
            </AnimatePresence>
          </motion.ul>
          {pickingAnchor !== null ? (
            <div className="anchor-picking" role="status">
              <MapPinIcon />
              <p>{t("map.pickOnMapHelp")}</p>
              <button type="button" onClick={close}>
                {t("common.cancel")}
              </button>
            </div>
          ) : editing !== null ? (
            <dialog
              ref={editorRef}
              className="anchor-editor"
              aria-labelledby="anchor-editor-title"
              onCancel={(event) => {
                event.preventDefault();
                closeDialog(close);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape" || event.key === "Tab")
                  event.stopPropagation();
              }}
              onClick={(event) => {
                if (event.target !== event.currentTarget) return;
                const bounds = event.currentTarget.getBoundingClientRect();
                if (
                  event.clientX < bounds.left ||
                  event.clientX > bounds.right ||
                  event.clientY < bounds.top ||
                  event.clientY > bounds.bottom
                )
                  closeDialog(close);
              }}
            >
              <div className="anchor-editor-heading">
                <div>
                  <h3 id="anchor-editor-title">
                    {current ? t("map.editPlaceTitle") : t("map.newPlace")}
                  </h3>
                  <p>{t("map.placeHint")}</p>
                </div>
                <button
                  className="anchor-icon"
                  type="button"
                  aria-label={t("map.closeEditor")}
                  onClick={() => closeDialog(close)}
                >
                  <XMarkIcon />
                </button>
              </div>
              <label className="anchor-name">
                {t("map.placeName")} <span>{t("map.optional")}</span>
                <input
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                  placeholder={t("map.placeNamePlaceholder")}
                  maxLength={100}
                  autoFocus
                />
              </label>
              <AddressSearch
                onLocationChange={setAddress}
                selectedAddress={address}
              />
              {error && (
                <p role="alert" className="anchor-error">
                  {error}
                </p>
              )}
              <div className="anchor-editor-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    closeDialog(() => {
                      setEditing(null);
                      onPickAnchor(current?.id ?? "new", label.trim());
                    })
                  }
                >
                  <MapPinIcon />
                  {t("map.onTheMap")}
                </button>
                <button type="button" className="primary-button" onClick={save}>
                  {current ? t("common.save") : t("common.add")}
                </button>
              </div>
            </dialog>
          ) : (
            <button
              type="button"
              className="anchor-add"
              disabled={anchors.length >= MAX_ANCHORS}
              onClick={() => start()}
            >
              <PlusIcon />
              {anchors.length >= MAX_ANCHORS
                ? t("map.allPlaces")
                : anchors.length === 0
                  ? t("map.addFirst")
                  : t("map.addPlace")}
            </button>
          )}
        </div>
      ) : null}
    </section>
  );
}
