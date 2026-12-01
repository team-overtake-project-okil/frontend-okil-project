import type { Map as MapboxMap } from "mapbox-gl";

export const RATINGS_FILL_LAYER = "h3-hexes-fill";
export const SKELETON_PHASE_COUNT = 8;
const stepDuration = 125;
const stepsPerCycle = 32;
const fadeDuration = 560;
const failureLayer = "h3-hexes-ratings-failed";
const darkestGray = 207;
const phaseLayers = Array.from(
  { length: SKELETON_PHASE_COUNT },
  (_, phase) => ({ phase, id: `h3-hexes-skeleton-${phase}` }),
);

function cellColor(phase: number, step = 0) {
  // Keep the same layers and sample finer shades between their phase offsets.
  const angle = 2 * Math.PI * ((phase + 0.23) / SKELETON_PHASE_COUNT - step / stepsPerCycle);
  const light = (1 - Math.cos(angle)) / 2;
  return grayColor(Math.round(darkestGray + 25 * light));
}

function grayColor(gray: number) {
  return `rgb(${gray}, ${gray + 3}, ${gray + 5})`;
}

export function installRatingsSkeleton(map: MapboxMap, before?: string) {
  map.addLayer({
    id: failureLayer,
    type: "fill",
    source: "h3-hexes",
    paint: {
      "fill-color": "#4B4F53",
      "fill-opacity": 0,
    },
  }, before);
  for (const { phase, id } of phaseLayers) {
    map.addLayer(
      {
        id,
        type: "fill",
        source: "h3-hexes",
        filter: ["==", ["get", "skeletonPhase"], phase],
        paint: {
          "fill-color": cellColor(phase),
          "fill-color-transition": { duration: stepDuration, delay: 0 },
          "fill-opacity": 0,
        },
      },
      before,
    );
  }
}

export function createRatingsSkeleton(map: MapboxMap) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let timer: ReturnType<typeof setInterval> | undefined;
  let step = 0;
  let loading = false;
  let failed = false;

  function setOpacity(opacity: number, duration: number) {
    for (const { id } of phaseLayers) {
      map.setPaintProperty(id, "fill-opacity-transition", { duration, delay: 0 });
      map.setPaintProperty(id, "fill-opacity", opacity);
    }
  }

  function revealWhenReady() {
    if (!map.isSourceLoaded("h3-hexes")) return;
    map.off("render", revealWhenReady);
    setOpacity(0, reducedMotion.matches ? 0 : fadeDuration);
  }

  function paintCells() {
    for (const { phase, id } of phaseLayers) {
      map.setPaintProperty(id, "fill-color", cellColor(phase, step));
    }
  }

  function syncMotion() {
    clearInterval(timer);
    if (!loading || reducedMotion.matches) return;

    timer = setInterval(() => {
      step = (step + 1) % stepsPerCycle;
      paintCells();
    }, stepDuration);
  }

  reducedMotion.addEventListener("change", syncMotion);
  return {
    setStatus(nextLoading: boolean, nextFailed: boolean) {
      // Keep the last settled color behind the skeleton throughout a retry.
      if (!nextLoading && failed !== nextFailed) {
        failed = nextFailed;
        map.setPaintProperty(failureLayer, "fill-opacity-transition", {
          duration: loading || reducedMotion.matches ? 0 : fadeDuration,
          delay: 0,
        });
        map.setPaintProperty(failureLayer, "fill-opacity", failed ? 0.48 : 0);
        map.setLayoutProperty(RATINGS_FILL_LAYER, "visibility", failed ? "none" : "visible");
      }
      if (loading === nextLoading) return;
      loading = nextLoading;
      map.off("render", revealWhenReady);
      syncMotion();
      if (loading) {
        paintCells();
        setOpacity(1, reducedMotion.matches ? 0 : fadeDuration);
      } else {
        // Wait for the new GeoJSON tiles before exposing the score colors.
        map.on("render", revealWhenReady);
        map.triggerRepaint();
      }
    },
    dispose() {
      clearInterval(timer);
      map.off("render", revealWhenReady);
      reducedMotion.removeEventListener("change", syncMotion);
    },
  };
}
