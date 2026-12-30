import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";
import type {
  AdminFraudAlertItemRow,
  FraudAlertStatus,
  SupportedLanguage,
} from "@/types";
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

export interface AdminFraudAlertsClientProps {
  initialAlerts: AdminFraudAlertItemRow[];
  language: SupportedLanguage;
}

export default function AdminFraudAlertsClient({
  initialAlerts,
  language,
}: AdminFraudAlertsClientProps) {
  const [alerts, setAlerts] = useState<AdminFraudAlertItemRow[]>(initialAlerts);
  const [statusFilter, setStatusFilter] = useState("all");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dict = getAdminDictionary(language);

  const reload = async (nextFilter = statusFilter) => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = nextFilter === "all" ? "" : `?status=${encodeURIComponent(nextFilter)}`;
      const res = await fetch(`/api/admin/fraud-alerts${qs}`);
      const payload = (await res.json()) as {
        alerts?: AdminFraudAlertItemRow[];
        error?: string;
      };
      if (!res.ok || !payload.alerts) {
        setError(payload.error ?? dict.common.actionFailed);
      } else {
        setAlerts(payload.alerts);
      }
    } catch {
      setError(dict.common.actionFailed);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRunScan = async () => {
    setIsScanning(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/fraud-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "scan" }),
      });
      const payload = (await res.json()) as {
        newAlertsCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error ?? dict.common.actionFailed);
      } else {
        setNotice(`${dict.fraud.scanSuccessPrefix} ${payload.newAlertsCount ?? 0}`);
        await reload();
      }
    } catch {
      setError(dict.common.actionFailed);
    } finally {
      setIsScanning(false);
    }
  };

  const handleReview = async (
    alertId: string,
    nextStatus: Exclude<FraudAlertStatus, "open">
  ) => {
    setError(null);
    setNotice(null);
    setBusyId(alertId);
    try {
      const res = await fetch("/api/admin/fraud-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alertId,
          nextStatus,
          notes: notes[alertId] ?? "",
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

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {dict.fraud.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{dict.fraud.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            disabled={isScanning}
            onClick={() => void handleRunScan()}
          >
            {isScanning ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>{dict.fraud.scanning}</span>
              </>
            ) : (
              <>
                <ScanSearch className="size-4" />
                <span>{dict.fraud.scanNow}</span>
              </>
            )}
          </Button>
          <select
            value={statusFilter}
            onChange={(e) => {
              const next = e.target.value;
              setStatusFilter(next);
              void reload(next);
            }}
            aria-label="Filter alert status"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">{dict.fraud.filterAll}</option>
            <option value="open">{dict.fraud.statuses.open}</option>
            <option value="reviewed">{dict.fraud.statuses.reviewed}</option>
            <option value="dismissed_false_positive">
              {dict.fraud.statuses.dismissed_false_positive}
            </option>
            <option value="resolved">{dict.fraud.statuses.resolved}</option>
          </select>
          <Button type="button" variant="outline" size="sm" disabled={isLoading} onClick={() => void reload()}>
            {dict.common.refresh}
          </Button>
        </div>
      </div>

      <AdminNav activeSection="fraud-alerts" language={language} />

      <Alert>
        <ShieldCheck className="size-4" />
        <AlertDescription>{dict.fraud.humanReviewNotice}</AlertDescription>
      </Alert>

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

      {alerts.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {dict.fraud.empty}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {alerts.map((al) => (
            <Card key={al.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                      <AlertTriangle className="size-4 text-primary" />
                      <span>{dict.fraud.signals[al.signal_type]}</span>
                      <Badge
                        variant={
                          al.severity === "high"
                            ? "destructive"
                            : al.severity === "medium"
                            ? "secondary"
                            : "outline"
                        }
                      >
                        {dict.fraud.severities[al.severity]}
                      </Badge>
                    </CardTitle>
                    <CardDescription className="mt-1">
                      {al.target_user_name ? `${al.target_user_name} · ` : ""}
                      {new Date(al.created_at).toLocaleString(
                        language === "kn" ? "kn-IN" : "en-IN"
                      )}
                    </CardDescription>
                  </div>
                  <Badge
                    variant={
                      al.status === "dismissed_false_positive" || al.status === "resolved"
                        ? "outline"
                        : "destructive"
                    }
                  >
                    {dict.fraud.statuses[al.status]}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <p className="text-sm text-foreground">{al.reason}</p>

                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    {dict.fraud.evidenceLabel}
                  </p>
                  <pre className="mt-1 overflow-x-auto text-xs text-muted-foreground">
                    {JSON.stringify(al.evidence_summary, null, 2)}
                  </pre>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">
                    {dict.fraud.notesLabel}
                  </label>
                  <Textarea
                    rows={2}
                    value={notes[al.id] ?? al.review_notes ?? ""}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [al.id]: e.target.value }))
                    }
                    placeholder={dict.fraud.notesPlaceholder}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === al.id}
                    onClick={() => void handleReview(al.id, "reviewed")}
                  >
                    {dict.fraud.markReviewed}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={busyId === al.id}
                    onClick={() => void handleReview(al.id, "dismissed_false_positive")}
                  >
                    {dict.fraud.dismissFalsePositive}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyId === al.id}
                    onClick={() => void handleReview(al.id, "resolved")}
                  >
                    {busyId === al.id ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      dict.fraud.resolveAlert
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
