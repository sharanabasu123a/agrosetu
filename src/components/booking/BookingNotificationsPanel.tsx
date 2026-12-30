import { Bell, Check } from "lucide-react";
import type { NotificationRow } from "@/types";
import type { BookingDictionary } from "@/lib/i18n/booking";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface BookingNotificationsPanelProps {
  notifications: NotificationRow[];
  dict: BookingDictionary;
  busy?: boolean;
  onMarkRead: (notificationId?: string) => Promise<void>;
}

export default function BookingNotificationsPanel({
  notifications,
  dict,
  busy = false,
  onMarkRead,
}: BookingNotificationsPanelProps) {
  const unreadCount = notifications.filter((n) => !n.read_at).length;

  return (
    <Card className="shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="size-4 text-primary" />
            {dict.notifications.title}
            {unreadCount > 0 ? (
              <Badge variant="default">
                {unreadCount} {dict.notifications.unreadBadge}
              </Badge>
            ) : null}
          </CardTitle>

          {unreadCount > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void onMarkRead(undefined)}
            >
              <Check className="size-3.5" />
              {dict.notifications.markAllRead}
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent>
        {notifications.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {dict.notifications.empty}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {notifications.slice(0, 8).map((item) => {
              const isUnread = !item.read_at;
              return (
                <li
                  key={item.id}
                  className={
                    isUnread
                      ? "rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm"
                      : "rounded-lg border border-border bg-muted/20 p-3 text-sm"
                  }
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="font-medium text-foreground">{item.title}</p>
                      <p className="text-xs text-muted-foreground">{item.body}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {new Date(item.created_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.conversation_id ? (
                        <Button asChild variant="ghost" size="sm">
                          <a href={`/chat/${item.conversation_id}`}>
                            Open Chat
                          </a>
                        </Button>
                      ) : item.vehicle_booking_id ? (
                        <Button asChild variant="ghost" size="sm">
                          <a href={`/vehicle-bookings/${item.vehicle_booking_id}`}>
                            {dict.dashboard.viewDetails}
                          </a>
                        </Button>
                      ) : item.booking_id ? (
                        <Button asChild variant="ghost" size="sm">
                          <a href={`/bookings/${item.booking_id}`}>
                            {dict.dashboard.viewDetails}
                          </a>
                        </Button>
                      ) : null}
                      {isUnread ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => void onMarkRead(item.id)}
                        >
                          {dict.notifications.markRead}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
