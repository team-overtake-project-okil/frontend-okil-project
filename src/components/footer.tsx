import { Trans, useTranslation } from "react-i18next";
import ArrowUpRight from "../icons/arrow-up-right";
import Database from "../icons/circle-stack";
import MapPinned from "../icons/map-pin";

const principles = ["approach", "choice", "team"] as const;

const citySources = [
  ["EasyWay · GTFS", "footer.sources.gtfs", "https://www.eway.in.ua/"],
  [
    "footer.sources.councilName",
    "footer.sources.council",
    "https://city-adm.lviv.ua/",
  ],
  [
    "Google Maps · SerpAPI",
    "footer.sources.serp",
    "https://serpapi.com/google-maps-api",
  ],
  [
    "OpenStreetMap",
    "footer.sources.osm",
    "https://www.openstreetmap.org/relation/2032280",
  ],
] as const;

const mapSources = [
  ["Visicom", "footer.sources.visicom", "https://api.visicom.ua/"],
  ["Geoapify", "footer.sources.geoapify", "https://www.geoapify.com/"],
  ["Mapbox", "footer.sources.mapbox", "https://www.mapbox.com/"],
] as const;

export const Footer = () => {
  const { t } = useTranslation();
  const sourceName = (name: string) =>
    name.startsWith("footer.") ? t(name) : name;
  return (
    <>
      <div id="footer" className="about-section">
        <div className="about-layout">
          <div className="about-intro">
            <div className="text-block eyebrow uppercase">
              {t("footer.eyebrow")}
            </div>
            <div role="heading" aria-level={2} className="heading-2">
              {t("footer.title")}
            </div>
            <div className="text-block">{t("footer.lead")}</div>
          </div>
          <div className="about-principles cursor-default">
            {principles.map((id, index) => (
              <div className="about-principle" key={id}>
                <div className="about-index" aria-hidden="true">
                  0{index + 1}
                </div>

                <div className="about-principle-copy">
                  <div role="heading" aria-level={3} className="heading-3">
                    {t(`footer.principles.${id}.title`)}
                  </div>

                  <div className="text-block">
                    {t(`footer.principles.${id}.text`)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="project-sources">
          <div className="sources-intro">
            <div className="text-block eyebrow uppercase">
              {t("footer.sourcesEyebrow")}
            </div>

            <div role="heading" aria-level={3} className="heading-3">
              {t("footer.sourcesTitle")}
            </div>

            <div className="text-block">{t("footer.sourcesLead")}</div>
          </div>
          <div className="source-groups flex items-baseline-last">
            <div className="source-group">
              <div className="source-label">
                <Database className="size-4" aria-hidden="true" />
                {t("footer.cityData")}
              </div>
              {citySources.map(([name, description, url]) => (
                <a
                  className="source-row"
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <div className="source-copy">
                    <span className="source-name">{sourceName(name)}</span>
                    <span className="source-description">{t(description)}</span>
                  </div>
                  <ArrowUpRight
                    width={15}
                    height={15}
                    strokeWidth={2}
                    style={{ width: 15, height: 15 }}
                    aria-hidden="true"
                  />
                </a>
              ))}
            </div>
            <div className="source-group">
              <div className="source-label">
                <MapPinned className="size-4" aria-hidden="true" />
                {t("footer.mapSearch")}
              </div>
              {mapSources.map(([name, description, url]) => (
                <a
                  className="source-row"
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <div className="source-copy">
                    <span className="source-name">{name}</span>
                    <span className="source-description">{t(description)}</span>
                  </div>
                  <ArrowUpRight
                    width={15}
                    height={15}
                    strokeWidth={2}
                    style={{ width: 15, height: 15 }}
                    aria-hidden="true"
                  />
                </a>
              ))}
            </div>
          </div>
          <div className="source-method">
            <div className="text-block">
              <Trans
                i18nKey="footer.method"
                components={{
                  link: (
                    <a
                      href="https://h3geo.org/"
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  ),
                }}
              />
            </div>
          </div>
        </div>
      </div>
      <div className="project-credits">
        <div className="inline-text">{t("footer.credits")}</div>
        <div className="inline-text">{t("footer.team")}</div>
      </div>
    </>
  );
};
