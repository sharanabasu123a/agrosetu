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
          event_type?: string;
          title?: string;
          body?: string;
          dedupe_key?: string | null;
          read_at?: string | null;
          created_at?: string;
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
    };
    Enums: {
      user_role: DatabaseUserRole;
      work_post_status: WorkPostStatus;
      work_wage_type: WorkWageType;
      work_application_status: WorkApplicationStatus;
      booking_status: BookingStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
