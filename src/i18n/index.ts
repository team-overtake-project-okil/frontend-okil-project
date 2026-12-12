import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { en } from "./en";
import { uk } from "./uk";

export const locales = ["uk", "en"] as const;
export type Locale = (typeof locales)[number];

const STORAGE_KEY = "okil.lang";

function savedLocale(): Locale | null {
  if (import.meta.env.MODE === "test" || typeof localStorage === "undefined")
    return null;
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "en" || value === "uk" ? value : null;
  } catch {
    return null;
  }
}

export function localeOf(language: string): Locale {
  return language.startsWith("en") ? "en" : "uk";
}

function applyDocumentLanguage(language: string) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = localeOf(language);
}

void i18n.use(initReactI18next).init({
  resources: {
    uk: { translation: uk },
    en: { translation: en },
  },
  lng: savedLocale() ?? "uk",
  fallbackLng: "uk",
  supportedLngs: [...locales],
  interpolation: { escapeValue: false },
  returnNull: false,
  react: { useSuspense: false },
});

i18n.on("languageChanged", (language) => {
  applyDocumentLanguage(language);
  if (import.meta.env.MODE === "test" || typeof localStorage === "undefined")
    return;
  try {
    localStorage.setItem(STORAGE_KEY, localeOf(language));
  } catch {
    // Private mode can reject storage; the in-memory language still applies.
  }
});

applyDocumentLanguage(i18n.language);

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof uk };
    returnNull: false;
  }
}

export default i18n;
