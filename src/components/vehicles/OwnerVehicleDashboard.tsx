import { useState } from "react";
import {
  AlertCircle,
  CalendarCheck,
  Edit3,
  MapPin,
  PauseCircle,
  PlayCircle,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type {
  SupportedLanguage,
  VehicleAvailabilityStatus,
  VehicleListingStatus,
  VehicleRow,
} from "@/types";
import { VEHICLE_AVAILABILITY_STATUSES } from "@/lib/profile/validation";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { getVehicleDictionary } from "@/lib/i18n/vehicles";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import LanguageToggle from "@/components/auth/LanguageToggle";

export interface OwnerVehicleDashboardProps {
  initialVehicles: VehicleRow[];
  initialLanguage?: SupportedLanguage;
}

export default function OwnerVehicleDashboard({
  initialVehicles,
  initialLanguage = "en",
}: OwnerVehicleDashboardProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [vehicles, setVehicles] = useState<VehicleRow[]>(initialVehicles);
  const [statusFilter, setStatusFilter] = useState<VehicleListingStatus | "all">("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dict = getVehicleDictionary(language);
  const profileDict = getProfileDictionary(language);

  const filtered =
    statusFilter === "all"
      ? vehicles
      : vehicles.filter((v) => v.listing_status === statusFilter);

  const handleQuickPatch = async (
    vehicleId: string,
    patch: {
      listingStatus?: VehicleListingStatus;
      availabilityStatus?: VehicleAvailabilityStatus;
    }
  ) => {
    setBusyId(vehicleId);
    setError(null);
    try {
      const res = await fetch(`/api/vehicles/${vehicleId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quickState: true, ...patch }),
      });
      const json = (await res.json()) as { vehicle?: VehicleRow; error?: string };
      if (!res.ok || !json.vehicle) {
        setError(json.error ?? "Unable to update vehicle listing.");
        return;
      }
      setVehicles((prev) =>
        prev.map((v) => (v.id === vehicleId ? json.vehicle! : v))
      );
    } catch {
      setError("Unable to update vehicle listing.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (vehicleId: string) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(dict.ownerDashboard.confirmDelete)
    ) {
      return;
    }
    setBusyId(vehicleId);
    setError(null);
    try {
      const res = await fetch(`/api/vehicles/${vehicleId}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to delete vehicle.");
        return;
      }
      setVehicles((prev) => prev.filter((v) => v.id !== vehicleId));
    } catch {
      setError("Failed to delete vehicle.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {dict.ownerDashboard.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {dict.ownerDashboard.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LanguageToggle language={language} onChange={setLanguage} />
          <Button asChild variant="outline" size="sm">
            <a href="/owner/vehicle-bookings">
              <CalendarCheck className="size-3.5" />
              {dict.ownerDashboard.manageBookingsBtn}
            </a>
          </Button>
          <Button asChild size="sm">
            <a href="/owner/vehicles/new">
              <Plus className="size-3.5" />
              {dict.ownerDashboard.createButton}
            </a>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={
            statusFilter === "all"
              ? "cursor-pointer rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
              : "cursor-pointer rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
          }
        >
          {dict.filters.all} ({vehicles.length})
        </button>
        {(["active", "draft", "paused", "archived"] as const).map((st) => {
          const count = vehicles.filter((v) => v.listing_status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={
                statusFilter === st
                  ? "cursor-pointer rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                  : "cursor-pointer rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
              }
            >
              {dict.listingStatuses[st]} ({count})
            </button>
          );
        })}
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {filtered.length === 0 ? (
        <Card className="border-dashed text-center">
          <CardHeader>
            <CardTitle>{dict.ownerDashboard.emptyTitle}</CardTitle>
            <CardDescription>{dict.ownerDashboard.emptyBody}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <a href="/owner/vehicles/new">
                <Plus className="size-4" />
                {dict.ownerDashboard.createButton}
              </a>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((veh) => {
            const area = [veh.village, veh.taluk, veh.district]
              .filter(Boolean)
              .join(", ");
            const busy = busyId === veh.id;

            return (
              <Card key={veh.id} className="shadow-xs">
                <CardHeader className="space-y-2 pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-lg">{veh.title}</CardTitle>
                      <CardDescription className="text-xs">
                        {dict.categories[veh.category]} · {veh.brand} {veh.model} (
                        {veh.manufacturing_year})
                      </CardDescription>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <Badge
                        variant={
                          veh.listing_status === "active"
                            ? "default"
                            : veh.listing_status === "paused"
                              ? "outline"
                              : "secondary"
                        }
                      >
                        {dict.listingStatuses[veh.listing_status]}
                      </Badge>
                      <Badge
                        variant={
                          veh.registration_verified ? "secondary" : "outline"
                        }
                        className="gap-1"
                      >
                        {veh.registration_verified ? (
                          <ShieldCheck className="size-3 text-primary" />
                        ) : (
                          <ShieldAlert className="size-3 text-muted-foreground" />
                        )}
                        {veh.registration_verified
                          ? dict.ownerDashboard.verifiedBadge
                          : dict.ownerDashboard.unverifiedBadge}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-foreground">
                      ₹{veh.rental_rate_amount} /{" "}
                      {profileDict.vehicleOwner.rentalUnits[veh.rental_rate_unit]}
                    </span>
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <MapPin className="size-3.5 text-primary" />
                      {area || "Karnataka"} ({veh.service_radius_km} km)
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted-foreground">
                      {dict.form.availabilityLabel}:
                    </span>
                    <select
                      aria-label={`${dict.form.availabilityLabel} ${veh.title}`}
                      value={veh.availability_status}
                      disabled={busy}
                      onChange={(e) =>
                        void handleQuickPatch(veh.id, {
                          availabilityStatus: e.target
                            .value as VehicleAvailabilityStatus,
                        })
                      }
                      className="h-7 rounded border border-input bg-background px-2 text-xs"
                    >
                      {VEHICLE_AVAILABILITY_STATUSES.map((av) => (
                        <option key={av} value={av}>
                          {profileDict.vehicleOwner.availabilityLabels[av]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                    <Button asChild variant="outline" size="sm">
                      <a href={`/owner/vehicles/${veh.id}/edit`}>
                        <Edit3 className="size-3.5" />
                        {dict.ownerDashboard.editBtn}
                      </a>
                    </Button>

                    {veh.listing_status === "active" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          void handleQuickPatch(veh.id, {
                            listingStatus: "paused",
                          })
                        }
                      >
                        <PauseCircle className="size-3.5" />
                        {dict.ownerDashboard.pauseBtn}
                      </Button>
                    ) : veh.listing_status === "draft" ||
                      veh.listing_status === "paused" ? (
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          void handleQuickPatch(veh.id, {
                            listingStatus: "active",
                          })
                        }
                      >
                        <PlayCircle className="size-3.5" />
                        {dict.ownerDashboard.activateBtn}
                      </Button>
                    ) : null}

                    {veh.listing_status === "draft" ||
                    veh.listing_status === "paused" ? (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={busy}
                        onClick={() => void handleDelete(veh.id)}
                      >
                        <Trash2 className="size-3.5" />
                        {dict.ownerDashboard.deleteBtn}
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
