import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Database,
  VehicleAvailabilityStatus,
  VehicleBookingDetailRow,
  VehicleBookingEventRow,
  VehicleBookingListItemRow,
  VehicleBookingRow,
  VehicleDetailRow,
  VehicleDiscoveryRow,
  VehicleListingStatus,
  VehiclePrivateDocumentRow,
  VehicleRow,
} from "@/types";
import {
  isValidVehicleListingTransition,
  mapVehicleRpcError,
  type VehicleBookingActionInput,
  type VehicleBookingRequestInput,
  type VehicleDiscoveryQueryInput,
  type VehicleInput,
} from "@/lib/vehicles/validation";

export const VEHICLE_PHOTOS_BUCKET = "vehicle-photos";
export const VEHICLE_DOCUMENTS_BUCKET = "vehicle-documents";

const CONTACT_VISIBLE_STATUSES = new Set([
  "accepted",
  "confirmed",
  "in_progress",
  "disputed",
]);

const EXACT_LOC_STATUSES = new Set(["confirmed", "in_progress", "disputed"]);

export interface PublicVehicleDiscoveryItem {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerVerified: boolean;
  businessName: string | null;
  category: VehicleDiscoveryRow["category"];
  title: string;
  brand: string;
  model: string;
  description: string;
  manufacturingYear: number;
  capacitySpecs: string | null;
  rentalRateAmount: number;
  rentalRateUnit: string;
  minimumRentalHours: number;
  includesOperator: boolean;
  includesFuel: boolean;
  availabilityStatus: string;
  listingStatus: VehicleListingStatus;
  registrationVerified: boolean;
  state: string | null;
  district: string | null;
  taluk: string | null;
  village: string | null;
  locationLabel: string | null;
  approxLatitude: number;
  approxLongitude: number;
  approxDistanceKm: number;
  photoPaths: string[];
  thumbnailUrl?: string | null;
}

export interface VehicleDiscoveryResponse {
  results: PublicVehicleDiscoveryItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  centerLat: number;
  centerLng: number;
  radiusKm: number;
}

export function sanitizeVehicleDiscoveryRow(
  row: VehicleDiscoveryRow
): PublicVehicleDiscoveryItem {
  return {
    id: row.id,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    ownerVerified: Boolean(row.owner_verified),
    businessName: row.business_name,
    category: row.category,
    title: row.title,
    brand: row.brand,
    model: row.model,
    description: row.description,
    manufacturingYear: row.manufacturing_year,
    capacitySpecs: row.capacity_specs,
    rentalRateAmount: Number(row.rental_rate_amount),
    rentalRateUnit: row.rental_rate_unit,
    minimumRentalHours: row.minimum_rental_hours,
    includesOperator: Boolean(row.includes_operator),
    includesFuel: Boolean(row.includes_fuel),
    availabilityStatus: row.availability_status,
    listingStatus: row.listing_status,
    registrationVerified: Boolean(row.registration_verified),
    state: row.state,
    district: row.district,
    taluk: row.taluk,
    village: row.village,
    locationLabel: row.location_label,
    approxLatitude: row.approx_latitude,
    approxLongitude: row.approx_longitude,
    approxDistanceKm: row.approx_distance_km,
    photoPaths: row.photo_paths ?? [],
  };
}

export function sanitizeVehicleBookingListItem(
  row: VehicleBookingListItemRow
): VehicleBookingListItemRow {
  return {
    ...row,
    agreed_rental_amount: Number(row.agreed_rental_amount),
    counterpart_phone: CONTACT_VISIBLE_STATUSES.has(row.status)
      ? row.counterpart_phone
      : null,
    rejection_reason: row.status === "rejected" ? row.rejection_reason : null,
    cancellation_reason:
      row.status === "cancelled" ? row.cancellation_reason : null,
    dispute_reason: row.status === "disputed" ? row.dispute_reason : null,
  };
}

export function sanitizeVehicleBookingDetail(
  row: VehicleBookingDetailRow,
  viewerId: string
): VehicleBookingDetailRow {
  const canSeeExact =
    row.owner_id === viewerId ||
    (Boolean(row.location_is_exact) && EXACT_LOC_STATUSES.has(row.status));

  return {
    ...row,
    agreed_rental_amount: Number(row.agreed_rental_amount),
    counterpart_phone: CONTACT_VISIBLE_STATUSES.has(row.status)
      ? row.counterpart_phone
      : null,
    rejection_reason: row.status === "rejected" ? row.rejection_reason : null,
    cancellation_reason:
      row.status === "cancelled" ? row.cancellation_reason : null,
    dispute_reason: row.status === "disputed" ? row.dispute_reason : null,
    exact_latitude: canSeeExact ? row.exact_latitude : null,
    exact_longitude: canSeeExact ? row.exact_longitude : null,
    location_is_exact: canSeeExact,
  };
}

