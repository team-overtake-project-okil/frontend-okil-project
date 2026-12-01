import { useLayoutEffect, useRef } from "react";

const zoomSelector = ".mapboxgl-ctrl-group:has(.mapboxgl-ctrl-zoom-in)";

function verticalSlide(control: HTMLElement) {
  return parseFloat(getComputedStyle(control).translate?.split(" ")[1]) || 0;
}

export function useMapControlOverlap() {
  const workspaceRef = useRef<HTMLDivElement>(null);
  const refresh = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const workspace = workspaceRef.current;
    if (!workspace) return;

    const panel = workspace.querySelector(".assessment-card");
    const legend = workspace.querySelector<HTMLElement>(".map-legend");
    if (!panel || !legend) return;

    let zoom = workspace.querySelector<HTMLElement>(zoomSelector);
    const update = () => {
      if (zoom) {
        const zoomBounds = zoom.getBoundingClientRect();
        if (zoomBounds.height > 0) {
          const border = parseFloat(getComputedStyle(workspace).borderBottomWidth) || 0;
          const bottom = workspace.getBoundingClientRect().bottom - border - zoomBounds.bottom + verticalSlide(zoom);
          const offset = `${Math.max(0, bottom)}px`;
          if (workspace.style.getPropertyValue("--map-controls-bottom") !== offset) {
            workspace.style.setProperty("--map-controls-bottom", offset);
          }
        }
      }
      const card = panel.getBoundingClientRect();
      const categories = workspace.closest(".map-expanded") ? null :
        panel.querySelector<HTMLElement>('.assessment-content[data-expanded="true"] .assessment-category-scroll');
      const bottomGap = parseFloat(getComputedStyle(panel).getPropertyValue("--panel-bottom-gap")) || 0;
      // Measure the finished layout so the controls start leaving with the accordion.
      const expandedBottom = categories
        ? Math.max(card.bottom, Math.min(
          card.bottom + Math.max(0, categories.scrollHeight - categories.clientHeight),
          workspace.getBoundingClientRect().bottom - bottomGap,
        ))
        : card.bottom;
      for (const control of [legend, zoom]) {
        if (!control) continue;
        const bounds = control.getBoundingClientRect();
        // Check the control's resting position even while it slides out.
        const slide = verticalSlide(control);
        const overlaps = card.width > 0 && card.height > 0 &&
          bounds.width > 0 && bounds.height > 0 &&
          card.left < bounds.right && card.right > bounds.left &&
          card.top < bounds.bottom - slide && expandedBottom > bounds.top - slide;
        control.toggleAttribute("data-map-obscured", overlaps);
        control.toggleAttribute("inert", overlaps);
      }
    };

    const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    sizes?.observe(workspace);
    sizes?.observe(panel);
    sizes?.observe(legend);
    const observeZoom = (control: HTMLElement) => {
      sizes?.observe(control);
      const corner = control.closest(".mapboxgl-ctrl-bottom-right");
      if (corner) sizes?.observe(corner);
    };
    if (zoom) observeZoom(zoom);

    // Mapbox may insert or replace its controls after the workspace mounts.
    const controls = new MutationObserver(() => {
      if (zoom && workspace.contains(zoom)) return;
      if (zoom) sizes?.unobserve(zoom);
      zoom = workspace.querySelector<HTMLElement>(zoomSelector);
      if (zoom) observeZoom(zoom);
      update();
    });
    controls.observe(workspace, { childList: true, subtree: true });
    panel.addEventListener("transitionend", update);

    refresh.current = update;
    window.addEventListener("resize", update);
    return () => {
      refresh.current = null;
      window.removeEventListener("resize", update);
      panel.removeEventListener("transitionend", update);
      controls.disconnect();
      sizes?.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    refresh.current?.();
  });

  return workspaceRef;
}
