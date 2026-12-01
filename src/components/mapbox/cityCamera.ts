import mapboxgl from "mapbox-gl";

export function cityMovementBounds(
  camera: { center: mapboxgl.LngLatLike; zoom: number },
  width: number,
  height: number,
) {
  const center = mapboxgl.MercatorCoordinate.fromLngLat(camera.center);
  // Mapbox constrains the Mercator viewport using its unrotated dimensions.
  // Fit the bounds exactly at minimum zoom so pan room grows only as users zoom in.
  const halfScale = 1 / (2 * 512 * 2 ** camera.zoom);
  const halfWidth = width * halfScale;
  const halfHeight = height * halfScale;

  return new mapboxgl.LngLatBounds(
    new mapboxgl.MercatorCoordinate(center.x - halfWidth, center.y + halfHeight, 0).toLngLat(),
    new mapboxgl.MercatorCoordinate(center.x + halfWidth, center.y - halfHeight, 0).toLngLat(),
  );
}
