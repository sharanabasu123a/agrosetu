import type { Database } from "./database";

export type {
  BookingStatus,
  Database,
  DatabaseUserRole,
  IrrigationType,
  Json,
  LabourAvailabilityStatus,
  PreferredContactMethod,
  RentalRateUnit,
  VehicleAvailabilityStatus,
  WageUnit,
  WorkApplicationStatus,
  WorkDurationUnit,
  WorkPostStatus,
  WorkWageType,
} from "./database";

export type SignupRole = "farmer" | "labour" | "vehicle_owner";
export type UserRole = SignupRole | "admin";
export type SupportedLanguage = "en" | "kn";

export type UserProfile = Database["public"]["Tables"]["profiles"]["Row"];
export type FarmerProfile = Database["public"]["Tables"]["farmer_profiles"]["Row"];
export type LabourProfile = Database["public"]["Tables"]["labour_profiles"]["Row"];
export type VehicleOwnerProfile =
  Database["public"]["Tables"]["vehicle_owner_profiles"]["Row"];

export type RoleSpecificProfile =
  | FarmerProfile
  | LabourProfile
  | VehicleOwnerProfile
  | null;

export interface VehicleDetailItem {
  name: string;
  category: string;
  modelYear?: number;
  registrationNumber?: string;
  capacityNotes?: string;
}

export type EditableProfileFields = Pick<
  UserProfile,
  | "full_name"
  | "phone"
  | "preferred_language"
  | "state"
  | "district"
  | "taluk"
  | "village"
  | "latitude"
  | "longitude"
  | "location_label"
  | "share_exact_location"
  | "service_radius_km"
>;

export interface GeoCoordinates {
  latitude: number;
  longitude: number;
}

export type LabourDiscoveryItem =
  Database["public"]["Functions"]["search_nearby_labour"]["Returns"][number];

export type WorkPostRow = Database["public"]["Tables"]["work_posts"]["Row"];
export type WorkApplicationRow =
  Database["public"]["Tables"]["work_applications"]["Row"];
export type WorkBookingRow = Database["public"]["Tables"]["work_bookings"]["Row"];
export type BookingEventRow =
  Database["public"]["Tables"]["booking_events"]["Row"];
export type NotificationRow =
  Database["public"]["Tables"]["notifications"]["Row"];
export type BookingListItemRow =
  Database["public"]["Functions"]["get_my_bookings"]["Returns"][number];
export type BookingDetailRow =
  Database["public"]["Functions"]["get_booking_detail"]["Returns"][number];
export type WorkPostDiscoveryRow =
  Database["public"]["Functions"]["search_nearby_work_posts"]["Returns"][number];
export type WorkPostDetailRow =
  Database["public"]["Functions"]["get_work_post_detail"]["Returns"][number];
export type FarmerApplicationDetailRow =
  Database["public"]["Functions"]["get_applications_for_work_post"]["Returns"][number];
export type LabourMyApplicationRow =
  Database["public"]["Functions"]["get_my_labour_applications"]["Returns"][number];
