import { useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  History,
  IndianRupee,
  MapPin,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import type {
  BookingDetailRow,
  BookingEventRow,
  SupportedLanguage,
  UserRole,
} from "@/types";
import {
  getPermittedBookingActions,
  type BookingAction,
} from "@/lib/booking/validation";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { getBookingDictionary } from "@/lib/i18n/booking";
import { getChatDictionary } from "@/lib/i18n/chat";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { getWorkDictionary } from "@/lib/i18n/work";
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
import AgroMapPreview from "@/components/map/AgroMapPreview";
import BookingStatusBadge from "./BookingStatusBadge";
import BookingActionDialog from "./BookingActionDialog";
import OpenBookingChatButton from "@/components/chat/OpenBookingChatButton";

export interface BookingDetailClientProps {
  initialDetail: BookingDetailRow;
  initialEvents: BookingEventRow[];
  viewerRole: UserRole;
  viewerId: string;
  initialLanguage?: SupportedLanguage;
  supabaseConfigured?: boolean;
}

export default function BookingDetailClient({
  initialDetail,
  initialEvents,
  viewerRole,
  viewerId,
  initialLanguage = "en",
  supabaseConfigured = false,
}: BookingDetailClientProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [detail, setDetail] = useState<BookingDetailRow>(initialDetail);
  const [events, setEvents] = useState<BookingEventRow[]>(initialEvents);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialogAction, setDialogAction] = useState<BookingAction | null>(null);

  const dict = getBookingDictionary(language);
  const chatDict = getChatDictionary(language);
  const workDict = getWorkDictionary(language);
  const profileDict = getProfileDictionary(language);

  const refreshDetail = async () => {
    try {
      const res = await fetch(`/api/bookings/${detail.id}`);
      if (!res.ok) return;
      const json = (await res.json()) as {
        detail?: BookingDetailRow;
        events?: BookingEventRow[];
      };
      if (json.detail) setDetail(json.detail);
      if (json.events) setEvents(json.events);
    } catch {
      // Keep current rendered state on silent realtime refresh failure
    }
  };

  useEffect(() => {
    if (!supabaseConfigured) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase || typeof supabase.channel !== "function") return;

    const channel = supabase
      .channel(`booking-detail-${detail.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "work_bookings",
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

  const handleConfirmAction = async (action: BookingAction, reason?: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(`/api/bookings/${detail.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          reason,
          expectedStatus: detail.status,
        }),
      });

      const json = (await res.json()) as {
        booking?: { status: BookingDetailRow["status"] };
        error?: string;
      };

      if (!res.ok) {
        setError(json.error ?? "Unable to update booking status.");
        setDialogAction(null);
        await refreshDetail();
        return;
      }

      setDialogAction(null);
      if (json.booking?.status) {
        setNotice(dict.statuses[json.booking.status]);
      }
      await refreshDetail();
    } catch {
      setError("Unable to update booking status.");
    } finally {
      setBusy(false);
    }
  };

  const actions = getPermittedBookingActions({
    role: viewerRole,
    status: detail.status,
    farmerConfirmedAt: detail.farmer_confirmed_at,
    labourConfirmedAt: detail.labour_confirmed_at,
  });

  const postArea = [
    detail.post_village,
    detail.post_taluk,
    detail.post_district,
    detail.post_state,
  ]
    .filter(Boolean)
    .join(", ");

  const counterpartArea = [
    detail.counterpart_village,
    detail.counterpart_taluk,
    detail.counterpart_district,
  ]
    .filter(Boolean)
    .join(", ");

  const displayLat = detail.exact_latitude ?? detail.approx_latitude;
  const displayLng = detail.exact_longitude ?? detail.approx_longitude;
  const backHref =
    viewerRole === "labour" ? "/labour/bookings" : "/farmer/bookings";

  const formatTimestamp = (value: string | null) =>
    value ? new Date(value).toLocaleString() : dict.detail.pendingLabel;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <a href={backHref}>{dict.detail.backToBookings}</a>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <a href={`/work/${detail.work_post_id}`}>{dict.detail.viewWorkPost}</a>
          </Button>
          <OpenBookingChatButton
            bookingId={detail.id}
            bookingStatus={detail.status}
            label={chatDict.list.openChat}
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
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle className="text-2xl">{detail.post_title}</CardTitle>
              <CardDescription>
                {profileDict.labour.categoryLabels[detail.post_category] ??
                  detail.post_category}{" "}
                · {postArea || "Karnataka"}
              </CardDescription>
            </div>
            <BookingStatusBadge
              status={detail.status}
              label={dict.statuses[detail.status]}
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-6 text-sm">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-border/80 bg-muted/25 p-3">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar className="size-3.5" />
                {dict.dashboard.startDate}
              </p>
              <p className="mt-1 font-semibold">{detail.scheduled_start_date}</p>
            </div>

            <div className="rounded-lg border border-border/80 bg-muted/25 p-3">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <IndianRupee className="size-3.5" />
                {dict.dashboard.agreedWage}
              </p>
              <p className="mt-1 font-semibold">
                ₹{detail.agreed_wage_amount} (
                {workDict.wageTypes[detail.agreed_wage_type]})
              </p>
            </div>

            <div className="rounded-lg border border-border/80 bg-muted/25 p-3">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="size-3.5" />
                {dict.dashboard.duration}
              </p>
              <p className="mt-1 font-semibold">
                {detail.agreed_duration_value ?? "-"}{" "}
                {detail.agreed_duration_unit
                  ? workDict.durationUnits[detail.agreed_duration_unit]
                  : ""}
              </p>
            </div>

            <div className="rounded-lg border border-border/80 bg-muted/25 p-3">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Users className="size-3.5" />
                {dict.dashboard.workersCount}
              </p>
              <p className="mt-1 font-semibold">{detail.worker_count}</p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-2">
            <p className="flex items-center gap-1.5 font-semibold">
              <FileText className="size-4 text-primary" />
              {dict.detail.termsTitle}
            </p>
            <p className="text-muted-foreground">
              {detail.agreed_terms ||
                detail.notes ||
                dict.detail.agreedTermsFallback}
            </p>
            <p className="whitespace-pre-line text-xs text-muted-foreground">
              {detail.post_description}
            </p>
          </div>

          {detail.cancellation_reason ? (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>
                <strong>{dict.detail.cancellationReasonLabel}:</strong>{" "}
                {detail.cancellation_reason}
              </AlertDescription>
            </Alert>
          ) : null}

          {detail.dispute_reason ? (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>
                <strong>{dict.detail.disputeReasonLabel}:</strong>{" "}
                {detail.dispute_reason}
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-3 border-t border-border pt-4">
            <p className="font-semibold">{dict.detail.actionsTitle}</p>

            {detail.status === "pending_confirmation" &&
            viewerRole === "farmer" &&
            detail.farmer_confirmed_at &&
            !detail.labour_confirmed_at ? (
              <p className="text-xs text-muted-foreground">
                {dict.detail.awaitingLabourConfirmHint}
              </p>
            ) : null}

            {detail.status === "pending_confirmation" &&
            viewerRole === "labour" &&
            detail.labour_confirmed_at &&
            !detail.farmer_confirmed_at ? (
              <p className="text-xs text-muted-foreground">
                {dict.detail.awaitingFarmerConfirmHint}
              </p>
            ) : null}

            {actions.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {actions.map((action) => (
                  <Button
                    key={action}
                    type="button"
                    disabled={busy}
                    variant={
                      action === "cancel" ||
                      action === "decline" ||
                      action === "dispute"
                        ? "destructive"
                        : action === "confirm" ||
                            action === "start" ||
                            action === "complete"
                          ? "default"
                          : "outline"
                    }
                    onClick={() => setDialogAction(action)}
                  >
                    {dict.actions[action]}
                  </Button>
                ))}
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle className="text-lg">
              {dict.detail.counterpartTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-base font-semibold">{detail.counterpart_name}</p>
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
            </div>

            <p className="flex items-center gap-1.5 text-muted-foreground">
              <MapPin className="size-4 text-primary" />
              {counterpartArea || "Karnataka"}
            </p>

            {detail.counterpart_phone ? (
              <p className="inline-flex items-center gap-1.5 font-medium text-primary">
                <Phone className="size-4" />
                {dict.detail.phoneUnlocked}: {detail.counterpart_phone}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {dict.detail.phoneLockedNote}
              </p>
            )}

            {detail.counterpart_skills && detail.counterpart_skills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {detail.counterpart_skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded border border-border px-2 py-0.5 text-xs"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle className="text-lg">
              {dict.detail.timestampsTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <p className="text-muted-foreground">{dict.detail.createdAt}</p>
              <p className="font-medium">{formatTimestamp(detail.created_at)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">{dict.detail.confirmedAt}</p>
              <p className="font-medium">{formatTimestamp(detail.confirmed_at)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">{dict.detail.startedAt}</p>
              <p className="font-medium">{formatTimestamp(detail.started_at)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">{dict.detail.completedAt}</p>
              <p className="font-medium">{formatTimestamp(detail.completed_at)}</p>
            </div>
            {detail.cancelled_at ? (
              <div>
                <p className="text-muted-foreground">{dict.detail.cancelledAt}</p>
                <p className="font-medium">{formatTimestamp(detail.cancelled_at)}</p>
              </div>
            ) : null}
            {detail.disputed_at ? (
              <div>
                <p className="text-muted-foreground">{dict.detail.disputedAt}</p>
                <p className="font-medium">{formatTimestamp(detail.disputed_at)}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg">{postArea || "Karnataka"}</CardTitle>
            <Badge variant={detail.location_is_exact ? "default" : "outline"}>
              {detail.location_is_exact
                ? dict.detail.exactLocationUnlocked
                : dict.detail.approximateLocationNote}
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

      <Card className="shadow-xs">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <History className="size-4 text-primary" />
            {dict.detail.historyTitle}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {dict.detail.noEventsYet}
            </p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {events.map((ev) => (
                <li
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/20 p-2.5"
                >
                  <div>
                    <span className="font-semibold uppercase text-foreground">
                      {ev.event_type}
                    </span>{" "}
                    &rarr;{" "}
                    <span className="font-medium">
                      {dict.statuses[ev.to_status]}
                    </span>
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

      <BookingActionDialog
        open={dialogAction !== null}
        action={dialogAction}
        busy={busy}
        dict={dict}
        onClose={() => setDialogAction(null)}
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}
