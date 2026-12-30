import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Fuel,
  IndianRupee,
  Loader2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Wrench,
} from "lucide-react";
import type {
  SupportedLanguage,
  UserRole,
  VehicleBookingRow,
  VehicleDetailRow,
} from "@/types";
import { validateVehicleBookingRequestInput } from "@/lib/vehicles/validation";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import LanguageToggle from "@/components/auth/LanguageToggle";
import AgroMapPreview from "@/components/map/AgroMapPreview";

export interface VehicleDetailClientProps {
  detail: VehicleDetailRow;
  photos: { path: string; signedUrl: string | null }[];
  existingBookings?: VehicleBookingRow[];
  viewerRole: UserRole;
  viewerId: string;
  initialLanguage?: SupportedLanguage;
}

export default function VehicleDetailClient({
  detail,
  photos,
  existingBookings = [],
  viewerRole,
  viewerId,
  initialLanguage = "en",
}: VehicleDetailClientProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [agreedAmountOverride, setAgreedAmountOverride] = useState("");
  const [notes, setNotes] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = useState<VehicleBookingRow | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  const dict = getVehicleDictionary(language);
  const profileDict = getProfileDictionary(language);

  const area = [detail.village, detail.taluk, detail.district, detail.state]
    .filter(Boolean)
    .join(", ");

  const displayLat = detail.exact_latitude ?? detail.approx_latitude;
  const displayLng = detail.exact_longitude ?? detail.approx_longitude;
  const isOwner = detail.owner_id === viewerId;
  const canRequest =
    (viewerRole === "farmer" || viewerRole === "admin") &&
    !isOwner &&
    detail.listing_status === "active" &&
    detail.availability_status !== "unavailable";

  const handleRequestSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const validated = validateVehicleBookingRequestInput({
      vehicleId: detail.id,
      startAt,
      endAt,
      agreedAmountOverride: agreedAmountOverride
        ? Number(agreedAmountOverride)
        : null,
      notes,
    });

    if (!validated.success || !validated.data) {
      const mapped: Record<string, string> = {};
      for (const [k, code] of Object.entries(validated.errors)) {
        mapped[k] = dict.errors[code] ?? code;
      }
      setFieldErrors(mapped);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await fetch("/api/vehicle-bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated.data),
      });
      const json = (await res.json()) as {
        booking?: VehicleBookingRow;
        error?: string;
      };
      if (!res.ok || !json.booking) {
        setServerError(json.error ?? "Unable to submit rental request.");
        return;
      }
      setCreatedBooking(json.booking);
    } catch {
      setServerError("Unable to submit rental request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <a
            href={
              viewerRole === "vehicle_owner"
                ? "/owner/vehicles"
                : "/farmer/vehicles"
            }
          >
            {viewerRole === "vehicle_owner"
              ? dict.detail.backToOwnerList
              : dict.detail.backToDiscovery}
          </a>
        </Button>
        <LanguageToggle language={language} onChange={setLanguage} />
      </div>

      <Card className="shadow-sm">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <CardTitle className="text-2xl">{detail.title}</CardTitle>
              <CardDescription className="flex flex-wrap items-center gap-2 text-xs">
                <span>
                  {dict.detail.ownerLabel}: {detail.owner_name}
                  {detail.business_name ? ` (${detail.business_name})` : ""}
                </span>
                <Badge
                  variant={detail.owner_verified ? "secondary" : "outline"}
                  className="gap-1"
                >
                  {detail.owner_verified ? (
                    <ShieldCheck className="size-3 text-primary" />
                  ) : (
                    <ShieldAlert className="size-3 text-muted-foreground" />
                  )}
                  {detail.owner_verified
                    ? profileDict.common.verified
                    : profileDict.common.unverified}
                </Badge>
              </CardDescription>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Badge variant="default">{dict.categories[detail.category]}</Badge>
              <Badge
                variant={
                  detail.registration_verified ? "secondary" : "outline"
                }
                className="gap-1"
              >
                {detail.registration_verified ? (
                  <ShieldCheck className="size-3 text-primary" />
                ) : (
                  <ShieldAlert className="size-3 text-muted-foreground" />
                )}
                {detail.registration_verified
                  ? dict.detail.regVerified
                  : dict.detail.regUnverified}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 text-sm">
          <p className="whitespace-pre-line leading-relaxed text-foreground">
            {detail.description}
          </p>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-border bg-muted/25 p-3">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <IndianRupee className="size-3.5" />
                {dict.detail.pricingLabel}
              </p>
              <p className="mt-1 font-semibold">
                ₹{detail.rental_rate_amount} /{" "}
                {profileDict.vehicleOwner.rentalUnits[detail.rental_rate_unit]}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/25 p-3">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Wrench className="size-3.5" />
                {dict.detail.yearLabel}
              </p>
              <p className="mt-1 font-semibold">
                {detail.brand} {detail.model} ({detail.manufacturing_year})
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/25 p-3">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar className="size-3.5" />
                {dict.detail.minHoursLabel}
              </p>
              <p className="mt-1 font-semibold">
                {detail.minimum_rental_hours} hrs ·{" "}
                {profileDict.vehicleOwner.availabilityLabels[detail.availability_status]}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/25 p-3 space-y-1">
              <p className="flex items-center gap-1 text-xs">
                <UserCheck className="size-3.5 text-primary" />
                {detail.includes_operator
                  ? dict.discovery.operatorIncluded
                  : "Operator Optional"}
              </p>
              <p className="flex items-center gap-1 text-xs">
                <Fuel className="size-3.5 text-primary" />
                {detail.includes_fuel
                  ? dict.discovery.fuelIncluded
                  : "Fuel Excluded"}
              </p>
            </div>
          </div>

          {detail.capacity_specs ? (
            <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs">
              <span className="font-semibold">{dict.detail.specsLabel}: </span>
              {detail.capacity_specs}
            </div>
          ) : null}

          {photos.some((p) => p.signedUrl) ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {photos
                .filter((p) => p.signedUrl)
                .map((photo) => (
                  <img
                    key={photo.path}
                    src={photo.signedUrl!}
                    alt={detail.title}
                    className="h-40 w-full rounded-lg border border-border object-cover"
                  />
                ))}
            </div>
          ) : null}

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 font-semibold">
                <MapPin className="size-4 text-primary" />
                {area || "Karnataka"} ({detail.service_radius_km} km radius)
              </p>
              <Badge variant={detail.location_is_exact ? "default" : "outline"}>
                {detail.location_is_exact
                  ? dict.detail.exactLocationUnlocked
                  : dict.detail.approximateAreaOnly}
              </Badge>
            </div>

            <AgroMapPreview
              center={[displayLng, displayLat]}
              zoom={detail.location_is_exact ? 13 : 11}
            />
          </div>
        </CardContent>
      </Card>

      {existingBookings.length > 0 ? (
        <Card className="shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              My Bookings on This Vehicle
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {existingBookings.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-muted/20 p-2.5"
              >
                <span>
                  {new Date(b.start_at).toLocaleString()} &rarr;{" "}
                  {new Date(b.end_at).toLocaleString()} · ₹
                  {b.agreed_rental_amount}
                </span>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">
                    {dict.bookingStatuses[b.status]}
                  </Badge>
                  <Button asChild size="sm" variant="outline">
                    <a href={`/vehicle-bookings/${b.id}`}>
                      {dict.bookings.viewDetails}
                    </a>
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {createdBooking ? (
        <Alert variant="success">
          <CalendarCheck className="size-4" />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{dict.detail.requestSent}</span>
            <Button asChild size="sm" variant="outline">
              <a href={`/vehicle-bookings/${createdBooking.id}`}>
                {dict.bookings.viewDetails}
              </a>
            </Button>
          </AlertDescription>
        </Alert>
      ) : canRequest ? (
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>{dict.detail.requestTitle}</CardTitle>
            <CardDescription>{dict.detail.requestSubtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            {serverError ? (
              <Alert variant="destructive" className="mb-4">
                <AlertCircle className="size-4" />
                <AlertDescription>{serverError}</AlertDescription>
              </Alert>
            ) : null}

            <form onSubmit={handleRequestSubmit} noValidate className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="vb-start">{dict.detail.startAtLabel}</Label>
                  <Input
                    id="vb-start"
                    type="datetime-local"
                    value={startAt}
                    onChange={(e) => setStartAt(e.target.value)}
                  />
                  {fieldErrors.startAt ? (
                    <p className="text-xs text-destructive" role="alert">
                      {fieldErrors.startAt}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="vb-end">{dict.detail.endAtLabel}</Label>
                  <Input
                    id="vb-end"
                    type="datetime-local"
                    value={endAt}
                    onChange={(e) => setEndAt(e.target.value)}
                  />
                  {fieldErrors.endAt ? (
                    <p className="text-xs text-destructive" role="alert">
                      {fieldErrors.endAt}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vb-amount">
                  {dict.detail.amountOverrideLabel}
                </Label>
                <Input
                  id="vb-amount"
                  type="number"
                  min={1}
                  step="0.01"
                  value={agreedAmountOverride}
                  placeholder={String(detail.rental_rate_amount)}
                  onChange={(e) => setAgreedAmountOverride(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vb-notes">{dict.detail.notesLabel}</Label>
                <Textarea
                  id="vb-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <Button type="submit" size="lg" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                {dict.detail.submitRequest}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : isOwner ? (
        <Alert>
          <AlertCircle className="size-4" />
          <AlertDescription>{dict.detail.cannotBookOwn}</AlertDescription>
        </Alert>
      ) : (
        <Alert>
          <AlertCircle className="size-4" />
          <AlertDescription>{dict.detail.unavailableNotice}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
