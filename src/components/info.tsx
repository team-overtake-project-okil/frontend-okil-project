import ArrowUpRight from "../icons/arrow-up-right";
import { scrollToSection } from "../lib/scroll";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "./ui/accordion";

const faq = [
  {
    value: "score",
    question: "Що означає оцінка від 0 до 100?",
    answer:
      "Це індекс інфраструктури ділянки за доступними даними та вашими пріоритетами. Він допомагає досліджувати місто, але не оцінює житло чи конкретну квартиру",
  },
  {
    value: "weights",
    question: "Коли застосовуються мої пріоритети?",
    answer:
      "Змініть ваги або вимкніть необов’язкові категорії, потім натисніть «Застосувати». Після цього сервіс оновить оцінки на карті й деталізацію вибраної ділянки",
  },
  {
    value: "transport",
    question: "Що показує транспортний шар?",
    answer:
      "Маршрути громадського транспорту із зупинкою у вибраній ділянці. Увімкніть «Маршрути транспорту» та натисніть на гексагон",
  },
  {
    value: "details",
    question: "Як розглянути оцінку докладніше?",
    answer:
      "Виберіть гексагон, відкрийте «Докладніше про оцінку» й порівняйте категорії. Кожна категорія також має окреме розгортання для пояснення, коли воно доступне",
  },
] as const;

const steps = [
  {
    title: "Знайдіть адресу",
    text: "Вулиця й номер будинку або точка на карті — оберіть, звідки почати",
  },
  {
    title: "Визначте важливе",
    text: "Транспорт, освіта чи відпочинок? Налаштуйте пріоритети під свій ритм",
  },
  {
    title: "Побачте свій окіл",
    text: "Розгляньте загальну оцінку, її складові та маршрути поруч",
  },
] as const;

