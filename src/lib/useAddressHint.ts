import { useEffect, type RefObject } from "react";
import { useTranslation } from "react-i18next";

const examples = [
  "Залізнична 7П",
  "Шевченка 25",
  "Зелена 115",
  "Наукова 12",
  "Данила Апостола 11",
];

const examplesEN = [
  "Zaliznychna 7P",
  "Shevchenka 25",
  "Zelena 115",
  "Naukova 12",
  "Danyla Apostola 11",
];

export function useAddressHint(
  ref: RefObject<HTMLInputElement | null>,
  enabled: boolean,
  copy: { start: string; focused: string },
) {
  const { i18n } = useTranslation();
  const locale = i18n.language.startsWith("en") ? "en" : "uk";

  useEffect(() => {
    const samples = locale === "en" ? examplesEN : examples;
    const input = ref.current;
    if (!input || !enabled) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setTimeout> | undefined;
    let visible = false;
    let index = 0;
    let length = 0;
    let deleting = false;

    const paint = () => {
      input.placeholder = copy.start + samples[index].slice(0, length);
    };
    const clear = () => {
      clearTimeout(timer);
      timer = undefined;
    };
    const running = () =>
      visible &&
      !document.hidden &&
      !media.matches &&
      document.activeElement !== input &&
      !input.value;
    const tick = () => {
      if (!running()) {
        clear();
        return;
      }
      const text = samples[index];
      length += deleting ? -1 : 1;
      paint();
      let delay = deleting ? 45 : 85;
      if (!deleting && length === text.length) {
        deleting = true;
        delay = 1100;
      } else if (deleting && length === 0) {
        deleting = false;
        index = (index + 1) % samples.length;
        delay = 350;
      }
      timer = setTimeout(tick, delay);
    };
    const resume = () => {
      clear();
      if (input.value) return;
      if (document.activeElement === input) {
        input.placeholder = copy.focused;
        return;
      }
      if (media.matches) {
        index = 0;
        length = samples[0].length;
        deleting = true;
        input.placeholder = copy.start + samples[0];
        return;
      }
      paint();
      if (!running()) return;
      const text = samples[index];
      const delay =
        length === text.length ? 1100 : length === 0 ? 280 : deleting ? 45 : 85;
      timer = setTimeout(tick, delay);
    };
    const onFocus = () => {
      clear();
      input.placeholder = copy.focused;
    };
    const onBlur = () => {
      timer = setTimeout(resume, 0);
    };
    const onVisibility = () => {
      if (document.hidden) clear();
      else resume();
    };

    paint();
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) resume();
      else clear();
    });
    observer.observe(input);
    input.addEventListener("focus", onFocus);
    input.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    media.addEventListener("change", resume);
    return () => {
      clear();
      observer.disconnect();
      input.removeEventListener("focus", onFocus);
      input.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
      media.removeEventListener("change", resume);
    };
  }, [ref, enabled, copy.start, copy.focused, locale]);
}
