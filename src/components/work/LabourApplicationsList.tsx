import { useState } from "react";
import {
  AlertCircle,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  IndianRupee,
  MapPin,
} from "lucide-react";
import type {
  LabourMyApplicationRow,
  SupportedLanguage,
  WorkApplicationStatus,
} from "@/types";
import {
  WORK_APPLICATION_STATUSES,
  canWithdrawApplication,
} from "@/lib/work/validation";
import { getProfileDictionary } from "@/lib/i18n/profile";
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
import LanguageToggle from "@/components/auth/LanguageToggle";

export interface LabourApplicationsListProps {
  initialApplications: LabourMyApplicationRow[];
  initialLanguage?: SupportedLanguage;
}

export default function LabourApplicationsList({
  initialApplications,
  initialLanguage = "en",
}: LabourApplicationsListProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [applications, setApplications] =
    useState<LabourMyApplicationRow[]>(initialApplications);
  const [statusFilter, setStatusFilter] = useState<WorkApplicationStatus | "all">(
    "all"
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dict = getWorkDictionary(language);
  const profileDict = getProfileDictionary(language);

  const filtered =
    statusFilter === "all"
      ? applications
      : applications.filter((a) => a.status === statusFilter);

  const handleWithdraw = async (applicationId: string) => {
    setError(null);
    setNotice(null);
    setBusyId(applicationId);

    try {
      const res = await fetch(`/api/applications/${applicationId}/withdraw`, {
        method: "POST",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Unable to withdraw application.");
        return;
      }

      setApplications((prev) =>
        prev.map((app) =>
          app.application_id === applicationId
            ? {
                ...app,
                status: "withdrawn",
                booking_status:
                  app.booking_status === "confirmed" ||
                  app.booking_status === "pending_confirmation"
                    ? "cancelled"
                    : app.booking_status,
              }
            : app
        )
      );
      setNotice(dict.workDetail.withdrawnSuccess);
    } catch {
      setError("Failed to withdraw application.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {dict.myApplications.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {dict.myApplications.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LanguageToggle language={language} onChange={setLanguage} />
          <Button asChild size="sm">
            <a href="/discover/work">{dict.myApplications.browseWorkBtn}</a>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={
            statusFilter === "all"
              ? "rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground cursor-pointer"
              : "rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent cursor-pointer"
          }
        >
          {dict.farmerDashboard.filterAll} ({applications.length})
        </button>
        {WORK_APPLICATION_STATUSES.map((st) => {
          const count = applications.filter((a) => a.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={
                statusFilter === st
                  ? "rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground cursor-pointer"
                  : "rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent cursor-pointer"
              }
            >
              {dict.applicationStatuses[st]} ({count})
            </button>
          );
        })}
      </div>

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

      {filtered.length === 0 ? (
        <Card className="border-dashed text-center">
          <CardHeader>
            <CardTitle>{dict.myApplications.emptyTitle}</CardTitle>
            <CardDescription>{dict.myApplications.emptyBody}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <a href="/discover/work">{dict.myApplications.browseWorkBtn}</a>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((app) => {
            const area = [app.village, app.taluk, app.district]
              .filter(Boolean)
              .join(", ");

            const allowWithdraw = canWithdrawApplication({
              appStatus: app.status,
              postStatus: app.post_status,
              hasActiveBooking:
                app.booking_status === "in_progress" ||
                app.booking_status === "completed" ||
                app.booking_status === "disputed",
            });

            return (
              <Card key={app.application_id} className="shadow-xs">
                <CardHeader className="space-y-2 pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-lg">{app.post_title}</CardTitle>
                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="size-3.5 text-primary" />
                        {app.farmer_name} &middot; {area || "Karnataka"}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <Badge
                        variant={
                          app.status === "accepted"
                            ? "default"
                            : app.status === "rejected"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {dict.applicationStatuses[app.status]}
                      </Badge>
                      <Badge variant="outline">
                        {dict.statuses[app.post_status]}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 text-sm">
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    <span>
                      {profileDict.labour.categoryLabels[app.post_category] ??
                        app.post_category}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3.5" />
                      {app.start_date}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <IndianRupee className="size-3.5 text-primary" />
                      {app.wage_amount} ({dict.wageTypes[app.wage_type]})
                    </span>
                  </div>

                  {app.decision_note ? (
                    <p className="rounded-lg border border-border bg-muted/25 p-2.5 text-xs">
                      <strong>{dict.myApplications.decisionNotePrefix}:</strong>{" "}
                      {app.decision_note}
                    </p>
                  ) : null}

                  {app.booking_id && app.booking_status ? (
                    <Alert variant="success">
                      <CalendarCheck className="size-4" />
                      <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          {dict.bookingStatuses[app.booking_status]} · ₹
                          {app.booking_wage_amount ?? app.wage_amount}
                        </span>
                        <a
                          href={`/bookings/${app.booking_id}`}
                          className="font-semibold underline underline-offset-2"
                        >
                          {dict.myApplications.bookingConfirmedPrefix}
                        </a>
                      </AlertDescription>
                    </Alert>
                  ) : null}

                  <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                    <Button asChild variant="outline" size="sm">
                      <a href={`/work/${app.work_post_id}`}>
                        {dict.myApplications.viewWorkBtn}
                      </a>
                    </Button>

                    {allowWithdraw ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busyId === app.application_id}
                        onClick={() => void handleWithdraw(app.application_id)}
                      >
                        {dict.myApplications.withdrawBtn}
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
