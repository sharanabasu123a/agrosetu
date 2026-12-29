import type { SignupRole, SupportedLanguage } from "@/types";
import { isSignupRole } from "./roles";

export interface ValidationErrors {
  [field: string]: string;
}

export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  errors: ValidationErrors;
}

export interface EmailRegisterInput {
  fullName: string;
  email: string;
  phone?: string;
  district?: string;
  password: string;
  confirmPassword: string;
  role: SignupRole;
  preferredLanguage: SupportedLanguage;
}

export interface PhoneRegisterInput {
  fullName: string;
  phone: string;
  district?: string;
  role: SignupRole;
  preferredLanguage: SupportedLanguage;
}

export interface EmailLoginInput {
  email: string;
  password: string;
}

export interface PhoneOtpRequestInput {
  phone: string;
}

export interface PhoneOtpVerifyInput {
  phone: string;
  token: string;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface ResetPasswordInput {
  password: string;
  confirmPassword: string;
}

export interface ProfileUpdateInput {
  fullName: string;
  phone?: string;
  preferredLanguage: SupportedLanguage;
  state?: string;
  district?: string;
  taluk?: string;
  village?: string;
  latitude: number | null;
  longitude: number | null;
  locationLabel?: string;
  shareExactLocation: boolean;
  serviceRadiusKm: number;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const E164_PHONE_REGEX = /^\+[1-9][0-9]{7,14}$/;
const INDIA_10_DIGIT_REGEX = /^[6-9][0-9]{9}$/;
const OTP_REGEX = /^[0-9]{6}$/;

/**
 * Normalizes Indian 10-digit mobile numbers to +91XXXXXXXXXX or validates explicit E.164 input.
 */
export function normalizePhoneNumber(rawPhone: string): string | null {
  const cleaned = rawPhone.replace(/[\s\-()]/g, "").trim();
  if (!cleaned) {
    return null;
  }
  if (E164_PHONE_REGEX.test(cleaned)) {
    return cleaned;
  }
  if (INDIA_10_DIGIT_REGEX.test(cleaned)) {
    return `+91${cleaned}`;
  }
  if (/^91[6-9][0-9]{9}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  return null;
}

export function normalizeLanguage(lang: unknown): SupportedLanguage {
  return lang === "kn" ? "kn" : "en";
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return "passwordTooShort";
  }
  if (password.length > 72) {
    return "passwordTooLong";
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "passwordWeak";
  }
  return null;
}

export function validateEmailRegisterInput(
  raw: Record<string, unknown>
): ValidationResult<EmailRegisterInput> {
  const errors: ValidationErrors = {};
  const fullName = typeof raw.fullName === "string" ? raw.fullName.trim() : "";
  const email = typeof raw.email === "string" ? raw.email.trim().toLowerCase() : "";
  const rawPhone = typeof raw.phone === "string" ? raw.phone.trim() : "";
  const district = typeof raw.district === "string" ? raw.district.trim() : "";
  const password = typeof raw.password === "string" ? raw.password : "";
  const confirmPassword = typeof raw.confirmPassword === "string" ? raw.confirmPassword : "";
  const role = raw.role;
  const preferredLanguage = normalizeLanguage(raw.preferredLanguage);

  if (fullName.length < 2 || fullName.length > 120) {
    errors.fullName = "invalidFullName";
  }
  if (!EMAIL_REGEX.test(email)) {
    errors.email = "invalidEmail";
  }

  let normalizedPhone: string | undefined;
  if (rawPhone) {
    const parsed = normalizePhoneNumber(rawPhone);
    if (!parsed) {
      errors.phone = "invalidPhone";
    } else {
      normalizedPhone = parsed;
    }
  }

  if (district.length > 80) {
    errors.district = "invalidDistrict";
  }

  if (!isSignupRole(role)) {
    errors.role = "invalidRole";
  }

  const passwordErr = validatePasswordStrength(password);
  if (passwordErr) {
    errors.password = passwordErr;
  }

  if (password !== confirmPassword) {
    errors.confirmPassword = "passwordMismatch";
  }

  if (Object.keys(errors).length > 0 || !isSignupRole(role)) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      fullName,
      email,
      phone: normalizedPhone,
      district: district || undefined,
      password,
      confirmPassword,
      role,
      preferredLanguage,
    },
  };
}

export function validatePhoneRegisterInput(
  raw: Record<string, unknown>
): ValidationResult<PhoneRegisterInput> {
  const errors: ValidationErrors = {};
  const fullName = typeof raw.fullName === "string" ? raw.fullName.trim() : "";
  const rawPhone = typeof raw.phone === "string" ? raw.phone.trim() : "";
  const district = typeof raw.district === "string" ? raw.district.trim() : "";
  const role = raw.role;
  const preferredLanguage = normalizeLanguage(raw.preferredLanguage);

  if (fullName.length < 2 || fullName.length > 120) {
    errors.fullName = "invalidFullName";
  }

  const normalizedPhone = normalizePhoneNumber(rawPhone);
  if (!normalizedPhone) {
    errors.phone = "invalidPhone";
  }

  if (district.length > 80) {
    errors.district = "invalidDistrict";
  }

  if (!isSignupRole(role)) {
    errors.role = "invalidRole";
  }

  if (Object.keys(errors).length > 0 || !normalizedPhone || !isSignupRole(role)) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      fullName,
      phone: normalizedPhone,
      district: district || undefined,
      role,
      preferredLanguage,
    },
  };
}

export function validateEmailLoginInput(
  raw: Record<string, unknown>
): ValidationResult<EmailLoginInput> {
  const errors: ValidationErrors = {};
  const email = typeof raw.email === "string" ? raw.email.trim().toLowerCase() : "";
  const password = typeof raw.password === "string" ? raw.password : "";

  if (!EMAIL_REGEX.test(email)) {
    errors.email = "invalidEmail";
  }
  if (!password) {
    errors.password = "passwordRequired";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: { email, password },
  };
}

