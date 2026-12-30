import type { Database } from "./database";

export type {
  AdminAuditActionType,
  AdminAuditEntityType,
  BookingStatus,
  ChatReportReason,
  ChatReportStatus,
  Database,
  DatabaseUserRole,
  FraudAlertStatus,
  FraudSignalSeverity,
  FraudSignalType,
  IrrigationType,
  Json,
  LabourAvailabilityStatus,
  PreferredContactMethod,
  RentalRateUnit,
  VehicleAvailabilityStatus,
  VehicleBookingStatus,
  VehicleCategory,
  VehicleDocReviewStatus,
  VehicleListingStatus,
  VerificationRequestStatus,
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
export type ConversationRow =
  Database["public"]["Tables"]["conversations"]["Row"];
export type ChatMessageRow =
  Database["public"]["Tables"]["chat_messages"]["Row"];
export type ChatAttachmentRow =
  Database["public"]["Tables"]["chat_attachments"]["Row"];
export type ChatMessageReadRow =
  Database["public"]["Tables"]["chat_message_reads"]["Row"];
export type UserBlockRow = Database["public"]["Tables"]["user_blocks"]["Row"];
export type ConversationListItemRow =
  Database["public"]["Functions"]["get_my_conversations"]["Returns"][number];
export type ConversationDetailRow =
  Database["public"]["Functions"]["get_conversation_detail"]["Returns"][number];
export type ConversationMessageRow =
  Database["public"]["Functions"]["get_conversation_messages"]["Returns"][number];
export type WorkPostDiscoveryRow =
  Database["public"]["Functions"]["search_nearby_work_posts"]["Returns"][number];
export type WorkPostDetailRow =
  Database["public"]["Functions"]["get_work_post_detail"]["Returns"][number];
export type FarmerApplicationDetailRow =
  Database["public"]["Functions"]["get_applications_for_work_post"]["Returns"][number];
export type LabourMyApplicationRow =
  Database["public"]["Functions"]["get_my_labour_applications"]["Returns"][number];
export type VehicleRow = Database["public"]["Tables"]["vehicles"]["Row"];
export type VehiclePrivateDocumentRow =
  Database["public"]["Tables"]["vehicle_private_documents"]["Row"];
export type VehicleBookingRow =
  Database["public"]["Tables"]["vehicle_bookings"]["Row"];
export type VehicleBookingEventRow =
  Database["public"]["Tables"]["vehicle_booking_events"]["Row"];
export type VehicleDiscoveryRow =
  Database["public"]["Functions"]["search_nearby_vehicles"]["Returns"][number];
export type VehicleDetailRow =
  Database["public"]["Functions"]["get_vehicle_detail"]["Returns"][number];
export type VehicleBookingListItemRow =
  Database["public"]["Functions"]["get_my_vehicle_bookings"]["Returns"][number];
export type AdminUserListItemRow =
  Database["public"]["Functions"]["admin_list_users"]["Returns"][number];
export type AdminVerificationRequestItemRow =
  Database["public"]["Functions"]["admin_list_verification_requests"]["Returns"][number];
export type AdminVehicleDocumentItemRow =
  Database["public"]["Functions"]["admin_list_vehicle_documents"]["Returns"][number];
export type AdminChatReportItemRow =
  Database["public"]["Functions"]["admin_list_chat_reports"]["Returns"][number];
export type AdminBookingDisputeItemRow =
  Database["public"]["Functions"]["admin_list_booking_disputes"]["Returns"][number];
export type AdminFraudAlertItemRow =
  Database["public"]["Functions"]["admin_list_fraud_alerts"]["Returns"][number];
export type AdminAuditLogItemRow =
  Database["public"]["Functions"]["admin_list_audit_logs"]["Returns"][number];

export interface AdminDashboardSummary {
  usersByRole: {
    farmer: number;
    labour: number;
    vehicle_owner: number;
    admin: number;
    total: number;
    suspended: number;
  };
  pendingVerifications: number;
  pendingVehicleDocs: number;
  activeWorkPosts: number;
  activeVehicleListings: number;
  workBookings: {
    total: number;
    pending_confirmation: number;
    confirmed: number;
    in_progress: number;
    completed: number;
    cancelled: number;
    disputed: number;
  };
  vehicleBookings: {
    total: number;
    pending: number;
    accepted: number;
    confirmed: number;
    in_progress: number;
    completed: number;
    cancelled: number;
    disputed: number;
  };
  openChatReports: number;
  openDisputes: number;
  openFraudAlerts: number;
}
export type VehicleBookingDetailRow =
  Database["public"]["Functions"]["get_vehicle_booking_detail"]["Returns"][number];
