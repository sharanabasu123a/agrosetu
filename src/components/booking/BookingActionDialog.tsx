import { useEffect, useState } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import type { BookingAction } from "@/lib/booking/validation";
import { validateBookingActionInput } from "@/lib/booking/validation";
import type { BookingDictionary } from "@/lib/i18n/booking";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface BookingActionDialogProps {
  open: boolean;
  action: BookingAction | null;
  busy: boolean;
  dict: BookingDictionary;
  onClose: () => void;
  onConfirm: (action: BookingAction, reason?: string) => Promise<void>;
}

export default function BookingActionDialog({
  open,
  action,
  busy,
  dict,
  onClose,
  onConfirm,
}: BookingActionDialogProps) {
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason("");
      setLocalError(null);
    }
  }, [open, action]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onClose]);

  if (!open || !action) {
    return null;
  }

  const requiresReason =
    action === "cancel" ||
    action === "decline" ||
    action === "dispute" ||
    action === "resolve_cancel";
  const dialogCopy = dict.dialogs[action];
  const isDestructive =
    action === "cancel" || action === "decline" || action === "dispute";

  const handleSubmit = async () => {
    const validated = validateBookingActionInput({
      action,
      reason: reason.trim() || undefined,
    });

    if (!validated.success || !validated.data) {
      const firstErr = Object.values(validated.errors)[0];
      setLocalError((firstErr && dict.errors[firstErr]) || dict.errors.invalidBookingAction);
      return;
    }

    setLocalError(null);
    await onConfirm(action, validated.data.reason);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-action-dialog-title"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2
              id="booking-action-dialog-title"
              className="text-lg font-semibold text-foreground"
            >
              {dialogCopy.title}
            </h2>
            <p className="text-sm text-muted-foreground">{dialogCopy.body}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={busy}
            onClick={onClose}
            aria-label={dict.dialogs.cancelBtn}
          >
            <X className="size-4" />
          </Button>
        </div>

        {requiresReason ? (
          <div className="mt-4 space-y-1.5">
            <Label htmlFor="booking-action-reason">{dict.dialogs.reasonLabel}</Label>
            <Textarea
              id="booking-action-reason"
              value={reason}
              disabled={busy}
              rows={3}
              placeholder={
                action === "dispute"
                  ? dict.dialogs.reasonPlaceholderDispute
                  : dict.dialogs.reasonPlaceholderCancel
              }
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        ) : null}

        {localError ? (
          <Alert variant="destructive" className="mt-4">
            <AlertCircle className="size-4" />
            <AlertDescription>{localError}</AlertDescription>
          </Alert>
        ) : null}

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onClose}
          >
            {dict.dialogs.cancelBtn}
          </Button>
          <Button
            type="button"
            variant={isDestructive ? "destructive" : "default"}
            disabled={busy}
            onClick={() => void handleSubmit()}
          >
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {dict.dialogs.confirmSubmitBtn}
              </>
            ) : (
              dict.dialogs.confirmSubmitBtn
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
