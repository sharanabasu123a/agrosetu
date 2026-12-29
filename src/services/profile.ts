import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Database,
  FarmerProfile,
  Json,
  LabourProfile,
  RoleSpecificProfile,
  UserProfile,
  UserRole,
  VehicleOwnerProfile,
} from "@/types";
import type {
  FarmerProfileInput,
  LabourProfileInput,
  VehicleOwnerProfileInput,
} from "@/lib/profile/validation";

export const PROFILE_PHOTOS_BUCKET = "profile-photos";

export interface CompleteProfileBundle {
  profile: UserProfile;
  roleProfile: RoleSpecificProfile;
  avatarSignedUrl: string | null;
}

/**
 * Resolves a short-lived signed URL for a privately stored profile photo path.
 */
export async function resolveProfileAvatarSignedUrl(
  supabase: SupabaseClient<Database>,
  avatarPath: string | null
): Promise<string | null> {
  if (!avatarPath) {
    return null;
  }

  if (avatarPath.startsWith("https://")) {
    return avatarPath;
  }

  try {
    const { data, error } = await supabase.storage
      .from(PROFILE_PHOTOS_BUCKET)
      .createSignedUrl(avatarPath, 3600);

    if (error || !data?.signedUrl) {
      return null;
    }
    return data.signedUrl;
  } catch {
    return null;
  }
}

/**
 * Fetches the role-specific profile row strictly corresponding to the user's authoritative role.
 */
export async function fetchRoleSpecificProfile(
  supabase: SupabaseClient<Database>,
  userId: string,
  role: UserRole
): Promise<RoleSpecificProfile> {
  if (role === "farmer") {
    const { data, error } = await supabase
      .from("farmer_profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    return !error && data ? (data as FarmerProfile) : null;
  }

  if (role === "labour") {
    const { data, error } = await supabase
      .from("labour_profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    return !error && data ? (data as LabourProfile) : null;
  }

  if (role === "vehicle_owner") {
    const { data, error } = await supabase
      .from("vehicle_owner_profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    return !error && data ? (data as VehicleOwnerProfile) : null;
  }

  return null;
}

/**
 * Fetches common profile, role-specific profile, and private avatar signed URL in parallel.
 */
export async function fetchCompleteUserProfile(
  supabase: SupabaseClient<Database>,
  profile: UserProfile
): Promise<CompleteProfileBundle> {
  const [roleProfile, avatarSignedUrl] = await Promise.all([
    fetchRoleSpecificProfile(supabase, profile.id, profile.role),
    resolveProfileAvatarSignedUrl(supabase, profile.avatar_url),
  ]);

  return {
    profile,
    roleProfile,
    avatarSignedUrl,
  };
}

export async function upsertFarmerProfile(
  supabase: SupabaseClient<Database>,
  userId: string,
  input: FarmerProfileInput
) {
  return supabase
    .from("farmer_profiles")
    .upsert(
      {
        user_id: userId,
        farm_name: input.farmName ?? null,
        farm_size_acres: input.farmSizeAcres,
        irrigation_type: input.irrigationType,
        crops: input.crops,
        farm_location_notes: input.farmLocationNotes ?? null,
        labour_needed: input.labourNeeded,
        labour_requirements: input.labourRequirements ?? null,
        preferred_contact_method: input.preferredContactMethod,
        preferred_contact_hours: input.preferredContactHours ?? null,
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();
}

export async function upsertLabourProfile(
  supabase: SupabaseClient<Database>,
  userId: string,
  input: LabourProfileInput
) {
  return supabase
    .from("labour_profiles")
    .upsert(
      {
        user_id: userId,
        work_categories: input.workCategories,
        skills: input.skills,
        experience_years: input.experienceYears,
        availability_status: input.availabilityStatus,
        available_days: input.availableDays,
        preferred_work_locations: input.preferredWorkLocations,
        expected_wage_amount: input.expectedWageAmount,
        expected_wage_unit: input.expectedWageUnit,
        work_description: input.workDescription ?? null,
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();
}

export async function upsertVehicleOwnerProfile(
  supabase: SupabaseClient<Database>,
  userId: string,
  input: VehicleOwnerProfileInput
) {
  return supabase
    .from("vehicle_owner_profiles")
    .upsert(
      {
        user_id: userId,
        business_name: input.businessName ?? null,
        vehicle_categories: input.vehicleCategories,
        vehicle_details: input.vehicleDetails as unknown as Json,
        service_locations: input.serviceLocations,
        availability_status: input.availabilityStatus,
        rental_rate_amount: input.rentalRateAmount,
        rental_rate_unit: input.rentalRateUnit,
        includes_operator: input.includesOperator,
        includes_fuel: input.includesFuel,
        rental_notes: input.rentalNotes ?? null,
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();
}
