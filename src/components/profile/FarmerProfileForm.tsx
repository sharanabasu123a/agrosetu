import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import type {
  FarmerProfile,
  IrrigationType,
  PreferredContactMethod,
  SupportedLanguage,
} from "@/types";
import { getAuthDictionary } from "@/lib/i18n/auth";
import { getProfileDictionary } from "@/lib/i18n/profile";
import {
  CONTACT_METHODS,
  IRRIGATION_TYPES,
  validateFarmerProfileInput,
} from "@/lib/profile/validation";
import { Alert, AlertDescription } from "@/components/ui/alert";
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

export interface FarmerProfileFormProps {
  initialData: FarmerProfile | null;
  language: SupportedLanguage;
  onSaved?: (updated: FarmerProfile) => void;
}

export default function FarmerProfileForm({
  initialData,
  language,
  onSaved,
}: FarmerProfileFormProps) {
  const [farmName, setFarmName] = useState(initialData?.farm_name ?? "");
  const [farmSizeAcres, setFarmSizeAcres] = useState(
    initialData?.farm_size_acres ? String(initialData.farm_size_acres) : ""
  );
  const [irrigationType, setIrrigationType] = useState<IrrigationType | "">(
    initialData?.irrigation_type ?? ""
  );
  const [cropsText, setCropsText] = useState(
    initialData?.crops?.join(", ") ?? ""
  );
  const [farmLocationNotes, setFarmLocationNotes] = useState(
    initialData?.farm_location_notes ?? ""
  );
  const [labourNeeded, setLabourNeeded] = useState(
    initialData?.labour_needed ?? false
  );
  const [labourRequirements, setLabourRequirements] = useState(
    initialData?.labour_requirements ?? ""
  );
  const [preferredContactMethod, setPreferredContactMethod] =
    useState<PreferredContactMethod>(
      initialData?.preferred_contact_method ?? "phone"
    );
  const [preferredContactHours, setPreferredContactHours] = useState(
    initialData?.preferred_contact_hours ?? ""
  );

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const authDict = getAuthDictionary(language);
  const dict = getProfileDictionary(language);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSaved(false);

    const validation = validateFarmerProfileInput({
      farmName,
      farmSizeAcres: farmSizeAcres ? Number(farmSizeAcres) : null,
      irrigationType: irrigationType || null,
      crops: cropsText,
      farmLocationNotes,
      labourNeeded,
      labourRequirements,
      preferredContactMethod,
      preferredContactHours,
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
        roleProfile?: FarmerProfile;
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
      <CardHeader>
        <CardTitle>{dict.farmer.title}</CardTitle>
        <CardDescription>{dict.farmer.subtitle}</CardDescription>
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
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="farmer-farm-name">{dict.farmer.farmName}</Label>
              <Input
                id="farmer-farm-name"
                value={farmName}
                placeholder={dict.farmer.farmNamePlaceholder}
                disabled={isLoading}
                onChange={(e) => setFarmName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="farmer-size">{dict.farmer.farmSizeAcres}</Label>
              <Input
                id="farmer-size"
                type="number"
                step="0.1"
                min="0.1"
                value={farmSizeAcres}
                disabled={isLoading}
                aria-invalid={Boolean(fieldErrors.farmSizeAcres)}
                onChange={(e) => setFarmSizeAcres(e.target.value)}
              />
              {fieldErrors.farmSizeAcres ? (
                <p className="text-xs text-destructive" role="alert">
                  {fieldErrors.farmSizeAcres}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="farmer-irrigation">
                {dict.farmer.irrigationType}
              </Label>
              <select
                id="farmer-irrigation"
                value={irrigationType}
                disabled={isLoading}
                onChange={(e) =>
                  setIrrigationType(e.target.value as IrrigationType | "")
                }
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
              >
                <option value="">
                  {dict.farmer.irrigationSelectPlaceholder}
                </option>
                {IRRIGATION_TYPES.map((opt) => (
                  <option key={opt} value={opt}>
                    {dict.farmer.irrigationOptions[opt]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="farmer-crops">{dict.farmer.crops}</Label>
            <Input
              id="farmer-crops"
              value={cropsText}
              placeholder={dict.farmer.cropsPlaceholder}
              disabled={isLoading}
              onChange={(e) => setCropsText(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">{dict.farmer.cropsHint}</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="farmer-location-notes">
              {dict.farmer.farmLocationNotes}
            </Label>
            <Input
              id="farmer-location-notes"
              value={farmLocationNotes}
              placeholder={dict.farmer.farmLocationPlaceholder}
              disabled={isLoading}
              onChange={(e) => setFarmLocationNotes(e.target.value)}
            />
          </div>

          <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3.5">
            <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                className="size-4 rounded border-input accent-primary"
                checked={labourNeeded}
                disabled={isLoading}
                onChange={(e) => setLabourNeeded(e.target.checked)}
              />
              <span>{dict.farmer.labourNeeded}</span>
            </label>

            <div className="space-y-1.5">
              <Label htmlFor="farmer-labour-reqs">
                {dict.farmer.labourRequirements}
              </Label>
              <Textarea
                id="farmer-labour-reqs"
                value={labourRequirements}
                placeholder={dict.farmer.labourRequirementsPlaceholder}
                disabled={isLoading}
                onChange={(e) => setLabourRequirements(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="farmer-contact-method">
                {dict.farmer.preferredContactMethod}
              </Label>
              <select
                id="farmer-contact-method"
                value={preferredContactMethod}
                disabled={isLoading}
                onChange={(e) =>
                  setPreferredContactMethod(
                    e.target.value as PreferredContactMethod
                  )
                }
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
              >
                {CONTACT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {dict.farmer.contactMethods[method]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="farmer-contact-hours">
                {dict.farmer.preferredContactHours}
              </Label>
              <Input
                id="farmer-contact-hours"
                value={preferredContactHours}
                placeholder={dict.farmer.contactHoursPlaceholder}
                disabled={isLoading}
                onChange={(e) => setPreferredContactHours(e.target.value)}
              />
            </div>
          </div>

          <Button type="submit" size="lg" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {authDict.actions.savingProfile}
              </>
            ) : (
              dict.farmer.saveButton
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