export const Info = () => (
  <div
    id="info"
    className="info-section mx-auto w-full max-w-360 scroll-mt-17 px-10 pt-8 pb-14 max-[700px]:px-5 max-[700px]:pt-6 max-[700px]:pb-9"
  >
    <div className="journey-head flex items-end justify-between gap-6 max-[800px]:flex-col max-[800px]:items-start max-[800px]:gap-3.5">
      <div>
        <div className="text-block eyebrow text-[10px] font-[650] tracking-[0.12em] text-[#7b877e] uppercase">
          як це працює
        </div>

        <div
          role="heading"
          aria-level={2}
          className="heading-2 text-ink max-w-160 pt-2 text-[clamp(26px,2.4vw,36px)] leading-[1.15] font-[750] tracking-[-1px]"
        >
          Місто в деталях, рішення — за вами
        </div>
      </div>

      <button
        className="journey-cta border-line bg-surface text-ink hover:bg-wash inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2.5 text-[13px] font-semibold [&_svg]:transition-transform hover:[&_svg]:translate-x-0.5 hover:[&_svg]:-translate-y-0.5 motion-reduce:[&_svg]:transition-none"
        type="button"
        onClick={() => scrollToSection("map")}
      >
        Дослідити карту
        <ArrowUpRight strokeWidth={2} className="size-3.5" aria-hidden="true" />
      </button>
    </div>
    <div className="journey relative flex flex-col gap-6 pt-6 pb-12 min-[801px]:grid min-[801px]:grid-cols-3 min-[801px]:gap-12 min-[801px]:pt-10 min-[801px]:pb-10">
      {steps.map(({ title, text }, index) => (
        <div
          className="journey-step not-last:after:bg-line relative grid grid-cols-[32px_minmax(0,1fr)] items-start gap-x-3.5 not-last:after:absolute not-last:after:top-5 not-last:after:-bottom-6 not-last:after:left-3.75 not-last:after:z-0 not-last:after:w-px min-[801px]:grid-cols-[24px_minmax(0,1fr)] min-[801px]:gap-x-2 min-[801px]:not-last:after:top-2.5 min-[801px]:not-last:after:bottom-auto min-[801px]:not-last:after:left-[calc(100%+10px)] min-[801px]:not-last:after:h-px min-[801px]:not-last:after:w-7"
          key={title}
        >
          <div className="journey-number bg-page text-ink relative z-1 justify-self-center px-0 pt-0.5 text-[13px] font-[650] tracking-[0.04em] whitespace-nowrap tabular-nums min-[801px]:font-semibold min-[801px]:text-[#9aa1ab]">
            0{index + 1}
          </div>

          <div className="journey-copy block">
            <div
              role="heading"
              aria-level={3}
              className="heading-3 text-ink pb-1.5 text-lg leading-tight font-[650] tracking-[-0.35px] min-[801px]:pb-2 min-[801px]:text-[19px]"
            >
              {title}
            </div>

            <div className="text-block text-muted-ink text-[15px] leading-[1.55]">
              {text}
            </div>
          </div>
        </div>
      ))}
    </div>

    <div className="info-explainer border-line bg-surface flex flex-col overflow-hidden rounded-3xl border min-[801px]:grid min-[801px]:grid-cols-[minmax(15rem,0.78fr)_minmax(0,1.22fr)] min-[801px]:items-stretch">
      <div className="info-explainer-copy bg-surface-muted flex min-w-0 flex-col justify-start border-b border-[#e6e8ec] px-4 py-4.5 min-[801px]:border-r min-[801px]:border-b-0 min-[801px]:px-7 min-[801px]:py-6">
        <div className="text-block eyebrow text-[10px] font-[650] tracking-[0.14em] text-[#8b919a] uppercase">
          від даних до рішення
        </div>

        <div
          role="heading"
          aria-level={3}
          className="heading-3 text-ink py-2.5 pb-3 text-[22px] leading-[1.15] font-[650] tracking-[-0.7px] min-[801px]:text-[26px]"
        >
          Одна карта
          <br />
          Ваші власні критерії
        </div>

        <div className="info-explainer-lead text-muted-ink text-[13.5px] leading-[1.6]">
          Гексагони — це ділянки міста, для яких сервіс об’єднує оцінки
          інфраструктури. Виберіть адресу, змініть важливість категорій і
          подивіться, як зміниться загальна оцінка
        </div>
      </div>
      <Accordion className="info-faq bg-surface flex min-w-0 flex-col justify-start gap-1 px-2 py-3 min-[801px]:gap-0.5 min-[801px]:py-2.5">
        {faq.map((item) => (
          <AccordionItem
            key={item.value}
            value={item.value}
            className="hover:bg-wash data-open:bg-chip rounded-xl border-0 bg-transparent p-0 shadow-none not-last:border-b-0 min-[801px]:not-last:border-b"
          >
            <AccordionTrigger className="text-ink items-center gap-4 rounded-none px-3 py-3 text-sm leading-[1.35] font-semibold tracking-[-0.15px] hover:no-underline data-open:pb-1 **:data-[slot=accordion-trigger-icon]:size-4 **:data-[slot=accordion-trigger-icon]:bg-transparent **:data-[slot=accordion-trigger-icon]:p-0 **:data-[slot=accordion-trigger-icon]:text-[#9aa1ab] min-[801px]:px-3.5 min-[801px]:py-2.5 min-[801px]:text-[15px]">
              {item.question}
            </AccordionTrigger>
            <AccordionContent className="pb-0">
              <div className="faq-answer text-block text-muted-ink px-3 pb-2.5 text-[13px] leading-[1.6] min-[801px]:px-3.5">
                {item.answer}
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
    <div className="text-block method-note max-w-195 pt-5 text-xs leading-[1.65] text-[#828b84]">
      В основі — відкриті дані та сітка H3. Індекс від 0 до 100 допомагає
      оцінити інфраструктуру, але не замінює знайомство з районом
    </div>
  </div>
);
