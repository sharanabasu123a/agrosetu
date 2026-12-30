import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  Loader2,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import type {
  AdminVehicleDocumentItemRow,
  SupportedLanguage,
  VehicleDocReviewStatus,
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

export interface AdminVehiclesModerationClientProps {
  initialDocuments: AdminVehicleDocumentItemRow[];
  language: SupportedLanguage;
}

export default function AdminVehiclesModerationClient({
  initialDocuments,
  language,
}: AdminVehiclesModerationClientProps) {
  const [documents, setDocuments] =
    useState<AdminVehicleDocumentItemRow[]>(initialDocuments);
  const [statusFilter, setStatusFilter] = useState("all");
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [signedPreviewUrls, setSignedPreviewUrls] = useState<Record<string, string>>({});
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
      const res = await fetch(`/api/admin/vehicles${qs}`);
      const payload = (await res.json()) as {
        documents?: AdminVehicleDocumentItemRow[];
        error?: string;
      };
      if (!res.ok || !payload.documents) {
        setError(payload.error ?? dict.common.actionFailed);
      } else {
        setDocuments(payload.documents);
      }
    } catch {
      setError(dict.common.actionFailed);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestSignedUrl = async (docId: string) => {
    setError(null);
    setNotice(null);
    setBusyId(docId);
    try {
      const res = await fetch("/api/admin/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "signed_url", documentId: docId }),
      });
      const payload = (await res.json()) as {
        signedUrl?: string;
        error?: string;
      };
      if (!res.ok || !payload.signedUrl) {
        setError(payload.error ?? dict.common.actionFailed);
      } else {
        setSignedPreviewUrls((prev) => ({ ...prev, [docId]: payload.signedUrl! }));
        setNotice(dict.vehicles.signedDocNotice);
      }
    } catch {
      setError(dict.common.actionFailed);
    } finally {
      setBusyId(null);
    }
  };

  const handleDecision = async (
    documentId: string,
    nextStatus: Exclude<VehicleDocReviewStatus, "pending">
  ) => {
    setError(null);
    setNotice(null);
    setBusyId(documentId);
    try {
      const res = await fetch("/api/admin/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "decision",
          documentId,
          nextStatus,
          reason: reasons[documentId] ?? "",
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
            {dict.vehicles.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {dict.vehicles.subtitle}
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
            aria-label="Filter vehicle document review state"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">{dict.vehicles.filterAll}</option>
            <option value="pending">{dict.vehicles.docStatuses.pending}</option>
            <option value="needs_info">{dict.vehicles.docStatuses.needs_info}</option>
            <option value="approved">{dict.vehicles.docStatuses.approved}</option>
            <option value="rejected">{dict.vehicles.docStatuses.rejected}</option>
          </select>
          <Button type="button" variant="outline" size="sm" disabled={isLoading} onClick={() => void reload()}>
            {dict.common.refresh}
          </Button>
        </div>
      </div>

      <AdminNav activeSection="vehicles" language={language} />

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

      {documents.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {dict.vehicles.empty}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {documents.map((doc) => (
            <Card key={doc.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                      <span>{doc.vehicle_title}</span>
                      <Badge variant="outline">{doc.document_type.toUpperCase()}</Badge>
                      {doc.registration_verified ? (
                        <Badge variant="default">{dict.vehicles.vehicleRegistered}</Badge>
                      ) : (
                        <Badge variant="secondary">{dict.vehicles.vehicleUnverified}</Badge>
                      )}
                    </CardTitle>
                    <CardDescription className="mt-1">
                      {doc.brand} {doc.model} ({doc.manufacturing_year}) · Owner:{" "}
                      {doc.owner_name}
                      {doc.registration_number
                        ? ` · ${dict.vehicles.registrationNumber}: ${doc.registration_number}`
                        : ""}
                    </CardDescription>
                  </div>
                  <Badge
                    variant={
                      doc.review_status === "approved"
                        ? "default"
                        : doc.review_status === "rejected"
                        ? "destructive"
                        : "secondary"
                    }
                  >
                    {dict.vehicles.docStatuses[doc.review_status]}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === doc.id}
                    onClick={() => void handleRequestSignedUrl(doc.id)}
                  >
                    <Eye className="size-4" />
                    <span>{dict.vehicles.viewSignedDoc}</span>
                  </Button>
                  {signedPreviewUrls[doc.id] ? (
                    <a
                      href={signedPreviewUrls[doc.id]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline"
                    >
                      <span>{dict.vehicles.signedDocExpiresNotice}</span>
                      <ExternalLink className="size-3.5" />
                    </a>
                  ) : null}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">
                    {dict.vehicles.reasonLabel}
                  </label>
                  <Textarea
                    rows={2}
                    value={reasons[doc.id] ?? doc.review_notes ?? ""}
                    onChange={(e) =>
                      setReasons((prev) => ({ ...prev, [doc.id]: e.target.value }))
                    }
                    placeholder={dict.vehicles.reasonPlaceholder}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyId === doc.id}
                    onClick={() => void handleDecision(doc.id, "approved")}
                  >
                    {busyId === doc.id ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="size-4" />
                    )}
                    <span>{dict.vehicles.approveDoc}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === doc.id}
                    onClick={() => void handleDecision(doc.id, "needs_info")}
                  >
                    {dict.vehicles.needsInfoDoc}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={busyId === doc.id}
                    onClick={() => void handleDecision(doc.id, "rejected")}
                  >
                    <ShieldX className="size-4" />
                    <span>{dict.vehicles.rejectDoc}</span>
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
