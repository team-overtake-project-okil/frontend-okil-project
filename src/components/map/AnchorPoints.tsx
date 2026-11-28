import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import { CategoryWeightSlider } from "./TogglerCard";
import { useState } from "react";
import { useTranslation } from "react-i18next";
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
  const [editing, setEditing] = useState<string | null>(null);
  const [choosingPreset, setChoosingPreset] = useState(false);
  const needsSetup = selectedPresetId === null && anchors.length === 0;
  const presetTitle =
    selectedPresetId === "custom"
      ? t("anchors.custom")
      : selectedPresetId
        ? t(`presets.${selectedPresetId}.title`)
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
      setError(t("anchors.missingLocation"));
      return;
    }
    const point: MobilityAnchor = {
      id: current?.id ?? crypto.randomUUID(),
      label:
        label.trim() ||
        address?.address ||
        current?.label ||
        t("anchors.mapPlace"),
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
            {t("anchors.routesTo")}
          </p>
        </div>
        <div className="anchor-heading-controls">
          {!personalRoutesEnabled && anchors.length > 0 && (
            <TooltipProvider delay={300}>
              <Tooltip>
                <TooltipTrigger
                  className="anchor-saved"
                  aria-label={t("anchors.saved")}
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
                <TooltipContent>{t("anchors.saved")}</TooltipContent>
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
              {t("anchors.choose")} <ArrowRightIcon aria-hidden="true" />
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
                presetTitle
                  ? t("anchors.changePreset", { title: presetTitle })
                  : t("anchors.choosePreset")
              }
              title={
                presetModified
                  ? t("anchors.modifiedTitle")
                  : t("anchors.changePlaces")
              }
            >
              <span>
                {presetTitle ?? t("anchors.choosePreset")}
                {presetModified && (
                  <span className="anchor-preset-modified">
                    {" "}
                    {t("anchors.modified")}
                  </span>
                )}
              </span>
              <PencilSquareIcon aria-hidden="true" />
            </button>
            <span
              className="anchor-count"
              aria-label={t("anchors.count", {
                count: anchors.length,
                max: MAX_ANCHORS,
              })}
            >
              {anchors.length}/{MAX_ANCHORS}
            </span>
          </div>
          {anchors.length === 0 && editing === null && (
            <div className="anchor-empty">
              <MapPinIcon aria-hidden="true" />
              <strong>{t("anchors.emptyTitle")}</strong>
              <p>{t("anchors.emptyText")}</p>
            </div>
          )}
          <ul className="anchor-list">
            {anchors.map((point) => (
              <li key={point.id}>
                <span className="anchor-pin">
                  <MapPinIcon aria-hidden="true" />
                </span>
                <div className="anchor-details">
                  <strong>{point.label}</strong>
                  <span>
                    {point.address ??
                      (point.source === "preset"
                        ? t("anchors.fromPreset")
                        : point.source === "default"
                          ? t("anchors.initial")
                          : point.source === "map"
                            ? t("anchors.fromMap")
                            : t("anchors.fromAddress"))}
                  </span>
                </div>
                <button
                  type="button"
                  className="anchor-icon"
                  aria-label={t("anchors.editNamed", { label: point.label })}
                  onClick={() => start(point)}
                >
                  <PencilSquareIcon />
                </button>
                <button
                  type="button"
                  className="anchor-icon"
                  aria-label={t("anchors.removeNamed", { label: point.label })}
                  title={t("anchors.removePlace")}
                  onClick={() => {
                    onRemoveAnchor(point.id);
                    if (editing === point.id) close();
                  }}
                >
                  <TrashIcon />
                </button>
              </li>
            ))}
          </ul>
          {pickingAnchor !== null ? (
            <div className="anchor-picking" role="status">
              <MapPinIcon />
              <p>{t("anchors.picking")}</p>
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
                    {current ? t("anchors.editPlace") : t("anchors.newPlace")}
                  </h3>
                  <p>{t("anchors.placeHint")}</p>
                </div>
                <button
                  className="anchor-icon"
                  type="button"
                  aria-label={t("anchors.closeEditor")}
                  onClick={() => closeDialog(close)}
                >
                  <XMarkIcon />
                </button>
              </div>
              <label className="anchor-name">
                {t("anchors.placeName")} <span>{t("anchors.optional")}</span>
                <input
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                  placeholder={t("anchors.namePlaceholder")}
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
                  {t("anchors.onMap")}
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
                ? t("anchors.allAdded")
                : anchors.length === 0
                  ? t("anchors.addFirst")
                  : t("anchors.addPlace")}
            </button>
          )}
        </div>
      ) : null}
    </section>
  );
}
