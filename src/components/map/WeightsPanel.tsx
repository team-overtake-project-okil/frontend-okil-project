// Бічна панель карти: ваги категорій і, замість них, маршрути вибраної зупинки
import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import { motion, MotionConfig } from "motion/react";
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
import { fillButton, surfaceButton } from "./chrome";

const faceEase = [0.22, 0.82, 0.24, 1] as const;
const faceTransition = {
  x: { duration: 0.5, ease: faceEase },
  scale: { duration: 0.5, ease: faceEase },
  opacity: { duration: 0.38, ease: "easeOut" },
  filter: { duration: 0.38, ease: "easeOut" },
} as const;

interface WeightsPanelProps extends AnchorPointsProps {
  panelRef: Ref<HTMLDivElement>;
  stop: HexStopProperties | null;
  faceStop: HexStopProperties | null;
  dirty: boolean;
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
  const { t } = useTranslation();
  return (
    <div
      ref={panelRef}
      id="weights-panel"
      className={`weights-panel absolute top-3 left-3 z-20 flex w-70 animate-panel-in flex-col rounded-3xl border border-line bg-surface! text-ink shadow-[0_8px_30px_#17323918] bottom-10 max-[700px]:inset-x-0 max-[700px]:bottom-9 max-[700px]:h-[44%] max-[700px]:w-full max-[700px]:rounded-3xl ${stop ? "is-stop bottom-auto h-auto max-h-[calc(100%-24px)] max-[700px]:bottom-9 max-[700px]:h-auto max-[700px]:max-h-[calc(100%-48px)]" : ""}`}
      aria-label={stop ? t("routes.panel") : t("map.priorities")}
    >
      <MotionConfig reducedMotion="user">
        <div
          className={`panel-deck relative grid min-h-0 flex-1 overflow-hidden ${stop ? "flex-none overflow-visible" : ""}`}
        >
          <motion.div
            className={`panel-face weights-face col-start-1 row-start-1 flex min-h-0 flex-col ${stop ? "absolute inset-0" : ""}`}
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
            <div className="panel-heading flex items-center justify-between gap-2.5 px-4 pt-3 pb-1.5">
              <div>
                <div className="text-block eyebrow text-[10px] font-[650] tracking-[0.12em] text-[#7b877e] uppercase">
                  {t("weights.eyebrow")}
                </div>
                <div
                  role="heading"
                  aria-level={3}
                  className="heading-3 pt-1.25 text-lg font-[650] tracking-[-0.5px] text-ink"
                >
                  {t("weights.title")}
                </div>
              </div>
              <button
                type="button"
                className="weights-close grid size-8 min-h-8 min-w-8 place-items-center rounded-full hover:bg-wash [&_svg]:size-4"
                aria-label={t("weights.close")}
                onClick={onClose}
              >
                <XMark aria-hidden="true" />
              </button>
            </div>
            <div className="text-block panel-intro px-4 pb-3 text-[11px] leading-[1.7] text-muted-ink">
              {t("weights.intro")}
            </div>
            <div className="weights-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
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
              <div className="weights-list overflow-visible">
                {categoryLabels.map(([key], index) => {
                  if (index === 0) return null;
                  const id = togglerIds[index];
                  return (
                    <TogglerCard
                      key={id}
                      id={id}
                      locked={lockedTogglerIds.has(id)}
                      value={togglers[id].value}
                      on={togglers[id].on}
                      title={t(`categories.${key}`)}
                      description={t(`categories.${key}Hint`)}
                      onValueChange={(value) => onTogglerChange(id, { value })}
                      onOnChange={(on) => onTogglerChange(id, { on })}
                    />
                  );
                })}
              </div>
            </div>
            <div className="panel-actions rounded-b-3xl border-t border-line bg-surface-muted px-4 py-3 text-ink">
              <div className="text-block pb-2 text-[11px] text-muted-ink" role="status">
                {!canApply
                  ? t("weights.needPlace")
                  : dirty
                    ? t("map.unsaved")
                    : t("weights.applied")}
              </div>
              <div className="flex gap-2">
                <button className={`secondary-button ${surfaceButton}`} onClick={onReset}>
                  {t("weights.reset")}
                </button>
                <button
                  className={`primary-button flex-1 ${fillButton}`}
                  onClick={onApply}
                  disabled={!canApply}
                >
                  {t("weights.apply")}
                </button>
              </div>
            </div>
          </motion.div>
          <motion.div
            className={`panel-face stop-face col-start-1 row-start-1 flex min-h-0 flex-col ${stop ? "flex-none overflow-visible" : ""}`}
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
