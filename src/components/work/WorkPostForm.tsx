import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  Trash2,
} from "lucide-react";
import type {
  SupportedLanguage,
  WorkDurationUnit,
  WorkPostRow,
  WorkPostStatus,
  WorkWageType,
} from "@/types";
import { LABOUR_WORK_CATEGORIES } from "@/lib/profile/validation";
import {
  MAX_WORK_IMAGES,
  WORK_DURATION_UNITS,
  WORK_WAGE_TYPES,
  getAllowedNextWorkPostStatuses,
  validateWorkImageMetadata,
  validateWorkPostInput,
} from "@/lib/work/validation";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { getWorkDictionary } from "@/lib/i18n/work";
import { getAuthDictionary } from "@/lib/i18n/auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import LocationPickerMap, {
  type LocationPickerValue,
} from "@/components/map/LocationPickerMap";

export interface WorkPostImageItem {
  path: string;
  signedUrl: string | null;
}

export interface WorkPostFormProps {
  mode: "create" | "edit";
  initialPost?: WorkPostRow | null;
  initialImages?: WorkPostImageItem[];
  defaultRegion?: {
    state?: string | null;
    district?: string | null;
    taluk?: string | null;
    village?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    locationLabel?: string | null;
  };
  initialLanguage?: SupportedLanguage;
  supabaseConfigured: boolean;
}

