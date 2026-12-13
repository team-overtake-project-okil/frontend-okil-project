import mapboxgl from "mapbox-gl";
import i18n from "../../i18n";
import type { HexagonRouteFeature, HexagonRoutes } from "../../lib/hexagonAssessment";

const busIcon = '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><rect x="3" y="2" width="10" height="10" rx="2"/><path d="M3 7h10M5 12v2m6-2v2M5 9.5h1m4 0h1"/></svg>';

export function routeBoardingStops(routes: HexagonRoutes) {
  const sections = new Map<string, HexagonRouteFeature>();
  for (const feature of routes.features) {
    const { anchor_index, route_index, section_index, route_number, label, line_style } = feature.properties;
    if (!(route_number || label) || line_style === "dashed" || feature.geometry.coordinates.length < 2) continue;
    const key = `${anchor_index ?? -1}:${route_index}:${section_index}`;
    if (!sections.has(key) || line_style === "label_only") sections.set(key, feature);
  }

  const previous = new Map<string, { number: string; section: number }>();
  const stops = new Map<string, { coordinates: [number, number]; badges: Map<string, { number: string; color: string; anchorIndex?: number }> }>();
  const ordered = [...sections.values()].sort((a, b) => a.properties.section_index - b.properties.section_index);
  for (const { properties, geometry } of ordered) {
    const number = properties.route_number || properties.label;
    if (!number) continue;
    const legKey = `${properties.anchor_index ?? -1}:${properties.route_index}`;
    const last = previous.get(legKey);
    previous.set(legKey, { number, section: properties.section_index });
    if (last?.number === number && properties.section_index === last.section + 1) continue;
    const coordinates = geometry.coordinates[0];
    const key = coordinates.map((value) => value.toFixed(5)).join(",");
    const stop = stops.get(key) ?? { coordinates, badges: new Map() };
    const color = /^#[0-9a-f]{6}$/i.test(properties.color) ? properties.color : "#365744";
    const anchorIndex = properties.anchor_index;
    stop.badges.set(`${number}:${color}:${anchorIndex}`, { number, color, anchorIndex });
    stops.set(key, stop);
  }
  return stops.values();
}

export function mountRouteBoardingPins(map: mapboxgl.Map, routes: HexagonRoutes, onFocus: (index: number) => void) {
  const stops = [...routeBoardingStops(routes)];
  let pins: mapboxgl.Marker[] = [];
  let previousGroups = "";

  const update = () => {
    const groups: { indices: number[]; point: mapboxgl.Point }[] = [];
    stops.forEach(({ coordinates }, index) => {
      const point = map.project(coordinates);
      const group = groups.find(({ point: center, indices }) =>
        Math.abs(point.x - center.x) < Math.max(72, indices.length * 26) &&
        Math.abs(point.y - center.y) < 34,
      );
      if (group) group.indices.push(index);
      else groups.push({ indices: [index], point });
    });
    const key = groups.map(({ indices }) => indices.join(",")).join(";");
    if (key === previousGroups) return;
    previousGroups = key;
    pins.forEach((pin) => pin.remove());
    pins = groups.map(({ indices }) => {
      const { coordinates } = stops[indices[0]];
      const badges = new Map(indices.flatMap((index) => [...stops[index].badges]));
      const pin = document.createElement("div");
      pin.className = "route-boarding-pin";
      const content = document.createElement("div");
      content.className = "route-boarding-badges";
      for (const { number, color, anchorIndex } of badges.values()) {
        const badge = anchorIndex === undefined
          ? document.createElement("span")
          : document.createElement("button");
        badge.className = "route-boarding-badge";
        badge.style.setProperty("--boarding-color", color);
        badge.title = i18n.t("map.boarding", { number });
        badge.innerHTML = busIcon;
        badge.append(document.createTextNode(number));
        if (badge instanceof HTMLButtonElement && anchorIndex !== undefined) {
          badge.type = "button";
          badge.setAttribute("aria-label", i18n.t("map.showRoute", { number }));
          badge.addEventListener("click", (event) => {
            event.stopPropagation();
            onFocus(anchorIndex);
          });
        }
        content.append(badge);
      }
      pin.append(content);
      return new mapboxgl.Marker({ element: pin, anchor: "bottom", offset: [0, -2] })
        .setLngLat(coordinates)
        .addTo(map);
    });
  };

  update();
  map.on("moveend", update);
  map.on("resize", update);
  return () => {
    map.off("moveend", update);
    map.off("resize", update);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const pin of pins) {
      const element = pin.getElement();
      if (reducedMotion || !element.isConnected || !element.animate) {
        pin.remove();
        continue;
      }
      element.inert = true;
      void element.animate(
        [{ opacity: 1 }, { opacity: 0 }],
        { duration: 180, easing: "ease-out", fill: "forwards" },
      ).finished.then(() => pin.remove(), () => pin.remove());
    }
  };
}