export async function resolveSignedBucketUrls(
  supabase: SupabaseClient<Database>,
  bucket: string,
  paths: string[]
): Promise<{ path: string; signedUrl: string | null }[]> {
  if (!paths.length) return [];

  return Promise.all(
    paths.map(async (path) => {
      try {
        const { data, error } = await supabase.storage
          .from(bucket)
          .createSignedUrl(path, 3600);
        return { path, signedUrl: !error && data?.signedUrl ? data.signedUrl : null };
      } catch {
        return { path, signedUrl: null };
      }
    })
  );
}

export async function fetchOwnerVehicles(
  supabase: SupabaseClient<Database>,
  ownerId: string,
  listingStatusFilter?: VehicleListingStatus | null
): Promise<VehicleRow[]> {
  let query = supabase
    .from("vehicles")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false });

  if (listingStatusFilter) {
    query = query.eq("listing_status", listingStatusFilter);
  }

  const { data, error } = await query;
  if (error || !data) return [];
  return data;
}

export async function fetchOwnerPrivateDocs(
  supabase: SupabaseClient<Database>,
  ownerId: string,
  vehicleId: string
): Promise<(VehiclePrivateDocumentRow & { signedUrl: string | null })[]> {
  const { data, error } = await supabase
    .from("vehicle_private_documents")
    .select("*")
    .eq("vehicle_id", vehicleId)
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false });

  if (error || !data?.length) return [];

  const signed = await resolveSignedBucketUrls(
    supabase,
    VEHICLE_DOCUMENTS_BUCKET,
    data.map((d) => d.storage_path)
  );
  const urlMap = new Map(signed.map((s) => [s.path, s.signedUrl]));

  return data.map((doc) => ({
    ...doc,
    signedUrl: urlMap.get(doc.storage_path) ?? null,
  }));
}

export async function createVehicleListing(
  supabase: SupabaseClient<Database>,
  ownerId: string,
  input: VehicleInput
): Promise<{ data?: VehicleRow; error?: string }> {
  const { data, error } = await supabase
    .from("vehicles")
    .insert({
      owner_id: ownerId,
      category: input.category,
      title: input.title,
      brand: input.brand,
      model: input.model,
      description: input.description,
      manufacturing_year: input.manufacturingYear,
      capacity_specs: input.capacitySpecs ?? null,
      rental_rate_amount: input.rentalRateAmount,
      rental_rate_unit: input.rentalRateUnit,
      minimum_rental_hours: input.minimumRentalHours,
      includes_operator: input.includesOperator,
      includes_fuel: input.includesFuel,
      availability_status: input.availabilityStatus,
      listing_status: input.listingStatus === "active" ? "active" : "draft",
      state: input.state ?? null,
      district: input.district ?? null,
      taluk: input.taluk ?? null,
      village: input.village ?? null,
      location_label: input.locationLabel ?? null,
      latitude: input.latitude,
      longitude: input.longitude,
      service_radius_km: input.serviceRadiusKm,
      share_exact_location: input.shareExactLocation,
      photo_paths: input.photoPaths,
    })
    .select("*")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Failed to create vehicle listing." };
  }
  return { data };
}

export async function updateVehicleListing(
  supabase: SupabaseClient<Database>,
  ownerId: string,
  vehicleId: string,
  input: VehicleInput
): Promise<{ data?: VehicleRow; error?: string; statusCode?: number }> {
  const { data: existing, error: fetchError } = await supabase
    .from("vehicles")
    .select("*")
    .eq("id", vehicleId)
    .maybeSingle();

  if (fetchError || !existing) {
    return { error: "Vehicle listing not found.", statusCode: 404 };
  }
  if (existing.owner_id !== ownerId) {
    return {
      error: "Unauthorized: you do not own this vehicle listing.",
      statusCode: 403,
    };
  }
  if (!isValidVehicleListingTransition(existing.listing_status, input.listingStatus)) {
    return {
      error: `Invalid listing status transition from ${existing.listing_status} to ${input.listingStatus}.`,
      statusCode: 400,
    };
  }

  const { data, error } = await supabase
    .from("vehicles")
    .update({
      category: input.category,
      title: input.title,
      brand: input.brand,
      model: input.model,
      description: input.description,
      manufacturing_year: input.manufacturingYear,
      capacity_specs: input.capacitySpecs ?? null,
      rental_rate_amount: input.rentalRateAmount,
      rental_rate_unit: input.rentalRateUnit,
      minimum_rental_hours: input.minimumRentalHours,
      includes_operator: input.includesOperator,
      includes_fuel: input.includesFuel,
      availability_status: input.availabilityStatus,
      listing_status: input.listingStatus,
      state: input.state ?? null,
      district: input.district ?? null,
      taluk: input.taluk ?? null,
      village: input.village ?? null,
      location_label: input.locationLabel ?? null,
      latitude: input.latitude,
      longitude: input.longitude,
      service_radius_km: input.serviceRadiusKm,
      share_exact_location: input.shareExactLocation,
      photo_paths: input.photoPaths,
    })
    .eq("id", vehicleId)
    .eq("owner_id", ownerId)
    .select("*")
    .single();

  if (error || !data) {
    return {
      error: error?.message ?? "Failed to update vehicle listing.",
      statusCode: 400,
    };
  }

  return { data };
}

