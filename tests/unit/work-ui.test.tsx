import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import WorkPostForm from "@/components/work/WorkPostForm";
import FarmerWorkDashboard from "@/components/work/FarmerWorkDashboard";
import ApplicationManager from "@/components/work/ApplicationManager";
import WorkDiscoveryWorkspace from "@/components/work/WorkDiscoveryWorkspace";
import WorkPostDetailClient from "@/components/work/WorkPostDetailClient";
import LabourApplicationsList from "@/components/work/LabourApplicationsList";
import type {
  FarmerApplicationDetailRow,
  LabourMyApplicationRow,
  WorkPostDetailRow,
  WorkPostRow,
} from "@/types";

function buildWorkPost(overrides: Partial<WorkPostRow> = {}): WorkPostRow {
  return {
    id: "post-1",
    farmer_id: "farmer-1",
    title: "Sugarcane Harvesting 6 Acres",
    description: "Need experienced workers for sugarcane harvesting.",
    work_category: "harvesting",
    required_workers: 2,
    accepted_workers_count: 1,
    start_date: "2027-02-10",
    expected_duration_value: 4,
    expected_duration_unit: "days",
    wage_type: "daily",
    wage_amount: 750,
    state: "Karnataka",
    district: "Mandya",
    taluk: "Maddur",
    village: "Koppa",
    location_label: "Koppa East",
    latitude: 12.7124,
    longitude: 76.9821,
    share_exact_location: false,
    image_paths: [],
    food_provided: true,
    accommodation_provided: false,
    food_accommodation_notes: "Lunch provided",
    status: "published",
    published_at: "2026-12-29T00:00:00Z",
    closed_at: null,
    created_at: "2026-12-29T00:00:00Z",
    updated_at: "2026-12-29T00:00:00Z",
    ...overrides,
  };
}

