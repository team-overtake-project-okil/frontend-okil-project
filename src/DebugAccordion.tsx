import { useId, useRef, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { comfortColor } from "./lib/palette";

export default function DebugAccordion({
  title,
  value,
  score,
  open,
  onToggle,
  children,
  className = "",
}: {
  title: string;
  value: number;
  score?: number;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  className?: string;
}) {
  const contentId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  function keepHeadingVisible() {
    const heading = trigger.current;
    const panel = heading?.closest<HTMLElement>(".debug-inspector");
    if (!heading || !panel || heading.getAttribute("aria-expanded") !== "true")
      return;
    const offset =
      heading.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    if (offset < 12)
      panel.scrollTo({
        top: panel.scrollTop + offset - 12,
        behavior: reducedMotion ? "instant" : "smooth",
      });
  }
  const reducedMotion = useReducedMotion();
  const pointGroup = className.includes("debug-point-group");
  return (
    <div className={`debug-accordion m-0 border-b border-[#e5eae5] ${className}`}>
      <button
        ref={trigger}
        className="debug-accordion-trigger block w-full border-0 bg-transparent py-3 text-left text-[#343837] aria-expanded:[&_svg]:rotate-90 [&_svg]:size-2.75 [&_svg]:shrink-0 [&_svg]:text-[#77817d] [&_svg]:transition-transform [&_svg]:duration-240 [&_svg]:ease-[cubic-bezier(0.22,0.82,0.24,1)] motion-reduce:[&_svg]:transition-none"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={onToggle}
      >
        <span className="debug-accordion-heading flex items-center justify-between gap-3">
          <span className="debug-accordion-title inline-flex items-center gap-1.25 text-[13px] font-medium">
            {title}
            <ChevronRightIcon aria-hidden="true" />
          </span>
          <span
            className={
              pointGroup
                ? "debug-accordion-value text-[13px] font-normal text-[#77817d] tabular-nums"
                : "debug-accordion-value text-[13px] font-semibold tabular-nums"
            }
          >
            {value}
          </span>
        </span>
        {score !== undefined && (
          <span
            className="debug-category-track mt-2 block h-1.25 overflow-hidden rounded-full bg-[#e5eae5] [&>span]:block [&>span]:h-full [&>span]:rounded-[inherit]"
            aria-hidden="true"
          >
            <span
              style={{
                width: `${score}%`,
                backgroundColor: comfortColor(score),
              }}
            />
          </span>
        )}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            id={contentId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{
              duration: reducedMotion ? 0 : 0.24,
              ease: [0.22, 0.82, 0.24, 1],
            }}
            className="debug-accordion-content overflow-hidden"
            onAnimationComplete={keepHeadingVisible}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
