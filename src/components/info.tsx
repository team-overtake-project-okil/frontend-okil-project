import { useTranslation } from "react-i18next";
import ArrowUpRight from "../icons/arrow-up-right";
import { scrollToSection } from "../lib/scroll";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "./ui/accordion";

const stepIds = ["find", "priorities", "see"] as const;
const faqIds = ["score", "weights", "transport", "details"] as const;

export const Info = () => {
  const { t } = useTranslation();
  return (
    <div
      id="info"
      className="info-section mx-auto w-full max-w-360 scroll-mt-17 px-10 pt-8 pb-14 max-[700px]:px-5 max-[700px]:pt-6 max-[700px]:pb-9"
    >
      <div className="journey-head flex items-end justify-between gap-6 max-[800px]:flex-col max-[800px]:items-start max-[800px]:gap-3.5">
        <div>
          <div className="text-block eyebrow text-[10px] font-[650] tracking-[0.12em] text-[#7b877e] uppercase">
            {t("info.eyebrow")}
          </div>

          <div
            role="heading"
            aria-level={2}
            className="heading-2 max-w-160 pt-2 text-[clamp(26px,2.4vw,36px)] leading-[1.15] font-[750] tracking-[-1px] text-ink"
          >
            {t("info.title")}
          </div>
        </div>

        <button
          className="journey-cta inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-[13px] font-semibold text-ink hover:bg-wash [&_svg]:transition-transform hover:[&_svg]:translate-x-0.5 hover:[&_svg]:-translate-y-0.5 motion-reduce:[&_svg]:transition-none"
          type="button"
          onClick={() => scrollToSection("map")}
        >
          {t("info.explore")}
          <ArrowUpRight strokeWidth={2} className="size-3.5" aria-hidden="true" />
        </button>
      </div>
      <div className="journey relative flex flex-col gap-6 py-7 pb-10 max-[800px]:py-6 min-[801px]:grid min-[801px]:grid-cols-3 min-[801px]:gap-12 min-[801px]:pt-10">
        {stepIds.map((id, index) => (
          <div
            className="journey-step relative grid grid-cols-[32px_minmax(0,1fr)] items-start gap-x-3.5 not-last:after:absolute not-last:after:top-5 not-last:after:-bottom-6 not-last:after:left-3.75 not-last:after:z-0 not-last:after:w-px not-last:after:bg-line min-[801px]:grid-cols-[24px_minmax(0,1fr)] min-[801px]:gap-x-2 min-[801px]:not-last:after:top-2.5 min-[801px]:not-last:after:bottom-auto min-[801px]:not-last:after:left-[calc(100%+10px)] min-[801px]:not-last:after:h-px min-[801px]:not-last:after:w-7"
            key={id}
          >
            <div className="journey-number relative z-1 justify-self-center bg-page px-0 pt-0.5 text-[13px] font-[650] tracking-[0.04em] text-ink tabular-nums whitespace-nowrap min-[801px]:font-semibold min-[801px]:text-[#9aa1ab]">
              0{index + 1}
            </div>

            <div className="journey-copy block">
              <div
                role="heading"
                aria-level={3}
                className="heading-3 pb-1.5 text-lg leading-[1.25] font-[650] tracking-[-0.35px] text-ink min-[801px]:pb-2 min-[801px]:text-[19px]"
              >
                {t(`info.steps.${id}.title`)}
              </div>

              <div className="text-block text-[15px] leading-[1.55] text-muted-ink">
                {t(`info.steps.${id}.text`)}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="info-explainer grid grid-cols-[minmax(240px,0.78fr)_minmax(0,1.22fr)] items-stretch overflow-hidden rounded-3xl border border-line bg-surface max-[700px]:block">
        <div className="info-explainer-copy flex flex-col justify-start border-r border-[#e6e8ec] bg-surface-muted px-7 py-6 max-[700px]:border-r-0 max-[700px]:border-b max-[700px]:px-4 max-[700px]:py-4.5">
          <div className="text-block eyebrow text-[10px] font-[650] tracking-[0.14em] text-[#8b919a] uppercase">
            {t("info.dataEyebrow")}
          </div>

          <div
            role="heading"
            aria-level={3}
            className="heading-3 py-2.5 pb-3 text-[26px] leading-[1.15] font-[650] tracking-[-0.7px] text-ink max-[700px]:text-[22px]"
          >
            {t("info.dataTitle1")}
            <br />
            {t("info.dataTitle2")}
          </div>

          <div className="info-explainer-lead text-[13.5px] leading-[1.6] text-muted-ink">
            {t("info.lead")}
          </div>
        </div>
        <Accordion className="info-faq flex flex-col justify-start gap-0.5 bg-surface px-2 py-2.5">
          {faqIds.map((id) => (
            <AccordionItem
              key={id}
              value={id}
              className="rounded-xl border-0 bg-transparent p-0 shadow-none hover:bg-wash data-open:bg-chip"
            >
              <AccordionTrigger className="items-center gap-4 rounded-none px-3.5 py-2.5 text-[15px] leading-[1.35] font-semibold tracking-[-0.15px] text-ink hover:no-underline data-open:pb-1 max-[700px]:px-3 max-[700px]:py-3 max-[700px]:text-sm **:data-[slot=accordion-trigger-icon]:size-4 **:data-[slot=accordion-trigger-icon]:rounded-none **:data-[slot=accordion-trigger-icon]:bg-transparent **:data-[slot=accordion-trigger-icon]:p-0 **:data-[slot=accordion-trigger-icon]:text-[#9aa1ab] aria-expanded:**:data-[slot=accordion-trigger-icon]:rotate-90">
                {t(`info.faq.${id}.question`)}
              </AccordionTrigger>
              <AccordionContent className="pb-0">
                <div className="faq-answer text-block px-3.5 pb-2.5 text-[13px] leading-[1.6] text-muted-ink max-[700px]:px-3">
                  {t(`info.faq.${id}.answer`)}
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