describe("Phase 4 Work Posting & Labour Application UI", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates WorkPostForm and switches cleanly to Kannada", () => {
    render(
      <WorkPostForm
        mode="create"
        supabaseConfigured={true}
        defaultRegion={{ latitude: 12.5218, longitude: 76.8951 }}
      />
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Publish Work Post/i })
    );
    expect(
      screen.getByText(/Work title must be between 4 and 140 characters/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));
    expect(screen.getByText("ಕೃಷಿ ಕೆಲಸದ ಪೋಸ್ಟ್ ರಚಿಸಿ")).toBeInTheDocument();
  });

  it("filters and manages posts in FarmerWorkDashboard", () => {
    const posts = [
      buildWorkPost({ id: "p-1", title: "Published Harvest", status: "published" }),
      buildWorkPost({ id: "p-2", title: "Draft Weeding", status: "draft", accepted_workers_count: 0 }),
    ];

    render(<FarmerWorkDashboard initialPosts={posts} />);

    expect(screen.getByText("Published Harvest")).toBeInTheDocument();
    expect(screen.getByText("Draft Weeding")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Draft \(1\)/i }));
    expect(screen.queryByText("Published Harvest")).not.toBeInTheDocument();
    expect(screen.getByText("Draft Weeding")).toBeInTheDocument();
  });

  it("enforces worker capacity limit and booking controls in ApplicationManager", async () => {
    const fullPost = buildWorkPost({
      required_workers: 1,
      accepted_workers_count: 1,
      status: "filled",
    });

    const apps: FarmerApplicationDetailRow[] = [
      {
        application_id: "app-1",
        work_post_id: "post-1",
        labour_id: "labour-1",
        status: "accepted",
        cover_note: "Ready to work",
        expected_wage_override: null,
        decision_note: null,
        reviewed_at: "2026-12-29T00:00:00Z",
        withdrawn_at: null,
        created_at: "2026-12-29T00:00:00Z",
        applicant_name: "Mahesh Kumar",
        applicant_verified: true,
        applicant_district: "Mandya",
        applicant_taluk: "Maddur",
        applicant_village: "Koppa",
        applicant_phone: "+919876543210",
        work_categories: ["harvesting"],
        skills: ["Sugarcane"],
        experience_years: 7,
        availability_status: "available",
        expected_wage_amount: 700,
        expected_wage_unit: "per_day",
        work_description: "Experienced",
        booking_id: null,
        booking_status: null,
        booking_wage_amount: null,
      },
      {
        application_id: "app-2",
        work_post_id: "post-1",
        labour_id: "labour-2",
        status: "pending",
        cover_note: "Available too",
        expected_wage_override: null,
        decision_note: null,
        reviewed_at: null,
        withdrawn_at: null,
        created_at: "2026-12-29T00:00:00Z",
        applicant_name: "Raju Gowda",
        applicant_verified: false,
        applicant_district: "Mandya",
        applicant_taluk: "Maddur",
        applicant_village: "Besagarahalli",
        applicant_phone: null,
        work_categories: ["harvesting"],
        skills: [],
        experience_years: 3,
        availability_status: "available",
        expected_wage_amount: 650,
        expected_wage_unit: "per_day",
        work_description: null,
        booking_id: null,
        booking_status: null,
        booking_wage_amount: null,
      },
    ];

    render(
      <ApplicationManager initialPost={fullPost} initialApplications={apps} />
    );

    expect(screen.getByText(/Capacity filled/i)).toBeInTheDocument();
    expect(screen.getByText("+919876543210")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Accept$/i })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /Create Booking/i })
    ).toBeEnabled();
  });

  it("renders Labour WorkDiscoveryWorkspace with wage type & distance filters", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          results: [
            {
              id: "post-1",
              farmerId: "farmer-1",
              farmerName: "Basavaraj Patil",
              farmerVerified: false,
              title: "Paddy Transplanting 5 Acres",
              description: "Need 4 workers",
              workCategory: "transplanting",
              requiredWorkers: 4,
              acceptedWorkersCount: 1,
              startDate: "2027-02-01",
              expectedDurationValue: 3,
              expectedDurationUnit: "days",
              wageType: "daily",
              wageAmount: 650,
              state: "Karnataka",
              district: "Mandya",
              taluk: "Mandya",
              village: "Shivalli",
              locationLabel: null,
              approxLatitude: 12.585,
              approxLongitude: 76.865,
              approxDistanceKm: 7.5,
              foodProvided: true,
              accommodationProvided: false,
              foodAccommodationNotes: null,
              status: "published",
              myApplicationId: null,
              myApplicationStatus: null,
              createdAt: "2026-12-29T00:00:00Z",
            },
          ],
          totalCount: 1,
          page: 1,
          pageSize: 12,
          totalPages: 1,
        }),
        { status: 200 }
      )
    );

    render(
      <WorkDiscoveryWorkspace
        supabaseConfigured={true}
        labourLocation={{
          latitude: 12.5218,
          longitude: 76.8951,
          label: "Mandya Town, Mandya, Karnataka",
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Paddy Transplanting 5 Acres")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Wage Type/i), {
      target: { value: "hourly" },
    });

    await waitFor(() => {
      const latestUrl = String(
        fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0] ?? ""
      );
      expect(latestUrl).toContain("wageType=hourly");
    });
  });

  it("submits application on WorkPostDetailClient and withdraws in LabourApplicationsList", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            ok: true,
            application: {
              id: "app-10",
              work_post_id: "post-1",
              labour_id: "labour-1",
              status: "pending",
              cover_note: "Experienced",
              expected_wage_override: null,
              decision_note: null,
              reviewed_by: null,
              reviewed_at: null,
              withdrawn_at: null,
              created_at: "2026-12-29T00:00:00Z",
              updated_at: "2026-12-29T00:00:00Z",
            },
          }),
          { status: 201 }
        )
    );

    const detail: WorkPostDetailRow = {
      id: "post-1",
      farmer_id: "farmer-1",
      farmer_name: "Anitha",
      farmer_verified: false,
      title: "Paddy Weeding",
      description: "Weeding 3 acres",
      work_category: "weeding",
      required_workers: 3,
      accepted_workers_count: 0,
      start_date: "2027-02-01",
      expected_duration_value: 2,
      expected_duration_unit: "days",
      wage_type: "daily",
      wage_amount: 600,
      state: "Karnataka",
      district: "Mandya",
      taluk: "Mandya",
      village: "Shivalli",
      location_label: null,
      approx_latitude: 12.585,
      approx_longitude: 76.865,
      exact_latitude: null,
      exact_longitude: null,
      location_is_exact: false,
      image_paths: [],
      food_provided: true,
      accommodation_provided: false,
      food_accommodation_notes: null,
      status: "published",
      created_at: "2026-12-29T00:00:00Z",
    };

    render(
      <WorkPostDetailClient
        detail={detail}
        images={[]}
        initialApplication={null}
        initialBooking={null}
        viewerRole="labour"
        viewerId="labour-1"
      />
    );

    expect(
      screen.getByText(/Approximate public area shown/i)
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /Submit Application/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Application submitted successfully/i)
      ).toBeInTheDocument();
    });

    const myApps: LabourMyApplicationRow[] = [
      {
        application_id: "app-10",
        work_post_id: "post-1",
        status: "pending",
        cover_note: "Experienced",
        expected_wage_override: null,
        decision_note: null,
        reviewed_at: null,
        withdrawn_at: null,
        created_at: "2026-12-29T00:00:00Z",
        post_title: "Paddy Weeding",
        post_category: "weeding",
        post_status: "published",
        start_date: "2027-02-01",
        expected_duration_value: 2,
        expected_duration_unit: "days",
        wage_type: "daily",
        wage_amount: 600,
        district: "Mandya",
        taluk: "Mandya",
        village: "Shivalli",
        farmer_name: "Anitha",
        farmer_verified: false,
        booking_id: null,
        booking_status: null,
        booking_wage_amount: null,
      },
    ];

    render(<LabourApplicationsList initialApplications={myApps} />);
    fireEvent.click(screen.getByRole("button", { name: /^Withdraw$/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Application withdrawn/i)
      ).toBeInTheDocument();
    });
  });
});
