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

    // The assessment card is mounted conditionally (e.g. not on a phone), so it
    // can appear or be replaced after this effect ran and must be re-resolved.
    let panel: HTMLElement | null = null;
    let legend: HTMLElement | null = null;
    let zoom: HTMLElement | null = null;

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
      if (!panel) {
        // No card on the map: nothing can be covered.
        for (const control of [legend, zoom]) {
          control?.removeAttribute("data-map-obscured");
          control?.removeAttribute("inert");
        }
        return;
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

    const observeZoom = (control: HTMLElement) => {
      sizes?.observe(control);
      const corner = control.closest(".mapboxgl-ctrl-bottom-right");
      if (corner) sizes?.observe(corner);
    };

    // Mapbox may insert or replace its controls, and React may mount or unmount
    // the card or legend, after the workspace mounts.
    const resolve = () => {
      const nextPanel = workspace.querySelector<HTMLElement>(".assessment-card");
      if (nextPanel !== panel) {
        if (panel) {
          sizes?.unobserve(panel);
          panel.removeEventListener("transitionend", update);
        }
        panel = nextPanel;
        if (panel) {
          sizes?.observe(panel);
          panel.addEventListener("transitionend", update);
        }
      }
      const nextLegend = workspace.querySelector<HTMLElement>(".map-legend");
      if (nextLegend !== legend) {
        if (legend) sizes?.unobserve(legend);
        legend = nextLegend;
        if (legend) sizes?.observe(legend);
      }
      if (!zoom || !workspace.contains(zoom)) {
        if (zoom) sizes?.unobserve(zoom);
        zoom = workspace.querySelector<HTMLElement>(zoomSelector);
        if (zoom) observeZoom(zoom);
      }
    };

    const controls = new MutationObserver(() => {
      resolve();
      update();
    });
    controls.observe(workspace, { childList: true, subtree: true });

    resolve();
    refresh.current = () => {
      resolve();
      update();
    };
    window.addEventListener("resize", update);
    return () => {
      refresh.current = null;
      window.removeEventListener("resize", update);
      panel?.removeEventListener("transitionend", update);
      controls.disconnect();
      sizes?.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    refresh.current?.();
  });

  return workspaceRef;
}
