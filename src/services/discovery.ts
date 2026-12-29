import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, LabourDiscoveryItem } from "@/types";
import type { LabourDiscoveryQueryInput } from "@/lib/discovery/validation";

export interface PublicLabourSearchResult {
  userId: string;
  fullName: string;
  state: string | null;
  district: string | null;
  taluk: string | null;
  village: string | null;
  serviceRadiusKm: number;
  roleVerified: boolean;
  approxLatitude: number;
  approxLongitude: number;
  approxDistanceKm: number;
  locationPrecision: string;
  workCategories: string[];
  skills: string[];
  experienceYears: number;
  availabilityStatus: string;
  availableDays: string[];
  preferredWorkLocations: string[];
  expectedWageAmount: number | null;
  expectedWageUnit: string;
  workDescription: string | null;
}

export interface LabourDiscoveryResponse {
  results: PublicLabourSearchResult[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  centerLat: number;
  centerLng: number;
  radiusKm: number;
}

/**
 * Strips any non-public fields and maps PostgreSQL RPC rows to public discovery DTOs.
 */
export function sanitizeLabourDiscoveryRow(
  row: LabourDiscoveryItem
): PublicLabourSearchResult {
  return {
    userId: row.user_id,
    fullName: row.full_name,
    state: row.state,
    district: row.district,
    taluk: row.taluk,
    village: row.village,
    serviceRadiusKm: row.service_radius_km,
    roleVerified: Boolean(row.role_verified),
    approxLatitude: row.approx_latitude,
    approxLongitude: row.approx_longitude,
    approxDistanceKm: row.approx_distance_km,
    locationPrecision: row.location_precision,
    workCategories: row.work_categories ?? [],
    skills: row.skills ?? [],
    experienceYears: row.experience_years ?? 0,
    availabilityStatus: row.availability_status,
    availableDays: row.available_days ?? [],
    preferredWorkLocations: row.preferred_work_locations ?? [],
    expectedWageAmount: row.expected_wage_amount ?? null,
    expectedWageUnit: row.expected_wage_unit,
    workDescription: row.work_description ?? null,
  };
}

/**
 * Executes server-side spatial labour discovery via PostgreSQL RPC.
 * Never fetches all rows into memory and never exposes private home coordinates, email, or phone.
 */
export async function searchNearbyLabour(
  supabase: SupabaseClient<Database>,
  query: LabourDiscoveryQueryInput & { centerLat: number; centerLng: number }
): Promise<{ data?: LabourDiscoveryResponse; error?: string }> {
  const offset = (query.page - 1) * query.pageSize;

  const { data, error } = await supabase.rpc("search_nearby_labour", {
    center_lat: query.centerLat,
    center_lng: query.centerLng,
    radius_km: query.radiusKm,
    filter_work_categories:
      query.workCategories.length > 0 ? query.workCategories : null,
    filter_availability: query.availability,
    filter_verified_only: query.verifiedOnly,
    filter_state: query.state ?? null,
    filter_district: query.district ?? null,
    filter_taluk: query.taluk ?? null,
    filter_village: query.village ?? null,
    limit_count: query.pageSize,
    offset_count: offset,
  });

  if (error) {
    return { error: error.message };
  }

  const rows = (data ?? []) as LabourDiscoveryItem[];
  const totalCount = rows.length > 0 ? Number(rows[0].total_count ?? rows.length) : 0;
  const totalPages = totalCount > 0 ? Math.ceil(totalCount / query.pageSize) : 0;

  const results = rows
    .map(sanitizeLabourDiscoveryRow)
    .sort((a, b) => a.approxDistanceKm - b.approxDistanceKm);

  return {
    data: {
      results,
      totalCount,
      page: query.page,
      pageSize: query.pageSize,
      totalPages,
      centerLat: query.centerLat,
      centerLng: query.centerLng,
      radiusKm: query.radiusKm,
    },
  };
}
