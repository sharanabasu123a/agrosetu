import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ProfileManager from "@/components/profile/ProfileManager";
import type { UserProfile } from "@/types";

function buildProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "00000000-0000-0000-0000-000000000010",
    role: "farmer",
    full_name: "Anitha Gowda",
    email: "anitha@example.com",
    phone: "+919876543210",
    preferred_language: "en",
    state: "Karnataka",
    district: "Mandya",
    taluk: "Srirangapatna",
    village: "Kirangoor",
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
    ...overrides,
  };
}

describe("Phase 2 ProfileManager UI", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("displays honest verification status without fake badges and shows location privacy default", () => {
    render(
      <ProfileManager
        initialProfile={buildProfile({ role: "farmer", role_verified: false })}
        initialRoleProfile={null}
        initialAvatarSignedUrl={null}
      />
    );

    expect(screen.getByText("Pending Verification")).toBeInTheDocument();
    expect(screen.queryByText("Verified Account")).not.toBeInTheDocument();
    expect(screen.getByText(/Private by default/i)).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("renders role-specific Farmer form and switches cleanly to Kannada", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    );

    render(
      <ProfileManager
        initialProfile={buildProfile({ role: "farmer" })}
        initialRoleProfile={null}
        initialAvatarSignedUrl={null}
      />
    );

    fireEvent.click(screen.getByRole("tab", { name: /role details/i }));
    expect(screen.getByText("Farmer Profile")).toBeInTheDocument();
    expect(screen.getByLabelText(/crops grown/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));
    expect(screen.getByText("ರೈತ ಪ್ರೊಫೈಲ್")).toBeInTheDocument();
    expect(screen.getByText("ಪ್ರೊಫೈಲ್ ಪೂರ್ಣತೆ")).toBeInTheDocument();
  });

  it("enforces Labour role work category selection and displays verification status", () => {
    render(
      <ProfileManager
        initialProfile={buildProfile({ role: "labour", role_verified: true })}
        initialRoleProfile={null}
        initialAvatarSignedUrl={null}
      />
    );

    expect(screen.getByText("Verified Account")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: /role details/i }));
    expect(screen.getByText("Labour Profile")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /save labour profile/i }));
    expect(
      screen.getByText(/select at least one agricultural work category/i)
    ).toBeInTheDocument();
  });

  it("renders Vehicle Owner fleet builder and submits structured vehicle details", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    );

    render(
      <ProfileManager
        initialProfile={buildProfile({ role: "vehicle_owner" })}
        initialRoleProfile={null}
        initialAvatarSignedUrl={null}
      />
    );

    fireEvent.click(screen.getByRole("tab", { name: /role details/i }));
    expect(screen.getByText("Vehicle Owner Profile")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Tractor" }));
    fireEvent.click(screen.getByRole("button", { name: /add vehicle/i }));
    fireEvent.change(screen.getByLabelText(/vehicle model \/ name/i), {
      target: { value: "Swaraj 744 FE" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /save vehicle owner profile/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText(/role-specific profile saved successfully/i)
      ).toBeInTheDocument();
    });

    const sentPayload = JSON.parse(
      String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}")
    );
    expect(sentPayload.vehicleCategories).toEqual(["tractor"]);
    expect(sentPayload.vehicleDetails[0]?.name).toBe("Swaraj 744 FE");
  });
});
