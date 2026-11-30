import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AcademicCapIcon,
  BuildingOffice2Icon,
  GlobeAltIcon,
  AdjustmentsHorizontalIcon,
  CheckIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { mobilityPresets } from "../../lib/mobilityPresets";
import { useAnimatedDialog } from "../../lib/useAnimatedDialog";
import { anchorDialog, fillButton, surfaceButton } from "./chrome";

interface MobilityPresetPickerProps {
  selectedPresetId: string | null;
  hasPlaces: boolean;
  onSelect: (id: string) => void;
  onClose: () => void;
}

export function MobilityPresetPicker({
  selectedPresetId,
  hasPlaces,
  onSelect,
  onClose,
}: MobilityPresetPickerProps) {
  const { t } = useTranslation();
  const { dialogRef, closeDialog } = useAnimatedDialog(true);
  const [choice, setChoice] = useState(selectedPresetId);
  const preset = mobilityPresets.find((item) => item.id === choice);
  return (
    <dialog
      ref={dialogRef}
      className={`anchor-editor anchor-preset-picker ${anchorDialog} w-[min(620px,calc(100vw-32px))] open:flex open:flex-col open:overflow-hidden`}
      aria-labelledby="preset-picker-title"
      onCancel={(event) => {
        event.preventDefault();
        closeDialog(onClose);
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
          closeDialog(onClose);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" || event.key === "Tab")
          event.stopPropagation();
      }}
    >
      <div className="anchor-editor-heading mb-6 flex shrink-0 items-start justify-between gap-4">
        <div>
          <h3
            id="preset-picker-title"
            className="m-0 text-xl leading-[1.4] font-semibold tracking-tight"
          >
            {t("presets.title")}
          </h3>
          <p className="mt-1.75 mb-0 text-[13px] leading-normal text-muted-ink">
            {t("presets.lead")}
          </p>
        </div>
        <button
          type="button"
          className="anchor-icon grid size-8 shrink-0 place-items-center rounded-full text-muted-ink hover:bg-[#e9eeeb] hover:text-[#415e49] [&_svg]:size-4.5"
          aria-label={t("presets.close")}
          onClick={() => closeDialog(onClose)}
        >
          <XMarkIcon />
        </button>
      </div>
      <div className="anchor-preset-body min-h-0 overflow-y-auto overscroll-contain">
        <div
          className="anchor-preset-options grid grid-cols-2 gap-2 max-[480px]:grid-cols-1"
          role="group"
          aria-label={t("presets.group")}
        >
          {mobilityPresets.map((item) => {
            const Icon =
              item.kind === "study"
                ? AcademicCapIcon
                : item.kind === "city"
                  ? BuildingOffice2Icon
                  : GlobeAltIcon;
            return (
              <button
                key={item.id}
                type="button"
                className="anchor-preset-option relative flex items-start gap-2.5 rounded-xl border border-[#e0e6e2] bg-white px-3.25 py-3.75 text-left hover:border-[#c4d3c8] hover:bg-[#f0f4f1] aria-pressed:border-[#7e9c88] aria-pressed:bg-[#e9f0eb] max-[480px]:p-3 [&_span]:grid [&_span]:gap-1.25 [&_span]:pr-2.5 [&_strong]:text-[13px] [&_strong]:leading-normal [&_strong]:font-medium [&_strong]:text-[#343638] [&_small]:text-[11px] [&_small]:leading-normal [&_small]:text-muted-ink"
                aria-pressed={choice === item.id}
                onClick={() => setChoice(item.id)}
              >
                <Icon
                  className="anchor-preset-symbol mt-px size-5.25 shrink-0 text-[#7e9c88]"
                  aria-hidden="true"
                />
                <span>
                  <strong>{t(`presets.${item.id}.title`)}</strong>
                  <small>{t(`presets.${item.id}.description`)}</small>
                </span>
                {choice === item.id && (
                  <CheckIcon
                    className="anchor-preset-check absolute top-3 right-2.25 size-3.5 text-[#415e49]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
          <button
            type="button"
            className="anchor-preset-option anchor-preset-custom relative col-span-full flex items-start gap-2.5 rounded-xl border border-[#e0e6e2] bg-white px-3.25 py-3.75 text-left hover:border-[#c4d3c8] hover:bg-[#f0f4f1] aria-pressed:border-[#7e9c88] aria-pressed:bg-[#e9f0eb] [&_span]:grid [&_span]:gap-1.25 [&_span]:pr-2.5 [&_strong]:text-[13px] [&_strong]:font-medium [&_strong]:text-[#343638] [&_small]:text-[11px] [&_small]:text-muted-ink"
            aria-pressed={choice === "custom"}
            onClick={() => setChoice("custom")}
          >
            <AdjustmentsHorizontalIcon
              className="anchor-preset-symbol mt-px size-5.25 shrink-0 text-[#7e9c88]"
              aria-hidden="true"
            />
            <span>
              <strong>{t("anchors.custom")}</strong>
              <small>
                {hasPlaces ? t("presets.customKeep") : t("presets.customEmpty")}
              </small>
            </span>
            {choice === "custom" && (
              <CheckIcon
                className="anchor-preset-check absolute top-3 right-2.25 size-3.5 text-[#415e49]"
                aria-hidden="true"
              />
            )}
          </button>
        </div>
        {preset && (
          <div className="anchor-preset-preview mt-4.5 rounded-xl bg-[#f0f4f1] p-4">
            <h4 className="mb-3 text-xs font-medium text-[#415e49]">
              {t("presets.places", { count: preset.points.length })}
            </h4>
            <ul className="m-0 grid list-none gap-3 p-0 [&_li]:grid [&_li]:gap-0.75 [&_strong]:text-xs [&_strong]:font-medium [&_span]:text-[11px] [&_span]:text-muted-ink">
              {preset.points.map((point) => (
                <li key={point.id}>
                  <strong>{point.label}</strong>
                  <span>{point.address}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="anchor-preset-help my-4.5 text-xs leading-[1.6] text-muted-ink">
          {hasPlaces && preset ? t("presets.replace") : t("presets.editable")}
        </p>
      </div>
      <div className="anchor-editor-actions flex shrink-0 items-center justify-between gap-3 border-t border-[#e3e8e4] pt-5 max-[480px]:gap-2 [&_button]:min-h-10.5 [&_button]:px-5 [&_button]:text-[13px] max-[480px]:[&_button]:px-3.5">
        <button
          type="button"
          className={`secondary-button ${surfaceButton}`}
          onClick={() => closeDialog(onClose)}
        >
          {t("common.back")}
        </button>
        <button
          type="button"
          className={`primary-button ${fillButton} bg-[#415e49] hover:bg-[#354e3c]`}
          disabled={!choice}
          onClick={() => {
            if (choice) closeDialog(() => onSelect(choice));
          }}
        >
          {choice === "custom" ? t("presets.configure") : t("presets.use")}
        </button>
      </div>
    </dialog>
  );
}
