import mapboxgl from "mapbox-gl";
import type {
  MobilityAnchor,
  MobilityAnchorMarker,
} from "../../lib/mobilityAnchors";
import { anchorMarkerSize, groupAnchorPositions } from "./mobilityAnchorLayout";

type AnchorMarker = {
  marker: mapboxgl.Marker;
  element: HTMLButtonElement;
  visual: HTMLSpanElement;
  label: HTMLSpanElement;
  points: readonly MobilityAnchor[];
  animation?: Animation;
};
type LabelRect = { left: number; right: number; top: number; bottom: number };
const overlaps = (a: LabelRect, b: LabelRect) =>
  a.left < b.right + 6 &&
  a.right > b.left - 6 &&
  a.top < b.bottom + 6 &&
  a.bottom > b.top - 6;

export function mountMobilityAnchors(
  map: mapboxgl.Map,
  anchors: readonly MobilityAnchorMarker[],
  focusedRouteIndex: number | undefined,
  onRouteFocus: (index: number | null) => void,
) {
  const focused = anchors.find(({ routeIndex }) => routeIndex !== undefined && routeIndex === focusedRouteIndex);
  const focusLabel = focused ? document.createElement("div") : null;
  let focusMarker: mapboxgl.Marker | undefined;
  let focusEntrance: Animation | undefined;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (focused && focusLabel) {
    focusLabel.className = "mobility-route-focus-label z-3 flex max-w-55 items-center gap-1.25 rounded-[10px] border border-[#d5dfd8] bg-[#fbfcfc] py-1 pr-1.25 pl-2.75 font-[Geist_Variable] text-xs leading-4.5 font-medium wrap-anywhere text-[#415e49] shadow-[0_2px_8px_#25392d14] [&_button]:-ms-[3px] [&_button]:grid [&_button]:size-6.5 [&_button]:w-5.5 [&_button]:place-items-center [&_button]:rounded-full [&_button]:border-0 [&_button]:bg-transparent [&_button]:p-0 [&_button]:text-ink [&_button_svg]:size-3.25 [&_svg]:size-4";
    const pin = document.createElement("span");
    pin.className = "mobility-route-focus-pin flex shrink-0";
    pin.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 9V4l1-1H7l1 1v5l-3 4v2h14v-2l-3-4ZM12 15v6"/></svg>';
    const name = document.createElement("span");
    name.textContent = focused.label;
    const close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", "Показати всі маршрути");
    close.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';
    close.addEventListener("click", (event) => {
      event.stopPropagation();
      onRouteFocus(null);
    });
    focusLabel.append(pin, name, close);
    focusMarker = new mapboxgl.Marker({ element: focusLabel, anchor: "bottom", offset: [0, -18] })
      .setLngLat([focused.lng, focused.lat])
      .addTo(map);
    if (!reducedMotion.matches) {
      focusEntrance = focusLabel.animate?.(
        [{ opacity: 0, translate: "0 5px" }, { opacity: 1, translate: "0 0" }],
        { duration: 190, easing: "ease-out", fill: "backwards" },
      );
    }
  }
  const routeColors = new Map(
    anchors.map(({ id, routeColor }) => [id, routeColor]),
  );
  const markers = new Map<string, AnchorMarker>();
  const retiring = new Set<AnchorMarker>();
  let activeKey: string | null = null;

  const remove = (item: AnchorMarker) => {
    item.animation?.cancel();
    item.marker.remove();
    retiring.delete(item);
  };

  const animate = (
    item: AnchorMarker,
    frames: Keyframe[],
    duration: number,
    onFinish?: () => void,
  ) => {
    item.animation?.cancel();
    if (reducedMotion.matches) {
      onFinish?.();
      return;
    }
    const animation = item.visual.animate(frames, {
      duration,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      fill: "backwards",
    });
    item.animation = animation;
    animation.onfinish = () => {
      if (item.animation === animation) item.animation = undefined;
      onFinish?.();
    };
  };

  const update = () => {
    const projected = anchors.map((anchor) => ({
      anchor,
      ...map.project([anchor.lng, anchor.lat]),
    }));
    const focusedPoint = projected.find(({ anchor }) => anchor === focused);
    const groups = groupAnchorPositions(projected.filter((point) => point !== focusedPoint));
    if (focusedPoint) groups.push([focusedPoint]);
    const previousMarkers = [...markers.values()];
    const entering: AnchorMarker[] = [];
    const visibleKeys = new Set<string>();
    const zoom = map.getZoom();
    const labels: LabelRect[] = [];
    const dots: LabelRect[] = [];
    const bounds = map.getContainer().getBoundingClientRect();
    for (const group of groups) {
      const key = group
        .map((point) => point.anchor.id)
        .sort()
        .join("|");
      visibleKeys.add(key);
      const count = group.length;
      const size = anchorMarkerSize(zoom, count);
      const lng =
        group.reduce((sum, point) => sum + point.anchor.lng, 0) / count;
      const lat =
        group.reduce((sum, point) => sum + point.anchor.lat, 0) / count;
      let item = markers.get(key);
      if (!item) {
        const element = document.createElement("button");
        element.type = "button";
        element.className = `mobility-anchor-marker absolute size-(--anchor-size,12px) cursor-pointer rounded-full border-0 bg-transparent p-0 before:absolute before:-inset-2 before:rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#415e49] [&.is-label-visible]:z-2 [&.is-exiting]:pointer-events-none [&.is-exiting]:z-1${count > 1 ? " is-cluster" : ""}`;
        const visual = document.createElement("span");
        visual.className = "mobility-anchor-visual absolute inset-0 block origin-center";
        const label = document.createElement("span");
        label.className =
          "mobility-anchor-label pointer-events-none invisible absolute bottom-[calc(var(--anchor-size,12px)+8px)] left-1/2 w-max max-w-50 origin-bottom -translate-x-1/2 translate-y-1.25 scale-[0.97] rounded-lg border border-[#d5dfd8] bg-[#fbfcfc] px-2.75 py-1.5 text-center font-[Geist_Variable] text-xs leading-4.5 font-medium wrap-anywhere whitespace-pre-line text-[#415e49] opacity-0 shadow-[0_2px_8px_#25392d14] transition-[opacity,transform,visibility] duration-200 in-[.is-label-visible]:visible in-[.is-label-visible]:translate-y-0 in-[.is-label-visible]:scale-100 in-[.is-label-visible]:opacity-100 motion-reduce:translate-y-0 motion-reduce:transition-none";
        label.textContent = group.map((point) => point.anchor.label).join("\n");
        label.setAttribute("aria-hidden", "true");
        const dot = document.createElement("span");
        dot.className =
          "mobility-anchor-dot absolute inset-0 grid size-full place-items-center rounded-full border-2 border-white bg-[color-mix(in_srgb,var(--anchor-route-color,#4f7663)_78%,white)] text-white shadow-[0_0_0_1px_#25392d99,0_2px_6px_#25392d40] in-[.is-cluster]:font-[Geist_Variable] in-[.is-cluster]:text-[11px] in-[.is-cluster]:leading-none in-[.is-cluster]:font-semibold in-[.is-cluster]:text-shadow-[0_1px_2px_#25392d]";
        dot.setAttribute("aria-hidden", "true");
        if (count > 1) dot.textContent = String(count);
        visual.append(label, dot);
        const routeColor = count === 1 && routeColors.get(group[0].anchor.id);
        if (routeColor)
          element.style.setProperty("--anchor-route-color", routeColor);
        element.append(visual);
        element.setAttribute(
          "aria-label",
          count > 1
            ? `${count} місця поруч: ${group.map((point) => point.anchor.label).join(", ")}. Наблизити`
            : group[0].anchor.label,
        );
        const marker = new mapboxgl.Marker({ element, anchor: "center" })
          .setLngLat([lng, lat])
          .addTo(map);
        item = {
          marker,
          element,
          visual,
          label,
          points: group.map((point) => point.anchor),
        };
        markers.set(key, item);
        entering.push(item);
        element.addEventListener("mouseenter", () => {
          activeKey = key;
          update();
        });
        element.addEventListener("mouseleave", () => {
          if (document.activeElement !== element) activeKey = null;
          update();
        });
        element.addEventListener("focus", () => {
          activeKey = key;
          update();
        });
        element.addEventListener("blur", () => {
          activeKey = null;
          update();
        });
        element.addEventListener("click", (event) => {
          event.stopPropagation();
          const places = markers.get(key)?.points;
          if (!places) return;
          if (places.length > 1) {
            const area = new mapboxgl.LngLatBounds();
            places.forEach((point) => area.extend([point.lng, point.lat]));
            if (area.getNorthEast().distanceTo(area.getSouthWest()) < 1) {
              map.easeTo({
                center: [lng, lat],
                zoom: Math.min(18, map.getZoom() + 2),
                duration: 700,
              });
            } else {
              map.fitBounds(area, { padding: 100, maxZoom: 17, duration: 700 });
            }
          } else if (group[0].anchor.routeIndex !== undefined) {
            onRouteFocus(group[0].anchor.routeIndex);
          } else {
            map.easeTo({
              center: [lng, lat],
              zoom: Math.max(15, map.getZoom()),
              duration: 700,
            });
          }
        });
      }
      item.element.style.setProperty("--anchor-size", `${size}px`);
      item.marker.setLngLat([lng, lat]);
      const point = map.project([lng, lat]);
      dots.push({
        left: point.x - size / 2,
        right: point.x + size / 2,
        top: point.y - size / 2,
        bottom: point.y + size / 2,
      });
    }
    for (const item of entering) {
      const related = previousMarkers.filter((previous) =>
        previous.points.some((point) =>
          item.points.some((next) => next.id === point.id),
        ),
      );
      const target = map.project(item.marker.getLngLat());
      const origin = related.length
        ? map.project(related[0].marker.getLngLat())
        : target;
      const dx = origin.x - target.x;
      const dy = origin.y - target.y;
      animate(
        item,
        [
          {
            transform: `translate(${dx}px, ${dy}px) scale(${related.length ? 0.55 : 0.8})`,
            opacity: 0,
          },
          { opacity: 1, offset: 0.4 },
          { transform: "translate(0, 0) scale(1)", opacity: 1 },
        ],
        380,
      );
    }
    for (const [key, item] of markers) {
      if (!visibleKeys.has(key)) {
        markers.delete(key);
        item.element.classList.add("is-exiting");
        item.element.classList.remove("is-label-visible");
        item.element.inert = true;
        item.element.setAttribute("aria-hidden", "true");
        retiring.add(item);
        const next = [...markers.entries()].find(
          ([nextKey, next]) =>
            visibleKeys.has(nextKey) &&
            next.points.some((point) =>
              item.points.some((previous) => previous.id === point.id),
            ),
        )?.[1];
        const from = map.project(item.marker.getLngLat());
        const to =
          next && next.points.length > item.points.length
            ? map.project(next.marker.getLngLat())
            : from;
        const transform = getComputedStyle(item.visual).transform;
        const opacity = getComputedStyle(item.visual).opacity;
        animate(
          item,
          [
            { transform, opacity },
            {
              transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(0.45)`,
              opacity: 0,
            },
          ],
          220,
          () => remove(item),
        );
      }
    }
    if (activeKey && !visibleKeys.has(activeKey)) activeKey = null;
    const visibleLabels = new Set<string>();
    for (const [key, item] of markers) {
      if (item.points[0] === focused) continue;
      if (activeKey || focused) {
        if (key === activeKey) visibleLabels.add(key);
        continue;
      }
      if (zoom < 13.5 || item.points.length > 1) continue;
      const point = map.project(item.marker.getLngLat());
      const size = anchorMarkerSize(zoom, item.points.length);
      const box = {
        width: item.label.offsetWidth,
        height: item.label.offsetHeight,
      };
      const rect = {
        left: point.x - box.width / 2,
        right: point.x + box.width / 2,
        top: point.y - size / 2 - 8 - box.height,
        bottom: point.y - size / 2 - 8,
      };
      if (
        rect.left < 8 ||
        rect.right > bounds.width - 8 ||
        rect.top < 8 ||
        labels.some((other) => overlaps(rect, other)) ||
        dots.some((other) => overlaps(rect, other))
      )
        continue;
      labels.push(rect);
      visibleLabels.add(key);
    }
    for (const [key, item] of markers) {
      item.element.classList.toggle("is-label-visible", visibleLabels.has(key));
    }
  };

  update();
  map.on("move", update);
  map.on("resize", update);
  const onMotionPreferenceChange = () => {
    markers.forEach((item) => item.animation?.cancel());
    [...retiring].forEach(remove);
    update();
  };
  reducedMotion.addEventListener("change", onMotionPreferenceChange);
  return () => {
    map.off("move", update);
    map.off("resize", update);
    if (focusMarker && focusLabel) {
      const marker = focusMarker;
      const opacity = getComputedStyle(focusLabel).opacity;
      focusEntrance?.cancel();
      if (reducedMotion.matches || !focusLabel.isConnected || !focusLabel.animate) {
        marker.remove();
      } else {
        focusLabel.inert = true;
        void focusLabel.animate(
          [{ opacity }, { opacity: 0, translate: "0 5px" }],
          { duration: 160, easing: "ease-in", fill: "forwards" },
        ).finished.then(() => marker.remove(), () => marker.remove());
      }
    }
    reducedMotion.removeEventListener("change", onMotionPreferenceChange);
    markers.forEach(remove);
    [...retiring].forEach(remove);
    markers.clear();
  };
}
