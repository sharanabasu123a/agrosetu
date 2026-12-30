import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
} from "lucide-react";
import type { AdminUserListItemRow, SupportedLanguage } from "@/types";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export interface AdminUsersClientProps {
  initialUsers: AdminUserListItemRow[];
  currentAdminId: string;
  language: SupportedLanguage;
}

export default function AdminUsersClient({
  initialUsers,
  currentAdminId,
  language,
}: AdminUsersClientProps) {
  const [users, setUsers] = useState<AdminUserListItemRow[]>(initialUsers);
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedUser, setSelectedUser] = useState<AdminUserListItemRow | null>(null);
  const [reasonText, setReasonText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const dict = getAdminDictionary(language);
  const authDict = getAuthDictionary(language);

  const loadUsers = async (
    nextRole = roleFilter,
    nextStatus = statusFilter,
    nextQuery = searchQuery
  ) => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (nextRole !== "all") qs.set("role", nextRole);
      if (nextStatus !== "all") qs.set("status", nextStatus);
      if (nextQuery.trim()) qs.set("q", nextQuery.trim());

      const response = await fetch(`/api/admin/users?${qs.toString()}`);
      const payload = (await response.json()) as {
        ok?: boolean;
        users?: AdminUserListItemRow[];
        error?: string;
      };
      if (!response.ok || !payload.users) {
        setError(payload.error ?? dict.common.actionFailed);
      } else {
        setUsers(payload.users);
      }
    } catch {
      setError(dict.common.actionFailed);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmSuspension = async () => {
    if (!selectedUser) return;
    setError(null);
    setNotice(null);
    setIsSubmitting(true);

    const nextActive = !selectedUser.is_active;
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: selectedUser.id,
          nextActive,
          reason: reasonText,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };
      if (!response.ok) {
        setError(payload.error ?? dict.common.actionFailed);
      } else {
        setNotice(dict.common.actionSuccess);
        setSelectedUser(null);
        setReasonText("");
        await loadUsers();
      }
    } catch {
      setError(dict.common.actionFailed);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {dict.users.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{dict.users.subtitle}</p>
      </div>

      <AdminNav activeSection="users" language={language} />

      <Alert>
        <ShieldAlert className="size-4" />
        <AlertDescription>{dict.users.selfProtectHint}</AlertDescription>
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

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void loadUsers(roleFilter, statusFilter, e.currentTarget.value);
                }}
                placeholder={dict.users.searchPlaceholder}
                className="pl-9"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => {
                const next = e.target.value;
                setRoleFilter(next);
                void loadUsers(next, statusFilter, searchQuery);
              }}
              aria-label="Filter role"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="all">{dict.users.allRoles}</option>
              <option value="farmer">{authDict.roles.farmer.label}</option>
              <option value="labour">{authDict.roles.labour.label}</option>
              <option value="vehicle_owner">{authDict.roles.vehicle_owner.label}</option>
              <option value="admin">{authDict.roles.admin.label}</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                const next = e.target.value;
                setStatusFilter(next);
                void loadUsers(roleFilter, next, searchQuery);
              }}
              aria-label="Filter status"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="all">{dict.users.allStatuses}</option>
              <option value="active">{dict.users.activeOnly}</option>
              <option value="suspended">{dict.users.suspendedOnly}</option>
            </select>

            <Button
              type="button"
              size="sm"
              disabled={isLoading}
              onClick={() => void loadUsers()}
            >
              {isLoading ? <Loader2 className="size-4 animate-spin" /> : dict.common.refresh}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {users.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {dict.users.empty}
            </p>
          ) : (
            <div className="space-y-3">
              {users.map((u) => {
                const isSelf = u.id === currentAdminId;
                const isTargetAdmin = u.role === "admin";
                return (
                  <div
                    key={u.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-border p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">{u.full_name}</span>
                        <Badge variant="outline">{authDict.roles[u.role].label}</Badge>
                        {u.role_verified ? (
                          <Badge variant="default" className="gap-1">
                            <ShieldCheck className="size-3" />
                            {dict.users.verifiedBadge}
                          </Badge>
                        ) : (
                          <Badge variant="secondary">{dict.users.unverifiedBadge}</Badge>
                        )}
                        {u.is_active ? (
                          <Badge variant="outline">{dict.users.activeBadge}</Badge>
                        ) : (
                          <Badge variant="destructive">{dict.users.suspendedBadge}</Badge>
                        )}
                      </div>

                      <p className="text-xs text-muted-foreground">
                        {[u.email, u.phone_masked, [u.village, u.taluk, u.district].filter(Boolean).join(", ")]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>

                      {(u.open_reports_count > 0 || u.open_fraud_alerts_count > 0) && (
                        <div className="flex flex-wrap gap-2 pt-1 text-xs">
                          {u.open_reports_count > 0 ? (
                            <Badge variant="secondary">
                              {dict.users.reportsCount}: {u.open_reports_count}
                            </Badge>
                          ) : null}
                          {u.open_fraud_alerts_count > 0 ? (
                            <Badge variant="destructive">
                              {dict.users.fraudCount}: {u.open_fraud_alerts_count}
                            </Badge>
                          ) : null}
                        </div>
                      )}

                      {!u.is_active && u.suspended_reason ? (
                        <p className="text-xs text-destructive">{u.suspended_reason}</p>
                      ) : null}
                    </div>

                    {!isSelf && !isTargetAdmin ? (
                      <Button
                        type="button"
                        variant={u.is_active ? "destructive" : "outline"}
                        size="sm"
                        onClick={() => {
                          setSelectedUser(u);
                          setReasonText("");
                          setError(null);
                        }}
                      >
                        {u.is_active ? (
                          <>
                            <UserX className="size-4" />
                            <span>{dict.users.suspendAction}</span>
                          </>
                        ) : (
                          <>
                            <UserCheck className="size-4" />
                            <span>{dict.users.restoreAction}</span>
                          </>
                        )}
                      </Button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {selectedUser ? (
        <Card className="border-primary/40 bg-muted/20">
          <CardHeader>
            <CardTitle className="text-base">
              {selectedUser.is_active ? dict.users.suspendAction : dict.users.restoreAction}:{" "}
              {selectedUser.full_name}
            </CardTitle>
            <CardDescription>{dict.users.reasonPrompt}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              placeholder={dict.users.reasonPlaceholder}
              rows={3}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant={selectedUser.is_active ? "destructive" : "default"}
                disabled={isSubmitting || reasonText.trim().length < 3}
                onClick={() => void handleConfirmSuspension()}
              >
                {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : dict.common.confirm}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => setSelectedUser(null)}
              >
                {dict.common.cancel}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
