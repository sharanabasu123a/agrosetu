import { describe, expect, it } from "vitest";
import {
  buildRadiusCircleGeoJson,
  calculateHaversineDistanceKm,
  computeBoundingBoxForRadius,
  quantizeApproximateCoordinates,
  roundApproximateDistanceKm,
} from "@/lib/discovery/geo";
import {
  getDistrictsByState,
  getStates,
  getTaluksByDistrict,
  getVillagesByTaluk,
  resolveLocationSelectionCoordinates,
} from "@/lib/discovery/locations";
import { validateLabourDiscoveryQuery } from "@/lib/discovery/validation";

describe("Discovery geographic math, privacy rounding & custom locations", () => {
  it("computes accurate Haversine distances between Karnataka agricultural hubs", () => {
    // Mandya (12.5218, 76.8951) to Mysuru (12.2958, 76.6394) is ~37.4 km
    const mandyaToMysuru = calculateHaversineDistanceKm(
      12.5218,
      76.8951,
      12.2958,
      76.6394
    );
    expect(mandyaToMysuru).toBeGreaterThan(35);
    expect(mandyaToMysuru).toBeLessThan(41);

    expect(
      calculateHaversineDistanceKm(12.5218, 76.8951, 12.5218, 76.8951)
    ).toBeCloseTo(0, 5);
  });

  it("rounds approximate distance to 0.5 km steps with a 0.5 km floor for privacy", () => {
    expect(roundApproximateDistanceKm(0.03)).toBe(0.5);
    expect(roundApproximateDistanceKm(0.24)).toBe(0.5);
    expect(roundApproximateDistanceKm(4.32)).toBe(4.5);
    expect(roundApproximateDistanceKm(12.1)).toBe(12);
  });

  it("quantizes coordinates away from exact private GPS values", () => {
    const rawLat = 12.523487;
    const rawLng = 76.897654;
    const approx = quantizeApproximateCoordinates(rawLat, rawLng);

    expect(approx.latitude).not.toBe(rawLat);
    expect(approx.longitude).not.toBe(rawLng);
    expect(Math.abs(approx.latitude - rawLat)).toBeLessThan(0.02);
    expect(Math.abs(approx.longitude - rawLng)).toBeLessThan(0.02);
  });

  it("builds valid GeoJSON radius circle polygons and map bounds", () => {
    const circle = buildRadiusCircleGeoJson(12.5218, 76.8951, 25, 32);
    const ring = circle.geometry.coordinates[0] ?? [];

    expect(circle.type).toBe("Feature");
    expect(circle.geometry.type).toBe("Polygon");
    expect(ring).toHaveLength(33);
    expect(ring[0]).toEqual(ring[32]);

    const [sw, ne] = computeBoundingBoxForRadius(12.5218, 76.8951, 25);
    expect(sw[0]).toBeLessThan(76.8951);
    expect(sw[1]).toBeLessThan(12.5218);
    expect(ne[0]).toBeGreaterThan(76.8951);
    expect(ne[1]).toBeGreaterThan(12.5218);
  });

  it("resolves State -> District -> Taluk -> Village coordinates for custom searches", () => {
    expect(getStates().map((s) => s.name)).toContain("Karnataka");
    expect(
      getDistrictsByState("Karnataka").map((d) => d.name)
    ).toContain("Mandya");
    expect(
      getTaluksByDistrict("Karnataka", "Mandya").map((t) => t.name)
    ).toContain("Pandavapura");
    expect(
      getVillagesByTaluk("Karnataka", "Mandya", "Pandavapura").map((v) => v.name)
    ).toContain("Melukote");

    const resolved = resolveLocationSelectionCoordinates({
      state: "Karnataka",
      district: "Mandya",
      taluk: "Pandavapura",
      village: "Melukote",
    });

    expect(resolved).toEqual({
      label: "Melukote, Pandavapura, Mandya, Karnataka",
      latitude: 12.6606,
      longitude: 76.6478,
    });
  });

  it("validates discovery search radius, categories, availability, and pagination", () => {
    const badRadius = validateLabourDiscoveryQuery({
      centerLat: 12.5,
      centerLng: 76.8,
      radiusKm: 500,
    });
    expect(badRadius.success).toBe(false);
    expect(badRadius.errors.radiusKm).toBe("invalidSearchRadius");

    const badAvailability = validateLabourDiscoveryQuery({
      centerLat: 12.5,
      centerLng: 76.8,
      availability: "unavailable",
    });
    expect(badAvailability.success).toBe(false);

    const valid = validateLabourDiscoveryQuery({
      centerLat: "12.5218",
      centerLng: "76.8951",
      radiusKm: "50",
      workCategories: "harvesting,invalid_cat,weeding",
      availability: "available",
      verifiedOnly: "true",
      page: "2",
      pageSize: "12",
    });

    expect(valid.success).toBe(true);
    expect(valid.data?.radiusKm).toBe(50);
    expect(valid.data?.workCategories).toEqual(["harvesting", "weeding"]);
    expect(valid.data?.availability).toBe("available");
    expect(valid.data?.verifiedOnly).toBe(true);
    expect(valid.data?.page).toBe(2);
  });
});
