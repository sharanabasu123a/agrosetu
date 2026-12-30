import { useEffect, useState } from "react";
import {
  AlertCircle,
  Ban,
  Lock,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type {
  ConversationListItemRow,
  SupportedLanguage,
  UserRole,
} from "@/types";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { getBookingDictionary } from "@/lib/i18n/booking";
import { getChatDictionary } from "@/lib/i18n/chat";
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
import BookingStatusBadge from "@/components/booking/BookingStatusBadge";

export interface ConversationListClientProps {
  viewerId: string;
  viewerRole: UserRole;
  initialConversations: ConversationListItemRow[];
  initialLanguage?: SupportedLanguage;
  supabaseConfigured?: boolean;
}

export default function ConversationListClient({
  viewerId,
  viewerRole,
  initialConversations,
  initialLanguage = "en",
  supabaseConfigured = false,
}: ConversationListClientProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [conversations, setConversations] =
    useState<ConversationListItemRow[]>(initialConversations);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dict = getChatDictionary(language);
  const bookingDict = getBookingDictionary(language);
  const vehicleDict = getVehicleDictionary(language);
  const profileDict = getProfileDictionary(language);

  const refreshList = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/chat");
      const json = (await res.json()) as {
        conversations?: ConversationListItemRow[];
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Unable to load conversations.");
        return;
      }
      if (json.conversations) {
        setConversations(json.conversations);
      }
    } catch {
      setError("Unable to load conversations.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!supabaseConfigured) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase || typeof supabase.channel !== "function") return;

    const channel = supabase
      .channel(`chat-list-${viewerId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversations" },
        () => {
          void refreshList();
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
          void refreshList();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabaseConfigured, viewerId]);

  const bookingsPath =
    viewerRole === "labour"
      ? "/labour/bookings"
      : viewerRole === "vehicle_owner"
        ? "/owner/vehicle-bookings"
        : "/farmer/bookings";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {dict.list.title}
          </h1>
          <p className="text-sm text-muted-foreground">{dict.list.subtitle}</p>
          {supabaseConfigured ? (
            <p className="text-xs text-primary">{dict.list.realtimeConnected}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LanguageToggle language={language} onChange={setLanguage} />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => void refreshList()}
          >
            <RefreshCw className={loading ? "size-3.5 animate-spin" : "size-3.5"} />
            {bookingDict.dashboard.refreshBtn}
          </Button>
          <Button asChild size="sm">
            <a href={bookingsPath}>{dict.list.openBookingLink}</a>
          </Button>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {conversations.length === 0 ? (
        <Card className="border-dashed text-center">
          <CardHeader>
            <CardTitle>{dict.list.emptyTitle}</CardTitle>
            <CardDescription>{dict.list.emptyBody}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <a href={bookingsPath}>{dict.list.openBookingLink}</a>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {conversations.map((conv) => {
            const area = [conv.counterpart_taluk, conv.counterpart_district]
              .filter(Boolean)
              .join(", ");

            return (
              <Card key={conv.id} className="shadow-xs transition-colors hover:border-primary/40">
                <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {conv.counterpart_name}
                      </span>
                      <Badge
                        variant={
                          conv.counterpart_verified ? "secondary" : "outline"
                        }
                        className="gap-1"
                      >
                        {conv.counterpart_verified ? (
                          <ShieldCheck className="size-3 text-primary" />
                        ) : (
                          <ShieldAlert className="size-3 text-muted-foreground" />
                        )}
                        {conv.counterpart_verified
                          ? profileDict.common.verified
                          : profileDict.common.unverified}
                      </Badge>
                      <BookingStatusBadge
                        status={conv.booking_status}
                        label={
                          conv.booking_type === "vehicle"
                            ? vehicleDict.bookingStatuses[
                                conv.booking_status as keyof typeof vehicleDict.bookingStatuses
                              ] ?? conv.booking_status
                            : bookingDict.statuses[
                                conv.booking_status as keyof typeof bookingDict.statuses
                              ] ?? conv.booking_status
                        }
                      />
                      {conv.unread_count > 0 ? (
                        <Badge variant="default">
                          {conv.unread_count} {dict.list.unreadLabel}
                        </Badge>
                      ) : null}
                      {conv.is_read_only ? (
                        <Badge variant="outline" className="gap-1">
                          <Lock className="size-3" />
                          {dict.list.readOnlyBadge}
                        </Badge>
                      ) : null}
                      {conv.blocked_by_me || conv.blocked_by_counterpart ? (
                        <Badge variant="destructive" className="gap-1">
                          <Ban className="size-3" />
                          {dict.list.blockedBadge}
                        </Badge>
                      ) : null}
                    </div>

                    <p className="text-xs font-medium text-primary">
                      {conv.post_title} · ₹{conv.agreed_wage_amount} ·{" "}
                      {conv.scheduled_start_date}
                      {area ? ` · ${area}` : ""}
                    </p>

                    <p className="truncate text-sm text-muted-foreground">
                      {conv.last_message_preview ?? dict.list.noMessagesYet}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    {conv.last_message_at ? (
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(conv.last_message_at).toLocaleString()}
                      </span>
                    ) : null}
                    <Button asChild size="sm">
                      <a href={`/chat/${conv.id}`}>
                        <MessageSquare className="size-3.5" />
                        {dict.list.openChat}
                      </a>
                    </Button>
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
