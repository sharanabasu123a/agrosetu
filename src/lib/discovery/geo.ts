import type { Feature, Polygon } from "geojson";
import type { GeoCoordinates } from "@/types";

const EARTH_RADIUS_KM = 6371.0;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

/**
 * Computes spherical Earth distance in kilometers between two WGS84 coordinates.
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return EARTH_RADIUS_KM * c;
}

/**
 * Rounds distance to 0.5 km steps with a 0.5 km floor so exact home locations cannot be triangulated.
 */
export function roundApproximateDistanceKm(rawKm: number): number {
  return Math.max(0.5, Math.round(rawKm * 2) / 2);
}

/**
 * Snaps coordinates to a coarse ~1.6 km public grid for safe visual display.
 */
export function quantizeApproximateCoordinates(
  latitude: number,
  longitude: number
): GeoCoordinates {
  const grid = 0.015;
  return {
    latitude: Number(
      Math.max(-89.9, Math.min(89.9, Math.round(latitude / grid) * grid)).toFixed(4)
    ),
    longitude: Number(
      Math.max(-179.9, Math.min(179.9, Math.round(longitude / grid) * grid)).toFixed(4)
    ),
  };
}

/**
 * Builds a geodesic GeoJSON polygon approximating a search radius circle for MapLibre GL JS.
 */
export function buildRadiusCircleGeoJson(
  centerLat: number,
  centerLng: number,
  radiusKm: number,
  steps = 64
): Feature<Polygon> {
  const safeSteps = Math.max(16, Math.min(128, steps));
  const angularDistance = Math.max(0.5, radiusKm) / EARTH_RADIUS_KM;
  const latRad = toRadians(centerLat);
  const lngRad = toRadians(centerLng);

  const ring: [number, number][] = [];

  for (let i = 0; i <= safeSteps; i++) {
    const bearing = (2 * Math.PI * i) / safeSteps;
    const destLatRad = Math.asin(
      Math.sin(latRad) * Math.cos(angularDistance) +
        Math.cos(latRad) * Math.sin(angularDistance) * Math.cos(bearing)
    );
    const destLngRad =
      lngRad +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(latRad),
        Math.cos(angularDistance) - Math.sin(latRad) * Math.sin(destLatRad)
      );

    ring.push([
      Number(toDegrees(destLngRad).toFixed(6)),
      Number(toDegrees(destLatRad).toFixed(6)),
    ]);
  }

  return {
    type: "Feature",
    properties: {
      radiusKm,
    },
    geometry: {
      type: "Polygon",
      coordinates: [ring],
    },
  };
}

/**
 * Computes southwest and northeast map bounds for fitting a search radius cleanly.
 */
export function computeBoundingBoxForRadius(
  centerLat: number,
  centerLng: number,
  radiusKm: number
): [[number, number], [number, number]] {
  const latDelta = radiusKm / 111.045;
  const lngDelta =
    radiusKm / Math.max(111.045 * Math.cos(toRadians(centerLat)), 0.01);

  return [
    [
      Math.max(-180, Number((centerLng - lngDelta).toFixed(5))),
      Math.max(-85, Number((centerLat - latDelta).toFixed(5))),
    ],
    [
      Math.min(180, Number((centerLng + lngDelta).toFixed(5))),
      Math.min(85, Number((centerLat + latDelta).toFixed(5))),
    ],
  ];
}
