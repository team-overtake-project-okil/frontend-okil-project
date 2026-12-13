import { useId, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "motion/react";
import { comfortColor } from "../../lib/palette";
import ChevronRight from "../../icons/chevron-right";
import {
  categoryExplanation,
  type CategoryRating,
} from "../../lib/hexagonAssessment";
import { localeOf } from "../../i18n";
import { toast } from "../ui/toast-manager";

type Props = {
  title: string;
  item: CategoryRating | undefined;
  open: boolean;
  onToggle: () => void;
};

export function CategoryScore({ title, item, open, onToggle }: Props) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const reduceMotion = useReducedMotion();
  const score = item?.enabled ? item.score : 0;
  const english = localeOf(i18n.language) === "en";
  const shown = open && !english;
  const onClick = () => {
    if (!english) {
      onToggle();
      return;
    }
    toast.add({
      title: t("map.explanationsUnavailable"),
    });
  };
  return (
    <div className="category-score">
      <button
        type="button"
        className="category-toggle"
        id={`${id}-trigger`}
        aria-label={t("map.explain", { title })}
        aria-expanded={english ? undefined : shown}
        aria-controls={english ? undefined : `${id}-panel`}
        onClick={onClick}
      >
        <span className="category-summary">
          <span className="inline-text category-title">
            {title}
            <motion.span
              className="category-chevron"
              aria-hidden="true"
              initial={false}
              animate={{ rotate: shown ? 90 : 0 }}
              transition={{
                duration: reduceMotion ? 0 : 0.18,
                ease: "easeOut",
              }}
            >
              <ChevronRight strokeWidth={2} />
            </motion.span>
          </span>
          <span className="inline-text category-value">
            {!item
              ? t("map.noData")
              : !item.enabled
                ? t("map.off")
                : item.score}
          </span>
        </span>
        <meter
          className="sr-only"
          min="0"
          max="100"
          value={score}
          aria-label={title}
        />
        <span className="category-meter" aria-hidden="true">
          <span
            style={
              {
                "--score-color": comfortColor(score),
                "--score-fill": Math.max(0, Math.min(100, score)) / 100,
              } as CSSProperties
            }
          />
        </span>
      </button>
      <motion.div
        className="category-panel"
        id={`${id}-panel`}
        role="region"
        aria-labelledby={`${id}-trigger`}
        aria-hidden={!shown}
        inert={!shown}
        initial={false}
        animate={{ height: shown ? "auto" : 0, opacity: shown ? 1 : 0 }}
        transition={{
          height: {
            duration: reduceMotion ? 0 : 0.22,
            ease: [0.22, 0.8, 0.25, 1],
          },
          opacity: { duration: reduceMotion ? 0 : 0.14 },
        }}
      >
        <div className="text-block category-description">
          {categoryExplanation(item)}
          {item && !item.enabled && (
            <div className="text-block">{t("map.notInScore")}</div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
