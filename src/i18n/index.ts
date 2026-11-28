import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { en, uk } from "./resources";

export const LANGUAGE_KEY = "okil.lang";
export type AppLanguage = "uk" | "en";

function browserStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function storedLanguage(): AppLanguage {
  return browserStorage()?.getItem(LANGUAGE_KEY) === "en" ? "en" : "uk";
}

function rememberLanguage(language: string) {
  const next: AppLanguage = language.startsWith("en") ? "en" : "uk";
  if (typeof document !== "undefined") document.documentElement.lang = next;
  try {
    browserStorage()?.setItem(LANGUAGE_KEY, next);
  } catch {
    // Storage can be blocked in private mode.
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    uk: { translation: uk },
    en: { translation: en },
  },
  lng: storedLanguage(),
  fallbackLng: "uk",
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

rememberLanguage(i18n.language);
i18n.on("languageChanged", rememberLanguage);

export function appLanguage(): AppLanguage {
  return i18n.resolvedLanguage?.startsWith("en") ? "en" : "uk";
}

export function setAppLanguage(language: AppLanguage) {
  void i18n.changeLanguage(language);
}

export default i18n;
