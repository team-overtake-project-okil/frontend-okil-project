import type { MobilityAnchor } from "../../lib/mobilityAnchors";
import { useId, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { UseQueryResult } from "@tanstack/react-query";
import {
  categoryLabels,
  comparisonColors,
  comparisonLabels,
  type HexagonAssessment,
} from "../../lib/hexagonAssessment";
import { comfortColor } from "../../lib/palette";
import { Chip } from "../Chip/Chip";
import "./HexagonComparison.scss";

interface HexagonComparisonProps {
  selectedId: string | null;
  onAdd: () => void;
  onExit: () => void;
  replacementPending: boolean;
  onCancelReplacement: () => void;
  onConfirmReplacement: () => void;
  ids: readonly string[];
  comparison: UseQueryResult<HexagonAssessment[]>;
  anchorIndex: number;
  onAnchorChange: (index: number) => void;
  anchors?: readonly MobilityAnchor[];
  open: boolean;
  onToggle: () => void;
  onRemove: (id: string) => void;
}

function ComparisonScore({ value }: { value: number }) {
  return (
    <div className="comparison-score">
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
  selectedId,
  onAdd,
  onExit,
  replacementPending,
  onCancelReplacement,
  onConfirmReplacement,
  ids,
  comparison,
  anchorIndex,
  onAnchorChange,
  anchors,
  open,
  onToggle,
  onRemove,
}: HexagonComparisonProps) {
  const { t } = useTranslation();
  const tableId = useId();
  const letter = (index: number) => t(`comparison.letter.${index}`);
  const columns = ids.map((id) =>
    comparison.data?.find((item) => item.h3_id === id),
  );

  return (
    <div
      className="hex-comparison"
      data-open={open}
      aria-label={t("comparison.label")}
    >
      <div className="hex-comparison-controls">
        <div className="inline-text">
          {t("comparison.progress", { count: ids.length })}
        </div>
        {open ? (
          <button type="button" onClick={onExit}>
            {t("comparison.finish")}
          </button>
        ) : (
          <button
            type="button"
            disabled={ids.length < 2}
            aria-expanded={open}
            aria-controls={tableId}
            onClick={onToggle}
          >
            {t("comparison.compare")}
          </button>
        )}
      </div>
      {open && (
        <button
          type="button"
          className="comparison-add-selected"
          aria-controls={tableId}
          aria-expanded={open}
          onClick={onToggle}
        >
          {t("comparison.collapse")}
        </button>
      )}
      {replacementPending && (
        <div className="comparison-replacement">
          <p role="status">{t("comparison.replacePrompt")}</p>
          <div>
            <button type="button" onClick={onConfirmReplacement}>
              {t("comparison.replace")}
            </button>
            <button type="button" onClick={onCancelReplacement}>
              {t("common.cancel")}
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        className="comparison-add-selected"
        disabled={
          !selectedId ||
          ids.includes(selectedId) ||
          ids.length >= comparisonLabels.length
        }
        onClick={onAdd}
      >
        {selectedId && ids.includes(selectedId)
          ? t("comparison.already")
          : ids.length >= comparisonLabels.length
            ? t("comparison.full")
            : t("comparison.add")}
      </button>
      {!selectedId && <p>{t("comparison.pick")}</p>}
      {!open && (
        <div className="hex-comparison-selection">
          {ids.map((id, index) => (
            <button
              key={id}
              type="button"
              className="comparison-selection-tag"
              style={
                { "--hex-color": comparisonColors[index] } as CSSProperties
              }
              aria-label={t("comparison.remove", { label: letter(index) })}
              title={t("comparison.remove", { label: letter(index) })}
              onClick={() => onRemove(id)}
            >
              <span className="comparison-selection-dot" aria-hidden="true" />
              <span>{letter(index)}</span>
              <span className="comparison-selection-remove" aria-hidden="true">
                ×
              </span>
            </button>
          ))}
        </div>
      )}
      {ids.length === 1 && (
        <div className="text-block">{t("comparison.addAnother")}</div>
      )}
      <div
        id={tableId}
        className="hex-comparison-scroll"
        hidden={!open}
        tabIndex={open ? 0 : undefined}
        role="region"
        aria-label={t("comparison.table")}
      >
        {open && (
          <table>
            <thead>
              <tr>
                <th scope="col">{t("comparison.metric")}</th>
                {ids.map((id, index) => (
                  <th scope="col" key={id}>
                    <Chip
                      label={letter(index)}
                      color={comparisonColors[index]}
                      onRemove={() => onRemove(id)}
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{t("comparison.overall")}</th>
                {columns.map((column, index) => (
                  <td key={ids[index]}>
                    {comparison.isPending ||
                    (comparison.isError && comparison.isFetching) ? (
                      <span role="status">{t("common.loading")}</span>
                    ) : comparison.isError || !column ? (
                      <>
                        <span role="alert">{t("assessment.unavailable")}</span>
                        <button
                          type="button"
                          onClick={() => void comparison.refetch()}
                        >
                          {t("common.retry")}
                        </button>
                      </>
                    ) : (
                      <ComparisonScore value={column.overall_rating} />
                    )}
                  </td>
                ))}
              </tr>
              {categoryLabels.map(([category]) => (
                <tr key={category}>
                  <th scope="row">{t(`categories.${category}`)}</th>
                  {columns.map((column, index) => {
                    const item = column?.categories.find(
                      (rating) => rating.category === category,
                    );
                    return (
                      <td key={ids[index]}>
                        {!comparison.isSuccess ? (
                          "—"
                        ) : !item ? (
                          t("assessment.noData")
                        ) : item.enabled ? (
                          <ComparisonScore value={item.score} />
                        ) : (
                          t("assessment.off")
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {open && anchors && anchors.length > 0 && (
        <div className="comparison-anchor-picker">
          <div className="comparison-anchor-heading">
            <span>{t("comparison.routesTo")}</span>
            <span>
              {anchorIndex + 1} / {anchors.length}
            </span>
          </div>
          <div
            className="comparison-anchor-labels"
            role="group"
            aria-label={t("comparison.destination")}
          >
            {anchors.map((anchor, index) => (
              <button
                key={anchor.id}
                type="button"
                aria-pressed={anchorIndex === index}
                onClick={() => onAnchorChange(index)}
              >
                <span className="comparison-anchor-dot" aria-hidden="true" />
                <span>{anchor.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
