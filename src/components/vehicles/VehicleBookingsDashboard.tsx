import { useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  IndianRupee,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import type {
  NotificationRow,
  SupportedLanguage,
  UserRole,
  VehicleBookingListItemRow,
} from "@/types";
import {
  getPermittedVehicleBookingActions,
  matchesVehicleBookingBucket,
  validateVehicleBookingActionInput,
  type VehicleBookingAction,
} from "@/lib/vehicles/validation";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { getBookingDictionary } from "@/lib/i18n/booking";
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
import BookingNotificationsPanel from "@/components/booking/BookingNotificationsPanel";
import OpenBookingChatButton from "@/components/chat/OpenBookingChatButton";

export interface VehicleBookingsDashboardProps {
  viewerId: string;
  viewerRole: UserRole;
  initialBookings: VehicleBookingListItemRow[];
  initialNotifications?: NotificationRow[];
  initialLanguage?: SupportedLanguage;
  supabaseConfigured?: boolean;
}

const FILTER_TABS = ["all", "upcoming", "active", "completed", "cancelled"] as const;

export default function VehicleBookingsDashboard({
  viewerId,
  viewerRole,
  initialBookings,
  initialNotifications = [],
  initialLanguage = "en",
  supabaseConfigured = false,
}: VehicleBookingsDashboardProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [bookings, setBookings] =
    useState<VehicleBookingListItemRow[]>(initialBookings);
  const [notifications, setNotifications] =
    useState<NotificationRow[]>(initialNotifications);
  const [filterBucket, setFilterBucket] = useState<(typeof FILTER_TABS)[number]>("all");
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notifBusy, setNotifBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [dialog, setDialog] = useState<{
    booking: VehicleBookingListItemRow | null;
    action: VehicleBookingAction | null;
  }>({ booking: null, action: null });
  const [dialogReason, setDialogReason] = useState("");
  const [dialogError, setDialogError] = useState<string | null>(null);

  const dict = getVehicleDictionary(language);
  const bookingDict = getBookingDictionary(language);
  const profileDict = getProfileDictionary(language);

  const refreshAll = async () => {
    setRefreshing(true);
    try {
      const [bRes, nRes] = await Promise.all([
        fetch("/api/vehicle-bookings?filter=all"),
        fetch("/api/notifications"),
      ]);
      if (bRes.ok) {
        const bJson = (await bRes.json()) as {
          bookings?: VehicleBookingListItemRow[];
        };
        if (bJson.bookings) setBookings(bJson.bookings);
      }
      if (nRes.ok) {
        const nJson = (await nRes.json()) as {
          notifications?: NotificationRow[];
        };
        if (nJson.notifications) setNotifications(nJson.notifications);
      }
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!supabaseConfigured) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase || typeof supabase.channel !== "function") return;

    const channel = supabase
      .channel(`vehicle-bookings-${viewerId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "vehicle_bookings" },
        () => {
          void refreshAll();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${viewerId}`,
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

  const handleConfirmDialog = async () => {
    if (!dialog.booking || !dialog.action) return;

    const validated = validateVehicleBookingActionInput({
      action: dialog.action,
      reason: dialogReason.trim() || undefined,
      expectedStatus: dialog.booking.status,
    });

    if (!validated.success || !validated.data) {
      const code = Object.values(validated.errors)[0];
      setDialogError((code && dict.errors[code]) || "Invalid reason.");
      return;
    }

    setBusyBookingId(dialog.booking.id);
    setDialogError(null);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(
        `/api/vehicle-bookings/${dialog.booking.id}/action`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validated.data),
        }
      );

      const json = (await res.json()) as {
        booking?: { status: VehicleBookingListItemRow["status"] };
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to update vehicle booking.");
        setDialog({ booking: null, action: null });
        await refreshAll();
        return;
      }

      if (json.booking?.status) {
        setNotice(dict.bookingStatuses[json.booking.status]);
      }
      setDialog({ booking: null, action: null });
      await refreshAll();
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
        const now = new Date().toISOString();
        setNotifications((prev) =>
          prev.map((n) =>
            !notificationId || n.id === notificationId
              ? { ...n, read_at: n.read_at ?? now }
              : n
          )
        );
      }
    } finally {
      setNotifBusy(false);
    }
  };

  const visible = bookings.filter((b) =>
    matchesVehicleBookingBucket(b.status, filterBucket)
  );
  const isOwner = viewerRole === "vehicle_owner";

  const needsReason =
    dialog.action === "reject" ||
    dialog.action === "cancel" ||
    dialog.action === "dispute" ||
    dialog.action === "resolve_cancel";

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {isOwner ? dict.bookings.ownerTitle : dict.bookings.farmerTitle}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isOwner ? dict.bookings.ownerSubtitle : dict.bookings.farmerSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LanguageToggle language={language} onChange={setLanguage} />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={() => void refreshAll()}
          >
            <RefreshCw className={refreshing ? "size-3.5 animate-spin" : "size-3.5"} />
            {bookingDict.dashboard.refreshBtn}
          </Button>
          <Button asChild size="sm">
            <a href={isOwner ? "/owner/vehicles" : "/farmer/vehicles"}>
              {isOwner ? dict.nav.myVehicles : dict.nav.findVehicles}
            </a>
          </Button>
        </div>
      </div>

      <BookingNotificationsPanel
        notifications={notifications}
        dict={bookingDict}
        busy={notifBusy}
        onMarkRead={handleMarkNotificationsRead}
      />

      <div className="flex flex-wrap gap-1.5">
        {FILTER_TABS.map((tab) => {
          const count = bookings.filter((b) =>
            matchesVehicleBookingBucket(b.status, tab)
          ).length;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterBucket(tab)}
              className={
                filterBucket === tab
                  ? "cursor-pointer rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                  : "cursor-pointer rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
              }
            >
              {dict.filters[tab]} ({count})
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

      {visible.length === 0 ? (
        <Card className="border-dashed text-center">
          <CardHeader>
            <CardTitle>{dict.bookings.emptyTitle}</CardTitle>
            <CardDescription>{dict.bookings.emptyBody}</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visible.map((booking) => {
            const area = [
              booking.vehicle_village,
              booking.vehicle_taluk,
              booking.vehicle_district,
            ]
              .filter(Boolean)
              .join(", ");

            const actions = getPermittedVehicleBookingActions({
              role: viewerRole,
              status: booking.status,
            });
            const busy = busyBookingId === booking.id;

            return (
              <Card key={booking.id} className="shadow-xs">
                <CardHeader className="space-y-2 pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-lg">
                        {booking.vehicle_title}
                      </CardTitle>
                      <CardDescription className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span>
                          {booking.counterpart_name} ·{" "}
                          {dict.categories[booking.vehicle_category]}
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

                    <Badge
                      variant={
                        booking.status === "completed" ||
                        booking.status === "confirmed" ||
                        booking.status === "accepted"
                          ? "secondary"
                          : booking.status === "rejected" ||
                              booking.status === "cancelled" ||
                              booking.status === "disputed"
                            ? "destructive"
                            : booking.status === "in_progress"
                              ? "default"
                              : "outline"
                      }
                    >
                      {dict.bookingStatuses[booking.status]}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 text-sm">
                  <div className="grid gap-1.5 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3.5 text-primary" />
                      {new Date(booking.start_at).toLocaleString()} &rarr;{" "}
                      {new Date(booking.end_at).toLocaleString()}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <IndianRupee className="size-3.5 text-primary" />
                      ₹{booking.agreed_rental_amount} (
                      {profileDict.vehicleOwner.rentalUnits[booking.rental_pricing_type]})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5 text-primary" />
                      {area || "Karnataka"}
                    </span>
                  </div>

                  {booking.rejection_reason ? (
                    <p className="rounded border border-destructive/30 bg-destructive/5 px-2.5 py-1.5 text-xs text-destructive">
                      <strong>{dict.bookings.rejectionReason}:</strong>{" "}
                      {booking.rejection_reason}
                    </p>
                  ) : null}
                  {booking.cancellation_reason ? (
                    <p className="rounded border border-destructive/30 bg-destructive/5 px-2.5 py-1.5 text-xs text-destructive">
                      <strong>{dict.bookings.cancellationReason}:</strong>{" "}
                      {booking.cancellation_reason}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                    <Button asChild variant="outline" size="sm">
                      <a href={`/vehicle-bookings/${booking.id}`}>
                        {dict.bookings.viewDetails}
                      </a>
                    </Button>

                    <OpenBookingChatButton
                      bookingId={booking.id}
                      bookingType="vehicle"
                      bookingStatus={
                        booking.status === "accepted" ||
                        booking.status === "pending"
                          ? "pending_confirmation"
                          : booking.status === "rejected"
                            ? "cancelled"
                            : booking.status
                      }
                      label={dict.bookings.openChat}
                    />

                    {actions.map((action) => (
                      <Button
                        key={action}
                        type="button"
                        size="sm"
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
                          setDialogReason("");
                          setDialogError(null);
                          setDialog({ booking, action });
                        }}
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

      {dialog.booking && dialog.action ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-lg font-semibold">
                {dict.actions[dialog.action]}
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setDialog({ booking: null, action: null })}
              >
                <X className="size-4" />
              </Button>
            </div>

            {needsReason ? (
              <div className="mt-4 space-y-1.5">
                <Label htmlFor="vb-dialog-reason">
                  {dict.dialogs.reasonLabel}
                </Label>
                <Textarea
                  id="vb-dialog-reason"
                  rows={3}
                  value={dialogReason}
                  placeholder={
                    dialog.action === "dispute"
                      ? dict.dialogs.reasonPlaceholderDispute
                      : dict.dialogs.reasonPlaceholderShort
                  }
                  onChange={(e) => setDialogReason(e.target.value)}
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
                onClick={() => setDialog({ booking: null, action: null })}
              >
                {dict.dialogs.cancelBtn}
              </Button>
              <Button
                type="button"
                disabled={Boolean(busyBookingId)}
                onClick={() => void handleConfirmDialog()}
              >
                {busyBookingId ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                {dict.dialogs.confirmBtn}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