export function validatePhoneOtpRequestInput(
  raw: Record<string, unknown>
): ValidationResult<PhoneOtpRequestInput> {
  const rawPhone = typeof raw.phone === "string" ? raw.phone.trim() : "";
  const normalizedPhone = normalizePhoneNumber(rawPhone);

  if (!normalizedPhone) {
    return { success: false, errors: { phone: "invalidPhone" } };
  }

  return {
    success: true,
    errors: {},
    data: { phone: normalizedPhone },
  };
}

export function validatePhoneOtpVerifyInput(
  raw: Record<string, unknown>
): ValidationResult<PhoneOtpVerifyInput> {
  const errors: ValidationErrors = {};
  const rawPhone = typeof raw.phone === "string" ? raw.phone.trim() : "";
  const token = typeof raw.token === "string" ? raw.token.trim() : "";
  const normalizedPhone = normalizePhoneNumber(rawPhone);

  if (!normalizedPhone) {
    errors.phone = "invalidPhone";
  }
  if (!OTP_REGEX.test(token)) {
    errors.token = "invalidOtp";
  }

  if (Object.keys(errors).length > 0 || !normalizedPhone) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: { phone: normalizedPhone, token },
  };
}

export function validateForgotPasswordInput(
  raw: Record<string, unknown>
): ValidationResult<ForgotPasswordInput> {
  const email = typeof raw.email === "string" ? raw.email.trim().toLowerCase() : "";
  if (!EMAIL_REGEX.test(email)) {
    return { success: false, errors: { email: "invalidEmail" } };
  }
  return { success: true, errors: {}, data: { email } };
}

export function validateResetPasswordInput(
  raw: Record<string, unknown>
): ValidationResult<ResetPasswordInput> {
  const errors: ValidationErrors = {};
  const password = typeof raw.password === "string" ? raw.password : "";
  const confirmPassword = typeof raw.confirmPassword === "string" ? raw.confirmPassword : "";

  const passwordErr = validatePasswordStrength(password);
  if (passwordErr) {
    errors.password = passwordErr;
  }
  if (password !== confirmPassword) {
    errors.confirmPassword = "passwordMismatch";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: { password, confirmPassword },
  };
}

export function validateProfileUpdateInput(
  raw: Record<string, unknown>
): ValidationResult<ProfileUpdateInput> {
  const errors: ValidationErrors = {};
  const fullName = typeof raw.fullName === "string" ? raw.fullName.trim() : "";
  const rawPhone = typeof raw.phone === "string" ? raw.phone.trim() : "";
  const state = typeof raw.state === "string" ? raw.state.trim() : "";
  const district = typeof raw.district === "string" ? raw.district.trim() : "";
  const taluk = typeof raw.taluk === "string" ? raw.taluk.trim() : "";
  const village = typeof raw.village === "string" ? raw.village.trim() : "";
  const locationLabel =
    typeof raw.locationLabel === "string" ? raw.locationLabel.trim() : "";
  const preferredLanguage = normalizeLanguage(raw.preferredLanguage);
  const shareExactLocation = Boolean(raw.shareExactLocation);

  if (fullName.length < 2 || fullName.length > 120) {
    errors.fullName = "invalidFullName";
  }

  let normalizedPhone: string | undefined;
  if (rawPhone) {
    const parsedPhone = normalizePhoneNumber(rawPhone);
    if (!parsedPhone) {
      errors.phone = "invalidPhone";
    } else {
      normalizedPhone = parsedPhone;
    }
  }

  if (state.length > 80) errors.state = "invalidState";
  if (district.length > 80) errors.district = "invalidDistrict";
  if (taluk.length > 80) errors.taluk = "invalidTaluk";
  if (village.length > 120) errors.village = "invalidVillage";
  if (locationLabel.length > 160) errors.locationLabel = "invalidLocationLabel";

  const hasLat = raw.latitude !== undefined && raw.latitude !== null && raw.latitude !== "";
  const hasLng = raw.longitude !== undefined && raw.longitude !== null && raw.longitude !== "";
  let latitude: number | null = null;
  let longitude: number | null = null;

  if (hasLat !== hasLng) {
    errors.location = "incompleteCoordinates";
  } else if (hasLat && hasLng) {
    const latNum = Number(raw.latitude);
    const lngNum = Number(raw.longitude);
    if (
      !Number.isFinite(latNum) ||
      !Number.isFinite(lngNum) ||
      latNum < -90 ||
      latNum > 90 ||
      lngNum < -180 ||
      lngNum > 180
    ) {
      errors.location = "invalidCoordinates";
    } else {
      latitude = Number(latNum.toFixed(6));
      longitude = Number(lngNum.toFixed(6));
    }
  }

  let serviceRadiusKm = 15;
  if (
    raw.serviceRadiusKm !== undefined &&
    raw.serviceRadiusKm !== null &&
    raw.serviceRadiusKm !== ""
  ) {
    const radiusNum = Number(raw.serviceRadiusKm);
    if (!Number.isFinite(radiusNum) || radiusNum < 1 || radiusNum > 250) {
      errors.serviceRadiusKm = "invalidServiceRadius";
    } else {
      serviceRadiusKm = Math.round(radiusNum);
    }
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      fullName,
      phone: normalizedPhone,
      preferredLanguage,
      state: state || undefined,
      district: district || undefined,
      taluk: taluk || undefined,
      village: village || undefined,
      latitude,
      longitude,
      locationLabel: locationLabel || undefined,
      shareExactLocation,
      serviceRadiusKm,
    },
  };
}
