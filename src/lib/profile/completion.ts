import type {
  FarmerProfile,
  LabourProfile,
  RoleSpecificProfile,
  UserProfile,
  VehicleOwnerProfile,
} from "@/types";

export type CompletionItemKey =
  | "fullName"
  | "contact"
  | "avatar"
  | "address"
  | "mapLocation"
  | "farmerDetails"
  | "farmerContact"
  | "labourCategories"
  | "labourLocations"
  | "labourWage"
  | "vehicleCategories"
  | "vehicleFleet"
  | "vehicleLocations"
  | "vehicleRate";

export interface ProfileCompletionSummary {
  percentage: number;
  completedCount: number;
  totalCount: number;
  missingItems: CompletionItemKey[];
}

function hasText(value: string | null | undefined): boolean {
  return Boolean(value && value.trim().length > 0);
}

export function calculateProfileCompletion(
  profile: UserProfile,
  roleProfile: RoleSpecificProfile
): ProfileCompletionSummary {
  const checks: { key: CompletionItemKey; done: boolean }[] = [
    { key: "fullName", done: hasText(profile.full_name) },
    { key: "contact", done: hasText(profile.phone) || hasText(profile.email) },
    { key: "avatar", done: hasText(profile.avatar_url) },
    {
      key: "address",
      done:
        hasText(profile.state) &&
        hasText(profile.district) &&
        hasText(profile.taluk) &&
        hasText(profile.village),
    },
    {
      key: "mapLocation",
      done: profile.latitude !== null && profile.longitude !== null,
    },
  ];

  if (profile.role === "farmer") {
    const farmer = roleProfile as FarmerProfile | null;
    checks.push(
      {
        key: "farmerDetails",
        done: Boolean(
          farmer &&
            (hasText(farmer.farm_name) ||
              farmer.farm_size_acres !== null ||
              farmer.crops.length > 0)
        ),
      },
      {
        key: "farmerContact",
        done: Boolean(
          farmer &&
            (!farmer.labour_needed || hasText(farmer.labour_requirements))
        ),
      }
    );
  } else if (profile.role === "labour") {
    const labour = roleProfile as LabourProfile | null;
    checks.push(
      {
        key: "labourCategories",
        done: Boolean(labour && labour.work_categories.length > 0),
      },
      {
        key: "labourLocations",
        done: Boolean(labour && labour.preferred_work_locations.length > 0),
      },
      {
        key: "labourWage",
        done: Boolean(
          labour &&
            labour.expected_wage_amount !== null &&
            hasText(labour.work_description)
        ),
      }
    );
  } else if (profile.role === "vehicle_owner") {
    const owner = roleProfile as VehicleOwnerProfile | null;
    const details = Array.isArray(owner?.vehicle_details)
      ? owner.vehicle_details
      : [];
    checks.push(
      {
        key: "vehicleCategories",
        done: Boolean(owner && owner.vehicle_categories.length > 0),
      },
      {
        key: "vehicleFleet",
        done: details.length > 0,
      },
      {
        key: "vehicleLocations",
        done: Boolean(owner && owner.service_locations.length > 0),
      },
      {
        key: "vehicleRate",
        done: Boolean(owner && owner.rental_rate_amount !== null),
      }
    );
  }

  const totalCount = checks.length;
  const completedCount = checks.filter((c) => c.done).length;
  const missingItems = checks.filter((c) => !c.done).map((c) => c.key);
  const percentage =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    percentage,
    completedCount,
    totalCount,
    missingItems,
  };
}
