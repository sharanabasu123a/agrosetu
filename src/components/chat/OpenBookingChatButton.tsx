import { useState } from "react";
import { Loader2, MessageSquare } from "lucide-react";
import type { BookingStatus } from "@/types";
import { canCreateBookingConversation } from "@/lib/chat/validation";
import { Button } from "@/components/ui/button";

export interface OpenBookingChatButtonProps {
  bookingId: string;
  bookingType?: "work" | "vehicle";
  bookingStatus: BookingStatus;
  label?: string;
  size?: "sm" | "default";
  variant?: "default" | "outline" | "secondary";
}

export default function OpenBookingChatButton({
  bookingId,
  bookingType = "work",
  bookingStatus,
  label = "Open Chat",
  size = "sm",
  variant = "secondary",
}: OpenBookingChatButtonProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canOpen =
    canCreateBookingConversation(bookingStatus) ||
    bookingStatus === "completed" ||
    bookingStatus === "cancelled";

  if (!canOpen) return null;

  const handleOpen = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, bookingType }),
      });

      const json = (await res.json()) as {
        conversation?: { id: string };
        error?: string;
      };

      if (!res.ok || !json.conversation?.id) {
        setError(json.error ?? "Unable to open booking chat.");
        return;
      }

      window.location.href = `/chat/${json.conversation.id}`;
    } catch {
      setError("Unable to open booking chat.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <Button
        type="button"
        size={size}
        variant={variant}
        disabled={busy}
        onClick={() => void handleOpen()}
      >
        {busy ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <MessageSquare className="size-3.5" />
        )}
        {label}
      </Button>
      {error ? (
        <span className="text-[11px] text-destructive" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
