import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Database,
  FarmerApplicationDetailRow,
  LabourMyApplicationRow,
  WorkApplicationRow,
  WorkApplicationStatus,
  WorkBookingRow,
  WorkPostDetailRow,
  WorkPostDiscoveryRow,
  WorkPostRow,
  WorkPostStatus,
} from "@/types";
import { mapBookingRpcError } from "@/lib/booking/validation";
import {
  isValidApplicationDecisionTransition,
  isValidWorkPostStatusTransition,
  type WorkApplicationInput,
  type WorkDiscoveryQueryInput,
  type WorkPostInput,
} from "@/lib/work/validation";

export const WORK_IMAGES_BUCKET = "work-images";

export interface PublicWorkDiscoveryResult {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerVerified: boolean;
  title: string;
  description: string;
  workCategory: string;
  requiredWorkers: number;
  acceptedWorkersCount: number;
  startDate: string;
  expectedDurationValue: number;
  expectedDurationUnit: string;
  wageType: string;
  wageAmount: number;
  state: string | null;
  district: string | null;
  taluk: string | null;
  village: string | null;
  locationLabel: string | null;
  approxLatitude: number;
  approxLongitude: number;
  approxDistanceKm: number;
  foodProvided: boolean;
  accommodationProvided: boolean;
  foodAccommodationNotes: string | null;
  status: WorkPostStatus;
  myApplicationId: string | null;
  myApplicationStatus: WorkApplicationStatus | null;
  createdAt: string;
}

export interface WorkDiscoveryResponse {
  results: PublicWorkDiscoveryResult[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  centerLat: number;
  centerLng: number;
  radiusKm: number;
}

export function sanitizeWorkDiscoveryRow(
  row: WorkPostDiscoveryRow
): PublicWorkDiscoveryResult {
  return {
    id: row.id,
    farmerId: row.farmer_id,
    farmerName: row.farmer_name,
    farmerVerified: Boolean(row.farmer_verified),
    title: row.title,
    description: row.description,
    workCategory: row.work_category,
    requiredWorkers: row.required_workers,
    acceptedWorkersCount: row.accepted_workers_count,
    startDate: row.start_date,
    expectedDurationValue: row.expected_duration_value,
    expectedDurationUnit: row.expected_duration_unit,
    wageType: row.wage_type,
    wageAmount: Number(row.wage_amount),
    state: row.state,
    district: row.district,
    taluk: row.taluk,
    village: row.village,
    locationLabel: row.location_label,
    approxLatitude: row.approx_latitude,
    approxLongitude: row.approx_longitude,
    approxDistanceKm: row.approx_distance_km,
    foodProvided: Boolean(row.food_provided),
    accommodationProvided: Boolean(row.accommodation_provided),
    foodAccommodationNotes: row.food_accommodation_notes,
    status: row.status,
    myApplicationId: row.my_application_id,
    myApplicationStatus: row.my_application_status,
    createdAt: row.created_at,
  };
}

export async function resolveWorkImageSignedUrls(
  supabase: SupabaseClient<Database>,
  imagePaths: string[]
): Promise<{ path: string; signedUrl: string | null }[]> {
  if (!imagePaths.length) return [];

  return Promise.all(
    imagePaths.map(async (path) => {
      try {
        const { data, error } = await supabase.storage
          .from(WORK_IMAGES_BUCKET)
          .createSignedUrl(path, 3600);
        return { path, signedUrl: !error && data?.signedUrl ? data.signedUrl : null };
      } catch {
        return { path, signedUrl: null };
      }
    })
  );
}

export async function fetchFarmerWorkPosts(
  supabase: SupabaseClient<Database>,
  farmerId: string,
  statusFilter?: WorkPostStatus | null
): Promise<WorkPostRow[]> {
  let query = supabase
    .from("work_posts")
    .select("*")
    .eq("farmer_id", farmerId)
    .order("created_at", { ascending: false });

  if (statusFilter) {
    query = query.eq("status", statusFilter);
  }

  const { data, error } = await query;
  if (error || !data) return [];
  return data;
}

export async function createWorkPost(
  supabase: SupabaseClient<Database>,
  farmerId: string,
  input: WorkPostInput
): Promise<{ data?: WorkPostRow; error?: string }> {
  const { data, error } = await supabase
    .from("work_posts")
    .insert({
      farmer_id: farmerId,
      title: input.title,
      description: input.description,
      work_category: input.workCategory,
      required_workers: input.requiredWorkers,
      start_date: input.startDate,
      expected_duration_value: input.expectedDurationValue,
      expected_duration_unit: input.expectedDurationUnit,
      wage_type: input.wageType,
      wage_amount: input.wageAmount,
      state: input.state ?? null,
      district: input.district ?? null,
      taluk: input.taluk ?? null,
      village: input.village ?? null,
      location_label: input.locationLabel ?? null,
      latitude: input.latitude,
      longitude: input.longitude,
      share_exact_location: input.shareExactLocation,
      image_paths: input.imagePaths,
      food_provided: input.foodProvided,
      accommodation_provided: input.accommodationProvided,
      food_accommodation_notes: input.foodAccommodationNotes ?? null,
      status: input.status === "published" ? "published" : "draft",
    })
    .select("*")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Failed to create work post." };
  }
  return { data };
}

