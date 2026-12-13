// Нижній шит розгорнутої карти на телефоні: один жест тягне оцінку,
// пріоритети, порівняння або чат. Карта під шитом лишається живою.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import "./MobileMapSheet.scss";

export type MobileSheetFace =
  "assessment" | "priorities" | "comparison" | "chat" | null;

interface MobileMapSheetProps {
  face: MobileSheetFace;
  assessmentExpanded: boolean;
  comparisonOpen: boolean;
  /** The assessment is still loading: the sheet stays collapsed until it is ready. */
  locked?: boolean;
  /** Compact action row pinned to the bottom of the priorities / comparison sheet (open, dragged or folded). */
  peekActions?: ReactNode;
  /** Changing this value folds the sheet back to its peek (after Apply, or after choosing a comparison route). */
  collapseToken?: number;
  onAssessmentSnap: (expanded: boolean) => void;
  children: ReactNode;
}

function Legend() {
  const { t } = useTranslation();
  return (
    <div className="map-phone-legend">
      <div className="inline-text">{t("map.comfort")}</div>
      <div className="legend-ramp h-1.5 rounded-full bg-[linear-gradient(90deg,#fba49e,#ffc29c,#ffe99d,#cae7ad,#a4dfbb)]" />
      <div className="map-phone-legend-scale">
        <span>0</span>
        <span>50</span>
        <span>100</span>
      </div>
    </div>
  );
}

