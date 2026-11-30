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
import {
  anchorDialog,
  fillButton,
  mapSwitch,
  surfaceButton,
} from "./chrome";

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
      className={
        needsSetup
          ? "anchor-section needs-setup flex flex-col gap-2 border-t border-line bg-[light-dark(#f2f7f3,#1c2822)] px-4 py-3 text-ink shadow-[inset_3px_0_#8ba995] [&_h3]:text-ink [&_p]:text-ink"
          : "anchor-section flex flex-col gap-2 border-t border-line px-4 py-3 text-ink"
      }
      aria-labelledby="anchor-heading"
    >
      <div
        className={cn(
          "anchor-heading flex items-center justify-between gap-3",
          !needsSetup && !personalRoutesEnabled && "opacity-50",
        )}
      >
        <div>
          <h3
            id="anchor-heading"
            className="weight-category-title m-0 flex items-center gap-1.75 text-[13px] leading-normal font-medium"
          >
            {t("categories.mobility")}
          </h3>
          <p
            className="weight-category-description m-0 text-xs leading-normal text-muted-ink"
            id="anchor-description"
          >
            {t("anchors.routesTo")}
          </p>
        </div>
        <div className="anchor-heading-controls flex shrink-0 items-center gap-2.5">
          {!personalRoutesEnabled && anchors.length > 0 && (
            <TooltipProvider delay={300}>
              <Tooltip>
                <TooltipTrigger
                  className="anchor-saved inline-flex shrink-0 text-[#7e9c88] [&_svg]:size-3.75"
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
              className={mapSwitch}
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
        <div className="anchor-feature-content mt-[calc(var(--category-block-padding,12px)-var(--category-gap,8px))] border-t border-[#e9edeb] pt-3.5">
          <div className="anchor-locations-heading flex items-center justify-between gap-3 text-xs font-medium text-[#415e49]">
            <button
              type="button"
              className="anchor-preset-trigger inline-flex min-w-0 items-center gap-1.75 rounded px-0 py-1.25 text-left text-xs font-medium text-[#415e49] hover:text-[#25392d] [&_span]:wrap-anywhere hover:[&_span]:underline hover:[&_span]:underline-offset-[3px] [&_svg]:size-3.75 [&_svg]:shrink-0 [&_svg]:text-[#7e9c88]"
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
              className="anchor-count rounded-lg bg-[#e9eeeb] px-2 py-1 text-xs whitespace-nowrap text-[#415e49] tabular-nums"
              aria-label={t("anchors.count", {
                count: anchors.length,
                max: MAX_ANCHORS,
              })}
            >
              {anchors.length}/{MAX_ANCHORS}
            </span>
          </div>
          {anchors.length === 0 && editing === null && (
            <div className="anchor-empty my-3.5 grid justify-items-start gap-1.75 rounded-xl bg-[#f0f4f1] p-4 [&_strong]:text-[13px] [&_strong]:font-medium [&_strong]:text-[#415e49] [&_svg]:mb-1 [&_svg]:size-6 [&_svg]:text-[#7e9c88] [&_p]:m-0 [&_p]:text-[11px] [&_p]:leading-normal [&_p]:text-muted-ink">
              <MapPinIcon aria-hidden="true" />
              <strong>{t("anchors.emptyTitle")}</strong>
              <p>{t("anchors.emptyText")}</p>
            </div>
          )}
          <ul className="anchor-list m-0 mb-3 list-none p-0 [&_li]:flex [&_li]:items-center [&_li]:gap-2 [&_li]:border-b [&_li]:border-[#e9edeb] [&_li]:py-3">
            {anchors.map((point) => (
              <li key={point.id}>
                <span className="anchor-pin grid size-8.5 h-9.5 shrink-0 place-items-center rounded-xl bg-[#e9eeeb] text-[#415e49] [&_svg]:size-4.75">
                  <MapPinIcon aria-hidden="true" />
                </span>
                <div className="anchor-details grid min-w-0 flex-1 gap-0.75 [&_strong]:text-[13px] [&_strong]:font-medium [&_strong]:wrap-anywhere [&_span]:text-[11px] [&_span]:text-muted-ink">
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
                  className="anchor-icon grid size-8 shrink-0 place-items-center rounded-full text-muted-ink hover:bg-[#e9eeeb] hover:text-[#415e49] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#7e9c88] disabled:cursor-not-allowed disabled:opacity-35 [&_svg]:size-4.5"
                  aria-label={t("anchors.editNamed", { label: point.label })}
                  onClick={() => start(point)}
                >
                  <PencilSquareIcon />
                </button>
                <button
                  type="button"
                  className="anchor-icon grid size-8 shrink-0 place-items-center rounded-full text-muted-ink hover:bg-[#e9eeeb] hover:text-[#415e49] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#7e9c88] disabled:cursor-not-allowed disabled:opacity-35 [&_svg]:size-4.5"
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
            <div
              className="anchor-picking rounded-xl bg-[#e9eeeb] p-3 text-xs leading-normal text-[#415e49] [&_button]:underline [&_button]:underline-offset-[3px] [&_p]:my-1.5 [&_svg]:size-4.5"
              role="status"
            >
              <MapPinIcon />
              <p>{t("anchors.picking")}</p>
              <button type="button" onClick={close}>
                {t("common.cancel")}
              </button>
            </div>
          ) : editing !== null ? (
            <dialog
              ref={editorRef}
              className={`anchor-editor ${anchorDialog}`}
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
              <div className="anchor-editor-heading mb-6 flex items-start justify-between gap-4">
                <div>
                  <h3
                    id="anchor-editor-title"
                    className="m-0 text-xl leading-[1.4] font-semibold tracking-tight max-[640px]:text-lg"
                  >
                    {current ? t("anchors.editPlace") : t("anchors.newPlace")}
                  </h3>
                  <p className="mt-1.75 mb-0 text-[13px] leading-normal text-muted-ink">
                    {t("anchors.placeHint")}
                  </p>
                </div>
                <button
                  className="anchor-icon grid size-8 shrink-0 place-items-center rounded-full text-muted-ink hover:bg-[#e9eeeb] hover:text-[#415e49] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#7e9c88] disabled:cursor-not-allowed disabled:opacity-35 [&_svg]:size-4.5"
                  type="button"
                  aria-label={t("anchors.closeEditor")}
                  onClick={() => closeDialog(close)}
                >
                  <XMarkIcon />
                </button>
              </div>
              <label className="anchor-name mb-4.5 block text-[13px] font-medium [&_span]:ml-1.5 [&_span]:text-xs [&_span]:font-normal [&_span]:text-muted-ink">
                {t("anchors.placeName")} <span>{t("anchors.optional")}</span>
                <input
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                  placeholder={t("anchors.namePlaceholder")}
                  className="mt-2 box-border block h-11 w-full rounded-xl border border-transparent bg-[#f0f3f1] px-3.25 py-2.5 font-sans text-sm leading-5.5 font-normal text-ink placeholder:text-muted-ink focus-visible:border-[#7e9c88] focus-visible:bg-surface focus-visible:shadow-[0_0_0_3px_#7e9c881a] focus-visible:outline-none max-[640px]:text-base"
                  maxLength={100}
                  autoFocus
                />
              </label>
              <AddressSearch
                variant="editor"
                onLocationChange={setAddress}
                selectedAddress={address}
              />
              {error && (
                <p role="alert" className="anchor-error mb-3 text-xs text-[#a34741]">
                  {error}
                </p>
              )}
              <div className="anchor-editor-actions flex items-center justify-between gap-3 border-t border-[#e3e8e4] pt-5 [&_button]:min-h-10.5 [&_button]:gap-1.75 [&_button]:px-5 [&_button]:text-[13px] [&_svg]:size-4.5">
                <button
                  type="button"
                  className={`secondary-button ${surfaceButton}`}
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
                <button
                  type="button"
                  className={`primary-button ${fillButton} bg-[#415e49] text-white hover:bg-[#354e3c]`}
                  onClick={save}
                >
                  {current ? t("common.save") : t("common.add")}
                </button>
              </div>
            </dialog>
          ) : (
            <button
              type="button"
              className="anchor-add flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#d5dfd8] bg-[#f0f4f1] text-[13px] font-medium text-[#415e49] hover:enabled:bg-[#e9eeeb] disabled:cursor-not-allowed disabled:opacity-35 [&_svg]:size-4.5"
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
