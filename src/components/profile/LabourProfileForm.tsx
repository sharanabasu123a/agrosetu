import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type {
  LabourAvailabilityStatus,
  LabourProfile,
  SupportedLanguage,
  WageUnit,
} from "@/types";
import { getAuthDictionary } from "@/lib/i18n/auth";
import { getProfileDictionary } from "@/lib/i18n/profile";
import {
  LABOUR_AVAILABILITY_STATUSES,
  LABOUR_WORK_CATEGORIES,
  WAGE_UNITS,
  validateLabourProfileInput,
} from "@/lib/profile/validation";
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
import { cn } from "@/lib/utils";

export interface LabourProfileFormProps {
  initialData: LabourProfile | null;
  roleVerified: boolean;
  language: SupportedLanguage;
  onSaved?: (updated: LabourProfile) => void;
}

export default function LabourProfileForm({
  initialData,
  roleVerified,
  language,
  onSaved,
}: LabourProfileFormProps) {
  const [workCategories, setWorkCategories] = useState<string[]>(
    initialData?.work_categories ?? []
  );
  const [skillsText, setSkillsText] = useState(
    initialData?.skills?.join(", ") ?? ""
  );
  const [experienceYears, setExperienceYears] = useState(
    String(initialData?.experience_years ?? 0)
  );
  const [availabilityStatus, setAvailabilityStatus] =
    useState<LabourAvailabilityStatus>(
      initialData?.availability_status ?? "available"
    );
  const [availableDaysText, setAvailableDaysText] = useState(
    initialData?.available_days?.join(", ") ?? ""
  );
  const [preferredWorkLocationsText, setPreferredWorkLocationsText] = useState(
    initialData?.preferred_work_locations?.join(", ") ?? ""
  );
  const [expectedWageAmount, setExpectedWageAmount] = useState(
    initialData?.expected_wage_amount
      ? String(initialData.expected_wage_amount)
      : ""
  );
  const [expectedWageUnit, setExpectedWageUnit] = useState<WageUnit>(
    initialData?.expected_wage_unit ?? "per_day"
  );
  const [workDescription, setWorkDescription] = useState(
    initialData?.work_description ?? ""
  );

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const authDict = getAuthDictionary(language);
  const dict = getProfileDictionary(language);

  const toggleCategory = (category: string) => {
    setWorkCategories((prev) =>
      prev.includes(category)
        ? prev.filter((item) => item !== category)
        : [...prev, category]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSaved(false);

    const validation = validateLabourProfileInput({
      workCategories,
      skills: skillsText,
      experienceYears: experienceYears ? Number(experienceYears) : 0,
      availabilityStatus,
      availableDays: availableDaysText,
      preferredWorkLocations: preferredWorkLocationsText,
      expectedWageAmount: expectedWageAmount ? Number(expectedWageAmount) : null,
      expectedWageUnit,
      workDescription,
    });

    if (!validation.success || !validation.data) {
      const mapped: Record<string, string> = {};
      for (const [key, code] of Object.entries(validation.errors)) {
        mapped[key] = dict.errors[code] ?? code;
      }
      setFieldErrors(mapped);
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const response = await fetch("/api/profile/role", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        roleProfile?: LabourProfile;
        error?: string;
        errors?: Record<string, string>;
      };

      if (!response.ok) {
        if (payload.errors) {
          const mapped: Record<string, string> = {};
          for (const [key, code] of Object.entries(payload.errors)) {
            mapped[key] = dict.errors[code] ?? code;
          }
          setFieldErrors(mapped);
        } else {
          setServerError(payload.error ?? authDict.errors.unexpected);
        }
        return;
      }

      setSaved(true);
      if (payload.roleProfile) {
        onSaved?.(payload.roleProfile);
      }
    } catch {
      setServerError(authDict.errors.unexpected);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex flex-wrap items-start justify-between gap-3 sm:flex-row">
        <div className="space-y-1">
          <CardTitle>{dict.labour.title}</CardTitle>
          <CardDescription>{dict.labour.subtitle}</CardDescription>
        </div>

        <Badge
          variant={roleVerified ? "secondary" : "outline"}
          className="gap-1.5"
        >
          {roleVerified ? (
            <ShieldCheck className="size-3.5 text-primary" />
          ) : (
            <ShieldAlert className="size-3.5 text-muted-foreground" />
          )}
          {dict.labour.verificationLabel}:{" "}
          {roleVerified ? dict.common.verified : dict.common.unverified}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        {serverError ? (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        ) : null}

        {saved ? (
          <Alert variant="success">
            <CheckCircle2 className="size-4" />
            <AlertDescription>{dict.notices.roleProfileSaved}</AlertDescription>
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-2">
            <Label>{dict.labour.workCategories}</Label>
            <div className="flex flex-wrap gap-2">
              {LABOUR_WORK_CATEGORIES.map((category) => {
                const selected = workCategories.includes(category);
                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={selected}
                    disabled={isLoading}
                    onClick={() => toggleCategory(category)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:bg-accent"
                    )}
                  >
                    {dict.labour.categoryLabels[category] ?? category}
                  </button>
                );
              })}
            </div>
            {fieldErrors.workCategories ? (
              <p className="text-xs text-destructive" role="alert">
                {fieldErrors.workCategories}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="labour-skills">{dict.labour.skills}</Label>
              <Input
                id="labour-skills"
                value={skillsText}
                placeholder={dict.labour.skillsPlaceholder}
                disabled={isLoading}
                onChange={(e) => setSkillsText(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="labour-locations">
                {dict.labour.preferredWorkLocations}
              </Label>
              <Input
                id="labour-locations"
                value={preferredWorkLocationsText}
                placeholder={dict.labour.preferredWorkLocationsPlaceholder}
                disabled={isLoading}
                onChange={(e) => setPreferredWorkLocationsText(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="labour-experience">
                {dict.labour.experienceYears}
              </Label>
              <Input
                id="labour-experience"
                type="number"
                min={0}
                max={70}
                value={experienceYears}
                disabled={isLoading}
                aria-invalid={Boolean(fieldErrors.experienceYears)}
                onChange={(e) => setExperienceYears(e.target.value)}
              />
              {fieldErrors.experienceYears ? (
                <p className="text-xs text-destructive" role="alert">
                  {fieldErrors.experienceYears}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="labour-availability">
                {dict.labour.availabilityStatus}
              </Label>
              <select
                id="labour-availability"
                value={availabilityStatus}
                disabled={isLoading}
                onChange={(e) =>
                  setAvailabilityStatus(
                    e.target.value as LabourAvailabilityStatus
                  )
                }
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
              >
                {LABOUR_AVAILABILITY_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {dict.labour.availabilityLabels[status]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="labour-wage">
                {dict.labour.expectedWageAmount}
              </Label>
              <Input
                id="labour-wage"
                type="number"
                min={1}
                max={100000}
                value={expectedWageAmount}
                disabled={isLoading}
                aria-invalid={Boolean(fieldErrors.expectedWageAmount)}
                onChange={(e) => setExpectedWageAmount(e.target.value)}
              />
              {fieldErrors.expectedWageAmount ? (
                <p className="text-xs text-destructive" role="alert">
                  {fieldErrors.expectedWageAmount}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="labour-wage-unit">
                {dict.labour.expectedWageUnit}
              </Label>
              <select
                id="labour-wage-unit"
                value={expectedWageUnit}
                disabled={isLoading}
                onChange={(e) =>
                  setExpectedWageUnit(e.target.value as WageUnit)
                }
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
              >
                {WAGE_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {dict.labour.wageUnits[unit]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="labour-days">{dict.labour.availableDays}</Label>
            <Input
              id="labour-days"
              value={availableDaysText}
              placeholder={dict.labour.availableDaysPlaceholder}
              disabled={isLoading}
              onChange={(e) => setAvailableDaysText(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="labour-description">
              {dict.labour.workDescription}
            </Label>
            <Textarea
              id="labour-description"
              value={workDescription}
              placeholder={dict.labour.workDescriptionPlaceholder}
              disabled={isLoading}
              onChange={(e) => setWorkDescription(e.target.value)}
            />
          </div>

          <Button type="submit" size="lg" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {authDict.actions.savingProfile}
              </>
            ) : (
              dict.labour.saveButton
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