export async function updateVehicleListingQuickState(
  supabase: SupabaseClient<Database>,
  ownerId: string,
  vehicleId: string,
  patch: {
    listingStatus?: VehicleListingStatus;
    availabilityStatus?: VehicleAvailabilityStatus;
  }
): Promise<{ data?: VehicleRow; error?: string; statusCode?: number }> {
  const { data: existing, error: fetchError } = await supabase
    .from("vehicles")
    .select("*")
    .eq("id", vehicleId)
    .maybeSingle();

  if (fetchError || !existing) {
    return { error: "Vehicle listing not found.", statusCode: 404 };
  }
  if (existing.owner_id !== ownerId) {
    return { error: "Unauthorized.", statusCode: 403 };
  }
  if (
    patch.listingStatus &&
    !isValidVehicleListingTransition(existing.listing_status, patch.listingStatus)
  ) {
    return {
      error: `Invalid listing status transition from ${existing.listing_status} to ${patch.listingStatus}.`,
      statusCode: 400,
    };
  }

  const { data, error } = await supabase
    .from("vehicles")
    .update({
      ...(patch.listingStatus ? { listing_status: patch.listingStatus } : {}),
      ...(patch.availabilityStatus
        ? { availability_status: patch.availabilityStatus }
        : {}),
    })
    .eq("id", vehicleId)
    .eq("owner_id", ownerId)
    .select("*")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Failed to update vehicle state.", statusCode: 400 };
  }

  return { data };
}

