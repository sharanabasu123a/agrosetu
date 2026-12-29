import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Users,
  Utensils,
} from "lucide-react";
import type {
  SupportedLanguage,
  UserRole,
  WorkApplicationRow,
  WorkBookingRow,
  WorkPostDetailRow,
} from "@/types";
import {
  canWithdrawApplication,
  validateWorkApplicationInput,
} from "@/lib/work/validation";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { getWorkDictionary } from "@/lib/i18n/work";
import { getAuthDictionary } from "@/lib/i18n/auth";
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
import { Textarea } from "@/components/ui/textarea";
import LanguageToggle from "@/components/auth/LanguageToggle";
import AgroMapPreview from "@/components/map/AgroMapPreview";

export interface WorkPostDetailClientProps {
  detail: WorkPostDetailRow;
  images: { path: string; signedUrl: string | null }[];
  initialApplication: WorkApplicationRow | null;
  initialBooking: WorkBookingRow | null;
  viewerRole: UserRole;
  viewerId: string;
  initialLanguage?: SupportedLanguage;
}

export default function WorkPostDetailClient({
  detail,
  images,
  initialApplication,
  initialBooking,
  viewerRole,
  viewerId,
  initialLanguage = "en",
}: WorkPostDetailClientProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [application, setApplication] =
    useState<WorkApplicationRow | null>(initialApplication);
  const [booking, setBooking] = useState<WorkBookingRow | null>(initialBooking);

  const [coverNote, setCoverNote] = useState("");
  const [wageOverride, setWageOverride] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const dict = getWorkDictionary(language);
  const profileDict = getProfileDictionary(language);
  const authDict = getAuthDictionary(language);

  const area = [
    detail.village,
    detail.taluk,
    detail.district,
    detail.state,
  ]
    .filter(Boolean)
    .join(", ");

  const displayLat = detail.exact_latitude ?? detail.approx_latitude;
  const displayLng = detail.exact_longitude ?? detail.approx_longitude;
  const isOwner = detail.farmer_id === viewerId;
  const capacityFilled =
    detail.accepted_workers_count >= detail.required_workers;

  const canApply =
    viewerRole === "labour" &&
    !isOwner &&
    !application &&
    detail.status === "published" &&
    !capacityFilled;

  const canWithdraw =
    Boolean(application) &&
    canWithdrawApplication({
      appStatus: application!.status,
      postStatus: detail.status,
      hasActiveBooking:
        booking?.status === "in_progress" ||
        booking?.status === "completed" ||
        booking?.status === "disputed",
    });

  const handleApply = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setNotice(null);

    const validation = validateWorkApplicationInput({
      coverNote,
      expectedWageOverride: wageOverride ? Number(wageOverride) : null,
    });

    if (!validation.success || !validation.data) {
      const mapped: Record<string, string> = {};
      for (const [k, code] of Object.entries(validation.errors)) {
        mapped[k] = dict.errors[code] ?? code;
      }
      setFieldErrors(mapped);
      return;
    }

    setFieldErrors({});
    setIsLoading(true);
    try {
      const res = await fetch(`/api/work-posts/${detail.id}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });
      const json = (await res.json()) as {
        application?: WorkApplicationRow;
        error?: string;
      };
      if (!res.ok || !json.application) {
        setServerError(json.error ?? authDict.errors.unexpected);
        return;
      }
      setApplication(json.application);
      setNotice(dict.workDetail.applicationSubmitted);
    } catch {
      setServerError(authDict.errors.unexpected);
    } finally {
      setIsLoading(false);
    }
  };

  const handleWithdraw = async () => {
    if (!application) return;
    setServerError(null);
    setNotice(null);
    setIsLoading(true);
    try {
      const res = await fetch(`/api/applications/${application.id}/withdraw`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        application?: WorkApplicationRow;
        error?: string;
      };
      if (!res.ok || !json.application) {
        setServerError(json.error ?? authDict.errors.unexpected);
        return;
      }
      setApplication(json.application);
      if (
        booking?.status === "confirmed" ||
        booking?.status === "pending_confirmation"
      ) {
        setBooking({ ...booking, status: "cancelled" });
      }
      setNotice(dict.workDetail.withdrawnSuccess);
    } catch {
      setServerError(authDict.errors.unexpected);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <a
            href={
              viewerRole === "farmer" ? "/farmer/work" : "/discover/work"
            }
          >
            {viewerRole === "farmer"
              ? dict.form.backToList
              : dict.workDetail.backToDiscovery}
          </a>
        </Button>
        <LanguageToggle language={language} onChange={setLanguage} />
      </div>

      <Card className="shadow-sm">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <CardTitle className="text-2xl">{detail.title}</CardTitle>
              <CardDescription className="flex flex-wrap items-center gap-2">
                <span>
                  {dict.workDetail.postedBy}: {detail.farmer_name}
                </span>
                <Badge
                  variant={detail.farmer_verified ? "secondary" : "outline"}
                  className="gap-1"
                >
                  {detail.farmer_verified ? (
                    <ShieldCheck className="size-3 text-primary" />
                  ) : (
                    <ShieldAlert className="size-3 text-muted-foreground" />
                  )}
                  {detail.farmer_verified
                    ? profileDict.common.verified
                    : profileDict.common.unverified}
                </Badge>
              </CardDescription>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge variant="default">{dict.statuses[detail.status]}</Badge>
              <Badge variant="outline">
                {profileDict.labour.categoryLabels[detail.work_category] ??
                  detail.work_category}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 text-sm">
          <p className="whitespace-pre-line leading-relaxed text-foreground">
            {detail.description}
          </p>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-border/80 bg-muted/25 p-3">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar className="size-3.5" />
                {dict.workDetail.startDate}
              </p>
              <p className="mt-1 font-semibold">{detail.start_date}</p>
            </div>

            <div className="rounded-lg border border-border/80 bg-muted/25 p-3">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="size-3.5" />
                {dict.workDetail.duration}
              </p>
              <p className="mt-1 font-semibold">
                {detail.expected_duration_value}{" "}
                {dict.durationUnits[detail.expected_duration_unit]}
              </p>
            </div>

            <div className="rounded-lg border border-border/80 bg-muted/25 p-3">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <IndianRupee className="size-3.5" />
                {dict.workDetail.wage}
              </p>
              <p className="mt-1 font-semibold">
                ₹{detail.wage_amount} ({dict.wageTypes[detail.wage_type]})
              </p>
            </div>

            <div className="rounded-lg border border-border/80 bg-muted/25 p-3">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Users className="size-3.5" />
                {dict.workDetail.workersRequired}
              </p>
              <p className="mt-1 font-semibold">
                {detail.accepted_workers_count} / {detail.required_workers}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-2">
            <p className="flex items-center gap-1.5 font-semibold">
              <Utensils className="size-4 text-primary" />
              {dict.workDetail.foodAndStay}
            </p>
            <div className="flex flex-wrap gap-2">
              <Badge variant={detail.food_provided ? "secondary" : "outline"}>
                {detail.food_provided
                  ? dict.workDetail.foodYes
                  : dict.workDetail.foodNo}
              </Badge>
              <Badge
                variant={
                  detail.accommodation_provided ? "secondary" : "outline"
                }
              >
                {detail.accommodation_provided
                  ? dict.workDetail.stayYes
                  : dict.workDetail.stayNo}
              </Badge>
            </div>
            {detail.food_accommodation_notes ? (
              <p className="text-xs text-muted-foreground">
                {detail.food_accommodation_notes}
              </p>
            ) : null}
          </div>

          {images.some((i) => i.signedUrl) ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {images
                .filter((i) => i.signedUrl)
                .map((img) => (
                  <img
                    key={img.path}
                    src={img.signedUrl!}
                    alt={detail.title}
                    className="h-40 w-full rounded-lg border border-border object-cover"
                  />
                ))}
            </div>
          ) : null}

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 font-semibold">
                <MapPin className="size-4 text-primary" />
                {dict.workDetail.locationTitle}: {area}
              </p>
              <Badge variant={detail.location_is_exact ? "default" : "outline"}>
                {detail.location_is_exact
                  ? dict.workDetail.exactLocationUnlocked
                  : dict.workDetail.approximateLocationOnly}
              </Badge>
            </div>

            <AgroMapPreview
              center={[displayLng, displayLat]}
              zoom={detail.location_is_exact ? 13 : 11}
            />
          </div>
        </CardContent>
      </Card>

      {serverError ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}

      {notice ? (
        <Alert variant="success">
          <CheckCircle2 className="size-4" />
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      {/* Application Status or Submission Card */}
      {application ? (
        <Card className="shadow-sm">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>{dict.workDetail.currentApplicationTitle}</CardTitle>
              <Badge
                variant={
                  application.status === "accepted"
                    ? "default"
                    : application.status === "rejected"
                      ? "destructive"
                      : "secondary"
                }
              >
                {dict.applicationStatuses[application.status]}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {application.cover_note ? (
              <p className="text-muted-foreground">{application.cover_note}</p>
            ) : null}

            {application.decision_note ? (
              <p className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
                <strong>{dict.myApplications.decisionNotePrefix}:</strong>{" "}
                {application.decision_note}
              </p>
            ) : null}

            {booking ? (
              <Alert variant="success">
                <CalendarCheck className="size-4" />
                <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {dict.bookingStatuses[booking.status]} ·{" "}
                    {booking.scheduled_start_date} · ₹{booking.agreed_wage_amount} (
                    {dict.wageTypes[booking.agreed_wage_type]})
                  </span>
                  <a
                    href={`/bookings/${booking.id}`}
                    className="font-semibold underline underline-offset-2"
                  >
                    {dict.myApplications.bookingConfirmedPrefix}
                  </a>
                </AlertDescription>
              </Alert>
            ) : null}

            {canWithdraw ? (
              <Button
                type="button"
                variant="outline"
                disabled={isLoading}
                onClick={() => void handleWithdraw()}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    {dict.workDetail.withdrawing}
                  </>
                ) : (
                  dict.workDetail.withdrawButton
                )}
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : canApply ? (
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>{dict.workDetail.applyTitle}</CardTitle>
            <CardDescription>{dict.workDetail.applySubtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleApply} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="apply-cover-note">
                  {dict.workDetail.coverNoteLabel}
                </Label>
                <Textarea
                  id="apply-cover-note"
                  value={coverNote}
                  placeholder={dict.workDetail.coverNotePlaceholder}
                  disabled={isLoading}
                  onChange={(e) => setCoverNote(e.target.value)}
                />
                {fieldErrors.coverNote ? (
                  <p className="text-xs text-destructive" role="alert">
                    {fieldErrors.coverNote}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="apply-wage-override">
                  {dict.workDetail.wageOverrideLabel}
                </Label>
                <Input
                  id="apply-wage-override"
                  type="number"
                  min={1}
                  step="0.01"
                  value={wageOverride}
                  disabled={isLoading}
                  onChange={(e) => setWageOverride(e.target.value)}
                />
                {fieldErrors.expectedWageOverride ? (
                  <p className="text-xs text-destructive" role="alert">
                    {fieldErrors.expectedWageOverride}
                  </p>
                ) : null}
              </div>

              <Button type="submit" size="lg" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    {dict.workDetail.submittingApplication}
                  </>
                ) : (
                  dict.workDetail.submitApplication
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : viewerRole === "labour" && capacityFilled ? (
        <Alert>
          <AlertCircle className="size-4" />
          <AlertDescription>{dict.workDetail.capacityReachedNotice}</AlertDescription>
        </Alert>
      ) : isOwner ? (
        <Alert>
          <AlertCircle className="size-4" />
          <AlertDescription>{dict.workDetail.cannotApplyOwnPost}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
