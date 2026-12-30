import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import RegisterForm from "@/components/auth/RegisterForm";
import LoginForm from "@/components/auth/LoginForm";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import ProfileSettingsForm from "@/components/auth/ProfileSettingsForm";
import type { UserProfile } from "@/types";

describe("Authentication UI components", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders all three Agro Setu roles and switches to Kannada in RegisterForm", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    );

    render(<RegisterForm initialLanguage="en" supabaseConfigured={true} />);

    expect(screen.getByRole("radio", { name: /farmer/i })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    expect(screen.getByRole("radio", { name: /labour/i })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /vehicle owner/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: /vehicle owner/i }));
    expect(screen.getByRole("radio", { name: /vehicle owner/i })).toHaveAttribute(
      "aria-checked",
      "true"
    );

    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));
    expect(screen.getByText("ಅಗ್ರೋ ಸೇತು ಖಾತೆಯನ್ನು ರಚಿಸಿ")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "ರೈತ" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "ಕಾರ್ಮಿಕ" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "ವಾಹನ ಮಾಲೀಕ" })).toBeInTheDocument();
  });

  it("shows validation errors on empty registration submit and disables form when unconfigured", () => {
    const { rerender } = render(
      <RegisterForm initialLanguage="en" supabaseConfigured={true} />
    );

    fireEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(screen.getByText(/enter a valid full name/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument();

    rerender(<RegisterForm initialLanguage="en" supabaseConfigured={false} />);
    expect(screen.getByText(/Supabase Credentials Required/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /create account/i })).toBeDisabled();
  });

  it("handles LoginForm tabs, validation, and email submission", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "Invalid login credentials" }), {
        status: 401,
      })
    );

    render(<LoginForm initialLanguage="en" supabaseConfigured={true} />);

    // Switch to Phone OTP tab and back
    fireEvent.click(screen.getByRole("tab", { name: /phone otp/i }));
    expect(screen.getByLabelText(/mobile number/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /email & password/i }));
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "farmer@agrosetu.in" },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: "Password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText(/Invalid login credentials/i)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/login",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("submits ForgotPasswordForm and displays neutral confirmation", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    );

    render(<ForgotPasswordForm initialLanguage="en" supabaseConfigured={true} />);

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "farmer@agrosetu.in" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send reset link/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/if an account exists for that email, a password reset link/i)
      ).toBeInTheDocument();
    });
  });

  it("updates only safe profile fields and never transmits role in ProfileSettingsForm", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    );

    const profile: UserProfile = {
      id: "00000000-0000-0000-0000-000000000001",
      role: "labour",
      full_name: "Mahesh Kumar",
      email: "mahesh@example.com",
      phone: "+919876543210",
      preferred_language: "en",
      state: "Karnataka",
      district: "Mandya",
      taluk: "Maddur",
      village: "Besagarahalli",
      avatar_url: null,
      latitude: null,
      longitude: null,
      location_label: null,
      share_exact_location: false,
      service_radius_km: 15,
      role_verified: false,
      is_active: true,
      suspended_reason: null,
      suspended_at: null,
      suspended_by: null,
      created_at: "2026-12-29T00:00:00Z",
      updated_at: "2026-12-29T00:00:00Z",
    };

    render(<ProfileSettingsForm profile={profile} initialLanguage="en" />);

    expect(screen.getByText("Labour")).toBeInTheDocument();
    expect(
      screen.getByText(/cannot be self-changed/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /save profile/i }));

    await waitFor(() => {
      expect(screen.getByText(/profile changes have been saved/i)).toBeInTheDocument();
    });

    const sentBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}"));
    expect(sentBody).not.toHaveProperty("role");
    expect(sentBody).not.toHaveProperty("role_verified");
    expect(sentBody).not.toHaveProperty("is_active");
  });
});
