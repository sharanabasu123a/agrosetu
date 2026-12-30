import { useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import type {
  BookingListItemRow,
  NotificationRow,
  SupportedLanguage,
  UserRole,
} from "@/types";
import {
  getPermittedBookingActions,
  matchesBookingBucket,
  type BookingAction,
  type BookingFilterBucket,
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
import BookingStatusBadge from "./BookingStatusBadge";
import BookingActionDialog from "./BookingActionDialog";
import BookingNotificationsPanel from "./BookingNotificationsPanel";
import OpenBookingChatButton from "@/components/chat/OpenBookingChatButton";

export interface BookingDashboardProps {
  viewerId: string;
  viewerRole: UserRole;
  initialBookings: BookingListItemRow[];
  initialNotifications?: NotificationRow[];
  initialLanguage?: SupportedLanguage;
  supabaseConfigured?: boolean;
}

const FILTER_TABS: readonly ("all" | "upcoming" | "active" | "completed" | "cancelled")[] = [
  "all",
  "upcoming",
  "active",
  "completed",
  "cancelled",
] as const;

export default function BookingDashboard({
  viewerId,
  viewerRole,
  initialBookings,
  initialNotifications = [],
  initialLanguage = "en",
  supabaseConfigured = false,
}: BookingDashboardProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [bookings, setBookings] = useState<BookingListItemRow[]>(initialBookings);
  const [notifications, setNotifications] =
    useState<NotificationRow[]>(initialNotifications);
  const [filterBucket, setFilterBucket] = useState<BookingFilterBucket>("all");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [notifBusy, setNotifBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialogState, setDialogState] = useState<{
    open: boolean;
    booking: BookingListItemRow | null;
    action: BookingAction | null;
  }>({ open: false, booking: null, action: null });

  const dict = getBookingDictionary(language);
  const chatDict = getChatDictionary(language);
  const workDict = getWorkDictionary(language);
  const profileDict = getProfileDictionary(language);

  const refreshAll = async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const [bookingsRes, notifRes] = await Promise.all([
        fetch("/api/bookings?filter=all"),
        fetch("/api/notifications"),
      ]);

      if (bookingsRes.ok) {
        const json = (await bookingsRes.json()) as {
          bookings?: BookingListItemRow[];
        };
        if (json.bookings) {
          setBookings(json.bookings);
        }
      } else {
        const errJson = (await bookingsRes.json()) as { error?: string };
        setError(errJson.error ?? "Unable to load bookings.");
      }

      if (notifRes.ok) {
        const notifJson = (await notifRes.json()) as {
          notifications?: NotificationRow[];
        };
        if (notifJson.notifications) {
          setNotifications(notifJson.notifications);
        }
      }
    } catch {
      setError("Unable to load latest booking updates.");
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (!supabaseConfigured) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase || typeof supabase.channel !== "function") return;

    const channel = supabase
      .channel(`bookings-sync-${viewerId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${viewerId}`,
        },
        () => {
          void refreshAll();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "work_bookings",
        },
        () => {
          void refreshAll();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabaseConfigured, viewerId]);

  const handleConfirmAction = async (action: BookingAction, reason?: string) => {
    if (!dialogState.booking) return;
    const target = dialogState.booking;
    setBusyBookingId(target.id);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(`/api/bookings/${target.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          reason,
          expectedStatus: target.status,
        }),
      });

      const json = (await res.json()) as {
        booking?: { status: BookingListItemRow["status"] };
        error?: string;
      };

      if (!res.ok) {
        setError(json.error ?? "Failed to update booking.");
        setDialogState({ open: false, booking: null, action: null });
        await refreshAll();
        return;
      }

      const nextStatusLabel = json.booking?.status
        ? dict.statuses[json.booking.status]
        : dict.actions[action];
      setNotice(nextStatusLabel);
      setDialogState({ open: false, booking: null, action: null });
      await refreshAll();
    } catch {
      setError("Failed to update booking.");
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleMarkNotificationsRead = async (notificationId?: string) => {
    setNotifBusy(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(notificationId ? { notificationId } : {}),
      });
      if (res.ok) {
        const nowIso = new Date().toISOString();
        setNotifications((prev) =>
          prev.map((n) =>
            !notificationId || n.id === notificationId
              ? { ...n, read_at: n.read_at ?? nowIso }
              : n
          )
        );
      }
    } finally {
      setNotifBusy(false);
    }
  };

  const visibleBookings = bookings.filter((b) =>
    matchesBookingBucket(b.status, filterBucket)
  );

  const isFarmerView = viewerRole === "farmer";

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {isFarmerView
              ? dict.dashboard.farmerTitle
              : dict.dashboard.labourTitle}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isFarmerView
              ? dict.dashboard.farmerSubtitle
              : dict.dashboard.labourSubtitle}
          </p>
          {supabaseConfigured ? (
            <p className="text-xs text-primary">
              {dict.dashboard.realtimeActiveLabel}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LanguageToggle language={language} onChange={setLanguage} />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isRefreshing}
            onClick={() => void refreshAll()}
          >
            {isRefreshing ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <RefreshCw className="size-3.5" />
            )}
            {dict.dashboard.refreshBtn}
          </Button>
          <Button asChild size="sm">
            <a href={isFarmerView ? "/farmer/work" : "/discover/work"}>
              {isFarmerView
                ? dict.dashboard.viewWorkPosts
                : dict.dashboard.findWork}
            </a>
          </Button>
        </div>
      </div>

      <BookingNotificationsPanel
        notifications={notifications}
        dict={dict}
        busy={notifBusy}
        onMarkRead={handleMarkNotificationsRead}
      />

      <div className="flex flex-wrap gap-1.5">
        {FILTER_TABS.map((bucket) => {
          const count = bookings.filter((b) =>
            matchesBookingBucket(b.status, bucket)
          ).length;
          return (
            <button
              key={bucket}
              type="button"
              onClick={() => setFilterBucket(bucket)}
              className={
                filterBucket === bucket
                  ? "cursor-pointer rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                  : "cursor-pointer rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
              }
            >
              {dict.filters[bucket]} ({count})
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

      {notice ? (
        <Alert variant="success">
          <CheckCircle2 className="size-4" />
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      {visibleBookings.length === 0 ? (
        <Card className="border-dashed text-center">
          <CardHeader>
            <CardTitle>{dict.dashboard.emptyTitle}</CardTitle>
            <CardDescription>{dict.dashboard.emptyBody}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <a href={isFarmerView ? "/farmer/work" : "/discover/work"}>
                {isFarmerView
                  ? dict.dashboard.viewWorkPosts
                  : dict.dashboard.findWork}
              </a>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleBookings.map((booking) => {
            const area = [
              booking.post_village,
              booking.post_taluk,
              booking.post_district,
            ]
              .filter(Boolean)
              .join(", ");

            const actions = getPermittedBookingActions({
              role: viewerRole,
              status: booking.status,
              farmerConfirmedAt: booking.farmer_confirmed_at,
              labourConfirmedAt: booking.labour_confirmed_at,
            });

            const isBusy = busyBookingId === booking.id;

            return (
              <Card key={booking.id} className="flex flex-col justify-between shadow-xs">
                <CardHeader className="space-y-2 pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-lg">
                        {booking.post_title}
                      </CardTitle>
                      <CardDescription className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span>
                          {dict.dashboard.counterpartLabel}:{" "}
                          <strong>{booking.counterpart_name}</strong>
                        </span>
                        <Badge
                          variant={
                            booking.counterpart_verified ? "secondary" : "outline"
                          }
                          className="gap-1"
                        >
                          {booking.counterpart_verified ? (
                            <ShieldCheck className="size-3 text-primary" />
                          ) : (
                            <ShieldAlert className="size-3 text-muted-foreground" />
                          )}
                          {booking.counterpart_verified
                            ? profileDict.common.verified
                            : profileDict.common.unverified}
                        </Badge>
                      </CardDescription>
                    </div>

                    <BookingStatusBadge
                      status={booking.status}
                      label={dict.statuses[booking.status]}
                    />
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 text-sm">
                  <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3.5 text-primary" />
                      {dict.dashboard.startDate}: {booking.scheduled_start_date}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <IndianRupee className="size-3.5 text-primary" />
                      ₹{booking.agreed_wage_amount} (
                      {workDict.wageTypes[booking.agreed_wage_type]})
                    </span>
                    {booking.agreed_duration_value &&
                    booking.agreed_duration_unit ? (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5" />
                        {dict.dashboard.duration}: {booking.agreed_duration_value}{" "}
                        {workDict.durationUnits[booking.agreed_duration_unit]}
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1">
                      <Users className="size-3.5" />
                      {dict.dashboard.workersCount}: {booking.worker_count}
                    </span>
                    <span className="col-span-2 inline-flex items-center gap-1">
                      <MapPin className="size-3.5 text-primary" />
                      {area || "Karnataka"}
                    </span>
                  </div>

                  {booking.status === "pending_confirmation" &&
                  isFarmerView &&
                  booking.farmer_confirmed_at &&
                  !booking.labour_confirmed_at ? (
                    <p className="rounded-md border border-border bg-muted/30 px-2.5 py-1.5 text-xs text-muted-foreground">
                      {dict.dashboard.awaitingCounterpart}
                    </p>
                  ) : null}

                  {booking.cancellation_reason ? (
                    <p className="rounded-md border border-destructive/30 bg-destructive/5 px-2.5 py-1.5 text-xs text-destructive">
                      <strong>{dict.detail.cancellationReasonLabel}:</strong>{" "}
                      {booking.cancellation_reason}
                    </p>
                  ) : null}

                  {booking.dispute_reason ? (
                    <p className="rounded-md border border-destructive/30 bg-destructive/5 px-2.5 py-1.5 text-xs text-destructive">
                      <strong>{dict.detail.disputeReasonLabel}:</strong>{" "}
                      {booking.dispute_reason}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                    <Button asChild variant="outline" size="sm">
                      <a href={`/bookings/${booking.id}`}>
                        {dict.dashboard.viewDetails}
                      </a>
                    </Button>

                    <OpenBookingChatButton
                      bookingId={booking.id}
                      bookingStatus={booking.status}
                      label={chatDict.list.openChat}
                    />

                    {actions.map((action) => (
                      <Button
                        key={action}
                        type="button"
                        size="sm"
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
                        disabled={isBusy}
                        onClick={() =>
                          setDialogState({
                            open: true,
                            booking,
                            action,
                          })
                        }
                      >
                        {dict.actions[action]}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <BookingActionDialog
        open={dialogState.open}
        action={dialogState.action}
        busy={Boolean(busyBookingId)}
        dict={dict}
        onClose={() =>
          setDialogState({ open: false, booking: null, action: null })
        }
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}
