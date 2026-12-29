import { useState } from "react";
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  MapPin,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import type {
  FarmerApplicationDetailRow,
  SupportedLanguage,
  WorkPostRow,
} from "@/types";
import { canAcceptMoreWorkers } from "@/lib/work/validation";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import LanguageToggle from "@/components/auth/LanguageToggle";

export interface ApplicationManagerProps {
  initialPost: WorkPostRow;
  initialApplications: FarmerApplicationDetailRow[];
  initialLanguage?: SupportedLanguage;
}

export default function ApplicationManager({
  initialPost,
  initialApplications,
  initialLanguage = "en",
}: ApplicationManagerProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [post, setPost] = useState<WorkPostRow>(initialPost);
  const [applications, setApplications] =
    useState<FarmerApplicationDetailRow[]>(initialApplications);
  const [notesByApp, setNotesByApp] = useState<Record<string, string>>({});
  const [busyAppId, setBusyAppId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dict = getWorkDictionary(language);
  const profileDict = getProfileDictionary(language);

  const canAccept = canAcceptMoreWorkers({
    requiredWorkers: post.required_workers,
    acceptedWorkersCount: post.accepted_workers_count,
    postStatus: post.status,
  });

  const refreshData = async () => {
    const [postRes, appsRes] = await Promise.all([
      fetch(`/api/work-posts/${post.id}`),
      fetch(`/api/work-posts/${post.id}/applications`),
    ]);

    if (postRes.ok) {
      const postJson = (await postRes.json()) as {
        detail?: {
          accepted_workers_count: number;
          status: WorkPostRow["status"];
        };
      };
      if (postJson.detail) {
        setPost((prev) => ({
          ...prev,
          accepted_workers_count: postJson.detail!.accepted_workers_count,
          status: postJson.detail!.status,
        }));
      }
    }

    if (appsRes.ok) {
      const appsJson = (await appsRes.json()) as {
        applications?: FarmerApplicationDetailRow[];
      };
      if (appsJson.applications) {
        setApplications(appsJson.applications);
      }
    }
  };

  const handleDecision = async (
    applicationId: string,
    nextStatus: "accepted" | "rejected" | "pending"
  ) => {
    setError(null);
    setNotice(null);
    setBusyAppId(applicationId);

    try {
      const res = await fetch(`/api/applications/${applicationId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nextStatus,
          decisionNote: notesByApp[applicationId] ?? "",
        }),
      });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to update application decision.");
        return;
      }

      await refreshData();
    } catch {
      setError("Failed to process application decision.");
    } finally {
      setBusyAppId(null);
    }
  };

  const handleCreateBooking = async (applicationId: string) => {
    setError(null);
    setNotice(null);
    setBusyAppId(applicationId);

    try {
      const res = await fetch(`/api/applications/${applicationId}/book`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: notesByApp[applicationId] ?? "",
        }),
      });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to create booking.");
        return;
      }

      setNotice(dict.applicationsManager.bookingCreatedBadge);
      await refreshData();
    } catch {
      setError("Failed to create booking.");
    } finally {
      setBusyAppId(null);
    }
  };

  const capacityPercent = Math.min(
    100,
    Math.round((post.accepted_workers_count / post.required_workers) * 100)
  );

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {dict.applicationsManager.title}: {post.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {dict.applicationsManager.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <LanguageToggle language={language} onChange={setLanguage} />
          <Button asChild variant="outline" size="sm">
            <a href="/farmer/work">{dict.applicationsManager.backToPosts}</a>
          </Button>
        </div>
      </div>

      <Card className="shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="size-4 text-primary" />
              {dict.applicationsManager.capacityLabel}: {post.accepted_workers_count} /{" "}
              {post.required_workers}
            </CardTitle>
            <Badge variant="secondary">{dict.statuses[post.status]}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${capacityPercent}%` }}
            />
          </div>

          {!canAccept &&
          post.accepted_workers_count >= post.required_workers ? (
            <Alert>
              <AlertCircle className="size-4" />
              <AlertDescription>
                {dict.applicationsManager.capacityFullWarning}
              </AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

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

      {applications.length === 0 ? (
        <Card className="border-dashed text-center">
          <CardHeader>
            <CardTitle>{dict.applicationsManager.emptyTitle}</CardTitle>
            <CardDescription>{dict.applicationsManager.emptyBody}</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => {
            const busy = busyAppId === app.application_id;
            const area = [
              app.applicant_village,
              app.applicant_taluk,
              app.applicant_district,
            ]
              .filter(Boolean)
              .join(", ");

            const hasActiveBooking =
              Boolean(app.booking_id) && app.booking_status !== "cancelled";

            return (
              <Card key={app.application_id} className="shadow-xs">
                <CardHeader className="space-y-2 pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-lg">
                        {app.applicant_name}
                      </CardTitle>
                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="size-3.5 text-primary" />
                        {area || "Karnataka"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          app.applicant_verified ? "secondary" : "outline"
                        }
                        className="gap-1"
                      >
                        {app.applicant_verified ? (
                          <ShieldCheck className="size-3 text-primary" />
                        ) : (
                          <ShieldAlert className="size-3 text-muted-foreground" />
                        )}
                        {app.applicant_verified
                          ? profileDict.common.verified
                          : profileDict.common.unverified}
                      </Badge>

                      <Badge
                        variant={
                          app.status === "accepted"
                            ? "default"
                            : app.status === "rejected"
                              ? "destructive"
                              : "outline"
                        }
                      >
                        {dict.applicationStatuses[app.status]}
                      </Badge>

                      {hasActiveBooking && app.booking_status && app.booking_id ? (
                        <a href={`/bookings/${app.booking_id}`}>
                          <Badge variant="secondary" className="gap-1 hover:bg-secondary/80">
                            <CalendarCheck className="size-3 text-primary" />
                            {dict.bookingStatuses[app.booking_status]}
                          </Badge>
                        </a>
                      ) : null}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 text-sm">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {dict.applicationsManager.experienceLabel}
                      </p>
                      <p className="font-medium">{app.experience_years} yrs</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {dict.applicationsManager.availabilityLabel}
                      </p>
                      <p className="font-medium">
                        {profileDict.labour.availabilityLabels[
                          app.availability_status as keyof typeof profileDict.labour.availabilityLabels
                        ] ?? app.availability_status}
                      </p>
                    </div>
                    {app.applicant_phone ? (
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {dict.applicationsManager.contactUnlockedLabel}
                        </p>
                        <p className="inline-flex items-center gap-1 font-medium text-primary">
                          <Phone className="size-3.5" />
                          {app.applicant_phone}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  {app.work_categories.length > 0 || app.skills.length > 0 ? (
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">
                        {dict.applicationsManager.skillsLabel}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {app.work_categories.map((cat) => (
                          <span
                            key={cat}
                            className="rounded bg-secondary px-2 py-0.5 text-xs font-medium"
                          >
                            {profileDict.labour.categoryLabels[cat] ?? cat}
                          </span>
                        ))}
                        {app.skills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded border border-border px-2 py-0.5 text-xs"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {app.cover_note ? (
                    <div className="rounded-lg border border-border/70 bg-muted/25 p-3 text-xs">
                      <span className="font-semibold">
                        {dict.applicationsManager.coverNoteLabel}:{" "}
                      </span>
                      {app.cover_note}
                    </div>
                  ) : null}

                  {app.expected_wage_override ? (
                    <p className="text-xs font-medium text-foreground">
                      {dict.applicationsManager.proposedWageLabel}: ₹
                      {app.expected_wage_override}
                    </p>
                  ) : null}

                  {app.status !== "withdrawn" &&
                  post.status !== "completed" &&
                  post.status !== "cancelled" &&
                  post.status !== "expired" ? (
                    <div className="space-y-3 border-t border-border pt-3">
                      <div className="space-y-1">
                        <Label htmlFor={`decision-note-${app.application_id}`}>
                          {dict.applicationsManager.decisionNoteLabel}
                        </Label>
                        <Input
                          id={`decision-note-${app.application_id}`}
                          value={
                            notesByApp[app.application_id] ??
                            app.decision_note ??
                            ""
                          }
                          placeholder={
                            dict.applicationsManager.decisionNotePlaceholder
                          }
                          disabled={busy}
                          onChange={(e) =>
                            setNotesByApp((prev) => ({
                              ...prev,
                              [app.application_id]: e.target.value,
                            }))
                          }
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {app.status === "pending" ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              disabled={busy || !canAccept}
                              onClick={() =>
                                void handleDecision(app.application_id, "accepted")
                              }
                            >
                              {dict.applicationsManager.accept}
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                void handleDecision(app.application_id, "rejected")
                              }
                            >
                              {dict.applicationsManager.reject}
                            </Button>
                          </>
                        ) : null}

                        {app.status === "accepted" ? (
                          <>
                            {!hasActiveBooking ? (
                              <Button
                                type="button"
                                size="sm"
                                disabled={busy}
                                onClick={() =>
                                  void handleCreateBooking(app.application_id)
                                }
                              >
                                <CalendarCheck className="size-3.5" />
                                {dict.applicationsManager.createBooking}
                              </Button>
                            ) : null}

                            {app.booking_status !== "in_progress" &&
                            app.booking_status !== "completed" &&
                            app.booking_status !== "disputed" ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={busy}
                                onClick={() =>
                                  void handleDecision(app.application_id, "pending")
                                }
                              >
                                {dict.applicationsManager.cancelDecision}
                              </Button>
                            ) : null}
                          </>
                        ) : null}

                        {app.status === "rejected" ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() =>
                              void handleDecision(app.application_id, "pending")
                            }
                          >
                            Restore to Pending
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
