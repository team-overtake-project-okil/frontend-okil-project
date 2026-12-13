const STORAGE_KEY = "okil.theme";

export const THEME_EVENT = "okil-theme";

export type ThemeChoice = "light" | "dark";

export function mapboxStyle(scheme: ThemeChoice) {
  return scheme === "dark"
    ? "mapbox://styles/mapbox/dark-v11"
    : "mapbox://styles/mapbox/light-v11";
}

function themeMeta(): HTMLMetaElement | null {
  return document.querySelector('meta[name="color-scheme"]');
}

export function systemScheme(): ThemeChoice {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function storedTheme(): ThemeChoice | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

export function resolvedScheme(): ThemeChoice {
  return storedTheme() ?? systemScheme();
}

function applyFavicon(scheme: ThemeChoice) {
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!icon) return;
  icon.href = scheme === "dark" ? "/okil_hex_white.svg" : "/okil_hex_black.svg";
}

export function applyStoredTheme(choice: ThemeChoice | null) {
  const meta = themeMeta();
  if (meta) meta.content = choice ?? "light dark";
  const scheme: ThemeChoice = (choice ?? systemScheme()) === "dark" ? "dark" : "light";
  document.documentElement.classList.toggle("dark", scheme === "dark");
  applyFavicon(scheme);
  window.dispatchEvent(new Event(THEME_EVENT));
}

// Two visible states: the system scheme, and the opposite of what is on screen.
// Matching the system again clears the override so a later OS change can follow.
export function toggleTheme() {
  const next: ThemeChoice = resolvedScheme() === "dark" ? "light" : "dark";
  const choice = next === systemScheme() ? null : next;
  try {
    if (choice) localStorage.setItem(STORAGE_KEY, choice);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // The page still switches for this visit when storage is blocked.
  }
  applyStoredTheme(choice);
}

export function bindTheme() {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onMedia = () => {
    if (!storedTheme()) applyStoredTheme(null);
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) applyStoredTheme(storedTheme());
  };
  media.addEventListener("change", onMedia);
  window.addEventListener("storage", onStorage);
  return () => {
    media.removeEventListener("change", onMedia);
    window.removeEventListener("storage", onStorage);
  };
}
