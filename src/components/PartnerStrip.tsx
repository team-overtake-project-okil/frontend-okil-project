import department from "../assets/artificial-intelligence.webp";
import clarityScribe from "../assets/clarityscribe.webp";
import university from "../assets/lviv-polytechnic.webp";
import { useTranslation } from "react-i18next";
import "./PartnerStrip.css";

export function PartnerStrip() {
  const { t } = useTranslation();
  return (
    <section className="partner-strip" aria-labelledby="partner-strip-title">
      <h2 id="partner-strip-title">{t("partners.title")}</h2>
      <ul className="partner-strip-list">
        <li>
          <a
            className="partner-strip-link"
            href="https://github.com/OlekBliter/clarity-scribe"
          >
            <img
              src={clarityScribe}
              loading="lazy"
              decoding="async"
              width="188"
              height="65"
              alt="ClarityScribe"
            />
          </a>
        </li>
        <li>
          <a className="partner-strip-link" href={t("partners.departmentHref")}>
            <img
              className="partner-strip-department"
              src={department}
              loading="lazy"
              decoding="async"
              width="214"
              height="66"
              alt={t("partners.department")}
            />
          </a>
        </li>
        <li>
          <a className="partner-strip-link" href={t("partners.universityHref")}>
            <img
              src={university}
              loading="lazy"
              decoding="async"
              width="265"
              height="74"
              alt={t("partners.university")}
            />
          </a>
        </li>
      </ul>
    </section>
  );
}
