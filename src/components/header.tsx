import { useEffect, useLayoutEffect, useRef, useState } from "react";
import ArrowUpRight from "../icons/arrow-up-right";
import headerLogo from "../assets/header_logo.png";
import { scrollToSection } from "../lib/scroll";
import { LanguageSwitch, MobileNav, ThemeButton } from "./MobileNav";

const sectionIds = ["hero", "info", "map", "footer"] as const;

export const Header = () => {
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const scrollTarget = useRef<number | undefined>(undefined);
  const navRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState({ left: 4, width: 0, visible: false });

  useLayoutEffect(() => {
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
  }, [activeSection]);

  useEffect(() => {
    const releaseTarget = () => {
      scrollTarget.current = undefined;
    };
    const releaseOnScrollKey = (event: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) {
        releaseTarget();
      }
    };
    const updateActiveSection = () => {
      if (scrollTarget.current !== undefined) {
        if (Math.abs(window.scrollY - scrollTarget.current) <= 2) releaseTarget();
        return;
      }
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
    window.addEventListener("scrollend", releaseTarget);
    window.addEventListener("wheel", releaseTarget, { passive: true });
    window.addEventListener("touchstart", releaseTarget, { passive: true });
    window.addEventListener("keydown", releaseOnScrollKey);
    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("scrollend", releaseTarget);
      window.removeEventListener("wheel", releaseTarget);
      window.removeEventListener("touchstart", releaseTarget);
      window.removeEventListener("keydown", releaseOnScrollKey);
    };
  }, []);

  function navigate(sectionId: (typeof sectionIds)[number]) {
    const target = scrollToSection(sectionId);
    if (target === undefined) return;
    scrollTarget.current = Math.abs(window.scrollY - target) > 2 ? target : undefined;
    setActiveSection(sectionId);
  }

  return (
    <div className="site-header sticky top-0 z-50 w-full bg-page text-ink after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-22 after:[background-image:var(--header-fade)]">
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
          aria-label="На початок"
          onClick={() => navigate("hero")}
        >
          <img
            alt="OKIL — на початок"
            src={headerLogo}
            className="h-auto w-26.25 cursor-pointer object-contain filter-[url(#brand-logo-ink)] max-[700px]:w-[82.5px]"
          />
        </button>

        <div
          ref={navRef}
          className="section-nav relative col-start-2 hidden items-center gap-1 justify-self-center rounded-full border border-line bg-nav p-1 max-[700px]:hidden lg:flex"
          aria-label="Розділи сторінки"
        >
          <div
            className="section-nav-pill pointer-events-none absolute top-1 h-[calc(100%-8px)] rounded-full bg-chip-strong shadow-nav transition-[left,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            aria-hidden="true"
            style={{
              left: pill.left,
              width: pill.width,
              opacity: pill.visible ? 1 : 0,
            }}
          />
          <button
            className="relative z-1 rounded-full px-4.25 py-2 text-xs leading-5 text-muted-ink transition-colors hover:text-ink aria-[current]:text-ink"
            aria-current={activeSection === "info" ? "location" : undefined}
            onClick={() => navigate("info")}
          >
            Як це працює
          </button>
          <button
            className="relative z-1 rounded-full px-4.25 py-2 text-xs leading-5 text-muted-ink transition-colors hover:text-ink aria-[current]:text-ink"
            aria-current={activeSection === "map" ? "location" : undefined}
            onClick={() => navigate("map")}
          >
            Карта
          </button>
          <button
            className="relative z-1 rounded-full px-4.25 py-2 text-xs leading-5 text-muted-ink transition-colors hover:text-ink aria-[current]:text-ink"
            aria-current={activeSection === "footer" ? "location" : undefined}
            onClick={() => navigate("footer")}
          >
            Про проєкт
          </button>
        </div>

        <div className="header-actions col-start-3 hidden items-center gap-2.5 justify-self-end max-[700px]:gap-1.5 lg:flex">
          <LanguageSwitch className="h-7 min-w-11 px-2.5 text-[11px] max-[380px]:min-w-9 max-[380px]:px-2" />
          <ThemeButton />
          <button
            onClick={() => navigate("map")}
            className="header-map-button inline-flex h-9 items-center gap-1.5 rounded-full bg-fill py-0 pr-3 pl-3.5 text-xs leading-5 font-medium whitespace-nowrap text-on-fill transition-colors hover:bg-fill-hover max-[700px]:gap-1.75 max-[380px]:gap-1 max-[380px]:px-2 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:transition-transform hover:[&_svg]:translate-x-0.5 hover:[&_svg]:-translate-y-0.5"
          >
            До карти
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
