export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type DatabaseUserRole = "farmer" | "labour" | "vehicle_owner" | "admin";

export type IrrigationType =
  | "rainfed"
  | "borewell"
  | "canal"
  | "drip"
  | "sprinkler"
  | "mixed";

export type PreferredContactMethod = "phone" | "whatsapp" | "in_app";

export type LabourAvailabilityStatus =
  | "available"
  | "busy"
  | "seasonal"
  | "unavailable";

export type WageUnit = "per_day" | "per_hour" | "per_acre" | "contract";

export type VehicleAvailabilityStatus =
  | "available"
  | "booked"
  | "maintenance"
  | "unavailable";

export type RentalRateUnit = "per_hour" | "per_day" | "per_acre" | "per_trip";

export type WorkPostStatus =
  | "draft"
  | "published"
  | "paused"
  | "filled"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "expired";

export type WorkWageType = "daily" | "hourly" | "fixed";

export type WorkDurationUnit = "hours" | "days" | "weeks";

export type WorkApplicationStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "withdrawn";

export type BookingStatus =
  | "pending_confirmation"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "disputed";

export type ChatReportReason =
  | "spam"
  | "harassment"
  | "fraud"
  | "off_platform_payment"
  | "inappropriate_content"
  | "other";

export type ChatReportStatus = "open" | "reviewed" | "resolved" | "dismissed";

export type VehicleCategory =
  | "tractor"
  | "harvester"
  | "jcb_excavator"
  | "trailer"
  | "transport_vehicle"
  | "sprayer"
  | "other_machinery";

export type VehicleListingStatus = "draft" | "active" | "paused" | "archived";

export type VehicleBookingStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "disputed";

export type VerificationRequestStatus =
  | "pending"
  | "needs_info"
  | "approved"
  | "rejected";

export type VehicleDocReviewStatus =
  | "pending"
  | "needs_info"
  | "approved"
  | "rejected";

export type FraudSignalSeverity = "low" | "medium" | "high";

export type FraudAlertStatus =
  | "open"
  | "reviewed"
  | "dismissed_false_positive"
  | "resolved";

export type FraudSignalType =
  | "repeated_account_pattern"
  | "excessive_cancellations"
  | "multiple_reports_against_user"
  | "suspicious_messaging_burst"
  | "repeated_failed_verifications"
  | "duplicated_vehicle_listings";

export type AdminAuditActionType =
  | "user_verified"
  | "user_verification_rejected"
  | "user_verification_needs_info"
  | "user_suspended"
  | "user_restored"
  | "vehicle_doc_viewed"
  | "vehicle_doc_approved"
  | "vehicle_doc_rejected"
  | "vehicle_doc_needs_info"
  | "chat_report_reviewed"
  | "chat_report_resolved"
  | "chat_report_dismissed"
  | "work_dispute_resolved"
  | "vehicle_dispute_resolved"
  | "fraud_scan_run"
  | "fraud_alert_reviewed"
  | "fraud_alert_dismissed"
  | "fraud_alert_resolved";

export type AdminAuditEntityType =
  | "profile"
  | "verification_request"
  | "vehicle"
  | "vehicle_document"
  | "chat_report"
  | "work_booking"
  | "vehicle_booking"
  | "fraud_alert"
  | "system";

/**
 * Supabase Database schema types for Agro Setu.
 * Synchronized with:
 * - supabase/migrations/20261229000001_phase1_auth_profiles.sql
 * - supabase/migrations/20261229000002_phase2_profiles_and_roles.sql
 */
