import { useState } from "react";
import { AlertCircle, CheckCircle2, Flag, Loader2, ShieldAlert } from "lucide-react";
import type {
  AdminChatReportItemRow,
  ChatReportStatus,
  SupportedLanguage,
} from "@/types";
import type { ChatReportAccountAction } from "@/lib/admin/validation";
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

export interface AdminReportsClientProps {
  initialReports: AdminChatReportItemRow[];
  language: SupportedLanguage;
}

export default function AdminReportsClient({
  initialReports,
  language,
}: AdminReportsClientProps) {
  const [reports, setReports] = useState<AdminChatReportItemRow[]>(initialReports);
  const [statusFilter, setStatusFilter] = useState("all");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [accountActions, setAccountActions] = useState<
    Record<string, ChatReportAccountAction>
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dict = getAdminDictionary(language);

  const reload = async (nextFilter = statusFilter) => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = nextFilter === "all" ? "" : `?status=${encodeURIComponent(nextFilter)}`;
      const res = await fetch(`/api/admin/reports${qs}`);
      const payload = (await res.json()) as {
        reports?: AdminChatReportItemRow[];
        error?: string;
      };
      if (!res.ok || !payload.reports) {
        setError(payload.error ?? dict.common.actionFailed);
      } else {
        setReports(payload.reports);
      }
    } catch {
      setError(dict.common.actionFailed);
    } finally {
      setIsLoading(false);
    }
  };

  const handleModerate = async (
    reportId: string,
    nextStatus: Exclude<ChatReportStatus, "open">
  ) => {
    setError(null);
    setNotice(null);
    setBusyId(reportId);
    try {
      const res = await fetch("/api/admin/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId,
          nextStatus,
          notes: notes[reportId] ?? "",
          accountAction: accountActions[reportId] ?? "none",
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
            {dict.reports.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {dict.reports.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              const next = e.target.value;
              setStatusFilter(next);
              void reload(next);
            }}
            aria-label="Filter report status"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">{dict.reports.filterAll}</option>
            <option value="open">{dict.reports.statuses.open}</option>
            <option value="reviewed">{dict.reports.statuses.reviewed}</option>
            <option value="resolved">{dict.reports.statuses.resolved}</option>
            <option value="dismissed">{dict.reports.statuses.dismissed}</option>
          </select>
          <Button type="button" variant="outline" size="sm" disabled={isLoading} onClick={() => void reload()}>
            {dict.common.refresh}
          </Button>
        </div>
      </div>

      <AdminNav activeSection="reports" language={language} />

      <Alert>
        <ShieldAlert className="size-4" />
        <AlertDescription>{dict.reports.evidenceImmutabilityNote}</AlertDescription>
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

      {reports.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {dict.reports.empty}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {reports.map((rep) => (
            <Card key={rep.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                      <Flag className="size-4 text-destructive" />
                      <span>
                        {dict.reports.reportedUser}: {rep.reported_user_name}
                      </span>
                      <Badge variant="outline">{rep.reason_code}</Badge>
                      {!rep.reported_user_active ? (
                        <Badge variant="destructive">{dict.users.suspendedBadge}</Badge>
                      ) : null}
                    </CardTitle>
                    <CardDescription className="mt-1">
                      {dict.reports.reporter}: {rep.reporter_name} ·{" "}
                      {new Date(rep.created_at).toLocaleString(
                        language === "kn" ? "kn-IN" : "en-IN"
                      )}
                    </CardDescription>
                  </div>
                  <Badge
                    variant={
                      rep.status === "resolved"
                        ? "default"
                        : rep.status === "dismissed"
                        ? "secondary"
                        : "destructive"
                    }
                  >
                    {dict.reports.statuses[rep.status]}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="rounded-lg border border-border bg-muted/20 p-3 text-sm">
                  <p className="text-xs font-medium text-muted-foreground">
                    {dict.reports.details}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap">{rep.details}</p>
                </div>

                <div className="rounded-lg border border-border bg-muted/40 p-3">
                  <p className="text-xs font-semibold text-foreground">
                    {dict.reports.evidenceTitle}
                  </p>
                  <pre className="mt-2 max-h-52 overflow-auto rounded bg-background p-2 text-xs text-muted-foreground">
                    {JSON.stringify(rep.evidence_snapshot, null, 2)}
                  </pre>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">
                      {dict.reports.moderationNotes}
                    </label>
                    <Textarea
                      rows={2}
                      value={notes[rep.id] ?? rep.moderation_notes ?? ""}
                      onChange={(e) =>
                        setNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                      }
                      placeholder={dict.reports.moderationNotesPlaceholder}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">
                      {dict.reports.accountActionLabel}
                    </label>
                    <select
                      value={accountActions[rep.id] ?? "none"}
                      onChange={(e) =>
                        setAccountActions((prev) => ({
                          ...prev,
                          [rep.id]: e.target.value as ChatReportAccountAction,
                        }))
                      }
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="none">{dict.reports.accountActions.none}</option>
                      <option value="warned">{dict.reports.accountActions.warned}</option>
                      <option value="suspend_reported">
                        {dict.reports.accountActions.suspend_reported}
                      </option>
                      <option value="restore_reported">
                        {dict.reports.accountActions.restore_reported}
                      </option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === rep.id}
                    onClick={() => void handleModerate(rep.id, "reviewed")}
                  >
                    {dict.reports.markReviewed}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyId === rep.id}
                    onClick={() => void handleModerate(rep.id, "resolved")}
                  >
                    {busyId === rep.id ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      dict.reports.resolveReport
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={busyId === rep.id}
                    onClick={() => void handleModerate(rep.id, "dismissed")}
                  >
                    {dict.reports.dismissReport}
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
