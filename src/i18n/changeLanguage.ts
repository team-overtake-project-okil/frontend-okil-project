import { flushSync } from "react-dom";
import i18n, { type Locale } from "./index";

/**
 * Switches language inside a view transition: the browser snapshots the page,
 * swaps every string at once, then cross-fades old and new. Text of different
 * lengths no longer pops, wraps or jumps visibly anywhere on the page.
 */
export function changeLanguageSmoothly(language: Locale) {
  const swap = () => {
    // Synchronous, so the "new" snapshot already contains the translated DOM.
    flushSync(() => {
      void i18n.changeLanguage(language);
    });
  };
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reduced || typeof document.startViewTransition !== "function") {
    swap();
    return;
  }
  document.startViewTransition(swap);
}
