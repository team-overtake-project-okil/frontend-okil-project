import { useTranslation } from "react-i18next";
import { localeOf, locales } from "../i18n";

/**
 * Both translations sit in one grid cell, so the label always takes the width
 * of the longer one. Switching language then changes only the text (with a
 * short fade), never the size of the button around it.
 */
type LabelKey = "nav.how" | "nav.map" | "nav.about" | "nav.toMap";

export function StableLabel({ i18nKey }: { i18nKey: LabelKey }) {
  const { t, i18n } = useTranslation();
  const current = localeOf(i18n.language);
  return (
    <span className="inline-grid justify-items-center">
      {locales.map((locale) => (
        <span
          key={locale}
          aria-hidden="true"
          className="invisible col-start-1 row-start-1"
        >
          {i18n.getFixedT(locale)(i18nKey)}
        </span>
      ))}
      <span key={current} className="stable-label col-start-1 row-start-1">
        {t(i18nKey)}
      </span>
    </span>
  );
}
