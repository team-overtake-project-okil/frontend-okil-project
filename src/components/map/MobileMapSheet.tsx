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
  | "assessment"
  | "priorities"
  | "comparison"
  | "chat"
  | null;

interface MobileMapSheetProps {
  face: MobileSheetFace;
  assessmentExpanded: boolean;
  comparisonOpen: boolean;
  onAssessmentSnap: (expanded: boolean) => void;
  children: ReactNode;
}

function Legend() {
  const { t } = useTranslation();
  return (
    <div className="map-phone-legend">
      <div className="inline-text">{t("map.legend")}</div>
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
  onAssessmentSnap,
  children,
}: MobileMapSheetProps) {
  const { t } = useTranslation();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const driven = useRef(false);
  const dragged = useRef(false);
  const desiredFull =
    face === "priorities" ||
    face === "chat" ||
    (face === "comparison" && comparisonOpen) ||
    (face === "assessment" && assessmentExpanded);
  const [full, setFull] = useState(desiredFull);
  const [synced, setSynced] = useState({
    face,
    assessmentExpanded,
    comparisonOpen,
  });
  if (
    face !== synced.face ||
    (face === "assessment" &&
      assessmentExpanded !== synced.assessmentExpanded) ||
    (face === "comparison" && comparisonOpen !== synced.comparisonOpen)
  ) {
    setSynced({ face, assessmentExpanded, comparisonOpen });
    setFull(desiredFull);
  }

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
      if (driven.current) {
        driven.current = false;
        return;
      }
      const max = scroller.scrollHeight - scroller.clientHeight;
      const next = scroller.scrollTop > max * 0.5;
      setFull(next);
      if (face === "assessment") onAssessmentSnap(next);
    };
    scroller.addEventListener("scrollend", apply);
    return () => scroller.removeEventListener("scrollend", apply);
  }, [face, onAssessmentSnap]);

  if (!face) {
    return (
      <div className="map-phone-legend-dock">
        <Legend />
      </div>
    );
  }

  const toggle = () => {
    const next = !full;
    if (face === "assessment") onAssessmentSnap(next);
    else setFull(next);
  };

  return (
    <div className="map-phone-sheet" data-full={full}>
      <div className="map-phone-sheet-scroller" ref={scrollerRef}>
        <div className="map-phone-sheet-gap" />
        <section
          id="map-phone-sheet-panel"
          className="map-phone-sheet-panel"
          aria-label={t(
            face === "chat"
              ? "assessment.assistant"
              : face === "priorities"
                ? "map.priorities"
                : face === "comparison"
                  ? "comparison.label"
                  : "assessment.scoreTitle",
          )}
          onPointerDown={(event) => {
            const scroller = scrollerRef.current;
            if (!scroller) return;
            const target = event.target;
            if (
              target instanceof Element &&
              target.closest(".map-phone-sheet-body") &&
              (full ||
                target.closest(
                  "button, a, input, textarea, select, label",
                ))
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
            aria-controls="map-phone-sheet-panel"
            aria-label={full ? t("map.sheetCollapse") : t("map.sheetExpand")}
            onClick={() => {
              if (dragged.current) {
                dragged.current = false;
                return;
              }
              toggle();
            }}
          >
            <span className="map-phone-sheet-grip" />
          </button>
          <div className="map-phone-sheet-body">{children}</div>
        </section>
      </div>
    </div>
  );
}
