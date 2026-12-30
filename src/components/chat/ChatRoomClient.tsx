import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  Ban,
  Calendar,
  Check,
  CheckCheck,
  Clock,
  Flag,
  ImagePlus,
  IndianRupee,
  Loader2,
  Lock,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import type {
  ChatReportReason,
  ConversationDetailRow,
  SupportedLanguage,
} from "@/types";
import type { HydratedChatMessage } from "@/services/chat";
import {
  CHAT_PAGE_LIMIT,
  MAX_CHAT_ATTACHMENTS_PER_MESSAGE,
  validateChatAttachmentMetadata,
  validateSendChatMessageInput,
} from "@/lib/chat/validation";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { getBookingDictionary } from "@/lib/i18n/booking";
import { getChatDictionary } from "@/lib/i18n/chat";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { getVehicleDictionary } from "@/lib/i18n/vehicles";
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
import { Textarea } from "@/components/ui/textarea";
import LanguageToggle from "@/components/auth/LanguageToggle";
import BookingStatusBadge from "@/components/booking/BookingStatusBadge";
import { ChatBlockDialog, ChatReportDialog } from "./ChatSafetyDialogs";

interface StagedAttachment {
  storagePath: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  fileSizeBytes: number;
  originalFilename?: string;
  signedUrl: string | null;
}

interface OptimisticChatMessage extends HydratedChatMessage {
  deliveryState?: "sending" | "sent";
}

export interface ChatRoomClientProps {
  initialDetail: ConversationDetailRow;
  initialMessages: HydratedChatMessage[];
  initialHasMore: boolean;
  initialNextCursor: string | null;
  viewerId: string;
  initialLanguage?: SupportedLanguage;
  supabaseConfigured?: boolean;
}

