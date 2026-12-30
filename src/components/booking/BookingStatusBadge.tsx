import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Clock,
  PlayCircle,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export interface BookingStatusBadgeProps {
  status: string;
  label: string;
}

export default function BookingStatusBadge({
  status,
  label,
}: BookingStatusBadgeProps) {
  const variant =
    status === "completed" || status === "confirmed" || status === "accepted"
      ? "secondary"
      : status === "cancelled" || status === "disputed" || status === "rejected"
        ? "destructive"
        : status === "in_progress"
          ? "default"
          : "outline";

  const Icon =
    status === "pending_confirmation" || status === "pending"
      ? Clock
      : status === "confirmed" || status === "accepted"
        ? CalendarCheck
        : status === "in_progress"
          ? PlayCircle
          : status === "completed"
            ? CheckCircle2
            : status === "disputed"
              ? AlertTriangle
              : XCircle;

  return (
    <Badge variant={variant} className="gap-1">
      <Icon className="size-3" />
      {label}
    </Badge>
  );
}