export async function updateWorkPost(
  supabase: SupabaseClient<Database>,
  farmerId: string,
  postId: string,
  input: WorkPostInput
): Promise<{ data?: WorkPostRow; error?: string; statusCode?: number }> {
  const { data: existing, error: fetchError } = await supabase
    .from("work_posts")
    .select("*")
    .eq("id", postId)
    .maybeSingle();

  if (fetchError || !existing) {
    return { error: "Work post not found.", statusCode: 404 };
  }

  if (existing.farmer_id !== farmerId) {
    return { error: "Unauthorized: you do not own this work post.", statusCode: 403 };
  }

  if (!isValidWorkPostStatusTransition(existing.status, input.status)) {
    return {
      error: `Invalid status transition from ${existing.status} to ${input.status}.`,
      statusCode: 400,
    };
  }

  if (input.requiredWorkers < existing.accepted_workers_count) {
    return {
      error: `Required workers (${input.requiredWorkers}) cannot be less than accepted workers (${existing.accepted_workers_count}).`,
      statusCode: 400,
    };
  }

  const { data, error } = await supabase
    .from("work_posts")
    .update({
      title: input.title,
      description: input.description,
      work_category: input.workCategory,
      required_workers: input.requiredWorkers,
      start_date: input.startDate,
      expected_duration_value: input.expectedDurationValue,
      expected_duration_unit: input.expectedDurationUnit,
      wage_type: input.wageType,
      wage_amount: input.wageAmount,
      state: input.state ?? null,
      district: input.district ?? null,
      taluk: input.taluk ?? null,
      village: input.village ?? null,
      location_label: input.locationLabel ?? null,
      latitude: input.latitude,
      longitude: input.longitude,
      share_exact_location: input.shareExactLocation,
      image_paths: input.imagePaths,
      food_provided: input.foodProvided,
      accommodation_provided: input.accommodationProvided,
      food_accommodation_notes: input.foodAccommodationNotes ?? null,
      status: input.status,
    })
    .eq("id", postId)
    .eq("farmer_id", farmerId)
    .select("*")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Failed to update work post.", statusCode: 400 };
  }
  return { data };
}

