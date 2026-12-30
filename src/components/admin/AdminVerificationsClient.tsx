import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import type {
  AdminVerificationRequestItemRow,
  SupportedLanguage,
  VerificationRequestStatus,
} from "@/types";
import { getAdminDictionary } from "@/lib/i18n/admin";
import { getAuthDictionary } from "@/lib/i18n/auth";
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

export interface AdminVerificationsClientProps {
  initialRequests: AdminVerificationRequestItemRow[];
  language: SupportedLanguage;
}

export default function AdminVerificationsClient({
  initialRequests,
  language,
}: AdminVerificationsClientProps) {
  const [requests, setRequests] =
    useState<AdminVerificationRequestItemRow[]>(initialRequests);
  const [statusFilter, setStatusFilter] = useState("all");
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [signedLinks, setSignedLinks] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dict = getAdminDictionary(language);
  const authDict = getAuthDictionary(language);

  const reload = async (nextFilter = statusFilter) => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = nextFilter === "all" ? "" : `?status=${encodeURIComponent(nextFilter)}`;
      const res = await fetch(`/api/admin/verifications${qs}`);
      const payload = (await res.json()) as {
        requests?: AdminVerificationRequestItemRow[];
        error?: string;
      };
      if (!res.ok || !payload.requests) {
        setError(payload.error ?? dict.common.actionFailed);
      } else {
        setRequests(payload.requests);
      }
    } catch {
      setError(dict.common.actionFailed);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenSignedDoc = async (requestId: string, storagePath: string) => {
    setError(null);
    try {
      const res = await fetch("/api/admin/verifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "signed_url", requestId, storagePath }),
      });
      const payload = (await res.json()) as {
        signedUrl?: string;
        error?: string;
      };
      if (!res.ok || !payload.signedUrl) {
        setError(payload.error ?? dict.common.actionFailed);
      } else {
        setSignedLinks((prev) => ({ ...prev, [storagePath]: payload.signedUrl! }));
      }
    } catch {
      setError(dict.common.actionFailed);
    }
  };

  const handleDecision = async (
    requestId: string,
    nextStatus: Exclude<VerificationRequestStatus, "pending">
  ) => {
    setError(null);
    setNotice(null);
    setBusyId(requestId);
    try {
      const res = await fetch("/api/admin/verifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId,
          nextStatus,
          reason: reasons[requestId] ?? "",
          notes: notes[requestId] ?? "",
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
            {dict.verifications.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {dict.verifications.subtitle}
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
            aria-label="Filter verification status"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">{dict.verifications.filterAll}</option>
            <option value="pending">{dict.verifications.statuses.pending}</option>
            <option value="needs_info">{dict.verifications.statuses.needs_info}</option>
            <option value="approved">{dict.verifications.statuses.approved}</option>
            <option value="rejected">{dict.verifications.statuses.rejected}</option>
          </select>
          <Button type="button" variant="outline" size="sm" disabled={isLoading} onClick={() => void reload()}>
            {dict.common.refresh}
          </Button>
        </div>
      </div>

      <AdminNav activeSection="verifications" language={language} />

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

      {requests.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {dict.verifications.empty}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => (
            <Card key={req.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                      <span>{req.full_name}</span>
                      <Badge variant="outline">
                        {authDict.roles[req.requested_role].label}
                      </Badge>
                    </CardTitle>
                    <CardDescription className="mt-1">
                      {[req.email, req.phone_masked, [req.village, req.taluk, req.district, req.state].filter(Boolean).join(", ")]
                        .filter(Boolean)
                        .join(" · ")}
                    </CardDescription>
                  </div>
                  <Badge
                    variant={
                      req.status === "approved"
                        ? "default"
                        : req.status === "rejected"
                        ? "destructive"
                        : "secondary"
                    }
                  >
                    {dict.verifications.statuses[req.status]}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {req.submission_notes ? (
                  <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
                    <p className="text-xs font-medium text-muted-foreground">
                      {dict.verifications.userNotes}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap">{req.submission_notes}</p>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    {dict.verifications.submittedDocs}
                  </p>
                  {req.document_paths.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {dict.verifications.noDocsAttached}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {req.document_paths.map((docPath) => (
                        <div key={docPath} className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleOpenSignedDoc(req.id, docPath)}
                          >
                            <FileText className="size-3.5" />
                            <span>{dict.verifications.viewDoc}</span>
                          </Button>
                          {signedLinks[docPath] ? (
                            <a
                              href={signedLinks[docPath]}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-primary underline"
                            >
                              <span>Open</span>
                              <ExternalLink className="size-3" />
                            </a>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">
                      {dict.verifications.reasonLabel}
                    </label>
                    <Textarea
                      rows={2}
                      value={reasons[req.id] ?? req.decision_reason ?? ""}
                      onChange={(e) =>
                        setReasons((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      placeholder={dict.verifications.reasonPlaceholder}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">
                      {dict.verifications.internalNotesLabel}
                    </label>
                    <Textarea
                      rows={2}
                      value={notes[req.id] ?? req.admin_notes ?? ""}
                      onChange={(e) =>
                        setNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      placeholder={dict.verifications.internalNotesPlaceholder}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyId === req.id}
                    onClick={() => void handleDecision(req.id, "approved")}
                  >
                    {busyId === req.id ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="size-4" />
                    )}
                    <span>{dict.verifications.approve}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === req.id}
                    onClick={() => void handleDecision(req.id, "needs_info")}
                  >
                    {dict.verifications.requestInfo}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={busyId === req.id}
                    onClick={() => void handleDecision(req.id, "rejected")}
                  >
                    <ShieldX className="size-4" />
                    <span>{dict.verifications.reject}</span>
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
