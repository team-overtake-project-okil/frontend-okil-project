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
    <div id="info" className="info-section">
      <div className="journey-head">
        <div>
          <div className="text-block eyebrow uppercase">
            {t("info.eyebrow")}
          </div>

          <div role="heading" aria-level={2} className="heading-2">
            {t("info.title")}
          </div>
        </div>

        <button
          className="journey-cta"
          type="button"
          onClick={() => scrollToSection("map")}
        >
          {t("info.explore")}
          <ArrowUpRight strokeWidth={2} className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="journey">
        {stepIds.map((id, index) => (
          <div className="journey-step" key={id}>
            <div className="journey-number">0{index + 1}</div>

            <div className="journey-copy">
              <div role="heading" aria-level={3} className="heading-3">
                {t(`info.steps.${id}.title`)}
              </div>

              <div className="text-block">{t(`info.steps.${id}.text`)}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="info-explainer">
        <div className="info-explainer-copy">
          <div className="text-block eyebrow uppercase">
            {t("info.dataEyebrow")}
          </div>

          <div role="heading" aria-level={3} className="heading-3">
            {t("info.dataTitle1")}
            <br />
            {t("info.dataTitle2")}
          </div>

          <div className="info-explainer-lead">{t("info.lead")}</div>
        </div>
        <Accordion className="info-faq">
          {faqIds.map((id) => (
            <AccordionItem key={id} value={id}>
              <AccordionTrigger className="rounded-none py-0 hover:no-underline">
                {t(`info.faq.${id}.question`)}
              </AccordionTrigger>
              <AccordionContent className="pb-0">
                <div className="faq-answer text-block">
                  {t(`info.faq.${id}.answer`)}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
      <div className="text-block method-note">{t("info.note")}</div>
    </div>
  );
};
