import ArrowUpRight from "../icons/arrow-up-right";
import Database from "../icons/circle-stack";
import MapPinned from "../icons/map-pin";
import { Trans, useTranslation } from "react-i18next";
import { PartnerStrip } from "./PartnerStrip";
const principles = ["approach", "choice", "team"] as const;

const sourceRowClass =
  "source-row group flex min-h-12 min-w-0 items-center justify-between gap-4 border-b border-[#eceef1] py-3.5 no-underline @lg/about:h-full @lg/about:min-h-19";

export const Footer = () => {
  const { t } = useTranslation();
  const citySources = [
    ["footer.sources.ewayName", "footer.sources.eway", "https://www.eway.in.ua/"],
    ["footer.sources.councilName", "footer.sources.council", "https://city-adm.lviv.ua/"],
    ["footer.sources.serpName", "footer.sources.serp", "https://serpapi.com/google-maps-api"],
    ["footer.sources.osmName", "footer.sources.osm", "https://www.openstreetmap.org/relation/2032280"],
  ] as const;
  const mapSources = [
    ["Visicom", "footer.sources.visicom", "https://api.visicom.ua/"],
    ["Geoapify", "footer.sources.geoapify", "https://www.geoapify.com/"],
    ["Mapbox", "footer.sources.mapbox", "https://www.mapbox.com/"],
  ] as const;
  return (
  <>
    <div id="footer" className="about-section @container/about mx-auto w-full max-w-360 scroll-mt-20 text-ink">
      <div className="px-5 pt-8 pb-8 @lg/about:px-10 @lg/about:pt-12 @lg/about:pb-12">
        <div className="about-layout grid grid-cols-1 items-start gap-8 pb-8 @min-[960px]/about:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] @min-[960px]/about:gap-12 @min-[960px]/about:pb-11 @min-[1200px]/about:gap-18">
          <div className="about-intro min-w-0">
            <div className="text-block eyebrow text-[10px] font-[650] tracking-[0.12em] text-[#7b877e] uppercase">{t("footer.eyebrow")}</div>
            <div role="heading" aria-level={2} className="heading-2 py-3 pb-4 text-[clamp(1.875rem,3cqi,2.75rem)] leading-[1.15] font-[750] tracking-[-0.04em] text-ink @min-[960px]/about:py-3.5 @min-[960px]/about:pb-5.5">
              {t("footer.title")}
            </div>
            <div className="text-block text-[0.9375rem] leading-[1.7] text-muted-ink @lg/about:text-base @lg/about:leading-[1.85]">
              {t("footer.lead")}
            </div>
          </div>
          <div className="about-principles min-w-0 cursor-default">
            {principles.map((principle, index) => (
              <div className="about-principle group grid grid-cols-[1.75rem_minmax(0,1fr)] items-start gap-3 rounded-2xl py-4 transition-colors hover:bg-wash motion-reduce:transition-none @lg/about:-mx-4 @lg/about:px-4 @lg/about:py-4.5" key={principle}>
                <div className="about-index pt-0.75 text-[13px] leading-[1.3] font-semibold tracking-[0.04em] text-[#8b938e] tabular-nums transition-colors group-hover:text-ink motion-reduce:transition-none" aria-hidden="true">
                  0{index + 1}
                </div>

                <div className="about-principle-copy min-w-0">
                  <div role="heading" aria-level={3} className="heading-3 pb-1.5 text-base leading-snug font-semibold tracking-[-0.3px] text-ink @lg/about:pb-2 @lg/about:text-lg">
                    {t(`footer.principles.${principle}.title`)}
                  </div>

                  <div className="text-block text-[13px] leading-[1.65] text-muted-ink @lg/about:leading-[1.85]">{t(`footer.principles.${principle}.text`)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="project-sources rounded-3xl border border-[#e4e6ea] bg-surface px-5 pt-5 @lg/about:rounded-4xl @lg/about:px-7 @lg/about:pt-7">
          <div className="sources-intro max-w-162.5">
            <div className="text-block eyebrow text-[10px] font-[650] tracking-[0.12em] text-[#7b877e] uppercase">
              {t("footer.sourcesEyebrow")}
            </div>

            <div role="heading" aria-level={3} className="heading-3 py-3 text-[clamp(1.375rem,0.85rem+1.2cqi,1.6875rem)] leading-[1.2] font-[650] tracking-[-0.03em] text-ink">
              {t("footer.sourcesTitle")}
            </div>

            <div className="text-block text-sm leading-[1.7] text-muted-ink @lg/about:leading-[1.8]">
              {t("footer.sourcesLead")}
            </div>
          </div>
          <div className="source-groups grid grid-cols-1 gap-y-6 pt-5.5 pb-4.5 @lg/about:grid-cols-2 @lg/about:grid-rows-[auto_repeat(4,auto)] @lg/about:items-baseline-last @lg/about:gap-x-12 @lg/about:gap-y-0 @lg/about:pt-7 @lg/about:pb-5.5 @lg/about:[&>:first-child>a:last-of-type]:border-transparent">
            <div className="source-group min-w-0 @lg/about:row-span-5 @lg/about:grid @lg/about:grid-rows-subgrid">
              <div className="source-label flex items-center gap-2 pb-2 text-xs font-semibold text-ink [&_svg]:shrink-0">
                <Database className="size-4" aria-hidden="true" />
                {t("footer.cityData")}
              </div>
              {citySources.map(([name, description, url]) => (
                <a
                  className={sourceRowClass}
                  key={name}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <div className="source-copy min-w-0">
                    <span className="source-name inline bg-[linear-gradient(currentColor,currentColor)] bg-size-[0%_1px] bg-bottom-left bg-no-repeat text-sm font-medium text-ink transition-[background-size] duration-400 group-hover:bg-size-[100%_1px] group-focus-visible:bg-size-[100%_1px] motion-reduce:bg-size-[100%_1px] motion-reduce:transition-none">{t(name)}</span>
                    <span className="source-description block pt-1 text-xs leading-[1.65] text-muted-ink">{t(description)}</span>
                  </div>
                  <ArrowUpRight
                    width={15}
                    height={15}
                    strokeWidth={2}
                    style={{ width: 15, height: 15 }}
                    className="shrink-0 text-[#a0a6ae] transition-[color,transform] duration-150 group-hover:translate-x-px group-hover:-translate-y-px group-hover:text-ink motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </a>
              ))}
            </div>
            <div className="source-group min-w-0 @lg/about:row-span-5 @lg/about:grid @lg/about:grid-rows-subgrid">
              <div className="source-label flex items-center gap-2 pb-2 text-xs font-semibold text-ink [&_svg]:shrink-0">
                <MapPinned className="size-4" aria-hidden="true" />
                {t("footer.mapSearch")}
              </div>
              {mapSources.map(([name, description, url]) => (
                <a
                  className={sourceRowClass}
                  key={name}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <div className="source-copy min-w-0">
                    <span className="source-name inline bg-[linear-gradient(currentColor,currentColor)] bg-size-[0%_1px] bg-bottom-left bg-no-repeat text-sm font-medium text-ink transition-[background-size] duration-400 group-hover:bg-size-[100%_1px] group-focus-visible:bg-size-[100%_1px] motion-reduce:bg-size-[100%_1px] motion-reduce:transition-none">{name}</span>
                    <span className="source-description block pt-1 text-xs leading-[1.65] text-muted-ink">{t(description)}</span>
                  </div>
                  <ArrowUpRight
                    width={15}
                    height={15}
                    strokeWidth={2}
                    style={{ width: 15, height: 15 }}
                    className="shrink-0 text-[#a0a6ae] transition-[color,transform] duration-150 group-hover:translate-x-px group-hover:-translate-y-px group-hover:text-ink motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </a>
              ))}
            </div>
          </div>
          <div className="source-method -mx-5 mt-0 rounded-b-3xl border-t border-[#eceef1] bg-surface-muted px-5 pt-3.5 pb-4 @lg/about:-mx-7 @lg/about:rounded-b-4xl @lg/about:px-7 @lg/about:pt-4 @lg/about:pb-4.5">
            <div className="text-block text-xs leading-[1.75] text-[#60666e] [&_a]:bg-[linear-gradient(currentColor,currentColor),linear-gradient(#d5d8de,#d5d8de),linear-gradient(#c8ccd1,#c8ccd1)] [&_a]:bg-size-[0%_1px,100%_0,100%_1px] [&_a]:bg-bottom [&_a]:bg-no-repeat [&_a]:text-ink [&_a]:no-underline [&_a]:transition-[background-size] [&_a]:duration-450 hover:[&_a]:bg-size-[100%_1px,100%_0.62em,100%_1px] focus-visible:[&_a]:bg-size-[100%_1px,100%_0.62em,100%_1px]">
              <Trans
                i18nKey="footer.method"
                components={{
                  grid: (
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
      <PartnerStrip />
    </div>
    <div className="project-credits mx-auto flex w-full max-w-360 flex-col gap-2 border-t border-line px-5 py-6 text-[11px] text-muted-ink lg:flex-row lg:justify-between lg:gap-5 lg:px-10 lg:py-7 [&_.inline-text]:text-ink">
      <div className="inline-text">{t("footer.tagline")}</div>
      <div className="inline-text">{t("footer.credits")}</div>
    </div>
  </>
  );
};
