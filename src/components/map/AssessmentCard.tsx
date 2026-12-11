import { useLayoutEffect, useRef, type ReactNode } from "react";
import { ArrowPathIcon, ChatBubbleLeftRightIcon, CheckIcon, ChevronDownIcon, CursorArrowRaysIcon, ExclamationTriangleIcon, SparklesIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { categoryLabels, type CategoryRating } from "../../lib/hexagonAssessment";
import { Skeleton } from "../ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";

interface AssessmentCardProps {
  hidden?: boolean;
  showOverview?: boolean;
  canAsk: boolean;
  /** Lets the "pick a hexagon" prompt be closed (phone sheet has no other way out). */
  dismissibleOverview?: boolean;
  selectedHexId: string | null;
  assessmentData:
    { overall_rating: number; categories: CategoryRating[] } | undefined;
  showAssessmentSkeleton: boolean;
  chatOpen: boolean;
  isHexAttached: boolean;
  details: ReactNode;
  assessmentExpanded: boolean;
  onClose: () => void;
  ratingsFailed: boolean;
  retryRatings?: () => void;
  setChatOpen: (open: boolean) => void;
  setAssessmentExpanded: (open: boolean) => void;
  setChatHost: (host: HTMLDivElement | null) => void;
}
export function AssessmentCard({
  hidden,
  showOverview = true,
  canAsk,
  dismissibleOverview = false,
  selectedHexId,
  assessmentData,
  showAssessmentSkeleton,
  chatOpen,
  isHexAttached,
  details,
  assessmentExpanded,
  onClose,
  ratingsFailed,
  retryRatings,
  setChatOpen,
  setAssessmentExpanded,
  setChatHost,
}: AssessmentCardProps)
{
  const cardRef = useRef<HTMLElement>(null);
  const restingSize = useRef<DOMRect | null>(null);
  const resizeAnimation = useRef<Animation | null>(null);
  const mode = chatOpen ? "chat" : selectedHexId ? "assessment" : "overview";
  const previousMode = useRef(mode);

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    restingSize.current = card.getBoundingClientRect();
    if (typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      if (!resizeAnimation.current) restingSize.current = card.getBoundingClientRect();
    });
    observer.observe(card);
    return () => {
      observer.disconnect();
      resizeAnimation.current?.cancel();
      resizeAnimation.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card || previousMode.current === mode) return;
    const fromChat = previousMode.current === "chat";
    previousMode.current = mode;

    const running = resizeAnimation.current;
    const from = running ? card.getBoundingClientRect() : restingSize.current;
    running?.cancel();
    resizeAnimation.current = null;
    const to = card.getBoundingClientRect();
    restingSize.current = to;
    if (!from || typeof card.animate !== "function" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!from.width || !from.height || !to.width || !to.height) return;

    const maxHeight = `${Math.max(from.height, to.height)}px`;
    const animation = card.animate(
      [
        { width: `${from.width}px`, height: `${from.height}px`, maxHeight },
        { width: `${to.width}px`, height: `${to.height}px`, maxHeight },
      ],
      { duration: mode === "chat" ? 380 : 320, easing: "cubic-bezier(0.22, 0.8, 0.25, 1)" },
    );
    resizeAnimation.current = animation;
    animation.onfinish = () => {
      resizeAnimation.current = null;
      restingSize.current = card.getBoundingClientRect();
    };
    if (mode !== "chat" && !fromChat) {
      const content = mode === "overview"
        ? ".assessment-overview-copy"
        : ".assessment-summary, .assessment-details-toggle";
      for (const element of card.querySelectorAll(content)) {
        element.animate(
          [{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "translateY(0)" }],
          { duration: 220, delay: 45, easing: "ease-out", fill: "backwards" },
        );
      }
    }
  }, [mode]);

  const visibleScore = ratingsFailed ? "--" : assessmentData?.overall_rating ?? "--";
  const overview = !chatOpen && !selectedHexId;
  const showRatingsError = Boolean(!chatOpen && selectedHexId && ratingsFailed && retryRatings);
  const title = chatOpen
    ? "Помічник Окіл"
    : "Оцінка гексагону";
  const askButton = (
    <button
      type="button"
      className={`assessment-ask assessment-ask-inline${isHexAttached ? " is-attached" : ""}`}
      aria-label={isHexAttached ? "Гексагон додано" : undefined}
      disabled={isHexAttached || showAssessmentSkeleton || ratingsFailed || !assessmentData}
      onClick={() => setChatOpen(true)}
    >
      <span className="assessment-ask-state" key={isHexAttached ? "attached" : "ask"}>
        {isHexAttached ? <CheckIcon aria-hidden="true" /> : <ChatBubbleLeftRightIcon aria-hidden="true" />}
        {isHexAttached ? "Додано" : "Додати в чат"}
      </span>
    </button>
  );
  return (
    <aside
      ref={cardRef}
      hidden={hidden}
      className={`assessment-card${chatOpen ? " with-chat" : ""}${showRatingsError ? " with-map-error" : ""}`}
      aria-label={title}
    >
      <div className="assessment-surface" hidden={overview && !showOverview}>
        <header className="assistant-panel-heading panel-corner-heading">
          {chatOpen ? (
            <ChatBubbleLeftRightIcon aria-hidden="true" />
          ) : (
            <SparklesIcon aria-hidden="true" />
          )}
          <h2>{title}</h2>
          {(!overview || dismissibleOverview) && (
            <button
              type="button"
              aria-label={chatOpen ? "Закрити чат" : "Закрити оцінки"}
              onClick={onClose}
            >
              <XMarkIcon aria-hidden="true" />
            </button>
          )}
        </header>
        {overview && (
          <p className="assessment-overview-copy">
            <CursorArrowRaysIcon className="assessment-overview-hint" aria-hidden="true" />
            Оберіть гексагон на карті, щоб побачити його індекс комфорту.
          </p>
        )}
        <div className="assessment-summary" hidden={!selectedHexId}>
          {selectedHexId ? (
            <>
              {showAssessmentSkeleton && !ratingsFailed ? (
                <div key={selectedHexId} className="assessment-score-skeleton" role="status" aria-label="Завантаження оцінки">
                  <Skeleton className="assessment-placeholder assessment-placeholder-number" aria-hidden="true" />
                  <div className="assessment-placeholder-caption" aria-hidden="true">
                    <Skeleton className="assessment-placeholder" />
                    <Skeleton className="assessment-placeholder" />
                    <Skeleton className="assessment-placeholder" />
                  </div>
                </div>
              ) : (
                <div key={`${selectedHexId}:${visibleScore}`} className="score assessment-score-result">
                  <div className="score-value" style={{ whiteSpace: "nowrap" }}>
                    {visibleScore}
                  </div>
                  <div className="inline-text">
                    Індекс комфорту
                    <br />зі 100
                  </div>
                </div>
              )}
              {canAsk && (
                <TooltipProvider delay={350}>
                  <Tooltip>
                    <TooltipTrigger render={askButton} />
                    <TooltipContent sideOffset={8} className="assessment-context-tooltip">
                      Додає цей гексагон до контексту розмови
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </>
          ) : null}
        </div>
        {!chatOpen && selectedHexId && (
          <div id="assessment-category-content" className="assessment-content" data-expanded={assessmentExpanded}>
            <div className="assessment-category-scroll" inert={!assessmentExpanded} aria-hidden={!assessmentExpanded}>
              {showAssessmentSkeleton && !ratingsFailed ? (
                <div key={selectedHexId} className="assessment-categories-skeleton" role="status" aria-label="Завантаження категорій">
                  {categoryLabels.map(([key]) => (
                    <div key={key} className="assessment-category-skeleton" aria-hidden="true">
                      <div className="assessment-category-skeleton-heading">
                        <Skeleton className="assessment-placeholder assessment-placeholder-title" />
                        <Skeleton className="assessment-placeholder assessment-placeholder-value" />
                      </div>
                      <Skeleton className="assessment-placeholder assessment-placeholder-bar" />
                    </div>
                  ))}
                </div>
              ) : details}
            </div>
          </div>
        )}
        {!chatOpen && selectedHexId && (
          <button
            type="button"
            className="assessment-details-toggle"
            aria-label="Категорії"
            aria-controls="assessment-category-content"
            aria-expanded={assessmentExpanded}
            disabled={ratingsFailed}
            onClick={() => setAssessmentExpanded(!assessmentExpanded)}
          >
            <span>{assessmentExpanded ? "Згорнути категорії" : "Показати категорії"}</span>
            <ChevronDownIcon aria-hidden="true" />
          </button>
        )}
        <div
          ref={setChatHost}
          className="assessment-chat-host"
          hidden={!chatOpen}
        />
      </div>
      {showRatingsError && (
        <div className="map-data-status">
          <div className="map-data-heading">
            <ExclamationTriangleIcon aria-hidden="true" />
            <p role="alert">Не вдалося завантажити оцінки.</p>
          </div>
          <button type="button" className="map-data-retry" onClick={retryRatings}>
            <ArrowPathIcon aria-hidden="true" />
            Спробувати знову
          </button>
        </div>
      )}
    </aside>
  );
}