export default function ChatRoomClient({
  initialDetail,
  initialMessages,
  initialHasMore,
  initialNextCursor,
  viewerId,
  initialLanguage = "en",
  supabaseConfigured = false,
}: ChatRoomClientProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [detail, setDetail] = useState<ConversationDetailRow>(initialDetail);
  const [messages, setMessages] = useState<OptimisticChatMessage[]>(
    initialMessages.map((m) => ({ ...m, deliveryState: "sent" }))
  );
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const [draftBody, setDraftBody] = useState("");
  const [stagedAttachments, setStagedAttachments] = useState<StagedAttachment[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [reportModal, setReportModal] = useState<{
    open: boolean;
    messageId: string | null;
  }>({ open: false, messageId: null });
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [safetyBusy, setSafetyBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const dict = getChatDictionary(language);
  const bookingDict = getBookingDictionary(language);
  const vehicleDict = getVehicleDictionary(language);
  const profileDict = getProfileDictionary(language);
  const workDict = getWorkDictionary(language);

  const markReadNow = async (latestMessageId?: string) => {
    try {
      await fetch(`/api/chat/${detail.id}/read`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(latestMessageId ? { messageId: latestMessageId } : {}),
      });
    } catch {
      // Ignore silent read-receipt errors cleanly
    }
  };

  const refreshMessages = async () => {
    try {
      const [detailRes, msgRes] = await Promise.all([
        fetch(`/api/chat/${detail.id}`),
        fetch(`/api/chat/${detail.id}/messages?limit=${CHAT_PAGE_LIMIT}`),
      ]);
      if (detailRes.ok) {
        const dJson = (await detailRes.json()) as {
          detail?: ConversationDetailRow;
        };
        if (dJson.detail) setDetail(dJson.detail);
      }
      if (msgRes.ok) {
        const mJson = (await msgRes.json()) as {
          messages?: HydratedChatMessage[];
          hasMore?: boolean;
          nextCursor?: string | null;
        };
        if (mJson.messages) {
          setMessages((prev) => {
            const pending = prev.filter((m) => m.deliveryState === "sending");
            const serverIds = new Set(mJson.messages!.map((m) => m.id));
            const serverClientIds = new Set(
              mJson.messages!.map((m) => m.clientMessageId).filter(Boolean)
            );
            const merged: OptimisticChatMessage[] = mJson.messages!.map((m) => ({
              ...m,
              deliveryState: "sent",
            }));
            for (const p of pending) {
              if (!serverIds.has(p.id) && !(p.clientMessageId && serverClientIds.has(p.clientMessageId))) {
                merged.push(p);
              }
            }
            return merged;
          });
          setHasMore(Boolean(mJson.hasMore));
          setNextCursor(mJson.nextCursor ?? null);
          const newest = mJson.messages[mJson.messages.length - 1];
          if (newest && newest.senderId !== viewerId) {
            void markReadNow(newest.id);
          }
        }
      }
    } catch {
      // Retain existing rendered messages on network blip
    }
  };

  // Mark latest message read when opening chat
  useEffect(() => {
    const last = initialMessages[initialMessages.length - 1];
    if (last && last.senderId !== viewerId) {
      void markReadNow(last.id);
    }
  }, [detail.id]);

  // Supabase Realtime subscriptions scoped cleanly to this conversation & linked booking
  useEffect(() => {
    if (!supabaseConfigured) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase || typeof supabase.channel !== "function") return;

    const channel = supabase
      .channel(`chat-room-${detail.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "chat_messages",
          filter: `conversation_id=eq.${detail.id}`,
        },
        () => {
          void refreshMessages();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "chat_message_reads",
          filter: `conversation_id=eq.${detail.id}`,
        },
        (payload) => {
          const rec = payload.new as { user_id?: string; last_read_at?: string } | undefined;
          if (rec?.user_id && rec.user_id !== viewerId && rec.last_read_at) {
            setDetail((prev) => ({
              ...prev,
              counterpart_last_read_at: rec.last_read_at ?? prev.counterpart_last_read_at,
            }));
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table:
            detail.booking_type === "vehicle"
              ? "vehicle_bookings"
              : "work_bookings",
          filter: `id=eq.${
            detail.booking_type === "vehicle"
              ? detail.vehicle_booking_id
              : detail.booking_id
          }`,
        },
        () => {
          void refreshMessages();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [
    supabaseConfigured,
    detail.id,
    detail.booking_type,
    detail.booking_id,
    detail.vehicle_booking_id,
    viewerId,
  ]);

  const handleLoadOlder = async () => {
    if (!nextCursor || loadingOlder) return;
    setLoadingOlder(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/chat/${detail.id}/messages?before=${encodeURIComponent(nextCursor)}&limit=${CHAT_PAGE_LIMIT}`
      );
      const json = (await res.json()) as {
        messages?: HydratedChatMessage[];
        hasMore?: boolean;
        nextCursor?: string | null;
        error?: string;
      };
      if (!res.ok || !json.messages) {
        setError(json.error ?? "Unable to load older messages.");
        return;
      }

      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const older = json.messages!
          .filter((m) => !existingIds.has(m.id))
          .map((m) => ({ ...m, deliveryState: "sent" as const }));
        return [...older, ...prev];
      });
      setHasMore(Boolean(json.hasMore));
      setNextCursor(json.nextCursor ?? null);
    } catch {
      setError("Unable to load older messages.");
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = "";
    if (!file) return;

    setError(null);
    if (stagedAttachments.length >= MAX_CHAT_ATTACHMENTS_PER_MESSAGE) {
      setError(dict.errors.tooManyChatAttachments);
      return;
    }

    const metaCheck = validateChatAttachmentMetadata({
      mimeType: file.type,
      sizeBytes: file.size,
    });
    if (!metaCheck.success) {
      const code = Object.values(metaCheck.errors)[0];
      setError((code && dict.errors[code]) || dict.errors.invalidChatAttachmentType);
      return;
    }

    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/chat/${detail.id}/attachments`, {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        attachment?: StagedAttachment;
        error?: string;
        errorCode?: string;
      };
      if (!res.ok || !json.attachment) {
        setError(
          (json.errorCode && dict.errors[json.errorCode]) ||
            json.error ||
            dict.errors.invalidChatAttachmentType
        );
        return;
      }

      setStagedAttachments((prev) => [...prev, json.attachment!]);
    } catch {
      setError(dict.errors.invalidChatAttachmentType);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const clientMessageId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const validated = validateSendChatMessageInput({
      body: draftBody,
      attachments: stagedAttachments.map(
        ({ storagePath, mimeType, fileSizeBytes, originalFilename }) => ({
          storagePath,
          mimeType,
          fileSizeBytes,
          originalFilename,
        })
      ),
      clientMessageId,
    });

    if (!validated.success || !validated.data) {
      const code = Object.values(validated.errors)[0];
      setError((code && dict.errors[code]) || dict.errors.chatMessageEmpty);
      return;
    }

    // Capture snapshots for safe rollback if send fails
    const prevDraft = draftBody;
    const prevStaged = [...stagedAttachments];
    const tempId = `optimistic-${clientMessageId}`;
    const nowIso = new Date().toISOString();

    const optimisticMsg: OptimisticChatMessage = {
      id: tempId,
      conversationId: detail.id,
      senderId: viewerId,
      body: validated.data.body ?? null,
      hasAttachments: prevStaged.length > 0,
      clientMessageId,
      deliveredAt: nowIso,
      createdAt: nowIso,
      deliveryState: "sending",
      attachments: prevStaged.map((att, idx) => ({
        id: `temp-att-${idx}`,
        storagePath: att.storagePath,
        mimeType: att.mimeType,
        fileSizeBytes: att.fileSizeBytes,
        originalFilename: att.originalFilename ?? null,
        createdAt: nowIso,
        signedUrl: att.signedUrl,
      })),
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    setDraftBody("");
    setStagedAttachments([]);
    setSending(true);

    try {
      const res = await fetch(`/api/chat/${detail.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated.data),
      });

      const json = (await res.json()) as {
        message?: HydratedChatMessage;
        error?: string;
        errors?: Record<string, string>;
      };

      if (!res.ok || !json.message) {
        // Safe rollback: remove optimistic bubble and restore user's typed draft + attachments
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setDraftBody((curr) => curr || prevDraft);
        setStagedAttachments((curr) => (curr.length ? curr : prevStaged));

        const errCode = json.errors ? Object.values(json.errors)[0] : undefined;
        setError(
          (errCode && dict.errors[errCode]) ||
            json.error ||
            dict.room.deliveryFailedRollback
        );
        return;
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempId ? { ...json.message!, deliveryState: "sent" } : m
        )
      );
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setDraftBody((curr) => curr || prevDraft);
      setStagedAttachments((curr) => (curr.length ? curr : prevStaged));
      setError(dict.room.deliveryFailedRollback);
    } finally {
      setSending(false);
    }
  };

  const handleToggleBlock = async (reason?: string) => {
    setSafetyBusy(true);
    setError(null);
    setNotice(null);

    try {
      const isUnblocking = detail.blocked_by_me;
      const res = await fetch(`/api/chat/${detail.id}/block`, {
        method: isUnblocking ? "DELETE" : "POST",
        headers: isUnblocking ? undefined : { "Content-Type": "application/json" },
        body: isUnblocking ? undefined : JSON.stringify({ reason }),
      });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Unable to update block setting.");
        return;
      }

      setDetail((prev) => ({
        ...prev,
        blocked_by_me: !isUnblocking,
      }));
      setNotice(isUnblocking ? dict.room.unblockSuccess : dict.room.blockSuccess);
      setBlockModalOpen(false);
    } catch {
      setError("Unable to update block setting.");
    } finally {
      setSafetyBusy(false);
    }
  };

  const handleSubmitReport = async (payload: {
    reasonCode: ChatReportReason;
    details: string;
    messageId?: string;
  }) => {
    setSafetyBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(`/api/chat/${detail.id}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Unable to submit report.");
        return;
      }

      setNotice(dict.room.reportSuccess);
      setReportModal({ open: false, messageId: null });
    } catch {
      setError("Unable to submit report.");
    } finally {
      setSafetyBusy(false);
    }
  };

  const composerDisabled =
    detail.is_read_only || detail.blocked_by_me || detail.blocked_by_counterpart;

  const isBlocked = detail.blocked_by_me || detail.blocked_by_counterpart;
  const area = [detail.post_village, detail.post_taluk, detail.post_district]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <a href="/chat">{dict.room.backToMessages}</a>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <a
              href={
                detail.booking_type === "vehicle"
                  ? `/vehicle-bookings/${detail.vehicle_booking_id}`
                  : `/bookings/${detail.booking_id}`
              }
            >
              {dict.room.viewBookingDetails}
            </a>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setBlockModalOpen(true)}
          >
            <Ban className="size-3.5" />
            {detail.blocked_by_me ? dict.room.unblockUser : dict.room.blockUser}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setReportModal({ open: true, messageId: null })}
          >
            <Flag className="size-3.5" />
            {dict.room.reportChat}
          </Button>
          <LanguageToggle language={language} onChange={setLanguage} />
        </div>
      </div>

      {/* Linked Booking Summary Panel */}
      <Card className="shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {dict.room.bookingSummaryTitle}
                </span>
                <BookingStatusBadge
                  status={detail.booking_status}
                  label={
                    detail.booking_type === "vehicle"
                      ? vehicleDict.bookingStatuses[
                          detail.booking_status as keyof typeof vehicleDict.bookingStatuses
                        ] ?? detail.booking_status
                      : bookingDict.statuses[
                          detail.booking_status as keyof typeof bookingDict.statuses
                        ] ?? detail.booking_status
                  }
                />
              </div>
              <CardTitle className="text-lg">{detail.post_title}</CardTitle>
              <CardDescription className="flex flex-wrap items-center gap-2 text-xs">
                <span>
                  {detail.counterpart_name} (
                  {[detail.counterpart_taluk, detail.counterpart_district]
                    .filter(Boolean)
                    .join(", ") || "Karnataka"}
                  )
                </span>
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
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-2 text-xs text-muted-foreground">
          <div className="flex flex-wrap gap-4">
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-3.5 text-primary" />
              {detail.scheduled_start_date}
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <IndianRupee className="size-3.5 text-primary" />₹
              {detail.agreed_wage_amount} (
              {detail.booking_type === "vehicle"
                ? profileDict.vehicleOwner.rentalUnits[
                    detail.agreed_wage_type as keyof typeof profileDict.vehicleOwner.rentalUnits
                  ] ?? detail.agreed_wage_type
                : workDict.wageTypes[
                    detail.agreed_wage_type as keyof typeof workDict.wageTypes
                  ] ?? detail.agreed_wage_type}
              )
            </span>
            {detail.agreed_duration_value && detail.agreed_duration_unit ? (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" />
                {detail.agreed_duration_value}{" "}
                {workDict.durationUnits[detail.agreed_duration_unit]}
              </span>
            ) : null}
            {area ? <span>{area}</span> : null}
          </div>
          <p>{dict.room.privacyNotice}</p>
        </CardContent>
      </Card>

      {detail.is_read_only ? (
        <Alert>
          <Lock className="size-4" />
          <AlertDescription>{dict.room.readOnlyNotice}</AlertDescription>
        </Alert>
      ) : null}

      {isBlocked ? (
        <Alert variant="destructive">
          <Ban className="size-4" />
          <AlertDescription>
            {detail.blocked_by_me
              ? dict.room.blockedByMeNotice
              : dict.room.blockedByCounterpartNotice}
          </AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {notice ? (
        <Alert variant="success">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      {/* Chat Messages Container */}
      <Card className="shadow-sm">
        <CardContent className="space-y-4 p-4 sm:p-5">
          {hasMore ? (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loadingOlder}
                onClick={() => void handleLoadOlder()}
              >
                {loadingOlder ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    {dict.room.loadingOlder}
                  </>
                ) : (
                  dict.room.loadOlder
                )}
              </Button>
            </div>
          ) : null}

          <div className="max-h-[28rem] space-y-3 overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                {dict.room.noMessagesYet}
              </p>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderId === viewerId;
                const isReadByCounterpart =
                  isMine &&
                  msg.deliveryState !== "sending" &&
                  Boolean(detail.counterpart_last_read_at) &&
                  new Date(detail.counterpart_last_read_at!).getTime() >=
                    new Date(msg.createdAt).getTime();

                return (
                  <div
                    key={msg.id}
                    className={
                      isMine ? "flex justify-end" : "flex justify-start"
                    }
                  >
                    <div
                      className={
                        isMine
                          ? "max-w-[85%] rounded-2xl bg-primary px-4 py-2.5 text-sm text-primary-foreground sm:max-w-[75%]"
                          : "max-w-[85%] rounded-2xl border border-border bg-muted/40 px-4 py-2.5 text-sm text-foreground sm:max-w-[75%]"
                      }
                    >
                      {msg.body ? (
                        <p className="whitespace-pre-wrap break-words">
                          {msg.body}
                        </p>
                      ) : null}

                      {msg.attachments.length > 0 ? (
                        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {msg.attachments.map((att) =>
                            att.signedUrl ? (
                              <a
                                key={att.id}
                                href={att.signedUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="block overflow-hidden rounded-lg border border-black/15"
                              >
                                <img
                                  src={att.signedUrl}
                                  alt={att.originalFilename ?? "Attachment"}
                                  className="h-36 w-full object-cover"
                                />
                              </a>
                            ) : (
                              <div
                                key={att.id}
                                className="rounded border border-current/25 px-2 py-1 text-xs"
                              >
                                {att.originalFilename ?? "Image attachment"}
                              </div>
                            )
                          )}
                        </div>
                      ) : null}

                      <div
                        className={
                          isMine
                            ? "mt-1.5 flex items-center justify-end gap-1.5 text-[10px] opacity-85"
                            : "mt-1.5 flex items-center justify-between gap-3 text-[10px] text-muted-foreground"
                        }
                      >
                        <span>
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>

                        {isMine ? (
                          <span className="inline-flex items-center gap-0.5 font-medium">
                            {msg.deliveryState === "sending" ? (
                              dict.room.sendingStatus
                            ) : isReadByCounterpart ? (
                              <>
                                <CheckCheck className="size-3" />
                                {dict.room.readReceipt}
                              </>
                            ) : (
                              <>
                                <Check className="size-3" />
                                {dict.room.sentReceipt}
                              </>
                            )}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setReportModal({ open: true, messageId: msg.id })
                            }
                            className="inline-flex items-center gap-0.5 hover:text-destructive cursor-pointer"
                          >
                            <Flag className="size-2.5" />
                            {dict.room.reportMessage}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Staged image attachment previews */}
          {stagedAttachments.length > 0 ? (
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              {stagedAttachments.map((att) => (
                <div
                  key={att.storagePath}
                  className="relative overflow-hidden rounded-lg border border-border bg-muted/20"
                >
                  {att.signedUrl ? (
                    <img
                      src={att.signedUrl}
                      alt={att.originalFilename ?? "Preview"}
                      className="h-16 w-16 object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-24 items-center justify-center px-2 text-[11px]">
                      {att.originalFilename ?? "Image"}
                    </div>
                  )}
                  <button
                    type="button"
                    aria-label={dict.room.removeAttachment}
                    onClick={() =>
                      setStagedAttachments((prev) =>
                        prev.filter((a) => a.storagePath !== att.storagePath)
                      )
                    }
                    className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white hover:bg-black cursor-pointer"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {/* Message Composer */}
          <form onSubmit={handleSend} noValidate className="space-y-3 border-t border-border pt-3">
            <Textarea
              aria-label={dict.room.composerPlaceholder}
              placeholder={dict.room.composerPlaceholder}
              value={draftBody}
              rows={3}
              disabled={composerDisabled || sending}
              onChange={(e) => setDraftBody(e.target.value)}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={composerDisabled || uploadingImage}
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    composerDisabled ||
                    uploadingImage ||
                    stagedAttachments.length >= MAX_CHAT_ATTACHMENTS_PER_MESSAGE
                  }
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploadingImage ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      {dict.room.uploadingAttachment}
                    </>
                  ) : (
                    <>
                      <ImagePlus className="size-3.5" />
                      {dict.room.attachImage}
                    </>
                  )}
                </Button>
                <span className="text-[11px] text-muted-foreground">
                  {draftBody.length} / {dict.room.charLimitHint}
                </span>
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={composerDisabled || sending || uploadingImage}
              >
                {sending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Send className="size-3.5" />
                )}
                {dict.room.sendButton}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <ChatReportDialog
        open={reportModal.open}
        messageId={reportModal.messageId}
        busy={safetyBusy}
        dict={dict}
        onClose={() => setReportModal({ open: false, messageId: null })}
        onSubmit={handleSubmitReport}
      />

      <ChatBlockDialog
        open={blockModalOpen}
        isUnblock={detail.blocked_by_me}
        busy={safetyBusy}
        dict={dict}
        onClose={() => setBlockModalOpen(false)}
        onConfirm={handleToggleBlock}
      />
    </div>
  );
}