export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: DatabaseUserRole;
          full_name: string;
          email: string | null;
          phone: string | null;
          preferred_language: "en" | "kn";
          state: string | null;
          district: string | null;
          taluk: string | null;
          village: string | null;
          avatar_url: string | null;
          latitude: number | null;
          longitude: number | null;
          location_label: string | null;
          share_exact_location: boolean;
          service_radius_km: number;
          role_verified: boolean;
          is_active: boolean;
          suspended_reason: string | null;
          suspended_at: string | null;
          suspended_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          role?: DatabaseUserRole;
          full_name: string;
          email?: string | null;
          phone?: string | null;
          preferred_language?: "en" | "kn";
          state?: string | null;
          district?: string | null;
          taluk?: string | null;
          village?: string | null;
          avatar_url?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          location_label?: string | null;
          share_exact_location?: boolean;
          service_radius_km?: number;
          role_verified?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          role?: DatabaseUserRole;
          full_name?: string;
          email?: string | null;
          phone?: string | null;
          preferred_language?: "en" | "kn";
          state?: string | null;
          district?: string | null;
          taluk?: string | null;
          village?: string | null;
          avatar_url?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          location_label?: string | null;
          share_exact_location?: boolean;
          service_radius_km?: number;
          role_verified?: boolean;
          is_active?: boolean;
          suspended_reason?: string | null;
          suspended_at?: string | null;
          suspended_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      farmer_profiles: {
        Row: {
          user_id: string;
          farm_name: string | null;
          farm_size_acres: number | null;
          irrigation_type: IrrigationType | null;
          crops: string[];
          farm_location_notes: string | null;
          labour_needed: boolean;
          labour_requirements: string | null;
          preferred_contact_method: PreferredContactMethod;
          preferred_contact_hours: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          farm_name?: string | null;
          farm_size_acres?: number | null;
          irrigation_type?: IrrigationType | null;
          crops?: string[];
          farm_location_notes?: string | null;
          labour_needed?: boolean;
          labour_requirements?: string | null;
          preferred_contact_method?: PreferredContactMethod;
          preferred_contact_hours?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          farm_name?: string | null;
          farm_size_acres?: number | null;
          irrigation_type?: IrrigationType | null;
          crops?: string[];
          farm_location_notes?: string | null;
          labour_needed?: boolean;
          labour_requirements?: string | null;
          preferred_contact_method?: PreferredContactMethod;
          preferred_contact_hours?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      labour_profiles: {
        Row: {
          user_id: string;
          work_categories: string[];
          skills: string[];
          experience_years: number;
          availability_status: LabourAvailabilityStatus;
          available_days: string[];
          preferred_work_locations: string[];
          expected_wage_amount: number | null;
          expected_wage_unit: WageUnit;
          work_description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          work_categories?: string[];
          skills?: string[];
          experience_years?: number;
          availability_status?: LabourAvailabilityStatus;
          available_days?: string[];
          preferred_work_locations?: string[];
          expected_wage_amount?: number | null;
          expected_wage_unit?: WageUnit;
          work_description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          work_categories?: string[];
          skills?: string[];
          experience_years?: number;
          availability_status?: LabourAvailabilityStatus;
          available_days?: string[];
          preferred_work_locations?: string[];
          expected_wage_amount?: number | null;
          expected_wage_unit?: WageUnit;
          work_description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      vehicle_owner_profiles: {
        Row: {
          user_id: string;
          business_name: string | null;
          vehicle_categories: string[];
          vehicle_details: Json;
          service_locations: string[];
          availability_status: VehicleAvailabilityStatus;
          rental_rate_amount: number | null;
          rental_rate_unit: RentalRateUnit;
          includes_operator: boolean;
          includes_fuel: boolean;
          rental_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          business_name?: string | null;
          vehicle_categories?: string[];
          vehicle_details?: Json;
          service_locations?: string[];
          availability_status?: VehicleAvailabilityStatus;
          rental_rate_amount?: number | null;
          rental_rate_unit?: RentalRateUnit;
          includes_operator?: boolean;
          includes_fuel?: boolean;
          rental_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          business_name?: string | null;
          vehicle_categories?: string[];
          vehicle_details?: Json;
          service_locations?: string[];
          availability_status?: VehicleAvailabilityStatus;
          rental_rate_amount?: number | null;
          rental_rate_unit?: RentalRateUnit;
          includes_operator?: boolean;
          includes_fuel?: boolean;
          rental_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      work_posts: {
        Row: {
          id: string;
          farmer_id: string;
          title: string;
          description: string;
          work_category: string;
          required_workers: number;
          accepted_workers_count: number;
          start_date: string;
          expected_duration_value: number;
          expected_duration_unit: WorkDurationUnit;
          wage_type: WorkWageType;
          wage_amount: number;
          state: string | null;
          district: string | null;
          taluk: string | null;
          village: string | null;
          location_label: string | null;
          latitude: number;
          longitude: number;
          share_exact_location: boolean;
          image_paths: string[];
          food_provided: boolean;
          accommodation_provided: boolean;
          food_accommodation_notes: string | null;
          status: WorkPostStatus;
          published_at: string | null;
          closed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          farmer_id: string;
          title: string;
          description: string;
          work_category: string;
          required_workers: number;
          accepted_workers_count?: number;
          start_date: string;
          expected_duration_value: number;
          expected_duration_unit?: WorkDurationUnit;
          wage_type?: WorkWageType;
          wage_amount: number;
          state?: string | null;
          district?: string | null;
          taluk?: string | null;
          village?: string | null;
          location_label?: string | null;
          latitude: number;
          longitude: number;
          share_exact_location?: boolean;
          image_paths?: string[];
          food_provided?: boolean;
          accommodation_provided?: boolean;
          food_accommodation_notes?: string | null;
          status?: WorkPostStatus;
          published_at?: string | null;
          closed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          farmer_id?: string;
          title?: string;
          description?: string;
          work_category?: string;
          required_workers?: number;
          accepted_workers_count?: number;
          start_date?: string;
          expected_duration_value?: number;
          expected_duration_unit?: WorkDurationUnit;
          wage_type?: WorkWageType;
          wage_amount?: number;
          state?: string | null;
          district?: string | null;
          taluk?: string | null;
          village?: string | null;
          location_label?: string | null;
          latitude?: number;
          longitude?: number;
          share_exact_location?: boolean;
          image_paths?: string[];
          food_provided?: boolean;
          accommodation_provided?: boolean;
          food_accommodation_notes?: string | null;
          status?: WorkPostStatus;
          published_at?: string | null;
          closed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      work_applications: {
        Row: {
          id: string;
          work_post_id: string;
          labour_id: string;
          status: WorkApplicationStatus;
          cover_note: string | null;
          expected_wage_override: number | null;
          decision_note: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          withdrawn_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          work_post_id: string;
          labour_id: string;
          status?: WorkApplicationStatus;
          cover_note?: string | null;
          expected_wage_override?: number | null;
          decision_note?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          withdrawn_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          work_post_id?: string;
          labour_id?: string;
          status?: WorkApplicationStatus;
          cover_note?: string | null;
          expected_wage_override?: number | null;
          decision_note?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          withdrawn_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      work_bookings: {
        Row: {
          id: string;
          work_post_id: string;
          application_id: string;
          farmer_id: string;
          labour_id: string;
          status: BookingStatus;
          scheduled_start_date: string;
          agreed_wage_type: WorkWageType;
          agreed_wage_amount: number;
          worker_count: number;
          agreed_duration_value: number | null;
          agreed_duration_unit: WorkDurationUnit | null;
          agreed_terms: string | null;
          notes: string | null;
          farmer_confirmed_at: string | null;
          labour_confirmed_at: string | null;
          confirmed_at: string | null;
          confirmed_by: string | null;
          started_at: string | null;
          started_by: string | null;
          completed_at: string | null;
          completed_by: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          cancellation_reason: string | null;
          disputed_at: string | null;
          disputed_by: string | null;
          dispute_reason: string | null;
          status_version: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          work_post_id: string;
          application_id: string;
          farmer_id: string;
          labour_id: string;
          status?: BookingStatus;
          scheduled_start_date: string;
          agreed_wage_type: WorkWageType;
          agreed_wage_amount: number;
          worker_count?: number;
          agreed_duration_value?: number | null;
          agreed_duration_unit?: WorkDurationUnit | null;
          agreed_terms?: string | null;
          notes?: string | null;
          farmer_confirmed_at?: string | null;
          labour_confirmed_at?: string | null;
          confirmed_at?: string | null;
          confirmed_by?: string | null;
          started_at?: string | null;
          started_by?: string | null;
          completed_at?: string | null;
          completed_by?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          cancellation_reason?: string | null;
          disputed_at?: string | null;
          disputed_by?: string | null;
          dispute_reason?: string | null;
          status_version?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          work_post_id?: string;
          application_id?: string;
          farmer_id?: string;
          labour_id?: string;
          status?: BookingStatus;
          scheduled_start_date?: string;
          agreed_wage_type?: WorkWageType;
          agreed_wage_amount?: number;
          worker_count?: number;
          agreed_duration_value?: number | null;
          agreed_duration_unit?: WorkDurationUnit | null;
          agreed_terms?: string | null;
          notes?: string | null;
          farmer_confirmed_at?: string | null;
          labour_confirmed_at?: string | null;
          confirmed_at?: string | null;
          confirmed_by?: string | null;
          started_at?: string | null;
          started_by?: string | null;
          completed_at?: string | null;
          completed_by?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          cancellation_reason?: string | null;
          disputed_at?: string | null;
          disputed_by?: string | null;
          dispute_reason?: string | null;
          status_version?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      booking_events: {
        Row: {
          id: string;
          booking_id: string;
          actor_id: string | null;
          actor_role: DatabaseUserRole | null;
          event_type: string;
          from_status: BookingStatus | null;
          to_status: BookingStatus;
          reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          actor_id?: string | null;
          actor_role?: DatabaseUserRole | null;
          event_type: string;
          from_status?: BookingStatus | null;
          to_status: BookingStatus;
          reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          actor_id?: string | null;
          actor_role?: DatabaseUserRole | null;
          event_type?: string;
          from_status?: BookingStatus | null;
          to_status?: BookingStatus;
          reason?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          recipient_id: string;
          actor_id: string | null;
          booking_id: string | null;
          work_post_id: string | null;
          conversation_id: string | null;
          vehicle_booking_id: string | null;
          vehicle_id: string | null;
          event_type: string;
          title: string;
          body: string;
          dedupe_key: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          recipient_id: string;
          actor_id?: string | null;
          booking_id?: string | null;
          work_post_id?: string | null;
          conversation_id?: string | null;
          vehicle_booking_id?: string | null;
          vehicle_id?: string | null;
          event_type: string;
          title: string;
          body: string;
          dedupe_key?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          recipient_id?: string;
          actor_id?: string | null;
          booking_id?: string | null;
          work_post_id?: string | null;
          conversation_id?: string | null;
          vehicle_booking_id?: string | null;
          vehicle_id?: string | null;
          event_type?: string;
          title?: string;
          body?: string;
          dedupe_key?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      conversations: {
        Row: {
          id: string;
          booking_type: "work" | "vehicle";
          booking_id: string | null;
          work_post_id: string | null;
          vehicle_booking_id: string | null;
          vehicle_id: string | null;
          farmer_id: string;
          labour_id: string | null;
          vehicle_owner_id: string | null;
          last_message_at: string | null;
          last_message_preview: string | null;
          last_sender_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          booking_type?: "work" | "vehicle";
          booking_id?: string | null;
          work_post_id?: string | null;
          vehicle_booking_id?: string | null;
          vehicle_id?: string | null;
          farmer_id: string;
          labour_id?: string | null;
          vehicle_owner_id?: string | null;
          last_message_at?: string | null;
          last_message_preview?: string | null;
          last_sender_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          booking_type?: "work" | "vehicle";
          booking_id?: string | null;
          work_post_id?: string | null;
          vehicle_booking_id?: string | null;
          vehicle_id?: string | null;
          farmer_id?: string;
          labour_id?: string | null;
          vehicle_owner_id?: string | null;
          last_message_at?: string | null;
          last_message_preview?: string | null;
          last_sender_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      chat_messages: {
        Row: {
          id: string;
          conversation_id: string;
          sender_id: string;
          body: string | null;
          has_attachments: boolean;
          client_message_id: string | null;
          delivered_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          sender_id: string;
          body?: string | null;
          has_attachments?: boolean;
          client_message_id?: string | null;
          delivered_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          conversation_id?: string;
          sender_id?: string;
          body?: string | null;
          has_attachments?: boolean;
          client_message_id?: string | null;
          delivered_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      chat_attachments: {
        Row: {
          id: string;
          message_id: string;
          conversation_id: string;
          uploader_id: string;
          storage_bucket: string;
          storage_path: string;
          mime_type: string;
          file_size_bytes: number;
          original_filename: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          message_id: string;
          conversation_id: string;
          uploader_id: string;
          storage_bucket?: string;
          storage_path: string;
          mime_type: string;
          file_size_bytes: number;
          original_filename?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          message_id?: string;
          conversation_id?: string;
          uploader_id?: string;
          storage_bucket?: string;
          storage_path?: string;
          mime_type?: string;
          file_size_bytes?: number;
          original_filename?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      chat_message_reads: {
        Row: {
          id: string;
          conversation_id: string;
          user_id: string;
          last_read_message_id: string | null;
          last_read_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          user_id: string;
          last_read_message_id?: string | null;
          last_read_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          conversation_id?: string;
          user_id?: string;
          last_read_message_id?: string | null;
          last_read_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_blocks: {
        Row: {
          id: string;
          blocker_id: string;
          blocked_id: string;
          conversation_id: string | null;
          reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          blocker_id: string;
          blocked_id: string;
          conversation_id?: string | null;
          reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          blocker_id?: string;
          blocked_id?: string;
          conversation_id?: string | null;
          reason?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      chat_reports: {
        Row: {
          id: string;
          reporter_id: string;
          reported_user_id: string;
          conversation_id: string;
          message_id: string | null;
          reason_code: ChatReportReason;
          details: string;
          evidence_snapshot: Json;
          status: ChatReportStatus;
          moderation_notes: string | null;
          moderation_action: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          reporter_id: string;
          reported_user_id: string;
          conversation_id: string;
          message_id?: string | null;
          reason_code: ChatReportReason;
          details: string;
          evidence_snapshot?: Json;
          status?: ChatReportStatus;
          moderation_notes?: string | null;
          moderation_action?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          reporter_id?: string;
          reported_user_id?: string;
          conversation_id?: string;
          message_id?: string | null;
          reason_code?: ChatReportReason;
          details?: string;
          evidence_snapshot?: Json;
          status?: ChatReportStatus;
          moderation_notes?: string | null;
          moderation_action?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      vehicles: {
        Row: {
          id: string;
          owner_id: string;
          category: VehicleCategory;
          title: string;
          brand: string;
          model: string;
          description: string;
          manufacturing_year: number;
          capacity_specs: string | null;
          rental_rate_amount: number;
          rental_rate_unit: RentalRateUnit;
          minimum_rental_hours: number;
          includes_operator: boolean;
          includes_fuel: boolean;
          availability_status: VehicleAvailabilityStatus;
          listing_status: VehicleListingStatus;
          registration_verified: boolean;
          state: string | null;
          district: string | null;
          taluk: string | null;
          village: string | null;
          location_label: string | null;
          latitude: number;
          longitude: number;
          service_radius_km: number;
          share_exact_location: boolean;
          photo_paths: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          category: VehicleCategory;
          title: string;
          brand: string;
          model: string;
          description: string;
          manufacturing_year: number;
          capacity_specs?: string | null;
          rental_rate_amount: number;
          rental_rate_unit?: RentalRateUnit;
          minimum_rental_hours?: number;
          includes_operator?: boolean;
          includes_fuel?: boolean;
          availability_status?: VehicleAvailabilityStatus;
          listing_status?: VehicleListingStatus;
          registration_verified?: boolean;
          state?: string | null;
          district?: string | null;
          taluk?: string | null;
          village?: string | null;
          location_label?: string | null;
          latitude: number;
          longitude: number;
          service_radius_km?: number;
          share_exact_location?: boolean;
          photo_paths?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          category?: VehicleCategory;
          title?: string;
          brand?: string;
          model?: string;
          description?: string;
          manufacturing_year?: number;
          capacity_specs?: string | null;
          rental_rate_amount?: number;
          rental_rate_unit?: RentalRateUnit;
          minimum_rental_hours?: number;
          includes_operator?: boolean;
          includes_fuel?: boolean;
          availability_status?: VehicleAvailabilityStatus;
          listing_status?: VehicleListingStatus;
          registration_verified?: boolean;
          state?: string | null;
          district?: string | null;
          taluk?: string | null;
          village?: string | null;
          location_label?: string | null;
          latitude?: number;
          longitude?: number;
          service_radius_km?: number;
          share_exact_location?: boolean;
          photo_paths?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      vehicle_private_documents: {
        Row: {
          id: string;
          vehicle_id: string;
          owner_id: string;
          registration_number: string | null;
          document_type: "rc" | "insurance" | "permit" | "other";
          storage_path: string;
          mime_type: string;
          file_size_bytes: number;
          review_status: VehicleDocReviewStatus;
          review_notes: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          owner_id: string;
          registration_number?: string | null;
          document_type?: "rc" | "insurance" | "permit" | "other";
          storage_path: string;
          mime_type: string;
          file_size_bytes: number;
          review_status?: VehicleDocReviewStatus;
          review_notes?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          vehicle_id?: string;
          owner_id?: string;
          registration_number?: string | null;
          document_type?: "rc" | "insurance" | "permit" | "other";
          storage_path?: string;
          mime_type?: string;
          file_size_bytes?: number;
          review_status?: VehicleDocReviewStatus;
          review_notes?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      vehicle_bookings: {
        Row: {
          id: string;
          vehicle_id: string;
          farmer_id: string;
          owner_id: string;
          status: VehicleBookingStatus;
          start_at: string;
          end_at: string;
          rental_pricing_type: RentalRateUnit;
          agreed_rental_amount: number;
          rental_terms_snapshot: string | null;
          notes: string | null;
          accepted_at: string | null;
          accepted_by: string | null;
          rejected_at: string | null;
          rejected_by: string | null;
          rejection_reason: string | null;
          confirmed_at: string | null;
          confirmed_by: string | null;
          started_at: string | null;
          started_by: string | null;
          completed_at: string | null;
          completed_by: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          cancellation_reason: string | null;
          disputed_at: string | null;
          disputed_by: string | null;
          dispute_reason: string | null;
          status_version: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          farmer_id: string;
          owner_id: string;
          status?: VehicleBookingStatus;
          start_at: string;
          end_at: string;
          rental_pricing_type: RentalRateUnit;
          agreed_rental_amount: number;
          rental_terms_snapshot?: string | null;
          notes?: string | null;
          status_version?: number;
        };
        Update: {
          status?: VehicleBookingStatus;
          status_version?: number;
        };
        Relationships: [];
      };
      vehicle_booking_events: {
        Row: {
          id: string;
          booking_id: string;
          actor_id: string | null;
          actor_role: DatabaseUserRole | null;
          event_type: string;
          from_status: VehicleBookingStatus | null;
          to_status: VehicleBookingStatus;
          reason: string | null;
          created_at: string;
        };
        Insert: {
          booking_id: string;
          actor_id?: string | null;
          actor_role?: DatabaseUserRole | null;
          event_type: string;
          from_status?: VehicleBookingStatus | null;
          to_status: VehicleBookingStatus;
          reason?: string | null;
        };
        Update: {
          reason?: string | null;
        };
        Relationships: [];
      };
      admin_audit_logs: {
        Row: {
          id: string;
          admin_id: string;
          action_type: AdminAuditActionType;
          entity_type: AdminAuditEntityType;
          entity_id: string | null;
          target_user_id: string | null;
          decision: string | null;
          reason: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_id: string;
          action_type: AdminAuditActionType;
          entity_type: AdminAuditEntityType;
          entity_id?: string | null;
          target_user_id?: string | null;
          decision?: string | null;
          reason?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      verification_requests: {
        Row: {
          id: string;
          user_id: string;
          requested_role: DatabaseUserRole;
          status: VerificationRequestStatus;
          submission_notes: string | null;
          document_paths: string[];
          admin_notes: string | null;
          decision_reason: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          requested_role: DatabaseUserRole;
          status?: VerificationRequestStatus;
          submission_notes?: string | null;
          document_paths?: string[];
          admin_notes?: string | null;
          decision_reason?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
        };
        Update: {
          status?: VerificationRequestStatus;
          submission_notes?: string | null;
          document_paths?: string[];
          admin_notes?: string | null;
          decision_reason?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
        };
        Relationships: [];
      };
      fraud_alerts: {
        Row: {
          id: string;
          signal_type: FraudSignalType;
          severity: FraudSignalSeverity;
          status: FraudAlertStatus;
          target_user_id: string | null;
          related_entity_type: string | null;
          related_entity_id: string | null;
          fingerprint: string;
          reason: string;
          evidence_summary: Json;
          review_notes: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          signal_type: FraudSignalType;
          severity?: FraudSignalSeverity;
          status?: FraudAlertStatus;
          target_user_id?: string | null;
          related_entity_type?: string | null;
          related_entity_id?: string | null;
          fingerprint: string;
          reason: string;
          evidence_summary?: Json;
        };
        Update: {
          status?: FraudAlertStatus;
          review_notes?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      current_user_is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      get_safe_profile_location: {
        Args: { target_user_id: string };
        Returns: {
          user_id: string;
          state: string | null;
          district: string | null;
          taluk: string | null;
          service_radius_km: number;
          latitude: number | null;
          longitude: number | null;
          is_exact: boolean;
        }[];
      };
      search_nearby_labour: {
        Args: {
          center_lat: number;
          center_lng: number;
          radius_km?: number;
          filter_work_categories?: string[] | null;
          filter_availability?: string | null;
          filter_verified_only?: boolean;
          filter_state?: string | null;
          filter_district?: string | null;
          filter_taluk?: string | null;
          filter_village?: string | null;
          limit_count?: number;
          offset_count?: number;
        };
        Returns: {
          user_id: string;
          full_name: string;
          state: string | null;
          district: string | null;
          taluk: string | null;
          village: string | null;
          service_radius_km: number;
          role_verified: boolean;
          approx_latitude: number;
          approx_longitude: number;
          approx_distance_km: number;
          location_precision: string;
          work_categories: string[];
          skills: string[];
          experience_years: number;
          availability_status: string;
          available_days: string[];
          preferred_work_locations: string[];
          expected_wage_amount: number | null;
          expected_wage_unit: string;
          work_description: string | null;
          total_count: number;
        }[];
      };
      search_nearby_work_posts: {
        Args: {
          center_lat: number;
          center_lng: number;
          radius_km?: number;
          filter_work_categories?: string[] | null;
          filter_wage_type?: WorkWageType | null;
          limit_count?: number;
          offset_count?: number;
        };
        Returns: {
          id: string;
          farmer_id: string;
          farmer_name: string;
          farmer_verified: boolean;
          title: string;
          description: string;
          work_category: string;
          required_workers: number;
          accepted_workers_count: number;
          start_date: string;
          expected_duration_value: number;
          expected_duration_unit: WorkDurationUnit;
          wage_type: WorkWageType;
          wage_amount: number;
          state: string | null;
          district: string | null;
          taluk: string | null;
          village: string | null;
          location_label: string | null;
          approx_latitude: number;
          approx_longitude: number;
          approx_distance_km: number;
          food_provided: boolean;
          accommodation_provided: boolean;
          food_accommodation_notes: string | null;
          status: WorkPostStatus;
          my_application_id: string | null;
          my_application_status: WorkApplicationStatus | null;
          created_at: string;
          total_count: number;
        }[];
      };
      get_work_post_detail: {
        Args: { target_post_id: string };
        Returns: {
          id: string;
          farmer_id: string;
          farmer_name: string;
          farmer_verified: boolean;
          title: string;
          description: string;
          work_category: string;
          required_workers: number;
          accepted_workers_count: number;
          start_date: string;
          expected_duration_value: number;
          expected_duration_unit: WorkDurationUnit;
          wage_type: WorkWageType;
          wage_amount: number;
          state: string | null;
          district: string | null;
          taluk: string | null;
          village: string | null;
          location_label: string | null;
          approx_latitude: number;
          approx_longitude: number;
          exact_latitude: number | null;
          exact_longitude: number | null;
          location_is_exact: boolean;
          image_paths: string[];
          food_provided: boolean;
          accommodation_provided: boolean;
          food_accommodation_notes: string | null;
          status: WorkPostStatus;
          created_at: string;
        }[];
      };
      apply_for_work_post: {
        Args: {
          target_post_id: string;
          applicant_note?: string | null;
          applicant_wage_override?: number | null;
        };
        Returns: Database["public"]["Tables"]["work_applications"]["Row"];
      };
      withdraw_work_application: {
        Args: { target_application_id: string };
        Returns: Database["public"]["Tables"]["work_applications"]["Row"];
      };
      decide_work_application: {
        Args: {
          target_application_id: string;
          next_status: WorkApplicationStatus;
          decision_text?: string | null;
        };
        Returns: Database["public"]["Tables"]["work_applications"]["Row"];
      };
      create_booking_from_application: {
        Args: {
          target_application_id: string;
          booking_notes?: string | null;
          target_work_post_id?: string | null;
          agreed_worker_count?: number;
          booking_terms?: string | null;
        };
        Returns: Database["public"]["Tables"]["work_bookings"]["Row"];
      };
      transition_booking_status: {
        Args: {
          target_booking_id: string;
          booking_action: string;
          action_reason?: string | null;
          expected_status?: BookingStatus | null;
        };
        Returns: Database["public"]["Tables"]["work_bookings"]["Row"];
      };
      get_my_bookings: {
        Args: {
          filter_bucket?: string | null;
        };
        Returns: {
          id: string;
          work_post_id: string;
          application_id: string;
          farmer_id: string;
          labour_id: string;
          status: BookingStatus;
          scheduled_start_date: string;
          agreed_wage_type: WorkWageType;
          agreed_wage_amount: number;
          worker_count: number;
          agreed_duration_value: number | null;
          agreed_duration_unit: WorkDurationUnit | null;
          agreed_terms: string | null;
          notes: string | null;
          farmer_confirmed_at: string | null;
          labour_confirmed_at: string | null;
          confirmed_at: string | null;
          started_at: string | null;
          completed_at: string | null;
          cancelled_at: string | null;
          cancellation_reason: string | null;
          disputed_at: string | null;
          dispute_reason: string | null;
          status_version: number;
          created_at: string;
          updated_at: string;
          post_title: string;
          post_category: string;
          post_state: string | null;
          post_district: string | null;
          post_taluk: string | null;
          post_village: string | null;
          post_location_label: string | null;
          counterpart_id: string;
          counterpart_name: string;
          counterpart_role: DatabaseUserRole;
          counterpart_verified: boolean;
          counterpart_district: string | null;
          counterpart_taluk: string | null;
          counterpart_village: string | null;
          counterpart_phone: string | null;
        }[];
      };
      get_booking_detail: {
        Args: { target_booking_id: string };
        Returns: {
          id: string;
          work_post_id: string;
          application_id: string;
          farmer_id: string;
          labour_id: string;
          status: BookingStatus;
          scheduled_start_date: string;
          agreed_wage_type: WorkWageType;
          agreed_wage_amount: number;
          worker_count: number;
          agreed_duration_value: number | null;
          agreed_duration_unit: WorkDurationUnit | null;
          agreed_terms: string | null;
          notes: string | null;
          farmer_confirmed_at: string | null;
          labour_confirmed_at: string | null;
          confirmed_at: string | null;
          started_at: string | null;
          completed_at: string | null;
          cancelled_at: string | null;
          cancellation_reason: string | null;
          cancelled_by: string | null;
          disputed_at: string | null;
          dispute_reason: string | null;
          disputed_by: string | null;
          status_version: number;
          created_at: string;
          updated_at: string;
          post_title: string;
          post_description: string;
          post_category: string;
          post_state: string | null;
          post_district: string | null;
          post_taluk: string | null;
          post_village: string | null;
          post_location_label: string | null;
          approx_latitude: number;
          approx_longitude: number;
          exact_latitude: number | null;
          exact_longitude: number | null;
          location_is_exact: boolean;
          counterpart_id: string;
          counterpart_name: string;
          counterpart_role: DatabaseUserRole;
          counterpart_verified: boolean;
          counterpart_district: string | null;
          counterpart_taluk: string | null;
          counterpart_village: string | null;
          counterpart_phone: string | null;
          counterpart_skills: string[];
          counterpart_experience_years: number | null;
        }[];
      };
      mark_notification_read: {
        Args: { target_notification_id?: string | null };
        Returns: number;
      };
      is_conversation_participant: {
        Args: { target_conversation_id: string; target_user_id?: string };
        Returns: boolean;
      };
      get_or_create_booking_conversation: {
        Args: { target_booking_id: string };
        Returns: Database["public"]["Tables"]["conversations"]["Row"];
      };
      get_my_conversations: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          booking_type: "work" | "vehicle";
          booking_id: string | null;
          work_post_id: string | null;
          vehicle_booking_id: string | null;
          vehicle_id: string | null;
          booking_status: string;
          scheduled_start_date: string;
          agreed_wage_type: string;
          agreed_wage_amount: number;
          worker_count: number;
          post_title: string;
          post_category: string;
          farmer_id: string;
          labour_id: string | null;
          vehicle_owner_id: string | null;
          counterpart_id: string;
          counterpart_name: string;
          counterpart_role: DatabaseUserRole;
          counterpart_verified: boolean;
          counterpart_district: string | null;
          counterpart_taluk: string | null;
          last_message_at: string | null;
          last_message_preview: string | null;
          last_sender_id: string | null;
          unread_count: number;
          is_read_only: boolean;
          blocked_by_me: boolean;
          blocked_by_counterpart: boolean;
          created_at: string;
        }[];
      };
      get_conversation_detail: {
        Args: { target_conversation_id: string };
        Returns: {
          id: string;
          booking_type: "work" | "vehicle";
          booking_id: string | null;
          work_post_id: string | null;
          vehicle_booking_id: string | null;
          vehicle_id: string | null;
          booking_status: string;
          scheduled_start_date: string;
          agreed_wage_type: string;
          agreed_wage_amount: number;
          worker_count: number;
          agreed_duration_value: number | null;
          agreed_duration_unit: WorkDurationUnit | null;
          post_title: string;
          post_category: string;
          post_district: string | null;
          post_taluk: string | null;
          post_village: string | null;
          farmer_id: string;
          labour_id: string | null;
          vehicle_owner_id: string | null;
          counterpart_id: string;
          counterpart_name: string;
          counterpart_role: DatabaseUserRole;
          counterpart_verified: boolean;
          counterpart_district: string | null;
          counterpart_taluk: string | null;
          my_last_read_at: string | null;
          counterpart_last_read_at: string | null;
          is_read_only: boolean;
          blocked_by_me: boolean;
          blocked_by_counterpart: boolean;
          created_at: string;
        }[];
      };
      get_or_create_vehicle_booking_conversation: {
        Args: { target_vehicle_booking_id: string };
        Returns: Database["public"]["Tables"]["conversations"]["Row"];
      };
      get_conversation_messages: {
        Args: {
          target_conversation_id: string;
          before_ts?: string | null;
          limit_count?: number;
        };
        Returns: {
          id: string;
          conversation_id: string;
          sender_id: string;
          body: string | null;
          has_attachments: boolean;
          client_message_id: string | null;
          delivered_at: string;
          created_at: string;
          attachments: Json;
        }[];
      };
      send_chat_message: {
        Args: {
          target_conversation_id: string;
          message_body?: string | null;
          attachment_items?: Json;
          client_msg_id?: string | null;
        };
        Returns: Database["public"]["Tables"]["chat_messages"]["Row"];
      };
      mark_conversation_read: {
        Args: {
          target_conversation_id: string;
          target_message_id?: string | null;
        };
        Returns: Database["public"]["Tables"]["chat_message_reads"]["Row"];
      };
      block_chat_user: {
        Args: {
          target_conversation_id: string;
          block_reason?: string | null;
        };
        Returns: Database["public"]["Tables"]["user_blocks"]["Row"];
      };
      unblock_chat_user: {
        Args: { target_conversation_id: string };
        Returns: boolean;
      };
      report_chat_content: {
        Args: {
          target_conversation_id: string;
          target_reason: ChatReportReason;
          report_details: string;
          target_message_id?: string | null;
        };
        Returns: {
          id: string;
          reason_code: ChatReportReason;
          status: ChatReportStatus;
          created_at: string;
        }[];
      };
      get_applications_for_work_post: {
        Args: { target_post_id: string };
        Returns: {
          application_id: string;
          work_post_id: string;
          labour_id: string;
          status: WorkApplicationStatus;
          cover_note: string | null;
          expected_wage_override: number | null;
          decision_note: string | null;
          reviewed_at: string | null;
          withdrawn_at: string | null;
          created_at: string;
          applicant_name: string;
          applicant_verified: boolean;
          applicant_district: string | null;
          applicant_taluk: string | null;
          applicant_village: string | null;
          applicant_phone: string | null;
          work_categories: string[];
          skills: string[];
          experience_years: number;
          availability_status: string;
          expected_wage_amount: number | null;
          expected_wage_unit: string;
          work_description: string | null;
          booking_id: string | null;
          booking_status: BookingStatus | null;
          booking_wage_amount: number | null;
        }[];
      };
      get_my_labour_applications: {
        Args: Record<PropertyKey, never>;
        Returns: {
          application_id: string;
          work_post_id: string;
          status: WorkApplicationStatus;
          cover_note: string | null;
          expected_wage_override: number | null;
          decision_note: string | null;
          reviewed_at: string | null;
          withdrawn_at: string | null;
          created_at: string;
          post_title: string;
          post_category: string;
          post_status: WorkPostStatus;
          start_date: string;
          expected_duration_value: number;
          expected_duration_unit: WorkDurationUnit;
          wage_type: WorkWageType;
          wage_amount: number;
          district: string | null;
          taluk: string | null;
          village: string | null;
          farmer_name: string;
          farmer_verified: boolean;
          booking_id: string | null;
          booking_status: BookingStatus | null;
          booking_wage_amount: number | null;
        }[];
      };
      search_nearby_vehicles: {
        Args: {
          center_lat: number;
          center_lng: number;
          radius_km?: number;
          filter_categories?: VehicleCategory[] | null;
          filter_price_unit?: string | null;
          filter_availability?: string | null;
          filter_verified_only?: boolean;
          filter_state?: string | null;
          filter_district?: string | null;
          filter_taluk?: string | null;
          filter_village?: string | null;
          limit_count?: number;
          offset_count?: number;
        };
        Returns: {
          id: string;
          owner_id: string;
          owner_name: string;
          owner_verified: boolean;
          business_name: string | null;
          category: VehicleCategory;
          title: string;
          brand: string;
          model: string;
          description: string;
          manufacturing_year: number;
          capacity_specs: string | null;
          rental_rate_amount: number;
          rental_rate_unit: RentalRateUnit;
          minimum_rental_hours: number;
          includes_operator: boolean;
          includes_fuel: boolean;
          availability_status: VehicleAvailabilityStatus;
          listing_status: VehicleListingStatus;
          registration_verified: boolean;
          state: string | null;
          district: string | null;
          taluk: string | null;
          village: string | null;
          location_label: string | null;
          approx_latitude: number;
          approx_longitude: number;
          approx_distance_km: number;
          photo_paths: string[];
          total_count: number;
        }[];
      };
      get_vehicle_detail: {
        Args: { target_vehicle_id: string };
        Returns: {
          id: string;
          owner_id: string;
          owner_name: string;
          owner_verified: boolean;
          business_name: string | null;
          category: VehicleCategory;
          title: string;
          brand: string;
          model: string;
          description: string;
          manufacturing_year: number;
          capacity_specs: string | null;
          rental_rate_amount: number;
          rental_rate_unit: RentalRateUnit;
          minimum_rental_hours: number;
          includes_operator: boolean;
          includes_fuel: boolean;
          availability_status: VehicleAvailabilityStatus;
          listing_status: VehicleListingStatus;
          registration_verified: boolean;
          state: string | null;
          district: string | null;
          taluk: string | null;
          village: string | null;
          location_label: string | null;
          approx_latitude: number;
          approx_longitude: number;
          exact_latitude: number | null;
          exact_longitude: number | null;
          location_is_exact: boolean;
          service_radius_km: number;
          photo_paths: string[];
          created_at: string;
        }[];
      };
      request_vehicle_booking: {
        Args: {
          target_vehicle_id: string;
          requested_start_at: string;
          requested_end_at: string;
          agreed_amount_override?: number | null;
          booking_notes?: string | null;
        };
        Returns: Database["public"]["Tables"]["vehicle_bookings"]["Row"];
      };
      transition_vehicle_booking_status: {
        Args: {
          target_booking_id: string;
          booking_action: string;
          action_reason?: string | null;
          expected_status?: VehicleBookingStatus | null;
        };
        Returns: Database["public"]["Tables"]["vehicle_bookings"]["Row"];
      };
      get_my_vehicle_bookings: {
        Args: { filter_bucket?: string | null };
        Returns: {
          id: string;
          vehicle_id: string;
          farmer_id: string;
          owner_id: string;
          status: VehicleBookingStatus;
          start_at: string;
          end_at: string;
          rental_pricing_type: RentalRateUnit;
          agreed_rental_amount: number;
          rental_terms_snapshot: string | null;
          notes: string | null;
          accepted_at: string | null;
          rejected_at: string | null;
          rejection_reason: string | null;
          confirmed_at: string | null;
          started_at: string | null;
          completed_at: string | null;
          cancelled_at: string | null;
          cancellation_reason: string | null;
          disputed_at: string | null;
          dispute_reason: string | null;
          status_version: number;
          created_at: string;
          updated_at: string;
          vehicle_title: string;
          vehicle_category: VehicleCategory;
          vehicle_brand: string;
          vehicle_model: string;
          vehicle_district: string | null;
          vehicle_taluk: string | null;
          vehicle_village: string | null;
          counterpart_id: string;
          counterpart_name: string;
          counterpart_role: DatabaseUserRole;
          counterpart_verified: boolean;
          counterpart_district: string | null;
          counterpart_taluk: string | null;
          counterpart_phone: string | null;
        }[];
      };
      get_vehicle_booking_detail: {
        Args: { target_booking_id: string };
        Returns: {
          id: string;
          vehicle_id: string;
          farmer_id: string;
          owner_id: string;
          status: VehicleBookingStatus;
          start_at: string;
          end_at: string;
          rental_pricing_type: RentalRateUnit;
          agreed_rental_amount: number;
          rental_terms_snapshot: string | null;
          notes: string | null;
          accepted_at: string | null;
          rejected_at: string | null;
          rejection_reason: string | null;
          confirmed_at: string | null;
          started_at: string | null;
          completed_at: string | null;
          cancelled_at: string | null;
          cancellation_reason: string | null;
          disputed_at: string | null;
          dispute_reason: string | null;
          status_version: number;
          created_at: string;
          updated_at: string;
          vehicle_title: string;
          vehicle_category: VehicleCategory;
          vehicle_brand: string;
          vehicle_model: string;
          vehicle_manufacturing_year: number;
          vehicle_includes_operator: boolean;
          vehicle_includes_fuel: boolean;
          vehicle_district: string | null;
          vehicle_taluk: string | null;
          vehicle_village: string | null;
          approx_latitude: number;
          approx_longitude: number;
          exact_latitude: number | null;
          exact_longitude: number | null;
          location_is_exact: boolean;
          counterpart_id: string;
          counterpart_name: string;
          counterpart_role: DatabaseUserRole;
          counterpart_verified: boolean;
          counterpart_district: string | null;
          counterpart_taluk: string | null;
          counterpart_village: string | null;
          counterpart_phone: string | null;
        }[];
      };
      get_admin_dashboard_summary: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      admin_list_users: {
        Args: {
          filter_role?: string;
          filter_active?: string;
          search_query?: string | null;
          limit_count?: number;
          offset_count?: number;
        };
        Returns: {
          id: string;
          full_name: string;
          email: string | null;
          phone_masked: string | null;
          role: DatabaseUserRole;
          role_verified: boolean;
          is_active: boolean;
          state: string | null;
          district: string | null;
          taluk: string | null;
          village: string | null;
          suspended_reason: string | null;
          suspended_at: string | null;
          created_at: string;
          open_reports_count: number;
          open_fraud_alerts_count: number;
        }[];
      };
      admin_set_user_suspension: {
        Args: {
          target_user_id: string;
          next_active: boolean;
          reason_text: string;
        };
        Returns: Database["public"]["Tables"]["profiles"]["Row"];
      };
      submit_user_verification_request: {
        Args: {
          submission_notes_text?: string | null;
          doc_paths?: string[];
        };
        Returns: Database["public"]["Tables"]["verification_requests"]["Row"];
      };
      admin_list_verification_requests: {
        Args: {
          filter_status?: string;
          limit_count?: number;
          offset_count?: number;
        };
        Returns: {
          id: string;
          user_id: string;
          full_name: string;
          email: string | null;
          phone_masked: string | null;
          requested_role: DatabaseUserRole;
          current_verified: boolean;
          is_active: boolean;
          state: string | null;
          district: string | null;
          taluk: string | null;
          village: string | null;
          status: VerificationRequestStatus;
          submission_notes: string | null;
          document_paths: string[];
          admin_notes: string | null;
          decision_reason: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        }[];
      };
      admin_review_verification: {
        Args: {
          target_request_id: string;
          next_status: VerificationRequestStatus;
          reason_text?: string | null;
          notes_text?: string | null;
        };
        Returns: Database["public"]["Tables"]["verification_requests"]["Row"];
      };
      admin_list_vehicle_documents: {
        Args: {
          filter_status?: string;
          limit_count?: number;
          offset_count?: number;
        };
        Returns: {
          id: string;
          vehicle_id: string;
          vehicle_title: string;
          vehicle_category: VehicleCategory;
          brand: string;
          model: string;
          manufacturing_year: number;
          registration_verified: boolean;
          listing_status: VehicleListingStatus;
          owner_id: string;
          owner_name: string;
          owner_verified: boolean;
          document_type: "rc" | "insurance" | "permit" | "other";
          registration_number: string | null;
          storage_path: string;
          mime_type: string;
          file_size_bytes: number;
          review_status: VehicleDocReviewStatus;
          review_notes: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
        }[];
      };
      admin_log_vehicle_document_access: {
        Args: { target_doc_id: string };
        Returns: {
          id: string;
          vehicle_id: string;
          owner_id: string;
          document_type: string;
          storage_path: string;
        }[];
      };
      admin_review_vehicle_document: {
        Args: {
          target_doc_id: string;
          next_status: VehicleDocReviewStatus;
          reason_text?: string | null;
        };
        Returns: Database["public"]["Tables"]["vehicle_private_documents"]["Row"];
      };
      admin_list_chat_reports: {
        Args: {
          filter_status?: string;
          limit_count?: number;
          offset_count?: number;
        };
        Returns: {
          id: string;
          reporter_id: string;
          reporter_name: string;
          reported_user_id: string;
          reported_user_name: string;
          reported_user_active: boolean;
          conversation_id: string;
          message_id: string | null;
          reason_code: ChatReportReason;
          details: string;
          evidence_snapshot: Json;
          status: ChatReportStatus;
          moderation_notes: string | null;
          moderation_action: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
        }[];
      };
      admin_moderate_chat_report: {
        Args: {
          target_report_id: string;
          next_status: ChatReportStatus;
          notes_text?: string | null;
          account_action?: string;
        };
        Returns: Database["public"]["Tables"]["chat_reports"]["Row"];
      };
      admin_list_booking_disputes: {
        Args: {
          booking_kind?: string;
          limit_count?: number;
          offset_count?: number;
        };
        Returns: {
          booking_kind_out: "work" | "vehicle";
          booking_id: string;
          title: string;
          farmer_id: string;
          farmer_name: string;
          counterpart_id: string;
          counterpart_name: string;
          counterpart_role: DatabaseUserRole;
          agreed_amount: number;
          rate_unit: string;
          dispute_reason: string | null;
          disputed_at: string | null;
          created_at: string;
        }[];
      };
      admin_resolve_booking_dispute: {
        Args: {
          booking_kind: "work" | "vehicle";
          target_booking_id: string;
          decision_action: "resolve_complete" | "resolve_cancel";
          reason_text: string;
        };
        Returns: Json;
      };
      admin_scan_fraud_alerts: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      admin_list_fraud_alerts: {
        Args: {
          filter_status?: string;
          limit_count?: number;
          offset_count?: number;
        };
        Returns: {
          id: string;
          signal_type: FraudSignalType;
          severity: FraudSignalSeverity;
          status: FraudAlertStatus;
          target_user_id: string | null;
          target_user_name: string | null;
          target_user_role: DatabaseUserRole | null;
          target_user_active: boolean | null;
          related_entity_type: string | null;
          related_entity_id: string | null;
          reason: string;
          evidence_summary: Json;
          review_notes: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
        }[];
      };
      admin_review_fraud_alert: {
        Args: {
          target_alert_id: string;
          next_status: FraudAlertStatus;
          notes_text?: string | null;
        };
        Returns: Database["public"]["Tables"]["fraud_alerts"]["Row"];
      };
      admin_list_audit_logs: {
        Args: {
          filter_action?: string;
          limit_count?: number;
          offset_count?: number;
        };
        Returns: {
          id: string;
          admin_id: string;
          admin_name: string;
          action_type: AdminAuditActionType;
          entity_type: AdminAuditEntityType;
          entity_id: string | null;
          target_user_id: string | null;
          target_user_name: string | null;
          decision: string | null;
          reason: string | null;
          metadata: Json;
          created_at: string;
        }[];
      };
    };
    Enums: {
      user_role: DatabaseUserRole;
      work_post_status: WorkPostStatus;
      work_wage_type: WorkWageType;
      work_application_status: WorkApplicationStatus;
      booking_status: BookingStatus;
      chat_report_reason: ChatReportReason;
      chat_report_status: ChatReportStatus;
      vehicle_category: VehicleCategory;
      vehicle_listing_status: VehicleListingStatus;
      vehicle_booking_status: VehicleBookingStatus;
      verification_request_status: VerificationRequestStatus;
      vehicle_doc_review_status: VehicleDocReviewStatus;
      fraud_signal_severity: FraudSignalSeverity;
      fraud_alert_status: FraudAlertStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
