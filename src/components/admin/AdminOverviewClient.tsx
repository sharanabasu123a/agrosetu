import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Car,
  Flag,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Tractor,
  Users,
  Briefcase,
} from "lucide-react";
import type { AdminDashboardSummary, SupportedLanguage } from "@/types";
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

export interface AdminOverviewClientProps {
  initialSummary: AdminDashboardSummary;
  supabaseConfigured: boolean;
  language: SupportedLanguage;
}

export default function AdminOverviewClient({
  initialSummary,
  supabaseConfigured,
  language,
}: AdminOverviewClientProps) {
  const [summary, setSummary] = useState<AdminDashboardSummary>(initialSummary);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dict = getAdminDictionary(language);
  const authDict = getAuthDictionary(language);

  const refreshSummary = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/summary");
      const payload = (await response.json()) as {
        ok?: boolean;
        summary?: AdminDashboardSummary;
        error?: string;
      };
      if (!response.ok || !payload.summary) {
        setError(payload.error ?? dict.common.actionFailed);
      } else {
        setSummary(payload.summary);
      }
    } catch {
      setError(dict.common.actionFailed);
    } finally {
      setIsLoading(false);
    }
  };

  const kpis = [
    {
      label: dict.overview.totalUsers,
      value: summary.usersByRole.total,
      href: "/admin/users",
      icon: Users,
      tone: "default" as const,
    },
    {
      label: dict.overview.suspendedUsers,
      value: summary.usersByRole.suspended,
      href: "/admin/users?status=suspended",
      icon: ShieldAlert,
      tone: summary.usersByRole.suspended > 0 ? ("warning" as const) : ("default" as const),
    },
    {
      label: dict.overview.pendingVerifications,
      value: summary.pendingVerifications,
      href: "/admin/verifications",
      icon: ShieldCheck,
      tone: summary.pendingVerifications > 0 ? ("warning" as const) : ("default" as const),
    },
    {
      label: dict.overview.pendingVehicleDocs,
      value: summary.pendingVehicleDocs,
      href: "/admin/vehicles",
      icon: Car,
      tone: summary.pendingVehicleDocs > 0 ? ("warning" as const) : ("default" as const),
    },
    {
      label: dict.overview.activeWorkPosts,
      value: summary.activeWorkPosts,
      href: "/admin/disputes",
      icon: Briefcase,
      tone: "default" as const,
    },
    {
      label: dict.overview.activeVehicles,
      value: summary.activeVehicleListings,
      href: "/admin/vehicles",
      icon: Tractor,
      tone: "default" as const,
    },
    {
      label: dict.overview.openReports,
      value: summary.openChatReports,
      href: "/admin/reports",
      icon: Flag,
      tone: summary.openChatReports > 0 ? ("destructive" as const) : ("default" as const),
    },
    {
      label: dict.overview.openDisputes,
      value: summary.openDisputes,
      href: "/admin/disputes",
      icon: Scale,
      tone: summary.openDisputes > 0 ? ("destructive" as const) : ("default" as const),
    },
    {
      label: dict.overview.openFraudAlerts,
      value: summary.openFraudAlerts,
      href: "/admin/fraud-alerts",
      icon: AlertTriangle,
      tone: summary.openFraudAlerts > 0 ? ("destructive" as const) : ("default" as const),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {dict.overview.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {dict.overview.subtitle}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isLoading}
          onClick={() => void refreshSummary()}
        >
          <RefreshCw className={`size-4 ${isLoading ? "animate-spin" : ""}`} />
          <span>{dict.common.refresh}</span>
        </Button>
      </div>

      <AdminNav activeSection="overview" language={language} />

      {!supabaseConfigured ? (
        <Alert>
          <AlertCircle className="size-4" />
          <AlertDescription>{dict.overview.emptyConfigureHint}</AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <a
              key={item.label}
              href={item.href}
              className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Card className="h-full transition-colors group-hover:border-primary/50">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {item.label}
                  </CardTitle>
                  <Icon className="size-4 text-primary" />
                </CardHeader>
                <CardContent className="flex items-end justify-between">
                  <div className="text-3xl font-bold tracking-tight text-foreground">
                    {item.value}
                  </div>
                  {item.tone === "destructive" ? (
                    <Badge variant="destructive">{item.value}</Badge>
                  ) : item.tone === "warning" ? (
                    <Badge variant="secondary">{item.value}</Badge>
                  ) : null}
                </CardContent>
              </Card>
            </a>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{dict.overview.usersByRoleTitle}</CardTitle>
            <CardDescription>{dict.overview.totalLabel}: {summary.usersByRole.total}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {(
              [
                ["farmer", summary.usersByRole.farmer],
                ["labour", summary.usersByRole.labour],
                ["vehicle_owner", summary.usersByRole.vehicle_owner],
                ["admin", summary.usersByRole.admin],
              ] as const
            ).map(([roleKey, count]) => (
              <div key={roleKey} className="flex items-center justify-between">
                <span className="text-muted-foreground">{authDict.roles[roleKey].label}</span>
                <span className="font-semibold text-foreground">{count}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{dict.overview.workBookingsTitle}</CardTitle>
            <CardDescription>
              {dict.overview.totalLabel}: {summary.workBookings.total}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{dict.overview.pendingLabel}</span>
              <span className="font-semibold">{summary.workBookings.pending_confirmation + summary.workBookings.confirmed}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{dict.overview.inProgressLabel}</span>
              <span className="font-semibold">{summary.workBookings.in_progress}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{dict.overview.completedLabel}</span>
              <span className="font-semibold">{summary.workBookings.completed}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{dict.overview.cancelledLabel}</span>
              <span className="font-semibold">{summary.workBookings.cancelled}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-destructive">{dict.overview.disputedLabel}</span>
              <span className="font-bold text-destructive">{summary.workBookings.disputed}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{dict.overview.vehicleBookingsTitle}</CardTitle>
            <CardDescription>
              {dict.overview.totalLabel}: {summary.vehicleBookings.total}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{dict.overview.pendingLabel}</span>
              <span className="font-semibold">
                {summary.vehicleBookings.pending +
                  summary.vehicleBookings.accepted +
                  summary.vehicleBookings.confirmed}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{dict.overview.inProgressLabel}</span>
              <span className="font-semibold">{summary.vehicleBookings.in_progress}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{dict.overview.completedLabel}</span>
              <span className="font-semibold">{summary.vehicleBookings.completed}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{dict.overview.cancelledLabel}</span>
              <span className="font-semibold">{summary.vehicleBookings.cancelled}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-destructive">{dict.overview.disputedLabel}</span>
              <span className="font-bold text-destructive">{summary.vehicleBookings.disputed}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
