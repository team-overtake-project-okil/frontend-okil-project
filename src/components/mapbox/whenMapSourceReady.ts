// Запис у шар GeoJSON одразу або після завантаження стилю карти
import type { Map as MapboxMap } from "mapbox-gl";

export function whenMapSourceReady(
  map: MapboxMap,
  sourceId: string,
  apply: () => void,
) {
  const run = () => {
    if (map.getSource(sourceId)) apply();
  };
  run();
  // style.load also covers a later basemap swap, after custom sources exist again.
  map.on("style.load", run);
  return () => {
    map.off("style.load", run);
  };
}
