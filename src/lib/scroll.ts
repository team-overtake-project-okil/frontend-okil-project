let sectionScrollFrame: number | undefined;
const mapScrollDuration = 650;
const mapZoomLead = 250;

export const scrollToSection = (sectionId: string, onArrival?: () => void) => {
  if (sectionScrollFrame !== undefined) {
    window.cancelAnimationFrame(sectionScrollFrame);
    sectionScrollFrame = undefined;
  }

  const element = document.getElementById(sectionId);
  if (!element) {
    onArrival?.();
    return;
  }
  const header =
    document.querySelector(".site-header")?.getBoundingClientRect().height ?? 64;
  const start = window.scrollY;
  const top = Math.max(0, element.getBoundingClientRect().top + start - header - 12);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const maxScroll = (document.scrollingElement?.scrollHeight ?? top + window.innerHeight) - window.innerHeight;
  const target = Math.min(top, Math.max(0, maxScroll));

  if (!onArrival || reducedMotion || Math.abs(start - target) <= 2) {
    window.scrollTo({ top: target, behavior: reducedMotion || onArrival ? "instant" : "smooth" });
    if (onArrival) window.requestAnimationFrame(onArrival);
    return target;
  }

  const startedAt = performance.now();
  let zoomStarted = false;
  const scrollFrame = (now: number) => {
    const elapsed = now - startedAt;
    const progress = Math.min(1, elapsed / mapScrollDuration);
    const eased = 1 - (1 - progress) ** 3;
    window.scrollTo({ top: start + (target - start) * eased, behavior: "instant" });
    if (!zoomStarted && elapsed >= mapScrollDuration - mapZoomLead) {
      zoomStarted = true;
      onArrival();
    }
    sectionScrollFrame = progress < 1 ? window.requestAnimationFrame(scrollFrame) : undefined;
  };
  sectionScrollFrame = window.requestAnimationFrame(scrollFrame);
  return target;
};
