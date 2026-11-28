import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import ArrowUpRight from "../icons/arrow-up-right";
import headerLogo from "../assets/header_logo.png";
import { setAppLanguage, type AppLanguage } from "../i18n";
import { scrollToSection } from "../lib/scroll";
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
    <div className="site-header sticky top-0 z-50 w-full border-b border-[#3c3c4324]">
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
      <div className="header-inner mx-auto h-16 w-full max-w-7xl px-8">
        <button
          className="brand-logo"
          aria-label={t("nav.home")}
          onClick={() => scrollToSection("hero")}
        >
          <img
            alt={t("nav.logoAlt")}
            src={headerLogo}
            className="h-auto w-20 cursor-pointer object-contain"
          />
        </button>

        <div
          ref={navRef}
          className="section-nav"
          aria-label={t("nav.sections")}
        >
          <div
            className="section-nav-pill"
            aria-hidden="true"
            style={{
              left: pill.left,
              width: pill.width,
              opacity: pill.visible ? 1 : 0,
            }}
          />
          <button
            aria-current={activeSection === "info" ? "location" : undefined}
            onClick={() => scrollToSection("info")}
          >
            {t("nav.how")}
          </button>
          <button
            aria-current={activeSection === "map" ? "location" : undefined}
            onClick={() => scrollToSection("map")}
          >
            {t("nav.map")}
          </button>
          <button
            aria-current={activeSection === "footer" ? "location" : undefined}
            onClick={() => scrollToSection("footer")}
          >
            {t("nav.about")}
          </button>
        </div>

        <div className="header-actions">
          <div
            className="lang-switch"
            role="group"
            aria-label={t("lang.label")}
          >
            {(["uk", "en"] as const satisfies readonly AppLanguage[]).map(
              (language) => (
                <button
                  key={language}
                  type="button"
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
            className="header-map-button"
          >
            {t("nav.toMap")}
            <ArrowUpRight strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