export async function searchNearbyWorkPosts(
  supabase: SupabaseClient<Database>,
  query: WorkDiscoveryQueryInput & { centerLat: number; centerLng: number }
): Promise<{ data?: WorkDiscoveryResponse; error?: string }> {
  const offset = (query.page - 1) * query.pageSize;

  const { data, error } = await supabase.rpc("search_nearby_work_posts", {
    center_lat: query.centerLat,
    center_lng: query.centerLng,
    radius_km: query.radiusKm,
    filter_work_categories:
      query.workCategories.length > 0 ? query.workCategories : null,
    filter_wage_type: query.wageType,
    limit_count: query.pageSize,
    offset_count: offset,
  });

  if (error) {
    return { error: error.message };
  }

  const rows = (data ?? []) as WorkPostDiscoveryRow[];
  const totalCount = rows.length > 0 ? Number(rows[0].total_count ?? rows.length) : 0;
  const totalPages = totalCount > 0 ? Math.ceil(totalCount / query.pageSize) : 0;

  return {
    data: {
      results: rows
        .map(sanitizeWorkDiscoveryRow)
        .sort((a, b) => a.approxDistanceKm - b.approxDistanceKm),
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

export async function fetchWorkPostDetail(
  supabase: SupabaseClient<Database>,
  postId: string,
  callerId: string
): Promise<{
  detail: WorkPostDetailRow | null;
  images: { path: string; signedUrl: string | null }[];
  myApplication: WorkApplicationRow | null;
  myBooking: WorkBookingRow | null;
}> {
  const { data, error } = await supabase.rpc("get_work_post_detail", {
    target_post_id: postId,
  });

  const detail =
    !error && Array.isArray(data) && data.length > 0
      ? (data[0] as WorkPostDetailRow)
      : null;

  if (!detail) {
    return { detail: null, images: [], myApplication: null, myBooking: null };
  }

  const [images, appRes, bookingRes] = await Promise.all([
    resolveWorkImageSignedUrls(supabase, detail.image_paths ?? []),
    supabase
      .from("work_applications")
      .select("*")
      .eq("work_post_id", postId)
      .eq("labour_id", callerId)
      .maybeSingle(),
    supabase
      .from("work_bookings")
      .select("*")
      .eq("work_post_id", postId)
      .eq("labour_id", callerId)
      .maybeSingle(),
  ]);

  return {
    detail,
    images,
    myApplication: !appRes.error && appRes.data ? appRes.data : null,
    myBooking: !bookingRes.error && bookingRes.data ? bookingRes.data : null,
  };
}

export async function applyForWorkPost(
  supabase: SupabaseClient<Database>,
  postId: string,
  input: WorkApplicationInput
): Promise<{ data?: WorkApplicationRow; error?: string; statusCode?: number }> {
  const { data, error } = await supabase.rpc("apply_for_work_post", {
    target_post_id: postId,
    applicant_note: input.coverNote ?? null,
    applicant_wage_override: input.expectedWageOverride,
  });

  if (error) {
    const isDuplicate =
      error.code === "23505" || /duplicate/i.test(error.message);
    return {
      error: error.message,
      statusCode: isDuplicate ? 409 : 400,
    };
  }

  return { data: data as WorkApplicationRow };
}

export async function withdrawWorkApplication(
  supabase: SupabaseClient<Database>,
  applicationId: string
): Promise<{ data?: WorkApplicationRow; error?: string }> {
  const { data, error } = await supabase.rpc("withdraw_work_application", {
    target_application_id: applicationId,
  });

  if (error) {
    return { error: error.message };
  }
  return { data: data as WorkApplicationRow };
}

export async function fetchFarmerApplicationsForPost(
  supabase: SupabaseClient<Database>,
  postId: string
): Promise<{ data: FarmerApplicationDetailRow[]; error?: string }> {
  const { data, error } = await supabase.rpc("get_applications_for_work_post", {
    target_post_id: postId,
  });

  if (error) {
    return { data: [], error: error.message };
  }
  return { data: (data ?? []) as FarmerApplicationDetailRow[] };
}

export async function fetchMyLabourApplications(
  supabase: SupabaseClient<Database>
): Promise<{ data: LabourMyApplicationRow[]; error?: string }> {
  const { data, error } = await supabase.rpc("get_my_labour_applications");
  if (error) {
    return { data: [], error: error.message };
  }
  return { data: (data ?? []) as LabourMyApplicationRow[] };
}

export async function decideWorkApplication(
  supabase: SupabaseClient<Database>,
  applicationId: string,
  nextStatus: "accepted" | "rejected" | "pending",
  decisionNote?: string
): Promise<{ data?: WorkApplicationRow; error?: string; statusCode?: number }> {
  // Server-side guard in addition to PostgreSQL atomic RPC lock
  const { data: existing } = await supabase
    .from("work_applications")
    .select("status")
    .eq("id", applicationId)
    .maybeSingle();

  if (
    existing &&
    !isValidApplicationDecisionTransition(existing.status, nextStatus)
  ) {
    return {
      error: `Invalid application transition from ${existing.status} to ${nextStatus}.`,
      statusCode: 400,
    };
  }

  const { data, error } = await supabase.rpc("decide_work_application", {
    target_application_id: applicationId,
    next_status: nextStatus,
    decision_text: decisionNote ?? null,
  });

  if (error) {
    const isCapacity =
      error.code === "23514" || /capacity/i.test(error.message);
    return {
      error: error.message,
      statusCode: isCapacity ? 409 : 400,
    };
  }

  return { data: data as WorkApplicationRow };
}

export async function createBookingFromApplication(
  supabase: SupabaseClient<Database>,
  applicationId: string,
  notes?: string,
  options?: {
    workPostId?: string;
    workerCount?: number;
    agreedTerms?: string;
  }
): Promise<{ data?: WorkBookingRow; error?: string; statusCode?: number }> {
  const rpcArgs: Database["public"]["Functions"]["create_booking_from_application"]["Args"] = {
    target_application_id: applicationId,
    booking_notes: notes ?? null,
    ...(options?.workPostId ? { target_work_post_id: options.workPostId } : {}),
    ...(options?.workerCount !== undefined
      ? { agreed_worker_count: options.workerCount }
      : {}),
    ...(options?.agreedTerms ? { booking_terms: options.agreedTerms } : {}),
  };

  const { data, error } = await supabase.rpc(
    "create_booking_from_application",
    rpcArgs
  );

  if (error) {
    const mapped = mapBookingRpcError(error);
    return {
      error: mapped.error,
      statusCode: mapped.statusCode,
    };
  }

  return { data: data as WorkBookingRow };
}
