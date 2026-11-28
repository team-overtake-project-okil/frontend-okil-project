import { beforeEach } from "vitest";
import i18n from "./index";

beforeEach(async () => {
  if (typeof window !== "undefined")
    window.localStorage.removeItem("okil.lang");
  await i18n.changeLanguage("uk");
  if (typeof document !== "undefined") document.documentElement.lang = "uk";
});
