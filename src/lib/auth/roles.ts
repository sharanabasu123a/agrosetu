import type { SignupRole, UserRole } from "@/types";

export const SIGNUP_ROLES: readonly SignupRole[] = [
  "farmer",
  "labour",
  "vehicle_owner",
] as const;

export const ALL_USER_ROLES: readonly UserRole[] = [
  "farmer",
  "labour",
  "vehicle_owner",
  "admin",
] as const;

export const ROLE_HOME_PATHS: Record<UserRole, string> = {
  farmer: "/dashboard/farmer",
  labour: "/dashboard/labour",
  vehicle_owner: "/dashboard/vehicle-owner",
  admin: "/dashboard",
};

export function isSignupRole(value: unknown): value is SignupRole {
  return typeof value === "string" && (SIGNUP_ROLES as readonly string[]).includes(value);
}

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (ALL_USER_ROLES as readonly string[]).includes(value);
}

export function getRoleHomePath(role: UserRole): string {
  return ROLE_HOME_PATHS[role] ?? "/dashboard";
}
