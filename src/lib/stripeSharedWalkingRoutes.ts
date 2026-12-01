import type { HexagonRouteFeature } from "./hexagonAssessment";

type Point = [number, number];
const metersX = 71800;
const metersY = 111200;
const tolerance = 2;
const stripeLength = 30;

export function stripeSharedWalkingRoutes(features: HexagonRouteFeature[]) {
  const walking = features.filter(({ properties }) => properties.line_style === "dashed");
  if (new Set(walking.map(({ properties }) => properties.anchor_index)).size < 2) return features;

  const edges = walking.flatMap((feature, owner) => feature.geometry.coordinates.slice(1).map((end, index) => ({
    owner, start: feature.geometry.coordinates[index], end,
  })));
  const striped = walking.flatMap((feature, owner) => {
    const pieces: HexagonRouteFeature[] = [];
    let distance = 0;
    let changed = false;
    for (const { start, end } of edges.filter((edge) => edge.owner === owner)) {
      const dx = (end[0] - start[0]) * metersX;
      const dy = (end[1] - start[1]) * metersY;
      const length = Math.hypot(dx, dy);
      if (!length) continue;

      const spans = edges.flatMap((other) => {
        if (walking[other.owner].properties.anchor_index === feature.properties.anchor_index) return [];
        const project = (point: Point) => {
          const x = (point[0] - start[0]) * metersX;
          const y = (point[1] - start[1]) * metersY;
          return [(dx * x + dy * y) / length, (dx * y - dy * x) / length];
        };
        const [a, crossA] = project(other.start);
        const [b, crossB] = project(other.end);
        if (Math.abs(crossA) > tolerance || Math.abs(crossB) > tolerance ||
            Math.abs(crossB - crossA) > Math.abs(b - a) * 0.2) return [];
        const lo = Math.max(0, Math.min(a, b));
        const hi = Math.min(length, Math.max(a, b));
        return hi - lo > 0.5 ? [{ lo, hi, owner: other.owner }] : [];
      });
      changed ||= spans.length > 0;
      const cuts = [...new Set([0, length, ...spans.flatMap(({ lo, hi }) => [lo, hi])])].sort((a, b) => a - b);
      const point = (offset: number): Point => offset === 0 ? start : offset === length ? end : [
        start[0] + (end[0] - start[0]) * offset / length,
        start[1] + (end[1] - start[1]) * offset / length,
      ];
      for (let index = 1; index < cuts.length; index++) {
        const lo = cuts[index - 1];
        const hi = cuts[index];
        const mid = (lo + hi) / 2;
        const members = [owner, ...spans.filter((span) => span.lo <= mid && mid < span.hi).map((span) => span.owner)];
        if (members.some((member) => member < owner)) continue;
        const colors = [...new Set(members.map((member) => walking[member].properties.color))];
        for (let cursor = lo; cursor < hi;) {
          const stripe = Math.floor((distance + cursor + 1e-6) / stripeLength);
          const next = colors.length > 1 ? Math.min(hi, (stripe + 1) * stripeLength - distance) : hi;
          const color = colors[stripe % colors.length];
          const a = point(cursor);
          const b = point(next);
          const previous = pieces.at(-1);
          const tail = previous?.geometry.coordinates.at(-1);
          if (previous?.properties.color === color && tail?.[0] === a[0] && tail[1] === a[1]) {
            previous.geometry.coordinates.push(b);
          } else {
            pieces.push({
              ...feature,
              properties: { ...feature.properties, color },
              geometry: { type: "LineString", coordinates: [a, b] },
            });
          }
          cursor = next;
        }
      }
      distance += length;
    }
    return changed ? pieces : [feature];
  });
  return [...features.filter(({ properties }) => properties.line_style !== "dashed"), ...striped];
}
