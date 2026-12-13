import ArrowUpRight from "../icons/arrow-up-right";
import { scrollToSection } from "../lib/scroll";
import { Trans, useTranslation } from "react-i18next";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "./ui/accordion";

const faq = ["score", "weights", "transport", "details"] as const;
const steps = ["find", "priorities", "see"] as const;

export const Info = () => {
  const { t } = useTranslation();
  return (
  <div
    id="info"
    className="info-section mx-auto w-full max-w-360 scroll-mt-17 px-10 pt-8 pb-14 max-lg:px-5 max-lg:pt-6 max-lg:pb-9"
  >
    <div className="journey-head flex items-end justify-between gap-6 max-[800px]:flex-col max-[800px]:items-start max-[800px]:gap-3.5">
      <div>
        <div className="text-block eyebrow text-[10px] font-[650] tracking-[0.12em] text-[#7b877e] uppercase">
          {t("info.eyebrow")}
        </div>

        <div
          role="heading"
          aria-level={2}
          className="heading-2 text-ink max-w-160 pt-2 text-[clamp(26px,2.4vw,36px)] leading-[1.15] font-[750] tracking-[-1px]"
        >
          {t("info.title")}
        </div>
      </div>

      <button
        className="journey-cta border-line bg-surface text-ink hover:bg-wash inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2.5 text-[13px] font-semibold [&_svg]:transition-transform hover:[&_svg]:translate-x-0.5 hover:[&_svg]:-translate-y-0.5 motion-reduce:[&_svg]:transition-none"
        type="button"
        onClick={() => scrollToSection("map")}
      >
        {t("info.cta")}
        <ArrowUpRight strokeWidth={2} className="size-3.5" aria-hidden="true" />
      </button>
    </div>
    <div className="journey relative flex flex-col gap-6 pt-6 pb-12 lg:grid lg:grid-cols-3 lg:gap-12 lg:pt-10 lg:pb-10">
      {steps.map((step, index) => (
        <div
          className="journey-step not-last:after:bg-line relative grid grid-cols-[32px_minmax(0,1fr)] items-start gap-x-3.5 not-last:after:absolute not-last:after:top-5 not-last:after:-bottom-6 not-last:after:left-3.75 not-last:after:z-0 not-last:after:w-px lg:grid-cols-[24px_minmax(0,1fr)] lg:gap-x-2 lg:not-last:after:top-2.5 lg:not-last:after:bottom-auto lg:not-last:after:left-[calc(100%+10px)] lg:not-last:after:h-px lg:not-last:after:w-7"
          key={step}
        >
          <div className="journey-number bg-page text-ink relative z-1 justify-self-center px-0 pt-0.5 text-[13px] font-[650] tracking-[0.04em] whitespace-nowrap tabular-nums lg:font-semibold lg:text-[#9aa1ab]">
            0{index + 1}
          </div>

          <div className="journey-copy block">
            <div
              role="heading"
              aria-level={3}
              className="heading-3 text-ink pb-1.5 text-lg leading-tight font-[650] tracking-[-0.35px] lg:pb-2 lg:text-[19px]"
            >
              {t(`info.steps.${step}.title`)}
            </div>

            <div className="text-block text-muted-ink text-[15px] leading-[1.55]">
              {t(`info.steps.${step}.text`)}
            </div>
          </div>
        </div>
      ))}
    </div>

    <div className="info-explainer border-line bg-surface flex flex-col overflow-hidden rounded-3xl border lg:grid lg:grid-cols-[minmax(15rem,0.78fr)_minmax(0,1.22fr)] lg:items-stretch">
      <div className="info-explainer-copy bg-surface-muted flex min-w-0 flex-col justify-start border-b border-[#e6e8ec] px-4 py-4.5 lg:border-r lg:border-b-0 lg:px-7 lg:py-6">
        <div className="text-block eyebrow text-[10px] font-[650] tracking-[0.14em] text-[#8b919a] uppercase">
          {t("info.explainerEyebrow")}
        </div>

        <div
          role="heading"
          aria-level={3}
          className="heading-3 text-ink py-2.5 pb-3 text-[22px] leading-[1.15] font-[650] tracking-[-0.7px] lg:text-[26px]"
        >
          <Trans i18nKey="info.explainerTitle" components={{ br: <br /> }} />
        </div>

        <div className="info-explainer-lead text-muted-ink text-[13.5px] leading-[1.6]">
          {t("info.explainerLead")}
        </div>
      </div>
      <Accordion className="info-faq bg-surface flex min-w-0 flex-col justify-start gap-1 px-2 py-3 lg:gap-0.5 lg:py-2.5">
        {faq.map((item) => (
          <AccordionItem
            key={item}
            value={item}
            className="hover:bg-wash data-open:bg-chip rounded-xl border-0 bg-transparent p-0 shadow-none not-last:border-b-0 lg:not-last:border-b"
          >
            <AccordionTrigger className="text-ink items-center gap-4 rounded-none px-3 py-3 text-sm leading-[1.35] font-semibold tracking-[-0.15px] hover:no-underline data-open:pb-1 **:data-[slot=accordion-trigger-icon]:size-4 **:data-[slot=accordion-trigger-icon]:bg-transparent **:data-[slot=accordion-trigger-icon]:p-0 **:data-[slot=accordion-trigger-icon]:text-[#9aa1ab] lg:px-3.5 lg:py-2.5 lg:text-[15px]">
              {t(`info.faq.${item}.q`)}
            </AccordionTrigger>
            <AccordionContent className="pb-0">
              <div className="faq-answer text-block text-muted-ink px-3 pb-2.5 text-[13px] leading-[1.6] lg:px-3.5">
                {t(`info.faq.${item}.a`)}
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
    <div className="text-block method-note max-w-195 pt-5 text-xs leading-[1.65] text-[#828b84]">
      {t("info.note")}
    </div>
  </div>
  );
};
