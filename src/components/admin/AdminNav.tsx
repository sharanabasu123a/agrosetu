import {
  AlertTriangle,
  Car,
  ClipboardCheck,
  Flag,
  LayoutDashboard,
  Scale,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { SupportedLanguage } from "@/types";
import { getAdminDictionary } from "@/lib/i18n/admin";

export interface AdminNavProps {
  activeSection:
    | "overview"
    | "users"
    | "verifications"
    | "vehicles"
    | "reports"
    | "disputes"
    | "fraud-alerts"
    | "audit-logs";
  language: SupportedLanguage;
}

export default function AdminNav({ activeSection, language }: AdminNavProps) {
  const dict = getAdminDictionary(language);

  const items: {
    key: AdminNavProps["activeSection"];
    href: string;
    label: string;
    icon: typeof LayoutDashboard;
  }[] = [
    { key: "overview", href: "/admin", label: dict.nav.overview, icon: LayoutDashboard },
    { key: "users", href: "/admin/users", label: dict.nav.users, icon: Users },
    {
      key: "verifications",
      href: "/admin/verifications",
      label: dict.nav.verifications,
      icon: ShieldCheck,
    },
    { key: "vehicles", href: "/admin/vehicles", label: dict.nav.vehicles, icon: Car },
    { key: "reports", href: "/admin/reports", label: dict.nav.reports, icon: Flag },
    { key: "disputes", href: "/admin/disputes", label: dict.nav.disputes, icon: Scale },
    {
      key: "fraud-alerts",
      href: "/admin/fraud-alerts",
      label: dict.nav.fraudAlerts,
      icon: AlertTriangle,
    },
    {
      key: "audit-logs",
      href: "/admin/audit-logs",
      label: dict.nav.auditLogs,
      icon: ClipboardCheck,
    },
  ];

  return (
    <nav
      aria-label="Admin sections"
      className="flex flex-wrap gap-2 rounded-xl border border-border bg-card p-2 shadow-sm"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = item.key === activeSection;
        return (
          <a
            key={item.key}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors sm:text-sm ${
              isActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <Icon className="size-4" />
            <span>{item.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
