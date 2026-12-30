import { useState } from "react";
import { AlertCircle, Lock } from "lucide-react";
import type { AdminAuditLogItemRow, SupportedLanguage } from "@/types";
import { getAdminDictionary } from "@/lib/i18n/admin";
import AdminNav from "./AdminNav";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export interface AdminAuditLogsClientProps {
  initialLogs: AdminAuditLogItemRow[];
  language: SupportedLanguage;
}

export default function AdminAuditLogsClient({
  initialLogs,
  language,
}: AdminAuditLogsClientProps) {
  const [logs, setLogs] = useState<AdminAuditLogItemRow[]>(initialLogs);
  const [actionFilter, setActionFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dict = getAdminDictionary(language);

  const reload = async (nextAction = actionFilter) => {
    setIsLoading(true);
    setError(null);
    try {
      const qs =
        nextAction === "all" ? "" : `?action=${encodeURIComponent(nextAction)}`;
      const res = await fetch(`/api/admin/audit-logs${qs}`);
      const payload = (await res.json()) as {
        logs?: AdminAuditLogItemRow[];
        error?: string;
      };
      if (!res.ok || !payload.logs) {
        setError(payload.error ?? dict.common.actionFailed);
      } else {
        setLogs(payload.logs);
      }
    } catch {
      setError(dict.common.actionFailed);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {dict.audit.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{dict.audit.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={actionFilter}
            onChange={(e) => {
              const next = e.target.value;
              setActionFilter(next);
              void reload(next);
            }}
            aria-label="Filter audit action type"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">{dict.audit.filterAll}</option>
            {Object.entries(dict.audit.actions).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <Button type="button" variant="outline" size="sm" disabled={isLoading} onClick={() => void reload()}>
            {dict.common.refresh}
          </Button>
        </div>
      </div>

      <AdminNav activeSection="audit-logs" language={language} />

      <Alert>
        <Lock className="size-4" />
        <AlertDescription>{dict.audit.appendOnlyNote}</AlertDescription>
      </Alert>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {logs.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {dict.audit.empty}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">{dict.audit.timestampColumn}</th>
                  <th className="px-4 py-3">{dict.audit.adminColumn}</th>
                  <th className="px-4 py-3">{dict.audit.actionColumn}</th>
                  <th className="px-4 py-3">{dict.audit.entityColumn}</th>
                  <th className="px-4 py-3">{dict.audit.targetUserColumn}</th>
                  <th className="px-4 py-3">{dict.audit.decisionReasonColumn}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((log) => (
                  <tr key={log.id} className="align-top">
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                      {new Date(log.created_at).toLocaleString(
                        language === "kn" ? "kn-IN" : "en-IN"
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {log.admin_name}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">
                        {dict.audit.actions[log.action_type] ?? log.action_type}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {log.entity_type}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {log.target_user_name ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {log.decision ? (
                        <span className="mr-2 font-semibold text-foreground">
                          [{log.decision}]
                        </span>
                      ) : null}
                      {log.reason ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
