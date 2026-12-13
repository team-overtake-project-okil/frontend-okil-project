import type { TFunction } from "i18next";
import type { MobilityAnchor } from "../lib/mobilityAnchors";
import { mobilityPresets } from "../lib/mobilityPresets";

const presetIds = ["polytechnic", "franko", "ucu", "medical", "center", "travel"] as const;
type PresetId = (typeof presetIds)[number];

function isPresetId(id: string): id is PresetId {
  return (presetIds as readonly string[]).includes(id);
}

export function presetTitle(t: TFunction, id: string | null | undefined) {
  if (id === "polytechnic") return t("presets.polytechnic.title");
  if (id === "franko") return t("presets.franko.title");
  if (id === "ucu") return t("presets.ucu.title");
  if (id === "medical") return t("presets.medical.title");
  if (id === "center") return t("presets.center.title");
  if (id === "travel") return t("presets.travel.title");
  return t("presets.custom.title");
}

export function presetDescription(t: TFunction, id: string) {
  if (id === "polytechnic") return t("presets.polytechnic.description");
  if (id === "franko") return t("presets.franko.description");
  if (id === "ucu") return t("presets.ucu.description");
  if (id === "medical") return t("presets.medical.description");
  if (id === "center") return t("presets.center.description");
  if (id === "travel") return t("presets.travel.description");
  return "";
}

export function presetPointLabel(t: TFunction, presetId: string, pointId: string, fallback: string) {
  if (!isPresetId(presetId)) return fallback;
  const preset = mobilityPresets.find((item) => item.id === presetId);
  const point = preset?.points.find((item) => item.id === pointId);
  if (!point) return fallback;
  if (presetId === "polytechnic" && pointId === "main") return t("presets.polytechnic.places.main");
  if (presetId === "polytechnic" && pointId === "building-4") return t("presets.polytechnic.places.building-4");
  if (presetId === "franko" && pointId === "main") return t("presets.franko.places.main");
  if (presetId === "franko" && pointId === "physics") return t("presets.franko.places.physics");
  if (presetId === "franko" && pointId === "library") return t("presets.franko.places.library");
  if (presetId === "ucu" && pointId === "kozelnytska") return t("presets.ucu.places.kozelnytska");
  if (presetId === "ucu" && pointId === "sventsitskoho") return t("presets.ucu.places.sventsitskoho");
  if (presetId === "medical" && pointId === "main") return t("presets.medical.places.main");
  if (presetId === "medical" && pointId === "dentistry") return t("presets.medical.places.dentistry");
  if (presetId === "center" && pointId === "rynok") return t("presets.center.places.rynok");
  if (presetId === "center" && pointId === "opera") return t("presets.center.places.opera");
  if (presetId === "center" && pointId === "potocki") return t("presets.center.places.potocki");
  if (presetId === "travel" && pointId === "railway") return t("presets.travel.places.railway");
  if (presetId === "travel" && pointId === "bus") return t("presets.travel.places.bus");
  return fallback;
}

export function presetPointAddress(t: TFunction, presetId: string, pointId: string, fallback: string) {
  if (!isPresetId(presetId)) return fallback;
  const preset = mobilityPresets.find((item) => item.id === presetId);
  const point = preset?.points.find((item) => item.id === pointId);
  if (!point) return fallback;
  if (presetId === "polytechnic" && pointId === "main") return t("presets.polytechnic.addresses.main");
  if (presetId === "polytechnic" && pointId === "building-4") return t("presets.polytechnic.addresses.building-4");
  if (presetId === "franko" && pointId === "main") return t("presets.franko.addresses.main");
  if (presetId === "franko" && pointId === "physics") return t("presets.franko.addresses.physics");
  if (presetId === "franko" && pointId === "library") return t("presets.franko.addresses.library");
  if (presetId === "ucu" && pointId === "kozelnytska") return t("presets.ucu.addresses.kozelnytska");
  if (presetId === "ucu" && pointId === "sventsitskoho") return t("presets.ucu.addresses.sventsitskoho");
  if (presetId === "medical" && pointId === "main") return t("presets.medical.addresses.main");
  if (presetId === "medical" && pointId === "dentistry") return t("presets.medical.addresses.dentistry");
  if (presetId === "center" && pointId === "rynok") return t("presets.center.addresses.rynok");
  if (presetId === "center" && pointId === "opera") return t("presets.center.addresses.opera");
  if (presetId === "center" && pointId === "potocki") return t("presets.center.addresses.potocki");
  if (presetId === "travel" && pointId === "railway") return t("presets.travel.addresses.railway");
  if (presetId === "travel" && pointId === "bus") return t("presets.travel.addresses.bus");
  return fallback;
}

/** Preset names follow the UI language until the user renames the place. */
export function displayPlaceLabel(t: TFunction, anchor: Pick<MobilityAnchor, "id" | "label" | "source">) {
  if (anchor.source !== "preset") return anchor.label;
  const [, presetId, pointId] = anchor.id.split(":");
  if (!presetId || !pointId || !isPresetId(presetId)) return anchor.label;
  const original = mobilityPresets
    .find((item) => item.id === presetId)
    ?.points.find((item) => item.id === pointId);
  if (!original || original.label !== anchor.label) return anchor.label;
  return presetPointLabel(t, presetId, pointId, anchor.label);
}

/** Preset addresses follow the UI language until the user replaces the place. */
export function displayPlaceAddress(
  t: TFunction,
  anchor: Pick<MobilityAnchor, "id" | "address" | "source">,
) {
  if (!anchor.address || anchor.source !== "preset") return anchor.address;
  const [, presetId, pointId] = anchor.id.split(":");
  if (!presetId || !pointId || !isPresetId(presetId)) return anchor.address;
  const original = mobilityPresets
    .find((item) => item.id === presetId)
    ?.points.find((item) => item.id === pointId);
  if (!original || original.address !== anchor.address) return anchor.address;
  return presetPointAddress(t, presetId, pointId, anchor.address);
}