export async function searchNearbyVehicles(
  supabase: SupabaseClient<Database>,
  query: VehicleDiscoveryQueryInput & { centerLat: number; centerLng: number }
): Promise<{ data?: VehicleDiscoveryResponse; error?: string; statusCode?: number }> {
  const offset = (query.page - 1) * query.pageSize;

  const { data, error } = await supabase.rpc("search_nearby_vehicles", {
    center_lat: query.centerLat,
    center_lng: query.centerLng,
    radius_km: query.radiusKm,
    filter_categories: query.categories.length > 0 ? query.categories : null,
    filter_price_unit: query.priceUnit,
    filter_availability: query.availability,
    filter_verified_only: query.verifiedOnly,
    filter_state: query.state,
    filter_district: query.district,
    filter_taluk: query.taluk,
    filter_village: query.village,
    limit_count: query.pageSize,
    offset_count: offset,
  });

  if (error) {
    const mapped = mapVehicleRpcError(error);
    return { error: mapped.error, statusCode: mapped.statusCode };
  }

  const rows = (data ?? []) as VehicleDiscoveryRow[];
  const totalCount =
    rows.length > 0 ? Number(rows[0].total_count ?? rows.length) : 0;
  const totalPages = totalCount > 0 ? Math.ceil(totalCount / query.pageSize) : 0;

  const sanitized = rows
    .map(sanitizeVehicleDiscoveryRow)
    .sort((a, b) => a.approxDistanceKm - b.approxDistanceKm);

  const hydrated = await Promise.all(
    sanitized.map(async (item) => {
      if (!item.photoPaths.length) return { ...item, thumbnailUrl: null };
      const urls = await resolveSignedBucketUrls(supabase, VEHICLE_PHOTOS_BUCKET, [
        item.photoPaths[0],
      ]);
      return { ...item, thumbnailUrl: urls[0]?.signedUrl ?? null };
    })
  );

  return {
    data: {
      results: hydrated,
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

export async function fetchVehicleDetail(
  supabase: SupabaseClient<Database>,
  vehicleId: string,
  callerId: string
): Promise<{
  detail: VehicleDetailRow | null;
  photos: { path: string; signedUrl: string | null }[];
  myBookings: VehicleBookingRow[];
}> {
  const { data, error } = await supabase.rpc("get_vehicle_detail", {
    target_vehicle_id: vehicleId,
  });

  const detail =
    !error && Array.isArray(data) && data.length > 0
      ? (data[0] as VehicleDetailRow)
      : null;

  if (!detail) {
    return { detail: null, photos: [], myBookings: [] };
  }

  const isOwner = detail.owner_id === callerId;
  const safeDetail: VehicleDetailRow = {
    ...detail,
    rental_rate_amount: Number(detail.rental_rate_amount),
    exact_latitude:
      isOwner || detail.location_is_exact ? detail.exact_latitude : null,
    exact_longitude:
      isOwner || detail.location_is_exact ? detail.exact_longitude : null,
    location_is_exact: isOwner || Boolean(detail.location_is_exact),
  };

  const [photos, bookingsRes] = await Promise.all([
    resolveSignedBucketUrls(
      supabase,
      VEHICLE_PHOTOS_BUCKET,
      safeDetail.photo_paths ?? []
    ),
    supabase
      .from("vehicle_bookings")
      .select("*")
      .eq("vehicle_id", vehicleId)
      .order("created_at", { ascending: false }),
  ]);

  return {
    detail: safeDetail,
    photos,
    myBookings: !bookingsRes.error && bookingsRes.data ? bookingsRes.data : [],
  };
}

export async function requestVehicleBooking(
  supabase: SupabaseClient<Database>,
  input: VehicleBookingRequestInput
): Promise<{ booking?: VehicleBookingRow; error?: string; statusCode?: number }> {
  const { data, error } = await supabase.rpc("request_vehicle_booking", {
    target_vehicle_id: input.vehicleId,
    requested_start_at: input.startAt,
    requested_end_at: input.endAt,
    agreed_amount_override: input.agreedAmountOverride,
    booking_notes: input.notes ?? null,
  });

  if (error || !data) {
    const mapped = mapVehicleRpcError(error ?? {});
    return { error: mapped.error, statusCode: mapped.statusCode };
  }

  return { booking: data as VehicleBookingRow };
}

export async function fetchMyVehicleBookings(
  supabase: SupabaseClient<Database>,
  filterBucket = "all"
): Promise<{
  bookings: VehicleBookingListItemRow[];
  error?: string;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("get_my_vehicle_bookings", {
    filter_bucket: filterBucket,
  });

  if (error) {
    const mapped = mapVehicleRpcError(error);
    return { bookings: [], error: mapped.error, statusCode: mapped.statusCode };
  }

  return {
    bookings: ((data ?? []) as VehicleBookingListItemRow[]).map(
      sanitizeVehicleBookingListItem
    ),
  };
}

export async function fetchVehicleBookingDetail(
  supabase: SupabaseClient<Database>,
  bookingId: string,
  viewerId: string
): Promise<{
  detail: VehicleBookingDetailRow | null;
  events: VehicleBookingEventRow[];
  error?: string;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("get_vehicle_booking_detail", {
    target_booking_id: bookingId,
  });

  if (error) {
    const mapped = mapVehicleRpcError(error);
    return {
      detail: null,
      events: [],
      error: mapped.error,
      statusCode: mapped.statusCode,
    };
  }

  const raw =
    Array.isArray(data) && data.length > 0
      ? (data[0] as VehicleBookingDetailRow)
      : null;

  if (!raw) {
    return { detail: null, events: [], statusCode: 404 };
  }

  const { data: eventRows } = await supabase
    .from("vehicle_booking_events")
    .select("*")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false });

  return {
    detail: sanitizeVehicleBookingDetail(raw, viewerId),
    events: (eventRows ?? []) as VehicleBookingEventRow[],
  };
}

export async function executeVehicleBookingAction(
  supabase: SupabaseClient<Database>,
  bookingId: string,
  input: VehicleBookingActionInput
): Promise<{ booking?: VehicleBookingRow; error?: string; statusCode?: number }> {
  const { data, error } = await supabase.rpc("transition_vehicle_booking_status", {
    target_booking_id: bookingId,
    booking_action: input.action,
    action_reason: input.reason ?? null,
    expected_status: input.expectedStatus ?? null,
  });

  if (error || !data) {
    const mapped = mapVehicleRpcError(error ?? {});
    return { error: mapped.error, statusCode: mapped.statusCode };
  }

  return { booking: data as VehicleBookingRow };
}
