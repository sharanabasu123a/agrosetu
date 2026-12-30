import { useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  FileText,
  History,
  IndianRupee,
  Loader2,
  MapPin,
  Phone,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import type {
  SupportedLanguage,
  UserRole,
  VehicleBookingDetailRow,
  VehicleBookingEventRow,
} from "@/types";
import {
  getPermittedVehicleBookingActions,
  validateVehicleBookingActionInput,
  type VehicleBookingAction,
} from "@/lib/vehicles/validation";
import { getSupabaseBrowserClient } from "@/lib/supabase";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import LanguageToggle from "@/components/auth/LanguageToggle";
import AgroMapPreview from "@/components/map/AgroMapPreview";
import OpenBookingChatButton from "@/components/chat/OpenBookingChatButton";

export interface VehicleBookingDetailClientProps {
  initialDetail: VehicleBookingDetailRow;
  initialEvents: VehicleBookingEventRow[];
  viewerRole: UserRole;
  viewerId: string;
  initialLanguage?: SupportedLanguage;
  supabaseConfigured?: boolean;
}

export default function VehicleBookingDetailClient({
  initialDetail,
  initialEvents,
  viewerRole,
  viewerId,
  initialLanguage = "en",
  supabaseConfigured = false,
}: VehicleBookingDetailClientProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [detail, setDetail] = useState<VehicleBookingDetailRow>(initialDetail);
  const [events, setEvents] = useState<VehicleBookingEventRow[]>(initialEvents);
  const [dialogAction, setDialogAction] =
    useState<VehicleBookingAction | null>(null);
  const [reasonText, setReasonText] = useState("");
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dict = getVehicleDictionary(language);
  const profileDict = getProfileDictionary(language);

  const refreshDetail = async () => {
    const res = await fetch(`/api/vehicle-bookings/${detail.id}`);
    if (!res.ok) return;
    const json = (await res.json()) as {
      detail?: VehicleBookingDetailRow;
      events?: VehicleBookingEventRow[];
    };
    if (json.detail) setDetail(json.detail);
    if (json.events) setEvents(json.events);
  };

  useEffect(() => {
    if (!supabaseConfigured) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase || typeof supabase.channel !== "function") return;

    const channel = supabase
      .channel(`vehicle-booking-detail-${detail.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "vehicle_bookings",
          filter: `id=eq.${detail.id}`,
        },
        () => {
          void refreshDetail();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabaseConfigured, detail.id, viewerId]);

  const handleConfirmAction = async () => {
    if (!dialogAction) return;
    const check = validateVehicleBookingActionInput({
      action: dialogAction,
      reason: reasonText.trim() || undefined,
      expectedStatus: detail.status,
    });
    if (!check.success || !check.data) {
      const code = Object.values(check.errors)[0];
      setDialogError((code && dict.errors[code]) || "Invalid input.");
      return;
    }

    setBusy(true);
    setDialogError(null);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/vehicle-bookings/${detail.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(check.data),
      });
      const json = (await res.json()) as {
        booking?: { status: VehicleBookingDetailRow["status"] };
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Unable to update vehicle booking.");
        setDialogAction(null);
        await refreshDetail();
        return;
      }
      if (json.booking?.status) {
        setNotice(dict.bookingStatuses[json.booking.status]);
      }
      setDialogAction(null);
      await refreshDetail();
    } finally {
      setBusy(false);
    }
  };

  const actions = getPermittedVehicleBookingActions({
    role: viewerRole,
    status: detail.status,
  });

  const backPath =
    viewerRole === "vehicle_owner"
      ? "/owner/vehicle-bookings"
      : "/farmer/vehicle-bookings";

  const area = [
    detail.vehicle_village,
    detail.vehicle_taluk,
    detail.vehicle_district,
  ]
    .filter(Boolean)
    .join(", ");
  const displayLat = detail.exact_latitude ?? detail.approx_latitude;
  const displayLng = detail.exact_longitude ?? detail.approx_longitude;
  const needsReason =
    dialogAction === "reject" ||
    dialogAction === "cancel" ||
    dialogAction === "dispute" ||
    dialogAction === "resolve_cancel";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <a href={backPath}>{dict.bookings.viewDetails}</a>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <a href={`/vehicles/${detail.vehicle_id}`}>{detail.vehicle_title}</a>
          </Button>
          <OpenBookingChatButton
            bookingId={detail.id}
            bookingType="vehicle"
            bookingStatus={
              detail.status === "accepted" || detail.status === "pending"
                ? "pending_confirmation"
                : detail.status === "rejected"
                  ? "cancelled"
                  : detail.status
            }
            label={dict.bookings.openChat}
          />
        </div>

        <LanguageToggle language={language} onChange={setLanguage} />
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {notice ? (
        <Alert variant="success">
          <CheckCircle2 className="size-4" />
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      <Card className="shadow-sm">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle className="text-2xl">{detail.vehicle_title}</CardTitle>
              <CardDescription>
                {dict.categories[detail.vehicle_category]} ·{" "}
                {detail.vehicle_brand} {detail.vehicle_model} (
                {detail.vehicle_manufacturing_year})
              </CardDescription>
            </div>
            <Badge
              variant={
                detail.status === "completed" ||
                detail.status === "confirmed" ||
                detail.status === "accepted"
                  ? "secondary"
                  : detail.status === "rejected" ||
                      detail.status === "cancelled" ||
                      detail.status === "disputed"
                    ? "destructive"
                    : "default"
              }
            >
              {dict.bookingStatuses[detail.status]}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-5 text-sm">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-muted/25 p-3">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar className="size-3.5" />
                {dict.bookings.startAt}
              </p>
              <p className="mt-1 font-semibold">
                {new Date(detail.start_at).toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-muted/25 p-3">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar className="size-3.5" />
                {dict.bookings.endAt}
              </p>
              <p className="mt-1 font-semibold">
                {new Date(detail.end_at).toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-muted/25 p-3">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <IndianRupee className="size-3.5" />
                {dict.bookings.agreedRate}
              </p>
              <p className="mt-1 font-semibold">
                ₹{detail.agreed_rental_amount} (
                {profileDict.vehicleOwner.rentalUnits[detail.rental_pricing_type]})
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-1.5">
            <p className="flex items-center gap-1.5 font-semibold">
              <FileText className="size-4 text-primary" />
              {dict.bookings.termsTitle}
            </p>
            <p className="text-xs text-muted-foreground">
              {detail.rental_terms_snapshot || detail.notes || "-"}
            </p>
          </div>

          {detail.rejection_reason ? (
            <Alert variant="destructive">
              <AlertDescription>
                <strong>{dict.bookings.rejectionReason}:</strong>{" "}
                {detail.rejection_reason}
              </AlertDescription>
            </Alert>
          ) : null}
          {detail.cancellation_reason ? (
            <Alert variant="destructive">
              <AlertDescription>
                <strong>{dict.bookings.cancellationReason}:</strong>{" "}
                {detail.cancellation_reason}
              </AlertDescription>
            </Alert>
          ) : null}
          {detail.dispute_reason ? (
            <Alert variant="destructive">
              <AlertDescription>
                <strong>{dict.bookings.disputeReason}:</strong>{" "}
                {detail.dispute_reason}
              </AlertDescription>
            </Alert>
          ) : null}

          {actions.length > 0 ? (
            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              {actions.map((action) => (
                <Button
                  key={action}
                  type="button"
                  disabled={busy}
                  variant={
                    action === "reject" ||
                    action === "cancel" ||
                    action === "dispute"
                      ? "destructive"
                      : action === "accept" ||
                          action === "confirm" ||
                          action === "start" ||
                          action === "complete"
                        ? "default"
                        : "outline"
                  }
                  onClick={() => {
                    setReasonText("");
                    setDialogError(null);
                    setDialogAction(action);
                  }}
                >
                  {dict.actions[action]}
                </Button>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle className="text-lg">{detail.counterpart_name}</CardTitle>
            <CardDescription className="flex items-center gap-2">
              <Badge
                variant={detail.counterpart_verified ? "secondary" : "outline"}
                className="gap-1"
              >
                {detail.counterpart_verified ? (
                  <ShieldCheck className="size-3 text-primary" />
                ) : (
                  <ShieldAlert className="size-3 text-muted-foreground" />
                )}
                {detail.counterpart_verified
                  ? profileDict.common.verified
                  : profileDict.common.unverified}
              </Badge>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="flex items-center gap-1.5 text-muted-foreground">
              <MapPin className="size-4 text-primary" />
              {[detail.counterpart_village, detail.counterpart_taluk, detail.counterpart_district]
                .filter(Boolean)
                .join(", ") || "Karnataka"}
            </p>
            {detail.counterpart_phone ? (
              <p className="inline-flex items-center gap-1.5 font-medium text-primary">
                <Phone className="size-4" />
                {dict.bookings.phoneUnlocked}: {detail.counterpart_phone}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {dict.bookings.phoneLockedNote}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">{area || "Karnataka"}</CardTitle>
              <Badge variant={detail.location_is_exact ? "default" : "outline"}>
                {detail.location_is_exact
                  ? dict.detail.exactLocationUnlocked
                  : dict.detail.approximateAreaOnly}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <AgroMapPreview
              center={[displayLng, displayLat]}
              zoom={detail.location_is_exact ? 13 : 11}
            />
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-xs">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <History className="size-4 text-primary" />
            {dict.bookings.historyTitle}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <p className="text-xs text-muted-foreground">No events yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {events.map((ev) => (
                <li
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-muted/20 p-2.5"
                >
                  <div>
                    <span className="font-semibold uppercase">
                      {ev.event_type}
                    </span>{" "}
                    &rarr; {dict.bookingStatuses[ev.to_status]}
                    {ev.reason ? (
                      <span className="text-muted-foreground"> · {ev.reason}</span>
                    ) : null}
                  </div>
                  <span className="text-muted-foreground">
                    {new Date(ev.created_at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {dialogAction ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-lg font-semibold">
                {dict.actions[dialogAction]}
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setDialogAction(null)}
              >
                <X className="size-4" />
              </Button>
            </div>

            {needsReason ? (
              <div className="mt-4 space-y-1.5">
                <Label htmlFor="vbd-reason">{dict.dialogs.reasonLabel}</Label>
                <Textarea
                  id="vbd-reason"
                  rows={3}
                  value={reasonText}
                  placeholder={
                    dialogAction === "dispute"
                      ? dict.dialogs.reasonPlaceholderDispute
                      : dict.dialogs.reasonPlaceholderShort
                  }
                  onChange={(e) => setReasonText(e.target.value)}
                />
              </div>
            ) : null}

            {dialogError ? (
              <Alert variant="destructive" className="mt-3">
                <AlertCircle className="size-4" />
                <AlertDescription>{dialogError}</AlertDescription>
              </Alert>
            ) : null}

            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogAction(null)}
              >
                {dict.dialogs.cancelBtn}
              </Button>
              <Button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmAction()}
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                {dict.dialogs.confirmBtn}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
