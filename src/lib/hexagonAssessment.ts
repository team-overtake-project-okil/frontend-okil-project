import { queryOptions } from "@tanstack/react-query";
import i18n from "../i18n";
import { type AssessmentWeights } from "./assessmentWeights";
import { assessmentSearch, type MobilityAnchor } from "./mobilityAnchors";
import { stripeSharedWalkingRoutes } from "./stripeSharedWalkingRoutes";
import { fetcher } from "./fetcher";

export type CategoryRating = {
  category: string;
  score: number;
  enabled: boolean;
  weight: number;
  adjusted_score: number | null;
  explanation: string | null;
};

export type HexagonRouteProperties = {
  transport_mode: string;
  mode: string;
  section_type: string;
  anchor_index?: number;
  route_index: number;
  section_index: number;
  color: string;
  line_style: string;
  route_number?: string;
  label?: string;
  headsign?: string;
};

export type HexagonRouteFeature = {
  type: "Feature";
  properties: HexagonRouteProperties;
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
};

export type HexagonRoutes = {
  type: "FeatureCollection";
  features: HexagonRouteFeature[];
};

export function anchorRouteColors(routes: HexagonRoutes | null) {
  const sections = new Map<number, HexagonRouteProperties>();
  for (const { properties } of routes?.features ?? []) {
    const index = properties.anchor_index;
    if (index === undefined || !/^#[0-9a-f]{6}$/i.test(properties.color))
      continue;

    const current = sections.get(index);
    const solid = properties.line_style === "solid";
    const currentSolid = current?.line_style === "solid";
    if (
      !current ||
      (solid && !currentSolid) ||
      (solid === currentSolid &&
        properties.section_index > current.section_index)
    ) {
      sections.set(index, properties);
    }
  }
  return new Map(
    Array.from(sections, ([index, section]) => [index, section.color]),
  );
}

export type HexagonAssessment = {
  h3_id: string;
  overall_rating: number;
  categories: CategoryRating[];
  routes: HexagonRoutes;
};

export const categoryLabels = [
  ["mobility", "Мобільність"],
  ["daily", "Щоденні потреби"],
  ["health", "Здоров'я"],
  ["study", "Освіта"],
  ["enjoyment", "Дозвілля"],
  ["sport", "Спорт"],
  ["food", "Їжа"],
  ["security", "Безпека"],
] as const;

export function hexagonAssessmentOptions(
  hexId: string | null,
  weights: AssessmentWeights | null,
  anchors?: readonly MobilityAnchor[],
) {
  return queryOptions({
    queryKey: ["hexagon-assessment", hexId, weights, anchors] as const,
    enabled: hexId !== null,
    queryFn: async () => {
      if (hexId === null) throw new Error("A hexagon must be selected.");
      const assessment = (await fetcher(
        `/hexagons/${encodeURIComponent(hexId)}${assessmentSearch(weights, anchors)}`,
      )) as HexagonAssessment;
      return {
        ...assessment,
        overall_rating: Math.trunc(assessment.overall_rating),
      };
    },
  });
}

export const comparisonLabels = ["А", "Б", "В"] as const;

export const comparisonColors = ["#8696CA", "#C69681", "#AB91B7"] as const;
const fallbackWalkingColor = "#7E759D";

const originalDestinationColors = ["#7798EE", "#DFBE58", "#E981A2", "#85B85F", "#AA8ADD"];
const destinationColors = ["#778BC5", "#B87859", "#9C7EB0", "#548C85", "#9B884B"];

function mixRouteColor(base: string, target: readonly number[], amount: number) {
  const channels = [1, 3, 5].map((offset, index) => {
    const value = parseInt(base.slice(offset, offset + 2), 16);
    return Math.round(value * (1 - amount) + target[index] * amount).toString(16).padStart(2, "0");
  });
  return `#${channels.join("").toUpperCase()}`;
}

function walkingRouteColor(color: string) {
  return mixRouteColor(color, [75, 83, 81], 0.32);
}

const walkingColors = destinationColors.map(walkingRouteColor);
const walkingColorsByOriginal = new Map(
  originalDestinationColors.map((color, index) => [color, walkingColors[index]]),
);

function transitLegColor(base: string, transfers: number) {
  if (transfers === 0) return base;
  if (transfers === 1) return mixRouteColor(base, [42, 51, 59], 0.23);
  if (transfers === 2) return mixRouteColor(base, [255, 255, 255], 0.27);
  return mixRouteColor(base, [255, 255, 255], 0.65 * (1 - 0.55 ** transfers));
}

// Map provider shades directly so shared segments retain the colors of both destinations.
const destinationShades = new Map<string, string>();
originalDestinationColors.forEach((original, index) => {
  for (let transfer = 0; transfer <= 16; transfer++) {
    const originalShade = mixRouteColor(original, [255, 255, 255], 0.65 * (1 - 0.55 ** transfer));
    if (destinationShades.has(originalShade)) continue;
    destinationShades.set(originalShade, transitLegColor(destinationColors[index], transfer));
  }
});

export function styleDestinationRoutes(routes: HexagonRoutes | null): HexagonRoutes | null {
  if (!routes) return null;
  return {
    ...routes,
    features: stripeSharedWalkingRoutes(routes.features.map((feature) => {
      const properties = feature.properties;
      const color = properties.line_style === "dashed"
        ? walkingColorsByOriginal.get(properties.color?.toUpperCase()) ??
          walkingColors[properties.anchor_index ?? -1] ?? fallbackWalkingColor
        : destinationShades.get(properties.color?.toUpperCase()) ??
          destinationColors[properties.anchor_index ?? -1] ?? properties.color;
      return { ...feature, properties: { ...properties, color } };
    })),
  };
}

export function hexagonComparisonOptions(
  ids: readonly string[],
  weights: AssessmentWeights | null,
  anchors: readonly MobilityAnchor[],
  enabled: boolean,
) {
  return queryOptions({
    queryKey: ["hexagon-comparison", ids, weights, anchors] as const,
    enabled: enabled && ids.length >= 2,
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams(assessmentSearch(weights, anchors));
      ids.forEach((id, index) => {
        params.append("h3_id", id);
        params.append("color", comparisonColors[index]);
      });
      const result = (await fetcher(`/hexagons/compare?${params}`, {
        method: "GET",
        signal,
      })) as HexagonAssessment[];
      return result.map((item) => ({
        ...item,
        overall_rating: Math.trunc(item.overall_rating),
      }));
    },
  });
}

export function categoryExplanation(
  category: CategoryRating | undefined,
): string {
  return category?.explanation?.trim() || i18n.t("map.noExplanation");
}

export function getHexagonRatings(
  weights: AssessmentWeights | null,
  signal?: AbortSignal,
  anchors?: readonly MobilityAnchor[],
): Promise<{ h3_id: string; overall_rating: number }[]> {
  return fetcher(
    `/hexagons${assessmentSearch(weights, anchors)}`,
    signal ? { signal } : undefined,
  );
}

export function getHexagonAssessment(
  id: string,
  weights: AssessmentWeights | null,
  signal?: AbortSignal,
  anchors?: readonly MobilityAnchor[],
): Promise<HexagonAssessment> {
  return fetcher(
    `/hexagons/${encodeURIComponent(id)}${assessmentSearch(weights, anchors)}`,
    signal ? { signal } : undefined,
  );
}
