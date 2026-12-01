import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import ArrowUpRight from "../icons/arrow-up-right";
import headerLogo from "../assets/header_logo.png";
import { setAppLanguage, type AppLanguage } from "../i18n";
import { scrollToSection } from "../lib/scroll";
import { MobileNav } from "./MobileNav";
import { ThemeToggle } from "./ThemeToggle";

const sectionIds = ["hero", "info", "map", "footer"] as const;

export const Header = () => {
  const { t, i18n } = useTranslation();
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState({ left: 4, width: 0, visible: false });

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const placePill = () => {
      const current = nav.querySelector<HTMLButtonElement>("[aria-current]");
      if (!current) {
        setPill((prev) => ({ left: prev.left, width: 0, visible: false }));
        return;
      }
      const navRect = nav.getBoundingClientRect();
      const rect = current.getBoundingClientRect();
      setPill({
        left: rect.left - navRect.left,
        width: rect.width,
        visible: true,
      });
    };

    placePill();
    window.addEventListener("resize", placePill);
    return () => window.removeEventListener("resize", placePill);
  }, [activeSection, i18n.language]);

  useEffect(() => {
    const updateActiveSection = () => {
      const marker =
        (document.querySelector(".site-header")?.getBoundingClientRect()
          .height ?? 64) + 24;
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2;

      let current: string | null = atBottom ? "footer" : null;
      if (!atBottom) {
        for (const id of sectionIds) {
          const element = document.getElementById(id);
          if (element && element.getBoundingClientRect().top <= marker) {
            current = id;
          }
        }
      }

      setActiveSection((prev) => (prev === current ? prev : current));
    };

    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    return () => window.removeEventListener("scroll", updateActiveSection);
  }, []);

  return (
    <div className="site-header bg-page text-ink sticky top-0 z-50 w-full after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-22 after:[background-image:var(--header-fade)]">
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        style={{ position: "absolute" }}
      >
        <defs>
          <filter id="brand-logo-ink" colorInterpolationFilters="sRGB">
            <feFlood floodColor="#343638" result="ink" />
            <feComposite in="ink" in2="SourceAlpha" operator="in" />
          </filter>
        </defs>
      </svg>
      <div className="header-inner mx-auto grid h-17 w-full max-w-360 grid-cols-[1fr_auto_1fr] items-center px-10 py-3 max-[700px]:h-15 max-[700px]:px-4">
        <button
          className="brand-logo col-start-1 flex h-8.25 w-26.25 items-center justify-self-start max-[700px]:h-[26.25px] max-[700px]:w-[82.5px]"
          aria-label={t("nav.home")}
          onClick={() => scrollToSection("hero")}
        >
          <img
            alt={t("nav.logoAlt")}
            src={headerLogo}
            className="h-auto w-26.25 cursor-pointer object-contain filter-[url(#brand-logo-ink)] max-[700px]:w-[82.5px]"
          />
        </button>

        <div
          ref={navRef}
          className="section-nav border-line bg-nav relative col-start-2 hidden items-center gap-1 justify-self-center rounded-full border p-1 max-[700px]:hidden lg:flex"
          aria-label={t("nav.sections")}
        >
          <div
            className="section-nav-pill bg-chip-strong shadow-nav pointer-events-none absolute top-1 h-[calc(100%-8px)] rounded-full transition-[left,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            aria-hidden="true"
            style={{
              left: pill.left,
              width: pill.width,
              opacity: pill.visible ? 1 : 0,
            }}
          />
          {(
            [
              ["info", "nav.how"],
              ["map", "nav.map"],
              ["footer", "nav.about"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              className="text-muted-ink hover:text-ink aria-[current]:text-ink relative z-1 rounded-full px-4.25 py-2 text-xs leading-5 transition-colors"
              aria-current={activeSection === id ? "location" : undefined}
              onClick={() => scrollToSection(id)}
            >
              {t(label)}
            </button>
          ))}
        </div>

        <div className="header-actions col-start-3 hidden items-center gap-2.5 justify-self-end max-[700px]:gap-1.5 lg:flex">
          <div
            className="lang-switch border-line bg-nav flex items-center gap-0.5 rounded-full border p-0.75"
            role="group"
            aria-label={t("lang.label")}
          >
            {(["uk", "en"] as const satisfies readonly AppLanguage[]).map(
              (language) => (
                <button
                  key={language}
                  type="button"
                  className="text-muted-ink aria-pressed:bg-chip-strong aria-pressed:text-ink aria-pressed:shadow-nav h-7 min-w-11 rounded-full px-2.5 text-[11px] font-semibold tracking-[0.04em] max-[380px]:min-w-9 max-[380px]:px-2"
                  aria-pressed={i18n.language.startsWith(language)}
                  onClick={() => setAppLanguage(language)}
                >
                  {t(`lang.${language}`)}
                </button>
              ),
            )}
          </div>
          <ThemeToggle />
          <button
            onClick={() => scrollToSection("map")}
            className="header-map-button bg-fill text-on-fill hover:bg-fill-hover inline-flex h-9 items-center gap-1.5 rounded-full py-0 pr-3 pl-3.5 text-xs leading-5 font-medium whitespace-nowrap transition-colors max-[700px]:gap-1.75 max-[380px]:gap-1 max-[380px]:px-2 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:transition-transform hover:[&_svg]:translate-x-0.5 hover:[&_svg]:-translate-y-0.5"
          >
            {t("nav.toMap")}
            <ArrowUpRight strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="col-start-3 flex items-center justify-self-end lg:hidden">
          <MobileNav activeSection={activeSection} />
        </div>
      </div>
    </div>
  );
};
