import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import ArrowUpRight from "../icons/arrow-up-right";
import BurgerMenu from "../icons/burger-menu";
import XMark from "../icons/x-mark";
import { changeLanguageSmoothly } from "../i18n/changeLanguage";
import { scrollToSection } from "../lib/scroll";
import { toggleTheme } from "../lib/theme";
import {
  Dialog,
  DialogClose,
  DialogOverlay,
  DialogPopup,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";

const links = [
  ["info", "nav.how"],
  ["map", "nav.map"],
  ["footer", "nav.about"],
] as const;

export function MobileNav({ activeSection }: { activeSection: string | null }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [sectionWhileOpen, setSectionWhileOpen] = useState(activeSection);
  const popupRef = useRef<HTMLDivElement>(null);
  const pendingSection = useRef<string | null>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  const navigate = (sectionId: string) => {
    pendingSection.current = sectionId;
    setOpen(false);
  };

  // Scroll as soon as the dialog drops its scroll lock, not after the close
  // animation. The lock restores the old position on a timeout, so the scroll
  // has to be the next task after that — same moment the desktop nav starts.
  useLayoutEffect(() => {
    if (open || !pendingSection.current) return;
    const sectionId = pendingSection.current;
    pendingSection.current = null;
    const timer = window.setTimeout(() => scrollToSection(sectionId), 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          pendingSection.current = null;
          setSectionWhileOpen(activeSection);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger
        type="button"
        className="text-ink grid size-9 place-items-center"
        aria-label={open ? t("nav.closeMenu") : t("nav.openMenu")}
      >
        {open ? <XMark /> : <BurgerMenu />}
      </DialogTrigger>
      <DialogPortal>
        <DialogOverlay className="mobile-nav-backdrop bg-ink/20" />
        <div className="mobile-nav-clip">
          <DialogPopup
            ref={popupRef}
            initialFocus={popupRef}
            className="mobile-nav-sheet text-ink h-auto w-full antialiased"
          >
            <div className="mobile-nav-panel bg-page flex h-auto w-full flex-col overflow-y-auto overscroll-contain rounded-b-4xl">
              <DialogTitle className="sr-only" render={<h1 />}>
                {t("nav.sections")}
              </DialogTitle>
              <DialogClose className="sr-only">
                {t("nav.closeMenu")}
              </DialogClose>
              <div className="mx-auto flex w-full max-w-360 flex-col px-10 pt-2 max-lg:px-4">
                <nav className="flex flex-col" aria-label={t("nav.sections")}>
                  {links.map(([id, label], index) => {
                    const current = sectionWhileOpen === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        className="group hover:bg-wash aria-[current=location]:bg-wash relative -mx-2 flex items-center gap-3 rounded-2xl px-2 py-2.5 text-left"
                        aria-current={current ? "location" : undefined}
                        onClick={() => navigate(id)}
                      >
                        <span
                          aria-hidden="true"
                          className="bg-ink absolute top-1/2 left-0 h-4 w-0.5 -translate-y-1/2 rounded-full opacity-0 group-aria-[current=location]:opacity-100"
                        />
                        <span className="text-muted-ink group-aria-[current=location]:text-ink w-5 text-[11px] leading-none font-medium tracking-[0.08em] tabular-nums">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="text-ink flex-1 text-xl leading-[1.2] font-medium tracking-[-0.03em] lg:text-2xl">
                          {t(label)}
                        </span>
                        <span className="size-9 shrink-0" aria-hidden="true" />
                      </button>
                    );
                  })}
                </nav>
                <div className="border-line mt-3 flex flex-col gap-4 border-t px-1 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                  <div className="flex items-center justify-between gap-3">
                    <LanguageSwitch className="h-9 min-w-12 px-3 text-xs!" />
                    <ThemeButton />
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("map")}
                    className="bg-fill text-on-fill hover:bg-fill-hover inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 text-sm! font-medium!"
                  >
                    {t("nav.toMap")}
                    <ArrowUpRight
                      strokeWidth={2}
                      aria-hidden="true"
                      className="size-4"
                    />
                  </button>
                </div>
              </div>
            </div>
          </DialogPopup>
        </div>
      </DialogPortal>
    </Dialog>
  );
}

// With view transitions the thumb is morphed by the browser (see App.css);
// a CSS transition would only start after the "new" snapshot was taken.
const viewTransitions =
  typeof document !== "undefined" && "startViewTransition" in document;

export function LanguageSwitch({ className = "" }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const current =
    i18n.resolvedLanguage?.startsWith("en") || i18n.language.startsWith("en")
      ? "en"
      : "uk";
  const choose = (language: "uk" | "en") => {
    if (language !== current) changeLanguageSmoothly(language);
  };
  const groupRef = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ left: number; width: number } | null>(
    null,
  );
  // Measured instead of assuming equal button widths, so the thumb always
  // lands exactly under the active option at any size.
  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const place = () => {
      const active = group.querySelector<HTMLButtonElement>(
        "[aria-pressed=true]",
      );
      if (active) {
        setThumb({ left: active.offsetLeft, width: active.offsetWidth });
      }
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [current]);

  const option = (language: "uk" | "en", label: string) => (
    <button
      type="button"
      className={`relative z-1 rounded-full font-semibold! tracking-[0.04em] transition-colors duration-300 ${language === "uk" ? "[view-transition-name:lang-uk]" : "[view-transition-name:lang-en]"} ${current === language ? "text-ink" : "text-muted-ink hover:text-ink"} ${className}`}
      aria-pressed={current === language}
      onClick={() => choose(language)}
    >
      {label}
    </button>
  );

  return (
    <div
      ref={groupRef}
      className="border-line bg-nav relative flex items-center gap-0.5 rounded-full border p-0.75"
      role="group"
      aria-label={t("common.language")}
    >
      <span
        aria-hidden="true"
        className={`bg-chip-strong shadow-nav pointer-events-none absolute top-0.75 bottom-0.75 rounded-full [view-transition-name:lang-thumb] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${thumb && !viewTransitions ? "transition-[left,width,opacity] duration-300" : ""}`}
        style={{
          left: thumb?.left ?? 0,
          width: thumb?.width ?? 0,
          opacity: thumb ? 1 : 0,
        }}
      />
      {option("uk", "УКР")}
      {option("en", "ENG")}
    </div>
  );
}

export function ThemeButton() {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="border-line bg-nav text-ink hover:bg-wash grid size-9 place-items-center rounded-full border p-0 max-lg:size-8 [&_svg]:size-4"
      aria-label={t("common.theme")}
      onClick={toggleTheme}
    >
      <span className="grid place-items-center dark:hidden">
        <MoonIcon />
      </span>
      <span className="hidden place-items-center text-[#ffd56a] filter-[drop-shadow(0_0_2px_rgb(255_214_110/0.95))_drop-shadow(0_0_8px_rgb(255_170_40/0.7))] dark:grid">
        <SunIcon />
      </span>
    </button>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M20.5 14.2A8.2 8.2 0 0 1 9.8 3.5 8.2 8.2 0 1 0 20.5 14.2Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3.4" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 3.5v1.8M12 18.7v1.8M3.5 12h1.8M18.7 12h1.8M6 6l1.3 1.3M16.7 16.7 18 18M18 6l-1.3 1.3M7.3 16.7 6 18"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}
