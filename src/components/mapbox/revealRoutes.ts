const revealDuration = 760;
const updateInterval = 1000 / 24;
type Coordinate = [number, number];

type LineFeature = {
  type: "Feature";
  geometry: { type: "LineString"; coordinates: Coordinate[] };
};
type LineCollection<Feature extends LineFeature> = {
  type: "FeatureCollection";
  features: Feature[];
};

export function revealRoutes<Feature extends LineFeature>(
  source: { setData: (data: LineCollection<Feature>) => void },
  routes: LineCollection<Feature>,
  [latitude, longitude]: Coordinate,
) {
  if (!routes.features.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    source.setData(routes);
    return;
  }

  const longitudeScale = Math.cos(latitude * Math.PI / 180);
  let maxDistanceSquared = 0;
  const projected = routes.features.map(({ geometry }) =>
    geometry.coordinates.map(([lng, lat]) => {
      const x = (lng - longitude) * longitudeScale;
      const y = lat - latitude;
      const distanceSquared = x * x + y * y;
      maxDistanceSquared = Math.max(maxDistanceSquared, distanceSquared);
      return { x, y, distanceSquared };
    }),
  );
  const maxDistance = Math.sqrt(maxDistanceSquared);

  function clipRoutes(radiusSquared: number): LineCollection<Feature> {
    const features = routes.features.flatMap((feature, routeIndex) => {
      const { coordinates } = feature.geometry;
      const points = projected[routeIndex];
      const visible: Feature[] = [];
      let line: Coordinate[] = [];

      function flush() {
        if (line.length > 1) {
          visible.push({ ...feature, geometry: { type: "LineString", coordinates: line } });
        }
        line = [];
      }

      for (let index = 1; index < points.length; index++) {
        const start = points[index - 1];
        const end = points[index];
        const startInside = start.distanceSquared <= radiusSquared;
        const endInside = end.distanceSquared <= radiusSquared;
        const a = coordinates[index - 1];
        const b = coordinates[index];

        if (startInside && endInside) {
          if (!line.length) line.push(a);
          line.push(b);
          continue;
        }

        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const lengthSquared = dx * dx + dy * dy;
        if (!lengthSquared) continue;
        const dot = start.x * dx + start.y * dy;
        const discriminant = dot * dot - lengthSquared * (start.distanceSquared - radiusSquared);
        if (discriminant <= 0) {
          flush();
          continue;
        }

        const root = Math.sqrt(discriminant);
        const entry = startInside ? 0 : Math.max(0, (-dot - root) / lengthSquared);
        const exit = endInside ? 1 : Math.min(1, (-dot + root) / lengthSquared);
        if (entry >= exit) {
          flush();
          continue;
        }

        const interpolate = (fraction: number): Coordinate => [
          a[0] + (b[0] - a[0]) * fraction,
          a[1] + (b[1] - a[1]) * fraction,
        ];
        if (!line.length) line.push(startInside ? a : interpolate(entry));
        line.push(endInside ? b : interpolate(exit));
        if (!endInside) flush();
      }
      flush();
      return visible;
    });
    return { type: "FeatureCollection", features };
  }

  source.setData({ type: "FeatureCollection", features: [] });
  const startedAt = performance.now();
  const timer = window.setInterval(() => {
    const progress = Math.min(1, (performance.now() - startedAt) / revealDuration);
    if (progress === 1) {
      window.clearInterval(timer);
      source.setData(routes);
      return;
    }
    const radius = maxDistance * progress ** 1.4;
    source.setData(clipRoutes(radius * radius));
  }, updateInterval);
  return () => window.clearInterval(timer);
}
