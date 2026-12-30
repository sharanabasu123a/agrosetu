import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Scale, XCircle } from "lucide-react";
import type { AdminBookingDisputeItemRow, SupportedLanguage } from "@/types";
import type { DisputeResolutionAction } from "@/lib/admin/validation";
import { getAdminDictionary } from "@/lib/i18n/admin";
import AdminNav from "./AdminNav";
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

export interface AdminDisputesClientProps {
  initialDisputes: AdminBookingDisputeItemRow[];
  language: SupportedLanguage;
}

export default function AdminDisputesClient({
  initialDisputes,
  language,
}: AdminDisputesClientProps) {
  const [disputes, setDisputes] =
    useState<AdminBookingDisputeItemRow[]>(initialDisputes);
  const [kindFilter, setKindFilter] = useState<"all" | "work" | "vehicle">("all");
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dict = getAdminDictionary(language);

  const reload = async (nextKind = kindFilter) => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = nextKind === "all" ? "" : `?kind=${encodeURIComponent(nextKind)}`;
      const res = await fetch(`/api/admin/disputes${qs}`);
      const payload = (await res.json()) as {
        disputes?: AdminBookingDisputeItemRow[];
        error?: string;
      };
      if (!res.ok || !payload.disputes) {
        setError(payload.error ?? dict.common.actionFailed);
      } else {
        setDisputes(payload.disputes);
      }
    } catch {
      setError(dict.common.actionFailed);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResolve = async (
    bookingKind: "work" | "vehicle",
    bookingId: string,
    action: DisputeResolutionAction
  ) => {
    setError(null);
    setNotice(null);
    setBusyId(bookingId);
    try {
      const res = await fetch("/api/admin/disputes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingKind,
          bookingId,
          action,
          reason: reasons[bookingId] ?? "",
        }),
      });
      const payload = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(payload.error ?? dict.common.actionFailed);
      } else {
        setNotice(dict.common.actionSuccess);
        await reload();
      }
    } catch {
      setError(dict.common.actionFailed);
    } finally {
      setBusyId(null);
    }
  };

  const workDisputes = disputes.filter((d) => d.booking_kind_out === "work");
  const vehicleDisputes = disputes.filter((d) => d.booking_kind_out === "vehicle");

  const renderDisputeCard = (d: AdminBookingDisputeItemRow) => (
    <Card key={`${d.booking_kind_out}-${d.booking_id}`}>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
              <Scale className="size-4 text-primary" />
              <span>{d.title}</span>
              <Badge variant="outline">
                {d.booking_kind_out === "work"
                  ? dict.disputes.workKind
                  : dict.disputes.vehicleKind}
              </Badge>
            </CardTitle>
            <CardDescription className="mt-1">
              {dict.disputes.farmerLabel}: {d.farmer_name} ·{" "}
              {dict.disputes.counterpartLabel}: {d.counterpart_name} ·{" "}
              {dict.disputes.agreedLabel}: ₹{d.agreed_amount} ({d.rate_unit})
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={
                d.booking_kind_out === "work"
                  ? `/bookings/${d.booking_id}`
                  : `/vehicle-bookings/${d.booking_id}`
              }
              className="text-xs font-medium text-primary hover:underline"
            >
              Details
            </a>
            <Badge variant="destructive">Disputed</Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {d.dispute_reason ? (
          <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
            <p className="text-xs font-medium text-muted-foreground">
              {dict.disputes.disputeReasonLabel}
            </p>
            <p className="mt-1 whitespace-pre-wrap">{d.dispute_reason}</p>
          </div>
        ) : null}

        <div className="space-y-1">
          <label className="text-xs font-medium text-foreground">
            {dict.disputes.resolutionReasonLabel}
          </label>
          <Textarea
            rows={2}
            value={reasons[d.booking_id] ?? ""}
            onChange={(e) =>
              setReasons((prev) => ({
                ...prev,
                [d.booking_id]: e.target.value,
              }))
            }
            placeholder={dict.disputes.resolutionReasonPlaceholder}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={busyId === d.booking_id}
            onClick={() =>
              void handleResolve(
                d.booking_kind_out,
                d.booking_id,
                "resolve_complete"
              )
            }
          >
            {busyId === d.booking_id ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CheckCircle2 className="size-4" />
            )}
            <span>{dict.disputes.resolveComplete}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={busyId === d.booking_id}
            onClick={() =>
              void handleResolve(
                d.booking_kind_out,
                d.booking_id,
                "resolve_cancel"
              )
            }
          >
            <XCircle className="size-4" />
            <span>{dict.disputes.resolveCancel}</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {dict.disputes.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {dict.disputes.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["all", dict.disputes.allKinds],
              ["work", dict.disputes.workKind],
              ["vehicle", dict.disputes.vehicleKind],
            ] as const
          ).map(([key, label]) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={kindFilter === key ? "default" : "outline"}
              onClick={() => {
                setKindFilter(key);
                void reload(key);
              }}
            >
              {label}
            </Button>
          ))}
          <Button type="button" variant="outline" size="sm" disabled={isLoading} onClick={() => void reload()}>
            {dict.common.refresh}
          </Button>
        </div>
      </div>

      <AdminNav activeSection="disputes" language={language} />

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

      {kindFilter === "all" || kindFilter === "work" ? (
        <section aria-label={dict.disputes.workKind} className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">
              {dict.disputes.workKind} ({workDisputes.length})
            </h2>
          </div>
          {workDisputes.length === 0 ? (
            <Card>
              <CardContent className="py-6 text-center text-sm text-muted-foreground">
                {dict.disputes.empty}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">{workDisputes.map(renderDisputeCard)}</div>
          )}
        </section>
      ) : null}

      {kindFilter === "all" || kindFilter === "vehicle" ? (
        <section aria-label={dict.disputes.vehicleKind} className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">
              {dict.disputes.vehicleKind} ({vehicleDisputes.length})
            </h2>
          </div>
          {vehicleDisputes.length === 0 ? (
            <Card>
              <CardContent className="py-6 text-center text-sm text-muted-foreground">
                {dict.disputes.empty}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">{vehicleDisputes.map(renderDisputeCard)}</div>
          )}
        </section>
      ) : null}
    </div>
  );
}