export default function WorkPostForm({
  mode,
  initialPost = null,
  initialImages = [],
  defaultRegion,
  initialLanguage = "en",
  supabaseConfigured,
}: WorkPostFormProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [title, setTitle] = useState(initialPost?.title ?? "");
  const [description, setDescription] = useState(initialPost?.description ?? "");
  const [workCategory, setWorkCategory] = useState(
    initialPost?.work_category ?? "harvesting"
  );
  const [requiredWorkers, setRequiredWorkers] = useState(
    String(initialPost?.required_workers ?? 2)
  );
  const [startDate, setStartDate] = useState(initialPost?.start_date ?? "");
  const [expectedDurationValue, setExpectedDurationValue] = useState(
    String(initialPost?.expected_duration_value ?? 3)
  );
  const [expectedDurationUnit, setExpectedDurationUnit] =
    useState<WorkDurationUnit>(initialPost?.expected_duration_unit ?? "days");
  const [wageType, setWageType] = useState<WorkWageType>(
    initialPost?.wage_type ?? "daily"
  );
  const [wageAmount, setWageAmount] = useState(
    initialPost?.wage_amount ? String(initialPost.wage_amount) : ""
  );

  const [stateName, setStateName] = useState(
    initialPost?.state ?? defaultRegion?.state ?? "Karnataka"
  );
  const [district, setDistrict] = useState(
    initialPost?.district ?? defaultRegion?.district ?? ""
  );
  const [taluk, setTaluk] = useState(
    initialPost?.taluk ?? defaultRegion?.taluk ?? ""
  );
  const [village, setVillage] = useState(
    initialPost?.village ?? defaultRegion?.village ?? ""
  );
  const [location, setLocation] = useState<LocationPickerValue>({
    latitude: initialPost?.latitude ?? defaultRegion?.latitude ?? null,
    longitude: initialPost?.longitude ?? defaultRegion?.longitude ?? null,
    locationLabel:
      initialPost?.location_label ?? defaultRegion?.locationLabel ?? "",
    serviceRadiusKm: 15,
    shareExactLocation: initialPost?.share_exact_location ?? false,
  });

  const [foodProvided, setFoodProvided] = useState(
    initialPost?.food_provided ?? false
  );
  const [accommodationProvided, setAccommodationProvided] = useState(
    initialPost?.accommodation_provided ?? false
  );
  const [foodAccommodationNotes, setFoodAccommodationNotes] = useState(
    initialPost?.food_accommodation_notes ?? ""
  );
  const [images, setImages] = useState<WorkPostImageItem[]>(initialImages);
  const [status, setStatus] = useState<WorkPostStatus>(
    initialPost?.status ?? "published"
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const dict = getWorkDictionary(language);
  const profileDict = getProfileDictionary(language);
  const authDict = getAuthDictionary(language);

  const mapErrors = (errors: Record<string, string>) => {
    const out: Record<string, string> = {};
    for (const [k, code] of Object.entries(errors)) {
      out[k] =
        dict.errors[code] ?? profileDict.errors[code] ?? authDict.errors[code] ?? code;
    }
    return out;
  };

  const handleImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || images.length >= MAX_WORK_IMAGES) return;

    setServerError(null);
    const check = validateWorkImageMetadata({
      mimeType: file.type,
      sizeBytes: file.size,
    });
    if (!check.success) {
      setServerError(dict.errors[check.errors.image ?? "invalidWorkImageType"]);
      return;
    }

    setIsUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await fetch("/api/work-posts/images", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        path?: string;
        signedUrl?: string | null;
        error?: string;
        errorCode?: string;
      };

      if (!res.ok || !json.path) {
        setServerError(
          json.errorCode
            ? dict.errors[json.errorCode] ?? authDict.errors.unexpected
            : json.error ?? authDict.errors.unexpected
        );
        return;
      }

      setImages((prev) => [
        ...prev,
        { path: json.path as string, signedUrl: json.signedUrl ?? null },
      ]);
    } catch {
      setServerError(authDict.errors.unexpected);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleRemoveImage = async (targetPath: string) => {
    setImages((prev) => prev.filter((item) => item.path !== targetPath));
    try {
      await fetch("/api/work-posts/images", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: targetPath }),
      });
    } catch {
      // Non-blocking cleanup
    }
  };

  const submitForm = async (overrideStatus?: WorkPostStatus) => {
    setServerError(null);
    setSavedMessage(null);

    const targetStatus = overrideStatus ?? status;

    const validation = validateWorkPostInput(
      {
        title,
        description,
        workCategory,
        requiredWorkers: Number(requiredWorkers),
        startDate,
        expectedDurationValue: Number(expectedDurationValue),
        expectedDurationUnit,
        wageType,
        wageAmount: Number(wageAmount),
        state: stateName,
        district,
        taluk,
        village,
        locationLabel: location.locationLabel,
        latitude: location.latitude,
        longitude: location.longitude,
        shareExactLocation: location.shareExactLocation,
        imagePaths: images.map((img) => img.path),
        foodProvided,
        accommodationProvided,
        foodAccommodationNotes,
        status: targetStatus,
      },
      { isCreate: mode === "create" }
    );

    if (!validation.success || !validation.data) {
      setFieldErrors(mapErrors(validation.errors));
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const endpoint =
        mode === "create"
          ? "/api/work-posts"
          : `/api/work-posts/${initialPost?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });

      const json = (await res.json()) as {
        ok?: boolean;
        post?: WorkPostRow;
        error?: string;
        errors?: Record<string, string>;
      };

      if (!res.ok) {
        if (json.errors) {
          setFieldErrors(mapErrors(json.errors));
        } else {
          setServerError(json.error ?? authDict.errors.unexpected);
        }
        return;
      }

      setSavedMessage(dict.form.savedNotice);
      if (mode === "create" && typeof window !== "undefined") {
        window.location.assign("/farmer/work");
      }
    } catch {
      setServerError(authDict.errors.unexpected);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitForm();
  };

  const availableEditStatuses: WorkPostStatus[] = initialPost
    ? [initialPost.status, ...getAllowedNextWorkPostStatuses(initialPost.status)]
    : ["draft", "published"];

  return (
    <Card className="mx-auto w-full max-w-4xl shadow-sm">
      <CardHeader className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-2xl">
              {mode === "create" ? dict.form.createTitle : dict.form.editTitle}
            </CardTitle>
            <CardDescription>
              {mode === "create"
                ? dict.form.createSubtitle
                : dict.form.editSubtitle}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <LanguageToggle language={language} onChange={setLanguage} />
            <Button asChild variant="outline" size="sm">
              <a href="/farmer/work">{dict.form.backToList}</a>
            </Button>
          </div>
        </div>

        {!supabaseConfigured ? (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertTitle>{authDict.notices.supabaseMissingTitle}</AlertTitle>
            <AlertDescription>{authDict.notices.supabaseMissingBody}</AlertDescription>
          </Alert>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-5">
        {serverError ? (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        ) : null}

        {savedMessage ? (
          <Alert variant="success">
            <CheckCircle2 className="size-4" />
            <AlertDescription>{savedMessage}</AlertDescription>
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="work-title">{dict.form.titleLabel}</Label>
              <Input
                id="work-title"
                value={title}
                placeholder={dict.form.titlePlaceholder}
                disabled={!supabaseConfigured || isLoading}
                aria-invalid={Boolean(fieldErrors.title)}
                onChange={(e) => setTitle(e.target.value)}
              />
              {fieldErrors.title ? (
                <p className="text-xs text-destructive" role="alert">
                  {fieldErrors.title}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="work-description">{dict.form.descriptionLabel}</Label>
              <Textarea
                id="work-description"
                value={description}
                placeholder={dict.form.descriptionPlaceholder}
                disabled={!supabaseConfigured || isLoading}
                aria-invalid={Boolean(fieldErrors.description)}
                onChange={(e) => setDescription(e.target.value)}
              />
              {fieldErrors.description ? (
                <p className="text-xs text-destructive" role="alert">
                  {fieldErrors.description}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="work-category">{dict.form.categoryLabel}</Label>
              <select
                id="work-category"
                value={workCategory}
                disabled={!supabaseConfigured || isLoading}
                onChange={(e) => setWorkCategory(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {LABOUR_WORK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {profileDict.labour.categoryLabels[cat] ?? cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="work-required-workers">
                {dict.form.requiredWorkersLabel}
              </Label>
              <Input
                id="work-required-workers"
                type="number"
                min={initialPost?.accepted_workers_count || 1}
                max={500}
                value={requiredWorkers}
                disabled={!supabaseConfigured || isLoading}
                aria-invalid={Boolean(fieldErrors.requiredWorkers)}
                onChange={(e) => setRequiredWorkers(e.target.value)}
              />
              {fieldErrors.requiredWorkers ? (
                <p className="text-xs text-destructive" role="alert">
                  {fieldErrors.requiredWorkers}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="work-start-date">{dict.form.startDateLabel}</Label>
              <Input
                id="work-start-date"
                type="date"
                value={startDate}
                disabled={!supabaseConfigured || isLoading}
                aria-invalid={Boolean(fieldErrors.startDate)}
                onChange={(e) => setStartDate(e.target.value)}
              />
              {fieldErrors.startDate ? (
                <p className="text-xs text-destructive" role="alert">
                  {fieldErrors.startDate}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="work-duration-val">
                {dict.form.durationValueLabel}
              </Label>
              <Input
                id="work-duration-val"
                type="number"
                min={1}
                max={365}
                value={expectedDurationValue}
                disabled={!supabaseConfigured || isLoading}
                aria-invalid={Boolean(fieldErrors.expectedDurationValue)}
                onChange={(e) => setExpectedDurationValue(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="work-duration-unit">
                {dict.form.durationUnitLabel}
              </Label>
              <select
                id="work-duration-unit"
                value={expectedDurationUnit}
                disabled={!supabaseConfigured || isLoading}
                onChange={(e) =>
                  setExpectedDurationUnit(e.target.value as WorkDurationUnit)
                }
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {WORK_DURATION_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {dict.durationUnits[unit]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="work-wage-type">{dict.form.wageTypeLabel}</Label>
              <select
                id="work-wage-type"
                value={wageType}
                disabled={!supabaseConfigured || isLoading}
                onChange={(e) => setWageType(e.target.value as WorkWageType)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {WORK_WAGE_TYPES.map((wt) => (
                  <option key={wt} value={wt}>
                    {dict.wageTypes[wt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="work-wage-amount">{dict.form.wageAmountLabel}</Label>
              <Input
                id="work-wage-amount"
                type="number"
                min={1}
                step="0.01"
                value={wageAmount}
                disabled={!supabaseConfigured || isLoading}
                aria-invalid={Boolean(fieldErrors.wageAmount)}
                onChange={(e) => setWageAmount(e.target.value)}
              />
              {fieldErrors.wageAmount ? (
                <p className="text-xs text-destructive" role="alert">
                  {fieldErrors.wageAmount}
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  className="size-4 rounded border-input accent-primary"
                  checked={foodProvided}
                  disabled={!supabaseConfigured || isLoading}
                  onChange={(e) => setFoodProvided(e.target.checked)}
                />
                <span>{dict.form.foodProvided}</span>
              </label>
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  className="size-4 rounded border-input accent-primary"
                  checked={accommodationProvided}
                  disabled={!supabaseConfigured || isLoading}
                  onChange={(e) => setAccommodationProvided(e.target.checked)}
                />
                <span>{dict.form.accommodationProvided}</span>
              </label>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="work-food-notes">{dict.form.foodNotesLabel}</Label>
              <Input
                id="work-food-notes"
                value={foodAccommodationNotes}
                placeholder={dict.form.foodNotesPlaceholder}
                disabled={!supabaseConfigured || isLoading}
                onChange={(e) => setFoodAccommodationNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="work-state">{dict.form.stateLabel}</Label>
              <Input
                id="work-state"
                value={stateName}
                disabled={!supabaseConfigured || isLoading}
                onChange={(e) => setStateName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="work-district">{dict.form.districtLabel}</Label>
              <Input
                id="work-district"
                value={district}
                disabled={!supabaseConfigured || isLoading}
                onChange={(e) => setDistrict(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="work-taluk">{dict.form.talukLabel}</Label>
              <Input
                id="work-taluk"
                value={taluk}
                disabled={!supabaseConfigured || isLoading}
                onChange={(e) => setTaluk(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="work-village">{dict.form.villageLabel}</Label>
              <Input
                id="work-village"
                value={village}
                disabled={!supabaseConfigured || isLoading}
                onChange={(e) => setVillage(e.target.value)}
              />
            </div>
          </div>

          <LocationPickerMap
            value={location}
            onChange={setLocation}
            language={language}
            disabled={!supabaseConfigured || isLoading}
            error={fieldErrors.location}
          />

          <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold">{dict.form.imagesTitle}</p>
                <p className="text-xs text-muted-foreground">{dict.form.imagesHint}</p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={handleImageUpload}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  !supabaseConfigured ||
                  isLoading ||
                  isUploadingImage ||
                  images.length >= MAX_WORK_IMAGES
                }
                onClick={() => fileInputRef.current?.click()}
              >
                {isUploadingImage ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    {dict.form.uploadingImage}
                  </>
                ) : (
                  <>
                    <Camera className="size-3.5" />
                    {dict.form.uploadImage}
                  </>
                )}
              </Button>
            </div>

            {images.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {images.map((img) => (
                  <div
                    key={img.path}
                    className="relative overflow-hidden rounded-lg border border-border bg-background"
                  >
                    {img.signedUrl ? (
                      <img
                        src={img.signedUrl}
                        alt="Work site"
                        className="h-24 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-24 items-center justify-center text-xs text-muted-foreground">
                        Uploaded
                      </div>
                    )}
                    <button
                      type="button"
                      aria-label={dict.form.removeImage}
                      onClick={() => void handleRemoveImage(img.path)}
                      className="absolute right-1 top-1 rounded-md bg-background/90 p-1 text-destructive shadow-xs cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {mode === "edit" ? (
            <div className="space-y-1.5">
              <Label htmlFor="work-status">{dict.form.statusLabel}</Label>
              <select
                id="work-status"
                value={status}
                disabled={!supabaseConfigured || isLoading}
                onChange={(e) => setStatus(e.target.value as WorkPostStatus)}
                className="flex h-9 w-full max-w-xs rounded-md border border-input bg-background px-3 text-sm"
              >
                {availableEditStatuses.map((st) => (
                  <option key={st} value={st}>
                    {dict.statuses[st]}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3">
            {mode === "create" ? (
              <>
                <Button
                  type="button"
                  size="lg"
                  disabled={!supabaseConfigured || isLoading}
                  onClick={() => void submitForm("published")}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      {dict.form.saving}
                    </>
                  ) : (
                    dict.form.publishNow
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={!supabaseConfigured || isLoading}
                  onClick={() => void submitForm("draft")}
                >
                  {dict.form.saveDraft}
                </Button>
              </>
            ) : (
              <Button
                type="submit"
                size="lg"
                disabled={!supabaseConfigured || isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    {dict.form.saving}
                  </>
                ) : (
                  dict.form.saveChanges
                )}
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
