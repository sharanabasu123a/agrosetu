import { useEffect, useState } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import type { ChatReportReason } from "@/types";
import {
  CHAT_REPORT_REASONS,
  validateChatBlockInput,
  validateChatReportInput,
} from "@/lib/chat/validation";
import type { ChatDictionary } from "@/lib/i18n/chat";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface ReportDialogProps {
  open: boolean;
  messageId: string | null;
  busy: boolean;
  dict: ChatDictionary;
  onClose: () => void;
  onSubmit: (payload: {
    reasonCode: ChatReportReason;
    details: string;
    messageId?: string;
  }) => Promise<void>;
}

export function ChatReportDialog({
  open,
  messageId,
  busy,
  dict,
  onClose,
  onSubmit,
}: ReportDialogProps) {
  const [reasonCode, setReasonCode] = useState<ChatReportReason>("spam");
  const [details, setDetails] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReasonCode("spam");
      setDetails("");
      setLocalError(null);
    }
  }, [open, messageId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  const handleSubmit = async () => {
    const validated = validateChatReportInput({
      reasonCode,
      details,
      messageId: messageId ?? undefined,
    });

    if (!validated.success || !validated.data) {
      const code = Object.values(validated.errors)[0];
      setLocalError((code && dict.errors[code]) || dict.errors.invalidReportDetails);
      return;
    }

    setLocalError(null);
    await onSubmit(validated.data);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chat-report-dialog-title"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id="chat-report-dialog-title" className="text-lg font-semibold">
              {dict.dialogs.reportTitle}
            </h2>
            <p className="text-xs text-muted-foreground">
              {dict.dialogs.reportSubtitle}
            </p>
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

        <div className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="report-reason-select">
              {dict.dialogs.reasonCategoryLabel}
            </Label>
            <select
              id="report-reason-select"
              value={reasonCode}
              disabled={busy}
              onChange={(e) => setReasonCode(e.target.value as ChatReportReason)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {CHAT_REPORT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {dict.reportReasons[r]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="report-details-input">
              {dict.dialogs.reportDetailsLabel}
            </Label>
            <Textarea
              id="report-details-input"
              rows={3}
              value={details}
              disabled={busy}
              placeholder={dict.dialogs.reportDetailsPlaceholder}
              onChange={(e) => setDetails(e.target.value)}
            />
          </div>
        </div>

        {localError ? (
          <Alert variant="destructive" className="mt-4">
            <AlertCircle className="size-4" />
            <AlertDescription>{localError}</AlertDescription>
          </Alert>
        ) : null}

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
            {dict.dialogs.cancelBtn}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={() => void handleSubmit()}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            {dict.dialogs.submitReportBtn}
          </Button>
        </div>
      </div>
    </div>
  );
}

export interface BlockDialogProps {
  open: boolean;
  isUnblock: boolean;
  busy: boolean;
  dict: ChatDictionary;
  onClose: () => void;
  onConfirm: (reason?: string) => Promise<void>;
}

export function ChatBlockDialog({
  open,
  isUnblock,
  busy,
  dict,
  onClose,
  onConfirm,
}: BlockDialogProps) {
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason("");
      setLocalError(null);
    }
  }, [open, isUnblock]);

  if (!open) return null;

  const handleConfirm = async () => {
    if (!isUnblock) {
      const check = validateChatBlockInput({ reason });
      if (!check.success || !check.data) {
        const code = Object.values(check.errors)[0];
        setLocalError((code && dict.errors[code]) || dict.errors.invalidBlockReason);
        return;
      }
      await onConfirm(check.data.reason);
      return;
    }
    await onConfirm(undefined);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chat-block-dialog-title"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id="chat-block-dialog-title" className="text-lg font-semibold">
              {isUnblock ? dict.dialogs.unblockTitle : dict.dialogs.blockTitle}
            </h2>
            <p className="text-xs text-muted-foreground">
              {isUnblock
                ? dict.dialogs.unblockSubtitle
                : dict.dialogs.blockSubtitle}
            </p>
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

        {!isUnblock ? (
          <div className="mt-4 space-y-1.5">
            <Label htmlFor="block-reason-input">
              {dict.dialogs.blockReasonLabel}
            </Label>
            <Textarea
              id="block-reason-input"
              rows={2}
              value={reason}
              disabled={busy}
              placeholder={dict.dialogs.blockReasonPlaceholder}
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
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
            {dict.dialogs.cancelBtn}
          </Button>
          <Button
            type="button"
            variant={isUnblock ? "default" : "destructive"}
            disabled={busy}
            onClick={() => void handleConfirm()}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            {isUnblock
              ? dict.dialogs.confirmUnblockBtn
              : dict.dialogs.confirmBlockBtn}
          </Button>
        </div>
      </div>
    </div>
  );
}
