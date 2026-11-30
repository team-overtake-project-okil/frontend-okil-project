import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import type { HexStopProperties } from "../../lib/useStopsByHex";
import { groupStopRoutes, routesCountLabel } from "../../lib/stopRoutes";
import { routeChipClass, routeKindClass } from "./chrome";

const chipEase = [0.16, 0.84, 0.3, 1] as const;

interface StopRoutesFaceProps {
  stop: HexStopProperties;
  onClose: () => void;
}

export function StopRoutesFace({ stop, onClose }: StopRoutesFaceProps) {
  const { t } = useTranslation();
  const groups = groupStopRoutes(stop.routes);
  const total = groups.reduce((count, group) => count + group.plates.length, 0);
  const showLabels = groups.length > 1 || groups[0]?.kind !== "other";
  const groupStarts = groups.map((_, index) =>
    groups.slice(0, index).reduce((sum, group) => sum + group.plates.length, 0),
  );

  return (
    <>
      <div className="px-4 pt-5 pb-5.5">
        <div className="panel-heading flex items-start justify-between gap-2.5">
          <div>
            <div className="text-block eyebrow uppercase">
              {t("routes.eyebrow")}
            </div>
            <div role="heading" aria-level={3} className="heading-3">
              {stop.name?.trim() || t("routes.fallback")}
            </div>
          </div>
          <button
            type="button"
            className="stop-panel-close -mt-0.5 grid size-8 place-items-center rounded-full text-muted-ink hover:bg-wash hover:text-ink"
            aria-label={t("routes.back")}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        <div className="text-block panel-intro pt-1.5 pb-3.5">
          {total === 0 ? t("routes.none") : routesCountLabel(total)}
        </div>
        <div
          className="stop-panel-routes flex min-h-0 flex-1 flex-col gap-4 overflow-auto [scrollbar-color:#c9d4cd_transparent] scrollbar-thin"
          key={stop.id}
        >
          {groups.map((group, groupIndex) => (
            <div
              className="stop-panel-group grid grid-cols-4 content-start gap-1.25"
              key={group.kind}
            >
              {showLabels && (
                <motion.div
                  className={`stop-popup-kind ${routeKindClass}`}
                  initial={{ opacity: 0, y: 8, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.42, ease: chipEase }}
                >
                  <span>{group.label}</span>
                  <span>{group.plates.length}</span>
                </motion.div>
              )}
              {group.plates.map((plate, plateIndex) => {
                const delay = (groupStarts[groupIndex] + plateIndex) * 0.022;
                return (
                  <motion.span
                    key={`${group.kind}-${plate}-${delay}`}
                    className={`stop-popup-route ${routeChipClass(group.kind)}`}
                    initial={{ opacity: 0, y: 8, scale: 0.92 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.42, delay, ease: chipEase }}
                  >
                    {plate}
                  </motion.span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