export function MobileMapSheet({
  face,
  assessmentExpanded,
  comparisonOpen,
  locked = false,
  peekActions,
  collapseToken = 0,
  onAssessmentSnap,
  children,
}: MobileMapSheetProps) {
  const { t } = useTranslation();
  const lockedAssessment = locked && face === "assessment";
  const scrollerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const driven = useRef(false);
  const dragged = useRef(false);
  // Stays set after a programmatic fold so a focused control inside the sheet
  // cannot scroll itself back into view and pop the sheet open again.
  const [pinnedClosed, setPinnedClosed] = useState(false);
  const desiredFull =
    face === "priorities" ||
    face === "chat" ||
    (face === "comparison" && comparisonOpen) ||
    (face === "assessment" && assessmentExpanded && !lockedAssessment);
  const [full, setFull] = useState(desiredFull);
  const fullRef = useRef(full);
  const [synced, setSynced] = useState({
    face,
    assessmentExpanded,
    comparisonOpen,
    locked: lockedAssessment,
  });
  let nextPinned = pinnedClosed;
  if (
    face !== synced.face ||
    (face === "assessment" &&
      (assessmentExpanded !== synced.assessmentExpanded ||
        lockedAssessment !== synced.locked)) ||
    (face === "comparison" && comparisonOpen !== synced.comparisonOpen)
  ) {
    setSynced({
      face,
      assessmentExpanded,
      comparisonOpen,
      locked: lockedAssessment,
    });
    setFull(desiredFull);
    if (desiredFull) nextPinned = false;
  }

  // After Apply, or after choosing which hexagon's routes to draw, the sheet
  // folds to its peek so the map stays visible.
  const [seenCollapseToken, setSeenCollapseToken] = useState(collapseToken);
  if (collapseToken !== seenCollapseToken) {
    setSeenCollapseToken(collapseToken);
    if (face === "priorities" || face === "comparison") {
      nextPinned = true;
      setFull(false);
    }
  }
  if (nextPinned !== pinnedClosed) setPinnedClosed(nextPinned);

  // A sheet that was left open while a new assessment starts loading folds
  // back, so it does not pop open on its own once the data arrives.
  useEffect(() => {
    if (lockedAssessment && assessmentExpanded) onAssessmentSnap(false);
  }, [lockedAssessment, assessmentExpanded, onAssessmentSnap]);

  // The collapsed assessment sheet hugs its content (header, score, "Показати
  // категорії") instead of using a fixed peek height, so no empty strip is left
  // below the toggle. Other faces keep the default peek from the stylesheet.
  useLayoutEffect(() => {
    fullRef.current = full;
    const panel = panelRef.current;
    const scroller = scrollerRef.current;
    const section = panel?.closest<HTMLElement>(".map-section");
    if (!panel || !scroller || !section || face !== "assessment") return;
    let frame = 0;
    const measure = () => {
      // Never touch the peek while the sheet is open or while the categories
      // are open: that would move the scroll position.
      if (fullRef.current) return;
      if (scroller.scrollTop > 1) return;
      if (panel.querySelector('.assessment-content[data-expanded="true"]')) {
        return;
      }
      // Layout offsets (not bounding rects), so enter animations that slide
      // or fade the card do not skew the measurement.
      const offsetY = (element: HTMLElement) => {
        let y = 0;
        for (
          let node: HTMLElement | null = element;
          node;
          node = node.offsetParent as HTMLElement | null
        ) {
          y += node.offsetTop;
        }
        return y;
      };
      let bottom = 0;
      panel
        .querySelectorAll<HTMLElement>(
          ".assessment-details-toggle, .map-data-status, .assessment-overview-copy",
        )
        .forEach((element) => {
          if (element.offsetHeight > 0) {
            bottom = Math.max(bottom, offsetY(element) + element.offsetHeight);
          }
        });
      if (!bottom) return;
      const padding = parseFloat(getComputedStyle(panel).paddingBottom) || 0;
      const content = bottom - offsetY(panel) + padding;
      const max = scroller.clientHeight * 0.62;
      const peek = Math.round(Math.min(Math.max(content, 128), max));
      section.style.setProperty("--sheet-peek", `${peek}px`);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    const resize = new ResizeObserver(schedule);
    const watch = () => {
      resize.disconnect();
      resize.observe(scroller);
      panel
        .querySelectorAll(
          ".assessment-surface, .assessment-content, .map-data-status",
        )
        .forEach((element) => resize.observe(element));
      panel
        .querySelectorAll(".assessment-surface > *")
        .forEach((element) => resize.observe(element));
    };
    watch();
    const mutations = new MutationObserver(() => {
      watch();
      schedule();
    });
    panel.addEventListener("transitionend", schedule);
    panel.addEventListener("animationend", schedule);
    mutations.observe(panel, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["hidden", "data-expanded"],
    });
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
      panel.removeEventListener("transitionend", schedule);
      panel.removeEventListener("animationend", schedule);
      section.style.removeProperty("--sheet-peek");
    };
  }, [face, full]);

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !face) return;
    let frame = 0;
    const apply = () => {
      const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      const top = full ? max : 0;
      if (full && max === 0) return false;
      driven.current = true;
      scroller.scrollTop = top;
      return Math.abs(scroller.scrollTop - top) < 2;
    };
    if (!apply()) frame = requestAnimationFrame(() => apply());
    return () => cancelAnimationFrame(frame);
  }, [face, full]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !face) return;
    const apply = () => {
      if (pinnedClosed) {
        driven.current = false;
        if (scroller.scrollTop > 1) {
          driven.current = true;
          scroller.scrollTop = 0;
        }
        if (fullRef.current) setFull(false);
        return;
      }
      if (driven.current) {
        driven.current = false;
        return;
      }
      if (lockedAssessment) return;
      const max = scroller.scrollHeight - scroller.clientHeight;
      const next = scroller.scrollTop > max * 0.5;
      setFull(next);
      if (face === "assessment") onAssessmentSnap(next);
    };
    scroller.addEventListener("scrollend", apply);
    return () => scroller.removeEventListener("scrollend", apply);
  }, [face, lockedAssessment, onAssessmentSnap, pinnedClosed]);

  if (!face) {
    return (
      <div className="map-phone-legend-dock">
        <Legend />
      </div>
    );
  }

  const toggle = () => {
    if (lockedAssessment) return;
    const next = !full;
    if (face === "assessment") onAssessmentSnap(next);
    else setFull(next);
  };

  return (
    <div
      className="map-phone-sheet"
      data-full={full}
      data-face={face}
      data-locked={lockedAssessment ? "true" : undefined}
    >
      <div className="map-phone-sheet-scroller" ref={scrollerRef}>
        <div className="map-phone-sheet-gap" />
        <section
          ref={panelRef}
          id="map-phone-sheet-panel"
          className="map-phone-sheet-panel"
          aria-label={
            face === "chat"
              ? t("map.sheetAssistant")
              : face === "priorities"
                ? t("map.sheetPriorities")
                : face === "comparison"
                  ? t("map.sheetComparison")
                  : t("map.sheetScore")
          }
          onClickCapture={(event) => {
            if (
              lockedAssessment &&
              event.target instanceof Element &&
              event.target.closest(".assessment-details-toggle")
            ) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
          onPointerDown={(event) => {
            const scroller = scrollerRef.current;
            if (!scroller || lockedAssessment) return;
            const target = event.target;
            if (
              target instanceof Element &&
              target.closest(".map-phone-sheet-body") &&
              (full ||
                target.closest("button, a, input, textarea, select, label"))
            ) {
              return;
            }
            const startY = event.clientY;
            const startTop = scroller.scrollTop;
            let moved = false;
            const max = () => scroller.scrollHeight - scroller.clientHeight;
            const move = (ev: PointerEvent) => {
              if (Math.abs(ev.clientY - startY) < 4) return;
              moved = true;
              dragged.current = true;
              driven.current = true;
              scroller.dataset.dragging = "true";
              scroller.scrollTop = Math.min(
                max(),
                Math.max(0, startTop + (startY - ev.clientY)),
              );
            };
            const up = () => {
              scroller.dataset.dragging = "false";
              window.removeEventListener("pointermove", move);
              window.removeEventListener("pointerup", up);
              if (!moved) return;
              setPinnedClosed(false);
              const next = scroller.scrollTop > max() * 0.5;
              driven.current = true;
              setFull(next);
              if (face === "assessment") onAssessmentSnap(next);
              window.setTimeout(() => {
                dragged.current = false;
              }, 400);
            };
            window.addEventListener("pointermove", move);
            window.addEventListener("pointerup", up);
          }}
        >
          <button
            type="button"
            className="map-phone-sheet-handle"
            aria-expanded={full}
            aria-disabled={lockedAssessment || undefined}
            aria-controls="map-phone-sheet-panel"
            aria-label={full ? t("map.collapseSheet") : t("map.expandSheet")}
            onClick={() => {
              if (dragged.current) {
                dragged.current = false;
                return;
              }
              setPinnedClosed(false);
              toggle();
            }}
          >
            <span className="map-phone-sheet-grip" />
          </button>
          <div className="map-phone-sheet-body">{children}</div>
        </section>
      </div>
      {(face === "priorities" || face === "comparison") && peekActions ? (
        <div className="map-phone-sheet-peek-bar">{peekActions}</div>
      ) : null}
    </div>
  );
}

export function PrioritiesPeekActions({
  dirty,
  canApply,
  onReset,
  onApply,
}: {
  dirty: boolean;
  canApply: boolean;
  onReset: () => void;
  onApply: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      className="map-phone-peek-actions"
      role="group"
      aria-label={t("map.priorityActions")}
    >
      <button type="button" className="map-phone-peek-reset" onClick={onReset}>
        {t("common.reset")}
      </button>
      <button
        type="button"
        className="map-phone-peek-apply"
        data-dirty={dirty}
        disabled={!canApply}
        onClick={onApply}
      >
        {t("common.apply")}
      </button>
    </div>
  );
}

export function ComparisonPeekActions({
  count,
  open,
  onClear,
  onToggle,
}: {
  count: number;
  open: boolean;
  onClear: () => void;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      className="map-phone-peek-actions"
      role="group"
      aria-label={t("map.comparisonActions")}
    >
      {count > 0 ? (
        <button
          type="button"
          className="map-phone-peek-reset"
          onClick={onClear}
        >
          {t("common.clear")}
        </button>
      ) : null}
      <button
        type="button"
        className="map-phone-peek-apply"
        data-dirty={!open && count >= 2}
        disabled={count < 2}
        aria-expanded={open}
        onClick={onToggle}
      >
        {open ? t("common.collapse") : t("common.compare")}
      </button>
    </div>
  );
}
