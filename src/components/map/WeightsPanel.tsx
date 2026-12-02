// Бічна панель карти: ваги категорій і, замість них, маршрути вибраної зупинки
import type { Ref } from "react";
import { primaryButton, secondaryButton } from "./chrome";
import { motion, MotionConfig } from "motion/react";
import AdjustmentsHorizontal from "../../icons/adjustments-horizontal";
import XMark from "../../icons/x-mark";
import {
  lockedTogglerIds,
  togglerIds,
  type TogglerState,
  type TogglerStates,
} from "../../lib/assessmentWeights";
import { categoryLabels } from "../../lib/hexagonAssessment";
import type { HexStopProperties } from "../../lib/useStopsByHex";
import { StopRoutesFace } from "./StopRoutesFace";
import { AnchorPoints, type AnchorPointsProps } from "./AnchorPoints";
import { TogglerCard } from "./TogglerCard";

const faceEase = [0.22, 0.82, 0.24, 1] as const;
const faceTransition = {
  x: { duration: 0.5, ease: faceEase },
  scale: { duration: 0.5, ease: faceEase },
  opacity: { duration: 0.38, ease: "easeOut" },
  filter: { duration: 0.38, ease: "easeOut" },
} as const;

const categoryDescriptions = [
  "Зупинки та транспорт",
  "Повсякденні послуги",
  "Медична інфраструктура",
  "Навчальні заклади",
  "Місця для відпочинку",
  "Спортивна інфраструктура",
  "Заклади харчування",
  "Завжди враховується",
];

interface WeightsPanelProps extends AnchorPointsProps {
  panelRef: Ref<HTMLDivElement>;
  stop: HexStopProperties | null;
  faceStop: HexStopProperties | null;
  dirty: boolean;
  applyReminder: number;
  onApplyReminderEnd: () => void;
  togglers: TogglerStates;
  onTogglerChange: (id: string, patch: Partial<TogglerState>) => void;
  onClose: () => void;
  onReset: () => void;
  onApply: () => void;
  onStopClose: () => void;
  canApply: boolean;
}

export function WeightsPanel({
  panelRef,
  stop,
  faceStop,
  dirty,
  applyReminder,
  onApplyReminderEnd,
  togglers,
  onTogglerChange,
  onClose,
  onReset,
  onApply,
  onStopClose,
  anchors,
  onSaveAnchor,
  onRemoveAnchor,
  pickingAnchor,
  onPickAnchor,
  personalRoutesEnabled,
  onPersonalRoutesChange,
  canApply,
  selectedPresetId,
  presetModified,
  onSelectPreset,
}: WeightsPanelProps) {
  return (
    <div
      ref={panelRef}
      id="weights-panel"
      className={`weights-panel ${stop ? "is-stop" : ""}`}
      aria-label={stop ? "Маршрути зупинки" : "Пріоритети"}
    >
      <MotionConfig reducedMotion="user">
        <div className="panel-deck">
          <motion.div
            className="panel-face weights-face"
            initial={false}
            animate={
              stop
                ? { x: "-14%", scale: 0.96, opacity: 0, filter: "blur(3px)" }
                : { x: "0%", scale: 1, opacity: 1, filter: "blur(0px)" }
            }
            transition={faceTransition}
            inert={Boolean(stop)}
            style={{ pointerEvents: stop ? "none" : "auto" }}
          >
            <header className="assistant-panel-heading">
              <AdjustmentsHorizontal aria-hidden="true" />
              <h2 className="priorities-label">
                Пріоритети
                <span className={`priorities-mark ${dirty ? "is-on" : ""}`} aria-hidden="true">
                  <span><span className="priorities-mark-dot">•</span></span>
                </span>
              </h2>
              <button
                type="button"
                className="weights-close"
                aria-label="Закрити налаштування"
                onClick={onClose}
              >
                <XMark aria-hidden="true" />
              </button>
            </header>
            <div className="weights-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain [&_.weights-list]:overflow-visible">
              <AnchorPoints
                mobilityValue={togglers["01"].value}
                onMobilityValueChange={(value) =>
                  onTogglerChange("01", { value, on: true })
                }
                selectedPresetId={selectedPresetId}
                presetModified={presetModified}
                onSelectPreset={onSelectPreset}
                personalRoutesEnabled={personalRoutesEnabled}
                onPersonalRoutesChange={onPersonalRoutesChange}
                anchors={anchors}
                onSaveAnchor={onSaveAnchor}
                onRemoveAnchor={onRemoveAnchor}
                pickingAnchor={pickingAnchor}
                onPickAnchor={onPickAnchor}
              />
              <div className="weights-list">
                {categoryLabels.map(([, title], index) => {
                  if (index === 0) return null;
                  const id = togglerIds[index];
                  return (
                    <TogglerCard
                      key={id}
                      id={id}
                      locked={lockedTogglerIds.has(id)}
                      value={togglers[id].value}
                      on={togglers[id].on}
                      title={title}
                      description={categoryDescriptions[index]}
                      onValueChange={(value) => onTogglerChange(id, { value })}
                      onOnChange={(on) => onTogglerChange(id, { on })}
                    />
                  );
                })}
              </div>
            </div>
            <div className="panel-actions">
              <div className="text-block" role="status">
                {!canApply
                  ? "Додайте місце для своїх маршрутів"
                  : dirty
                    ? "Є незастосовані зміни"
                    : "Пріоритети застосовано"}
              </div>
              <div>
                <button className={secondaryButton} onClick={onReset}>
                  Скинути
                </button>
                <button
                  className={`${primaryButton} weights-apply`}
                  data-dirty={dirty}
                  onClick={() => {
                    onApplyReminderEnd();
                    onApply();
                  }}
                  disabled={!canApply}
                  data-apply-reminder={dirty && applyReminder > 0}
                  onAnimationEnd={onApplyReminderEnd}
                >
                  Застосувати
                </button>
              </div>
            </div>
          </motion.div>
          <motion.div
            className="panel-face stop-face"
            initial={{
              x: "16%",
              scale: 0.98,
              opacity: 0,
              filter: "blur(3px)",
            }}
            animate={
              stop
                ? { x: "0%", scale: 1, opacity: 1, filter: "blur(0px)" }
                : { x: "16%", scale: 0.98, opacity: 0, filter: "blur(3px)" }
            }
            transition={faceTransition}
            inert={!stop}
            style={{ pointerEvents: stop ? "auto" : "none" }}
          >
            {faceStop && (
              <StopRoutesFace
                key={faceStop.id}
                stop={faceStop}
                onClose={onStopClose}
              />
            )}
          </motion.div>
        </div>
      </MotionConfig>
    </div>
  );
}
