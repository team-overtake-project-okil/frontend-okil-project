const streetLabels: Record<string, string> = {
  вул: "вул.", вулиця: "вул.",
  пр: "просп.", просп: "просп.", проспект: "просп.",
  пл: "пл.", площа: "пл.",
  пров: "пров.", провулок: "пров.",
  бульв: "бульв.", бульвар: "бульв.",
  проїзд: "проїзд", узвіз: "узвіз", набережна: "наб.", наб: "наб.",
};

const englishStreetLabels: Record<string, string> = {
  st: "Street", str: "Street", street: "Street",
  ave: "Avenue", avenue: "Avenue", sq: "Square", square: "Square",
  ln: "Lane", lane: "Lane", blvd: "Boulevard", boulevard: "Boulevard",
  dr: "Drive", drive: "Drive", descent: "Descent", embankment: "Embankment",
};

function labelFor(value: string): string | undefined {
  return streetLabels[value.toLocaleLowerCase("uk").replace(/\.$/u, "")];
}

// Providers put the street type in a separate field, before, or after the name.
export function formatStreetLabel(name: string, type?: string): string {
  const words = name.trim().replace(/\s+/g, " ").split(" ");
  const prefix = words.length > 1 ? labelFor(words[0]) : undefined;
  if (prefix) words.shift();
  const suffix = words.length > 1 ? labelFor(words[words.length - 1]) : undefined;
  if (suffix) words.pop();
  let label = (type ? labelFor(type.trim()) : undefined) ?? prefix ?? suffix;
  let streetName = words.join(" ").replace(/,+$/u, "").trimEnd();
  // The English geocoder can return Ukrainian street names with the given name
  // reduced to an initial after the surname.
  if (/^(?:чорновола\s+в\.?|в\.?\s+чорновола)$/iu.test(streetName)) {
    streetName = "В’ячеслава Чорновола";
    label ??= "просп.";
  } else if (/^(?:бандери\s+с\.?|с\.?\s+бандери)$/iu.test(streetName)) {
    streetName = "Степана Бандери";
    label ??= "вул.";
  } else if (/^(?:грушевського\s+м\.?|м\.?\s+грушевського)$/iu.test(streetName)) {
    // The Ukrainian geocoder can return only neighbouring towns for this address.
    // The Lviv address is recorded as Михайла Грушевського in the city lease registry.
    streetName = "Михайла Грушевського";
    label ??= "вул.";
  }
  if ((!label || label === "вул.") && /^(?:в['’ʼ`]?ячеслава\s+)?липинського$/iu.test(streetName)) {
    return "вул. В’ячеслава Липинського";
  }
  // Lviv providers abbreviate these two distinct streets to just «Шевченка».
  if (["вул.", "просп."].includes(label ?? "") &&
    /^(?:(?:(?:т\.?|тараса)\s+)?шевченка|шевченка\s+т\.?)$/iu.test(streetName)) {
    streetName = "Тараса Шевченка";
  }
  if (label) return `${label} ${streetName}`;
  const englishLabel = type && englishStreetLabels[type.trim().toLowerCase().replace(/\.$/u, "")];
  const lastWord = words.at(-1)?.toLowerCase().replace(/\.$/u, "");
  if (englishLabel && !(lastWord && englishStreetLabels[lastWord])) return `${streetName} ${englishLabel}`;
  return streetName;
}

export function formatHouseNumber(value: string): string {
  return value.trim().toLocaleUpperCase("uk").replace(/[‐‑–—]/gu, "-").replace(/\s*-\s*(?=\p{L})/gu, "");
}
