import type { TFunction } from "i18next";

export function categoryName(t: TFunction, key: string) {
  switch (key) {
    case "mobility":
      return t("categories.mobility");
    case "daily":
      return t("categories.daily");
    case "health":
      return t("categories.health");
    case "study":
      return t("categories.study");
    case "enjoyment":
      return t("categories.enjoyment");
    case "sport":
      return t("categories.sport");
    case "food":
      return t("categories.food");
    case "security":
      return t("categories.security");
    default:
      return key;
  }
}

export function categoryHelp(t: TFunction, key: string) {
  switch (key) {
    case "daily":
      return t("map.categoryHelp.daily");
    case "health":
      return t("map.categoryHelp.health");
    case "study":
      return t("map.categoryHelp.study");
    case "enjoyment":
      return t("map.categoryHelp.enjoyment");
    case "sport":
      return t("map.categoryHelp.sport");
    case "food":
      return t("map.categoryHelp.food");
    case "security":
      return t("map.categoryHelp.security");
    default:
      return t("map.categoryHelp.mobility");
  }
}

export function comparisonLetter(t: TFunction, index: number) {
  if (index === 0) return t("map.letterA");
  if (index === 1) return t("map.letterB");
  return t("map.letterC");
}
