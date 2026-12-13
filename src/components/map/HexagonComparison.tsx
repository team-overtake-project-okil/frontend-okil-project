import { XMarkIcon } from "@heroicons/react/24/outline";
import { useId, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import type { UseQueryResult } from "@tanstack/react-query";
import {
  categoryLabels,
  comparisonColors,
  comparisonLabels,
  type HexagonAssessment,
} from "../../lib/hexagonAssessment";
import { comfortColor } from "../../lib/palette";
import { categoryName, comparisonLetter } from "../../i18n/labels";
import CompareHexagonsIcon from "../../icons/compare-hexagons";
import { Skeleton } from "../ui/skeleton";
import "./HexagonComparison.scss";

interface HexagonComparisonProps {
  onExit: () => void;
  onClear: () => void;
  ids: readonly string[];
  comparison: UseQueryResult<HexagonAssessment[]>;
  showRouteControls: boolean;
  routeOriginId: string | null;
  onRouteOriginChange: (id: string) => void;
  routePending: boolean;
  open: boolean;
  onToggle: () => void;
  onRemove: (id: string) => void;
}

function ComparisonScoreSkeleton() {
  return (
    <div className="comparison-score comparison-score-skeleton" aria-hidden="true">
      <Skeleton className="assessment-placeholder assessment-placeholder-value" />
      <Skeleton className="assessment-placeholder assessment-placeholder-bar" />
    </div>
  );
}

function ComparisonScore({ value }: { value: number }) {
  return (
    <div className="comparison-score comparison-score-result">
      <div className="inline-text">{value}</div>
      <meter
        min={0}
        max={100}
        value={value}
        aria-hidden="true"
        style={{ "--score-color": comfortColor(value) } as CSSProperties}
      />
    </div>
  );
}

export function HexagonComparison({
  onExit,
  onClear,
  ids,
  comparison,
  showRouteControls,
  routeOriginId,
  onRouteOriginChange,
  routePending,
  open,
  onToggle,
  onRemove,
}: HexagonComparisonProps) {
  const { t } = useTranslation();
  const tableId = useId();
  const reducedMotion = useReducedMotion();
  const present = useIsPresent();
  const layoutTransition = {
    duration: reducedMotion ? 0 : 0.32,
    ease: [0.22, 0.8, 0.25, 1] as const,
  };
  const columns = ids.map((id) =>
    comparison.data?.find((item) => item.h3_id === id),
  );

  const loading = comparison.isPending || (comparison.isError && comparison.isFetching);
  const selectedCount = (
    <span className="anchor-count" aria-label={t("map.ofAreas", { count: ids.length, total: comparisonLabels.length })}>
      {ids.length}/{comparisonLabels.length}
    </span>
  );
  const selectionTag = (id: string, index: number) => (
    <button
      type="button"
      className="comparison-selection-tag"
      style={{ "--hex-color": comparisonColors[index] } as CSSProperties}
      aria-label={t("map.removeArea", { label: comparisonLetter(t, index) })}
      title={t("map.removeArea", { label: comparisonLetter(t, index) })}
      onClick={() => onRemove(id)}
    >
      <span className="comparison-selection-hexagon" aria-hidden="true" />
      <span>{comparisonLetter(t, index)}</span>
      <XMarkIcon className="comparison-selection-remove" aria-hidden="true" />
    </button>
  );

  return (
    <motion.div
      layout={!reducedMotion}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
      transition={{ layout: layoutTransition, duration: reducedMotion ? 0 : 0.2 }}
      inert={!present}
      aria-hidden={!present}
      className="hex-comparison"
      data-open={open}
      style={{ "--comparison-count": ids.length } as CSSProperties}
      aria-label={t("map.comparisonLabel")}
    >
      <header className="assistant-panel-heading panel-corner-heading">
        <CompareHexagonsIcon aria-hidden="true" />
        <h2>{t("map.compareHexes")}</h2>
        <button type="button" aria-label={t("map.endComparison")} onClick={onExit}>
          <XMarkIcon aria-hidden="true" />
        </button>
      </header>
      <p key={open ? "expanded" : "selection"} className="comparison-hint">
        {open ? t("map.comparisonOpen") : t("map.comparisonClosed")}
      </p>
      {!open && (
        <div className="hex-comparison-selection">
          <AnimatePresence mode="popLayout">
            {ids.map((id, index) => (
              <motion.div
                key={id}
                layout={reducedMotion ? false : "position"}
                initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.88, pointerEvents: "none" }}
                transition={{ duration: reducedMotion ? 0 : 0.18 }}
              >
                {selectionTag(id, index)}
              </motion.div>
            ))}
          </AnimatePresence>
          {ids.length > 0 && selectedCount}
        </div>
      )}
      <div
        id={tableId}
        className="hex-comparison-scroll"
        hidden={!open}
        tabIndex={open ? 0 : undefined}
        role="region"
        aria-label={t("map.scoreTable")}
        aria-busy={open && loading}
      >
        {open && (
          <table>
            <colgroup>
              <col className="comparison-label-column" />
              <col span={ids.length} className="comparison-score-column" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">{t("map.category")}</th>
                {ids.map((id, index) => (
                  <motion.th scope="col" key={id} layout={reducedMotion ? false : "position"}
                    transition={{ layout: layoutTransition }}>
                    {selectionTag(id, index)}
                  </motion.th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{t("map.overall")}</th>
                {columns.map((column, index) => (
                  <td key={ids[index]}>
                    {loading ? (
                      <ComparisonScoreSkeleton />
                    ) : comparison.isError || !column ? (
                      "—"
                    ) : (
                      <ComparisonScore value={column.overall_rating} />
                    )}
                  </td>
                ))}
              </tr>
              {categoryLabels.map(([category]) => {
                const items = columns.map((column) =>
                  column?.categories.find((rating) => rating.category === category),
                );

                return (
                  <tr key={category}>
                    <th scope="row">{categoryName(t, category)}</th>
                    {items.map((item, index) => (
                      <td key={ids[index]}>
                        {loading ? (
                          <ComparisonScoreSkeleton />
                        ) : !comparison.isSuccess || !columns[index] ? (
                          "—"
                        ) : !item ? (
                          t("map.noData")
                        ) : item.enabled ? (
                          <ComparisonScore value={item.score} />
                        ) : (
                          <div className="comparison-score comparison-disabled">{t("map.off")}</div>
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
            {showRouteControls && (
              <tfoot>
                <tr>
                  <th scope="row">{t("map.routes")}</th>
                  {ids.map((id, index) => (
                    <td key={id}>
                      <button
                        type="button"
                        className="comparison-route-origin"
                        aria-label={t("map.routesFrom", { letter: comparisonLetter(t, index) })}
                        aria-pressed={routeOriginId === id}
                        disabled={loading || routePending}
                        aria-busy={routePending && routeOriginId === id}
                        onClick={(event) => {
                          event.currentTarget.blur();
                          onRouteOriginChange(id);
                        }}
                      >
                        <span
                          className="comparison-selection-hexagon"
                          style={{ "--hex-color": comparisonColors[index] } as CSSProperties}
                          aria-hidden="true"
                        />
                        {comparisonLetter(t, index)}
                      </button>
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        )}
      </div>
      <div className="hex-comparison-controls">
        {ids.length > 0 && (
          <button type="button" className="secondary-button comparison-clear" onClick={onClear}>
            {t("common.clear")}
          </button>
        )}
        <button
          type="button"
          className="comparison-run"
          disabled={ids.length < 2}
          aria-expanded={open}
          aria-controls={tableId}
          onClick={onToggle}
        >
          {open ? t("common.collapse") : t("common.compare")}
        </button>
      </div>
    </motion.div>
  );
}
