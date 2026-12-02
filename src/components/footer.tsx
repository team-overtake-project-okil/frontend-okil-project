import ArrowUpRight from "../icons/arrow-up-right";
import Database from "../icons/circle-stack";
import MapPinned from "../icons/map-pin";
const principles = [
  {
    kicker: "Підхід",
    title: "Відкриті дані, зрозуміла карта",
    text: "Об’єднуємо міську інфраструктуру в гексагональну сітку H3. Досліджуйте ділянки й переглядайте складові їхніх оцінок.",
  },
  {
    kicker: "Ваш вибір",
    title: "Пріоритети визначаєте ви",
    text: "Налаштовуйте важливість категорій під власні потреби. Оцінка допомагає ставити запитання про район і порівнювати його можливості.",
  },
  {
    kicker: "Команда",
    title: "Створюємо OKIL разом",
    text: "Команда Overtake · IT Garage від SoftServe. Працюємо над тим, щоб дослідження міста було простішим і наочнішим.",
  },
] as const;

export const Footer = () => (
  <>
    <div id="footer" className="about-section mx-auto w-full max-w-360 scroll-mt-20 px-10 pt-16 pb-12 text-ink max-[700px]:px-5 max-[700px]:py-9">
      <div className="about-layout grid grid-cols-[minmax(260px,0.85fr)_1.15fr] items-start gap-18 pb-11 max-[700px]:grid-cols-1 max-[700px]:gap-8 max-[700px]:pb-7.5">
        <div className="about-intro">
          <div className="text-block eyebrow text-[10px] font-[650] tracking-[0.12em] text-[#7b877e] uppercase">про проєкт</div>
          <div role="heading" aria-level={2} className="heading-2 py-3.5 pb-5.5 text-[clamp(30px,3vw,44px)] leading-[1.15] font-[750] tracking-[-1.4px] text-ink">
            Окіл — усе важливе поруч
          </div>
          <div className="text-block text-base leading-[1.85] text-muted-ink">
            Ми створюємо інструмент, який допомагає краще зрозуміти місто перед
            вибором місця для життя. У кожного свій ритм: комусь важливий
            транспорт, комусь — повсякденні послуги, освіта чи відпочинок
          </div>
        </div>
        <div className="about-principles cursor-default">
          {principles.map(({ kicker, title, text }, index) => (
            <div className="about-principle group -mx-4 grid grid-cols-[32px_1fr] items-start gap-3 rounded-2xl px-4 py-4.5 transition-colors hover:bg-wash motion-reduce:transition-none" key={kicker}>
              <div className="about-index pt-0.75 text-[13px] leading-[1.3] font-semibold tracking-[0.04em] text-[#8b938e] tabular-nums transition-colors group-hover:text-ink motion-reduce:transition-none" aria-hidden="true">
                0{index + 1}
              </div>

              <div className="about-principle-copy">
                <div role="heading" aria-level={3} className="heading-3 pb-2 text-lg font-semibold tracking-[-0.3px] text-ink">
                  {title}
                </div>

                <div className="text-block text-[13px] leading-[1.85] text-muted-ink">{text}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="project-sources rounded-4xl border border-[#e4e6ea] bg-surface px-7 pt-7 max-[700px]:rounded-3xl max-[700px]:px-5 max-[700px]:pt-5">
        <div className="sources-intro max-w-162.5">
          <div className="text-block eyebrow text-[10px] font-[650] tracking-[0.12em] text-[#7b877e] uppercase">
            звідки ми знаємо, що поруч
          </div>

          <div role="heading" aria-level={3} className="heading-3 py-3 text-[27px] leading-[1.2] font-[650] tracking-[-0.8px] text-ink max-[700px]:text-[23px]">
            За кожним гексагоном — дані
          </div>

          <div className="text-block text-sm leading-[1.8] text-muted-ink">
            Різні джерела доповнюють одне одного: від зупинок і укриттів до
            пошуку конкретної адреси
          </div>
        </div>
        <div className="source-groups grid grid-cols-2 grid-rows-[auto_repeat(4,auto)] items-baseline-last gap-x-12 pt-7 pb-5.5 [&>:first-child>a:last-of-type]:border-transparent max-[700px]:grid-cols-1 max-[700px]:grid-rows-none max-[700px]:gap-y-6 max-[700px]:pt-5.5 max-[700px]:pb-4.5 max-[700px]:[&>:first-child>a:last-of-type]:border-[#eceef1]">
          <div className="source-group row-span-5 grid min-w-0 grid-rows-subgrid max-[700px]:row-auto max-[700px]:block">
            <div className="source-label flex items-center gap-2 pb-2 text-xs font-semibold text-ink [&_svg]:shrink-0">
              <Database className="size-4" aria-hidden="true" />
              Дані про місто
            </div>
            {[
              [
                "EasyWay · GTFS",
                "Зупинки, маршрути та геометрія транспортної мережі",
                "https://www.eway.in.ua/",
              ],
              [
                "Львівська міська рада",
                "Переліки найпростіших укриттів і захисних споруд",
                "https://city-adm.lviv.ua/",
              ],
              [
                "Google Maps · SerpAPI",
                "Дані про аптеки, які завантажуємо через SerpAPI",
                "https://serpapi.com/google-maps-api",
              ],
              [
                "OpenStreetMap",
                "Межа міста для гексагональної сітки; також серед даних картографічної основи",
                "https://www.openstreetmap.org/relation/2032280",
              ],
            ].map(([name, description, url]) => (
              <a
                className="source-row group flex h-full min-h-19 items-center justify-between gap-4 border-b border-[#eceef1] py-3.5 no-underline max-[700px]:py-3.25"
                key={name}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <div className="source-copy min-w-0">
                  <span className="source-name inline bg-[linear-gradient(currentColor,currentColor)] bg-size-[0%_1px] bg-bottom-left bg-no-repeat text-sm font-medium text-ink transition-[background-size] duration-400 group-hover:bg-size-[100%_1px] group-focus-visible:bg-size-[100%_1px] motion-reduce:bg-size-[100%_1px] motion-reduce:transition-none">{name}</span>
                  <span className="source-description block pt-1 text-xs leading-[1.65] text-muted-ink">{description}</span>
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
          <div className="source-group row-span-5 grid min-w-0 grid-rows-subgrid max-[700px]:row-auto max-[700px]:block">
            <div className="source-label flex items-center gap-2 pb-2 text-xs font-semibold text-ink [&_svg]:shrink-0">
              <MapPinned className="size-4" aria-hidden="true" />
              Карта й пошук
            </div>
            {[
              [
                "Visicom",
                "Підказки назв вулиць і адрес під час введення",
                "https://api.visicom.ua/",
              ],
              [
                "Geoapify",
                "Визначення координат вибраної адреси",
                "https://www.geoapify.com/",
              ],
              [
                "Mapbox",
                "Картографічна основа та взаємодія з мапою",
                "https://www.mapbox.com/",
              ],
            ].map(([name, description, url]) => (
              <a
                className="source-row group flex h-full min-h-19 items-center justify-between gap-4 border-b border-[#eceef1] py-3.5 no-underline max-[700px]:py-3.25"
                key={name}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <div className="source-copy min-w-0">
                  <span className="source-name inline bg-[linear-gradient(currentColor,currentColor)] bg-size-[0%_1px] bg-bottom-left bg-no-repeat text-sm font-medium text-ink transition-[background-size] duration-400 group-hover:bg-size-[100%_1px] group-focus-visible:bg-size-[100%_1px] motion-reduce:bg-size-[100%_1px] motion-reduce:transition-none">{name}</span>
                  <span className="source-description block pt-1 text-xs leading-[1.65] text-muted-ink">{description}</span>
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
        <div className="source-method -mx-7 mt-0 rounded-b-4xl border-t border-[#eceef1] bg-surface-muted px-7 pt-4 pb-4.5 max-[700px]:-mx-5 max-[700px]:rounded-b-3xl max-[700px]:px-5 max-[700px]:pt-3.5 max-[700px]:pb-4">
          <div className="text-block text-xs leading-[1.75] text-[#60666e] [&_a]:bg-[linear-gradient(currentColor,currentColor),linear-gradient(#d5d8de,#d5d8de),linear-gradient(#c8ccd1,#c8ccd1)] [&_a]:bg-size-[0%_1px,100%_0,100%_1px] [&_a]:bg-bottom [&_a]:bg-no-repeat [&_a]:text-ink [&_a]:no-underline [&_a]:transition-[background-size] [&_a]:duration-450 hover:[&_a]:bg-size-[100%_1px,100%_0.62em,100%_1px] focus-visible:[&_a]:bg-size-[100%_1px,100%_0.62em,100%_1px]">
            Об’єднуємо дані за допомогою{" "}
            <a
              href="https://h3geo.org/"
              target="_blank"
              rel="noopener noreferrer"
            >
              сітки H3
            </a>{" "}
            — спільних гексагональних ділянок міста. Карта доповнює знайомство з
            районом; повнота відкритих даних може відрізнятися між категоріями
            та ділянками
          </div>
        </div>
      </div>
    </div>
    <div className="project-credits mx-auto flex w-full max-w-360 justify-between gap-5 border-t border-line px-10 py-7 text-[11px] text-muted-ink max-[700px]:flex-col max-[700px]:gap-2 max-[700px]:px-5 max-[700px]:py-6 [&_.inline-text]:text-ink">
      <div className="inline-text">OKIL · Ваш ритм · Ваш окіл</div>
      <div className="inline-text">Overtake · IT Garage від SoftServe</div>
    </div>
  </>
);
