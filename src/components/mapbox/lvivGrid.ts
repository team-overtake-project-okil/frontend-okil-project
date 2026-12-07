// Сітка Львова: поворот карти, межі міста і полігони гексагонів
import mapboxgl from "mapbox-gl";
import { cellToBoundary, cellToLatLng, polygonToCells } from "h3-js";
import cityBoundary from "../../data/lviv-city.json";
import { H3_RES, coordsToH3 } from "../../lib/h3";
import type { Hexagon } from "../../lib/hexagonRating";
import { SKELETON_PHASE_COUNT } from "./ratingsSkeleton";

export const LVIV_LAT = 49.8429;
export const LVIV_LNG = 24.0316;
export const SELECTION_ZOOM = 13.5;

// Align a vertex of the central H3 cell with the vertical screen axis.
const referenceHex = coordsToH3(LVIV_LAT, LVIV_LNG);
const [referenceLat, referenceLng] = cellToLatLng(referenceHex);
const [vertexLat, vertexLng] = cellToBoundary(referenceHex).reduce(
  (northmost, vertex) => (vertex[0] > northmost[0] ? vertex : northmost),
);
const referencePoint = mapboxgl.MercatorCoordinate.fromLngLat([
  referenceLng,
  referenceLat,
]);
const vertexPoint = mapboxgl.MercatorCoordinate.fromLngLat([
  vertexLng,
  vertexLat,
]);
export const GRID_BEARING =
  (Math.atan2(
    vertexPoint.x - referencePoint.x,
    referencePoint.y - vertexPoint.y,
  ) *
    180) /
  Math.PI;

export const cityBounds = new mapboxgl.LngLatBounds();
for (const [lng, lat] of cityBoundary.coordinates[0]) {
  cityBounds.extend([lng, lat]);
}

export function ratingsSkeletonPhase(lat: number, lng: number) {
  const x = (lng - LVIV_LNG) * 38;
  const y = (lat - LVIV_LAT) * 58;
  // Bend the phase across the grid so cells change in soft, irregular patches.
  const phase = 0.5 + 0.27 * Math.sin(x + 0.9 * Math.cos(y)) +
    0.2 * Math.cos(y - 0.8 * Math.sin(x));
  return Math.floor(phase * SKELETON_PHASE_COUNT);
}

// Administrative boundary of the city of Lviv (OSM relation 2032280).
const lvivCells = polygonToCells(cityBoundary.coordinates, H3_RES, true).map((id) => {
  const [lat, lng] = cellToLatLng(id);
  const skeletonPhase = ratingsSkeletonPhase(lat, lng);
  return { id, skeletonPhase, boundary: cellToBoundary(id, true) };
});

export function isLvivHexagon(id: string): boolean {
  return lvivCells.some((cell) => cell.id === id);
}

function overallScore(hex: Hexagon) {
  return hex.overall_rating;
}

export function lvivHexes(hexagons: Hexagon[]) {
  const scoreById = new Map(
    hexagons.map((hex) => [hex.h3_id, overallScore(hex)] as const),
  );

  return {
    type: "FeatureCollection" as const,
    features: lvivCells.map(({ id, skeletonPhase, boundary }) => {
      const score = scoreById.get(id);
      return {
        type: "Feature" as const,
        properties: { id, skeletonPhase, ...(score === undefined ? {} : { score }) },
        geometry: {
          type: "Polygon" as const,
        coordinates: [boundary],
        },
      };
    }),
  };
}

export function hexScoreIndex(hexes: ReturnType<typeof lvivHexes>) {
  return new Map<string, number | undefined>(
    hexes.features.map((feature) => [
      feature.properties.id,
      "score" in feature.properties ? feature.properties.score : undefined,
    ]),
  );
}
