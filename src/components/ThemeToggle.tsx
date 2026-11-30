import { useTranslation } from "react-i18next";
import { toggleTheme } from "../lib/theme";

export function ThemeToggle() {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      className="theme-toggle grid size-9 place-items-center rounded-full border border-line bg-nav p-0 text-ink hover:bg-wash max-[700px]:size-8 [&_svg]:size-4"
      onClick={toggleTheme}
    >
      <span className="theme-toggle-to-dark grid place-items-center dark:hidden">
        <MoonIcon />
        <span className="sr-only">{t("theme.toDark")}</span>
      </span>
      <span className="theme-toggle-to-light hidden place-items-center text-[#ffd56a] filter-[drop-shadow(0_0_2px_rgb(255_214_110/0.95))_drop-shadow(0_0_8px_rgb(255_170_40/0.7))] dark:grid">
        <SunIcon />
        <span className="sr-only">{t("theme.toLight")}</span>
      </span>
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

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3.4" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 3.5v1.8M12 18.7v1.8M3.5 12h1.8M18.7 12h1.8M6 6l1.3 1.3M16.7 16.7 18 18M18 6l-1.3 1.3M7.3 16.7 6 18"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}
