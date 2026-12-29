import { describe, expect, it } from "vitest";
import {
  normalizePhoneNumber,
  validateEmailLoginInput,
  validateEmailRegisterInput,
  validateForgotPasswordInput,
  validatePhoneOtpRequestInput,
  validatePhoneOtpVerifyInput,
  validatePhoneRegisterInput,
  validateProfileUpdateInput,
  validateResetPasswordInput,
} from "@/lib/auth/validation";

describe("Auth form validation", () => {
  it("normalizes Indian 10-digit mobile numbers and E.164 numbers", () => {
    expect(normalizePhoneNumber("9876543210")).toBe("+919876543210");
    expect(normalizePhoneNumber("+91 98765-43210")).toBe("+919876543210");
    expect(normalizePhoneNumber("919876543210")).toBe("+919876543210");
    expect(normalizePhoneNumber("12345")).toBeNull();
  });

  it("accepts valid email registrations for farmer, labour, and vehicle_owner only", () => {
    for (const role of ["farmer", "labour", "vehicle_owner"] as const) {
      const result = validateEmailRegisterInput({
        fullName: "Ramesh Gowda",
        email: "Ramesh@Example.com",
        phone: "9876543210",
        district: "Mandya",
        password: "Password123",
        confirmPassword: "Password123",
        role,
        preferredLanguage: "kn",
      });

      expect(result.success).toBe(true);
      expect(result.data?.email).toBe("ramesh@example.com");
      expect(result.data?.phone).toBe("+919876543210");
      expect(result.data?.role).toBe(role);
      expect(result.data?.preferredLanguage).toBe("kn");
    }
  });

  it("rejects admin or arbitrary client-supplied signup roles", () => {
    const adminAttempt = validateEmailRegisterInput({
      fullName: "Escalation Attempt",
      email: "attacker@example.com",
      password: "Password123",
      confirmPassword: "Password123",
      role: "admin",
      preferredLanguage: "en",
    });

    expect(adminAttempt.success).toBe(false);
    expect(adminAttempt.errors.role).toBe("invalidRole");

    const arbitraryAttempt = validatePhoneRegisterInput({
      fullName: "Escalation Attempt",
      phone: "9876543210",
      role: "superuser",
      preferredLanguage: "en",
    });

    expect(arbitraryAttempt.success).toBe(false);
    expect(arbitraryAttempt.errors.role).toBe("invalidRole");
  });

  it("enforces password strength and confirmation matching", () => {
    const weak = validateResetPasswordInput({
      password: "passwordonly",
      confirmPassword: "passwordonly",
    });
    expect(weak.success).toBe(false);
    expect(weak.errors.password).toBe("passwordWeak");

    const mismatch = validateResetPasswordInput({
      password: "Password123",
      confirmPassword: "Password456",
    });
    expect(mismatch.success).toBe(false);
    expect(mismatch.errors.confirmPassword).toBe("passwordMismatch");
  });

  it("validates login, OTP, forgot password, and profile updates", () => {
    expect(validateEmailLoginInput({ email: "bad", password: "" }).success).toBe(false);
    expect(validatePhoneOtpRequestInput({ phone: "9876543210" }).data?.phone).toBe(
      "+919876543210"
    );
    expect(validatePhoneOtpVerifyInput({ phone: "9876543210", token: "123456" }).success).toBe(
      true
    );
    expect(validatePhoneOtpVerifyInput({ phone: "9876543210", token: "12ab" }).success).toBe(
      false
    );
    expect(validateForgotPasswordInput({ email: "user@agrosetu.in" }).success).toBe(true);
    expect(
      validateProfileUpdateInput({
        fullName: "Suresh Patil",
        preferredLanguage: "kn",
        district: "Belagavi",
      }).success
    ).toBe(true);
  });
});
