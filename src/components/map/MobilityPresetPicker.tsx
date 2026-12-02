import { useState } from "react";
import { anchorDialog, anchorIcon, primaryButton, secondaryButton } from "./chrome";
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
  const { dialogRef, closeDialog } = useAnimatedDialog(true);
  const [choice, setChoice] = useState(selectedPresetId);
  const reducedMotion = useReducedMotion();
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
          <h3 id="preset-picker-title" className="m-0 text-xl leading-[1.4] font-semibold tracking-tight">Куди ви найчастіше їздите?</h3>
          <p className="mt-1.75 mb-0 text-[13px] leading-normal text-muted-ink">Оберіть стартовий набір або додайте свої місця.</p>
        </div>
        <button
          type="button"
          className={anchorIcon}
          aria-label="Закрити вибір набору"
          onClick={() => closeDialog(onClose)}
        >
          <XMarkIcon />
        </button>
      </div>
      <div className="anchor-preset-body min-h-0 overflow-y-auto overscroll-contain">
        <div
          className="anchor-preset-options grid grid-cols-2 gap-2 max-[480px]:grid-cols-1"
          role="group"
          aria-label="Набори місць"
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
                className="anchor-preset-option relative flex items-start gap-2.5 rounded-xl border border-[#e0e6e2] bg-white px-3.25 py-3.75 text-left transition-[background-color,border-color] duration-180 hover:border-[#c4d3c8] hover:bg-[#f0f4f1] aria-pressed:border-[#7e9c88] aria-pressed:bg-[#e9f0eb] aria-pressed:[&_.anchor-preset-check]:scale-100 aria-pressed:[&_.anchor-preset-check]:opacity-100 max-[480px]:p-3 [&_span]:grid [&_span]:gap-1.25 [&_span]:pr-2.5 [&_strong]:text-[13px] [&_strong]:leading-normal [&_strong]:font-medium [&_strong]:text-[#343638] [&_small]:text-[11px] [&_small]:leading-normal [&_small]:text-muted-ink"
                aria-pressed={choice === item.id}
                onClick={() => setChoice(item.id)}
              >
                <Icon className="anchor-preset-symbol mt-px size-5.25 shrink-0 text-[#7e9c88]" aria-hidden="true" />
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.description}</small>
                </span>
                <CheckIcon className="anchor-preset-check absolute top-3 right-2.25 size-3.5 scale-75 text-[#415e49] opacity-0 transition-[opacity,scale] duration-150" aria-hidden="true" />
              </button>
            );
          })}
          <button
            type="button"
            className="anchor-preset-option anchor-preset-custom relative col-span-full flex items-start gap-2.5 rounded-xl border border-[#e0e6e2] bg-white px-3.25 py-3.75 text-left transition-[background-color,border-color] duration-180 hover:border-[#c4d3c8] hover:bg-[#f0f4f1] aria-pressed:border-[#7e9c88] aria-pressed:bg-[#e9f0eb] aria-pressed:[&_.anchor-preset-check]:scale-100 aria-pressed:[&_.anchor-preset-check]:opacity-100 [&_span]:grid [&_span]:gap-1.25 [&_span]:pr-2.5 [&_strong]:text-[13px] [&_strong]:font-medium [&_strong]:text-[#343638] [&_small]:text-[11px] [&_small]:text-muted-ink"
            aria-pressed={choice === "custom"}
            onClick={() => setChoice("custom")}
          >
            <AdjustmentsHorizontalIcon
              className="anchor-preset-symbol mt-px size-5.25 shrink-0 text-[#7e9c88]"
              aria-hidden="true"
            />
            <span>
              <strong>Власний вибір</strong>
              <small>
                {hasPlaces
                  ? "Залиште поточні точки та налаштуйте під себе"
                  : "Дім, робота та інші важливі для вас місця"}
              </small>
            </span>
            <CheckIcon className="anchor-preset-check absolute top-3 right-2.25 size-3.5 scale-75 text-[#415e49] opacity-0 transition-[opacity,scale] duration-150" aria-hidden="true" />
          </button>
        </div>
        <AnimatePresence initial={false}>
          {preset && (
            <motion.div
              key="preset-preview"
              className="anchor-preset-preview-reveal overflow-hidden"
              initial={reducedMotion ? false : { height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0, transition: { duration: reducedMotion ? 0 : 0.14 } }}
              transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.22, 0.82, 0.24, 1] }}
            >
              <div className="anchor-preset-preview mt-4.5 rounded-xl bg-[#f0f4f1] p-4">
                <h4 className="mb-3 text-xs font-medium text-[#415e49]">Місця в наборі · {preset.points.length}</h4>
                <ul className="m-0 grid list-none gap-3 p-0 [&_li]:grid [&_li]:gap-0.75 [&_strong]:text-xs [&_strong]:font-medium [&_span]:text-[11px] [&_span]:text-muted-ink">
                  {preset.points.map((point, index) => (
                    <motion.li
                      key={`${preset.id}:${point.id}`}
                      initial={reducedMotion ? false : { opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: reducedMotion ? 0 : 0.16, delay: reducedMotion ? 0 : index * 0.035 }}
                    >
                      <strong>{point.label}</strong>
                      <span>{point.address}</span>
                    </motion.li>
                  ))}
                </ul>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <p className="anchor-preset-help my-4.5 text-xs leading-[1.6] text-muted-ink">
          {hasPlaces && preset
            ? "Цей набір замінить поточні точки. Після вибору їх можна змінити."
            : "Кожну точку можна змінити чи видалити, а також додати свої."}
        </p>
      </div>
      <div className="anchor-editor-actions flex shrink-0 items-center justify-between gap-3 border-t border-[#e3e8e4] pt-5 max-[480px]:gap-2 [&_button]:min-h-10.5 [&_button]:px-5 [&_button]:text-[13px] max-[480px]:[&_button]:px-3.5">
        <button
          type="button"
          className={secondaryButton}
          onClick={() => closeDialog(onClose)}
        >
          Назад
        </button>
        <button
          type="button"
          className={`${primaryButton} bg-[#415e49] hover:bg-[#354e3c]`}
          disabled={!choice}
          onClick={() => {
            if (choice) closeDialog(() => onSelect(choice));
          }}
        >
          {choice === "custom" ? "Налаштувати місця" : "Використати набір"}
        </button>
      </div>
    </dialog>
  );
}
