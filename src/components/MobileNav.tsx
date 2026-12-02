import { useEffect, useRef, useState } from "react";
import ArrowUpRight from "../icons/arrow-up-right";
import BurgerMenu from "../icons/burger-menu";
import XMark from "../icons/x-mark";
import { scrollToSection } from "../lib/scroll";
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
  ["info", "Як це працює"],
  ["map", "Карта"],
  ["footer", "Про проєкт"],
] as const;

export function MobileNav({ activeSection }: { activeSection: string | null }) {
  const [open, setOpen] = useState(false);
  const [sectionWhileOpen, setSectionWhileOpen] = useState(activeSection);
  const popupRef = useRef<HTMLDivElement>(null);
  const pendingSection = useRef<string | null>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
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
      onOpenChangeComplete={(next) => {
        if (next || !pendingSection.current) return;
        const sectionId = pendingSection.current;
        pendingSection.current = null;
        scrollToSection(sectionId);
      }}
    >
      <DialogTrigger
        type="button"
        className="grid size-9 place-items-center text-ink"
        aria-label={open ? "Закрити меню" : "Відкрити меню"}
      >
        {open ? <XMark /> : <BurgerMenu />}
      </DialogTrigger>
      <DialogPortal>
        <DialogOverlay className="mobile-nav-backdrop bg-ink/20" />
        <div className="mobile-nav-clip">
          <DialogPopup
            ref={popupRef}
            initialFocus={popupRef}
            className="mobile-nav-sheet h-auto w-full text-ink"
          >
            <div className="mobile-nav-panel flex h-auto w-full flex-col overflow-y-auto overscroll-contain rounded-b-4xl bg-page">
              <DialogTitle className="sr-only" render={<h1 />}>
                Розділи сторінки
              </DialogTitle>
              <DialogClose className="sr-only">Закрити меню</DialogClose>
              <div className="mx-auto flex w-full max-w-360 flex-col px-10 pt-2 max-[700px]:px-4">
                <nav className="flex flex-col" aria-label="Розділи сторінки">
                  {links.map(([id, label], index) => {
                    const current = sectionWhileOpen === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        className="group relative -mx-2 flex items-center gap-3 rounded-2xl px-2 py-2.5 text-left hover:bg-wash aria-[current=location]:bg-wash"
                        aria-current={current ? "location" : undefined}
                        onClick={() => navigate(id)}
                      >
                        <span
                          aria-hidden="true"
                          className="absolute top-1/2 left-0 h-4 w-0.5 -translate-y-1/2 rounded-full bg-ink opacity-0 group-aria-[current=location]:opacity-100"
                        />
                        <span className="w-5 text-[11px] leading-none font-medium tracking-[0.08em] text-muted-ink tabular-nums group-aria-[current=location]:text-ink">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="flex-1 text-xl leading-[1.2] font-medium tracking-[-0.03em] text-ink min-[701px]:text-2xl">
                          {label}
                        </span>
                        <span className="size-9 shrink-0" aria-hidden="true" />
                      </button>
                    );
                  })}
                </nav>
                <div className="mt-3 flex flex-col gap-4 border-t border-line px-1 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                  <div className="flex items-center justify-between gap-3">
                    <LanguageSwitch className="h-9 min-w-12 px-3 text-xs" />
                    <ThemeButton />
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("map")}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-fill px-5 text-sm font-medium text-on-fill hover:bg-fill-hover"
                  >
                    До карти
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

export function LanguageSwitch({ className = "" }: { className?: string }) {
  return (
    <div
      className="flex items-center gap-0.5 rounded-full border border-line bg-nav p-0.75"
      role="group"
      aria-label="Перемикання мови"
    >
      <button
        type="button"
        className={`rounded-full font-semibold tracking-[0.04em] text-ink shadow-nav ${className} bg-chip-strong`}
        aria-pressed="true"
      >
        УКР
      </button>
      <button
        type="button"
        className={`rounded-full font-semibold tracking-[0.04em] text-muted-ink ${className}`}
        aria-pressed="false"
      >
        ENG
      </button>
    </div>
  );
}

export function ThemeButton() {
  return (
    <button
      type="button"
      className="grid size-9 place-items-center rounded-full border border-line bg-nav p-0 text-ink hover:bg-wash max-[700px]:size-8 [&_svg]:size-4"
      aria-label="Перемкнути тему"
    >
      <MoonIcon />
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
