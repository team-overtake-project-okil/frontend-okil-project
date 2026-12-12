import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AcademicCapIcon,
  BuildingOffice2Icon,
  GlobeAltIcon,
  AdjustmentsHorizontalIcon,
  CheckIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { mobilityPresets } from "../../lib/mobilityPresets";
import { presetDescription, presetPointAddress, presetPointLabel, presetTitle } from "../../i18n/places";
import { useAnimatedDialog } from "../../lib/useAnimatedDialog";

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
  const reducedMotion = useReducedMotion();
  const preset = mobilityPresets.find((item) => item.id === choice);
  return (
    <dialog
      ref={dialogRef}
      className="anchor-editor anchor-preset-picker"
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
      <div className="anchor-editor-heading">
        <div>
          <h3 id="preset-picker-title">{t("map.presetQuestion")}</h3>
          <p>{t("map.presetLead")}</p>
        </div>
        <button
          type="button"
          className="anchor-icon"
          aria-label={t("map.closePreset")}
          onClick={() => closeDialog(onClose)}
        >
          <XMarkIcon />
        </button>
      </div>
      <div className="anchor-preset-body">
        <div
          className="anchor-preset-options"
          role="group"
          aria-label={t("map.placeSets")}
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
                className="anchor-preset-option"
                aria-pressed={choice === item.id}
                onClick={() => setChoice(item.id)}
              >
                <Icon className="anchor-preset-symbol" aria-hidden="true" />
                <span>
                  <strong>{presetTitle(t, item.id)}</strong>
                  <small>{presetDescription(t, item.id)}</small>
                </span>
                <CheckIcon className="anchor-preset-check" aria-hidden="true" />
              </button>
            );
          })}
          <button
            type="button"
            className="anchor-preset-option anchor-preset-custom"
            aria-pressed={choice === "custom"}
            onClick={() => setChoice("custom")}
          >
            <AdjustmentsHorizontalIcon
              className="anchor-preset-symbol"
              aria-hidden="true"
            />
            <span>
              <strong>{t("presets.custom.title")}</strong>
              <small>
                {hasPlaces ? t("map.keepPlaces") : t("map.ownPlaces")}
              </small>
            </span>
            <CheckIcon className="anchor-preset-check" aria-hidden="true" />
          </button>
        </div>
        <AnimatePresence initial={false}>
          {preset && (
            <motion.div
              key="preset-preview"
              className="anchor-preset-preview-reveal"
              initial={reducedMotion ? false : { height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0, transition: { duration: reducedMotion ? 0 : 0.14 } }}
              transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.22, 0.82, 0.24, 1] }}
            >
              <div className="anchor-preset-preview">
                <h4>{t("map.placesInSet", { count: preset.points.length })}</h4>
                <ul>
                  {preset.points.map((point, index) => (
                    <motion.li
                      key={`${preset.id}:${point.id}`}
                      initial={reducedMotion ? false : { opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: reducedMotion ? 0 : 0.16, delay: reducedMotion ? 0 : index * 0.035 }}
                    >
                      <strong>{presetPointLabel(t, preset.id, point.id, point.label)}</strong>
                      <span>{presetPointAddress(t, preset.id, point.id, point.address)}</span>
                    </motion.li>
                  ))}
                </ul>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <p className="anchor-preset-help">
          {hasPlaces && preset ? t("map.replaceSet") : t("map.editSet")}
        </p>
      </div>
      <div className="anchor-editor-actions">
        <button
          type="button"
          className="secondary-button"
          onClick={() => closeDialog(onClose)}
        >
          {t("common.back")}
        </button>
        <button
          type="button"
          className="primary-button"
          disabled={!choice}
          onClick={() => {
            if (choice) closeDialog(() => onSelect(choice));
          }}
        >
          {choice === "custom" ? t("map.customize") : t("map.useSet")}
        </button>
      </div>
    </dialog>
  );
}
