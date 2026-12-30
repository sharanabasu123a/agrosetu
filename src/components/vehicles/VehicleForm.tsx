import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  Loader2,
  Lock,
  Trash2,
} from "lucide-react";
import type {
  RentalRateUnit,
  SupportedLanguage,
  VehicleAvailabilityStatus,
  VehicleCategory,
  VehicleListingStatus,
  VehiclePrivateDocumentRow,
  VehicleRow,
} from "@/types";
import {
  RENTAL_RATE_UNITS,
  VEHICLE_AVAILABILITY_STATUSES,
} from "@/lib/profile/validation";
import {
  MAX_VEHICLE_PHOTOS,
  VEHICLE_DOCUMENT_TYPES,
  VEHICLE_LISTING_STATUSES,
  VEHICLE_MARKETPLACE_CATEGORIES,
  validatePrivateDocMetadata,
  validateVehicleInput,
  validateVehiclePhotoMetadata,
} from "@/lib/vehicles/validation";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { getVehicleDictionary } from "@/lib/i18n/vehicles";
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
import LanguageToggle from "@/components/auth/LanguageToggle";
import LocationPickerMap, {
  type LocationPickerValue,
} from "@/components/map/LocationPickerMap";

export interface VehicleMediaItem {
  path: string;
  signedUrl: string | null;
}

export interface VehiclePrivateDocItem extends VehiclePrivateDocumentRow {
  signedUrl: string | null;
}

export interface VehicleFormProps {
  mode: "create" | "edit";
  initialVehicle?: VehicleRow | null;
  initialPhotos?: VehicleMediaItem[];
  initialPrivateDocs?: VehiclePrivateDocItem[];
  defaultRegion?: {
    state?: string | null;
    district?: string | null;
    taluk?: string | null;
    village?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    locationLabel?: string | null;
    serviceRadiusKm?: number | null;
  };
  initialLanguage?: SupportedLanguage;
  supabaseConfigured: boolean;
}

export default function VehicleForm({
  mode,
  initialVehicle = null,
  initialPhotos = [],
  initialPrivateDocs = [],
  defaultRegion,
  initialLanguage = "en",
  supabaseConfigured,
}: VehicleFormProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [category, setCategory] = useState<VehicleCategory>(
    initialVehicle?.category ?? "tractor"
  );
  const [title, setTitle] = useState(initialVehicle?.title ?? "");
  const [brand, setBrand] = useState(initialVehicle?.brand ?? "");
  const [model, setModel] = useState(initialVehicle?.model ?? "");
  const [manufacturingYear, setManufacturingYear] = useState(
    String(initialVehicle?.manufacturing_year ?? new Date().getFullYear() - 2)
  );
  const [capacitySpecs, setCapacitySpecs] = useState(
    initialVehicle?.capacity_specs ?? ""
  );
  const [description, setDescription] = useState(
    initialVehicle?.description ?? ""
  );
  const [rentalRateAmount, setRentalRateAmount] = useState(
    initialVehicle?.rental_rate_amount
      ? String(initialVehicle.rental_rate_amount)
      : ""
  );
  const [rentalRateUnit, setRentalRateUnit] = useState<RentalRateUnit>(
    initialVehicle?.rental_rate_unit ?? "per_hour"
  );
  const [minimumRentalHours, setMinimumRentalHours] = useState(
    String(initialVehicle?.minimum_rental_hours ?? 2)
  );
  const [includesOperator, setIncludesOperator] = useState(
    initialVehicle?.includes_operator ?? true
  );
  const [includesFuel, setIncludesFuel] = useState(
    initialVehicle?.includes_fuel ?? false
  );
  const [availabilityStatus, setAvailabilityStatus] =
    useState<VehicleAvailabilityStatus>(
      initialVehicle?.availability_status ?? "available"
    );
  const [listingStatus, setListingStatus] = useState<VehicleListingStatus>(
    initialVehicle?.listing_status ?? "active"
  );

  const [stateName, setStateName] = useState(
    initialVehicle?.state ?? defaultRegion?.state ?? "Karnataka"
  );
  const [district, setDistrict] = useState(
    initialVehicle?.district ?? defaultRegion?.district ?? ""
  );
  const [taluk, setTaluk] = useState(
    initialVehicle?.taluk ?? defaultRegion?.taluk ?? ""
  );
  const [village, setVillage] = useState(
    initialVehicle?.village ?? defaultRegion?.village ?? ""
  );
  const [location, setLocation] = useState<LocationPickerValue>({
    latitude: initialVehicle?.latitude ?? defaultRegion?.latitude ?? null,
    longitude: initialVehicle?.longitude ?? defaultRegion?.longitude ?? null,
    locationLabel:
      initialVehicle?.location_label ?? defaultRegion?.locationLabel ?? "",
    serviceRadiusKm:
      initialVehicle?.service_radius_km ?? defaultRegion?.serviceRadiusKm ?? 25,
    shareExactLocation: initialVehicle?.share_exact_location ?? false,
  });

  const [photos, setPhotos] = useState<VehicleMediaItem[]>(initialPhotos);
  const [privateDocs, setPrivateDocs] =
    useState<VehiclePrivateDocItem[]>(initialPrivateDocs);
  const [regNumber, setRegNumber] = useState("");
  const [docType, setDocType] = useState<"rc" | "insurance" | "permit" | "other">("rc");

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  const dict = getVehicleDictionary(language);
  const profileDict = getProfileDictionary(language);

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = "";
    if (!file || photos.length >= MAX_VEHICLE_PHOTOS) return;

    const check = validateVehiclePhotoMetadata({
      mimeType: file.type,
      sizeBytes: file.size,
    });
    if (!check.success) {
      setServerError(
        dict.errors[check.errors.photo ?? "invalidVehiclePhotoType"]
      );
      return;
    }

    setUploadingPhoto(true);
    setServerError(null);
    try {
      const formData = new FormData();
      formData.append("photo", file);
      const res = await fetch("/api/vehicles/photos", {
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
          (json.errorCode && dict.errors[json.errorCode]) ||
            json.error ||
            dict.errors.invalidVehiclePhotoType
        );
        return;
      }
      setPhotos((prev) => [
        ...prev,
        { path: json.path!, signedUrl: json.signedUrl ?? null },
      ]);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async (path: string) => {
    setPhotos((prev) => prev.filter((p) => p.path !== path));
    await fetch("/api/vehicles/photos", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path }),
    });
  };

  const handlePrivateDocUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = "";
    if (!file || !initialVehicle?.id) return;

    const check = validatePrivateDocMetadata({
      mimeType: file.type,
      sizeBytes: file.size,
      documentType: docType,
    });
    if (!check.success) {
      const code = Object.values(check.errors)[0];
      setServerError(
        (code && dict.errors[code]) || dict.errors.invalidPrivateDocType
      );
      return;
    }

    setUploadingDoc(true);
    setServerError(null);
    try {
      const formData = new FormData();
      formData.append("vehicleId", initialVehicle.id);
      formData.append("documentType", docType);
      formData.append("registrationNumber", regNumber);
      formData.append("document", file);

      const res = await fetch("/api/vehicles/documents", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        document?: VehiclePrivateDocItem;
        error?: string;
        errorCode?: string;
      };
      if (!res.ok || !json.document) {
        setServerError(
          (json.errorCode && dict.errors[json.errorCode]) ||
            json.error ||
            dict.errors.invalidPrivateDocType
        );
        return;
      }
      setPrivateDocs((prev) => [json.document!, ...prev]);
      setRegNumber("");
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeletePrivateDoc = async (docId: string) => {
    await fetch("/api/vehicles/documents", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ docId }),
    });
    setPrivateDocs((prev) => prev.filter((d) => d.id !== docId));
  };

  const submitWithStatus = async (statusOverride?: VehicleListingStatus) => {
    setServerError(null);
    setNotice(null);

    const nextListingStatus = statusOverride ?? listingStatus;
    const validation = validateVehicleInput(
      {
        category,
        title,
        brand,
        model,
        description,
        manufacturingYear: Number(manufacturingYear),
        capacitySpecs,
        rentalRateAmount: Number(rentalRateAmount),
        rentalRateUnit,
        minimumRentalHours: Number(minimumRentalHours),
        includesOperator,
        includesFuel,
        availabilityStatus,
        listingStatus: nextListingStatus,
        state: stateName,
        district,
        taluk,
        village,
        locationLabel: location.locationLabel,
        latitude: location.latitude,
        longitude: location.longitude,
        serviceRadiusKm: location.serviceRadiusKm,
        shareExactLocation: location.shareExactLocation,
        photoPaths: photos.map((p) => p.path),
      },
      { isCreate: mode === "create" }
    );

    if (!validation.success || !validation.data) {
      const mapped: Record<string, string> = {};
      for (const [k, code] of Object.entries(validation.errors)) {
        mapped[k] = dict.errors[code] ?? code;
      }
      setFieldErrors(mapped);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const endpoint =
        mode === "create" ? "/api/vehicles" : `/api/vehicles/${initialVehicle?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });

      const json = (await res.json()) as {
        vehicle?: VehicleRow;
        error?: string;
        errors?: Record<string, string>;
      };

      if (!res.ok || !json.vehicle) {
        setServerError(json.error ?? "Failed to save vehicle listing.");
        return;
      }

      setNotice(dict.form.savedNotice);
      if (mode === "create") {
        window.location.href = `/owner/vehicles/${json.vehicle.id}/edit`;
      }
    } catch {
      setServerError("Failed to save vehicle listing.");
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitWithStatus();
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {mode === "create" ? dict.form.createTitle : dict.form.editTitle}
          </h1>
          <p className="text-sm text-muted-foreground">
            {mode === "create" ? dict.form.createSubtitle : dict.form.editSubtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <LanguageToggle language={language} onChange={setLanguage} />
          <Button asChild variant="outline" size="sm">
            <a href="/owner/vehicles">{dict.form.backToList}</a>
          </Button>
        </div>
      </div>

      {!supabaseConfigured ? (
        <Alert>
          <AlertCircle className="size-4" />
          <AlertDescription>
            Supabase credentials are not configured in `.env`. Configure credentials to persist listings.
          </AlertDescription>
        </Alert>
      ) : null}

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

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <Card className="shadow-sm">
          <CardContent className="space-y-4 pt-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="veh-category">{dict.form.categoryLabel}</Label>
                <select
                  id="veh-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as VehicleCategory)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                >
                  {VEHICLE_MARKETPLACE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {dict.categories[cat]}
                    </option>
                  ))}
                </select>
                {fieldErrors.category ? (
                  <p className="text-xs text-destructive" role="alert">
                    {fieldErrors.category}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="veh-title">{dict.form.titleLabel}</Label>
                <Input
                  id="veh-title"
                  value={title}
                  placeholder={dict.form.titlePlaceholder}
                  onChange={(e) => setTitle(e.target.value)}
                />
                {fieldErrors.title ? (
                  <p className="text-xs text-destructive" role="alert">
                    {fieldErrors.title}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="veh-brand">{dict.form.brandLabel}</Label>
                <Input
                  id="veh-brand"
                  value={brand}
                  placeholder="Mahindra / John Deere"
                  onChange={(e) => setBrand(e.target.value)}
                />
                {fieldErrors.brand ? (
                  <p className="text-xs text-destructive">{fieldErrors.brand}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="veh-model">{dict.form.modelLabel}</Label>
                <Input
                  id="veh-model"
                  value={model}
                  placeholder="575 DI / 5050D"
                  onChange={(e) => setModel(e.target.value)}
                />
                {fieldErrors.model ? (
                  <p className="text-xs text-destructive">{fieldErrors.model}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="veh-year">{dict.form.yearLabel}</Label>
                <Input
                  id="veh-year"
                  type="number"
                  value={manufacturingYear}
                  onChange={(e) => setManufacturingYear(e.target.value)}
                />
                {fieldErrors.manufacturingYear ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.manufacturingYear}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="veh-capacity">{dict.form.capacityLabel}</Label>
              <Input
                id="veh-capacity"
                value={capacitySpecs}
                placeholder={dict.form.capacityPlaceholder}
                onChange={(e) => setCapacitySpecs(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="veh-desc">{dict.form.descriptionLabel}</Label>
              <Textarea
                id="veh-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              {fieldErrors.description ? (
                <p className="text-xs text-destructive">{fieldErrors.description}</p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="veh-rate">{dict.form.rateAmountLabel}</Label>
                <Input
                  id="veh-rate"
                  type="number"
                  min={1}
                  step="0.01"
                  value={rentalRateAmount}
                  onChange={(e) => setRentalRateAmount(e.target.value)}
                />
                {fieldErrors.rentalRateAmount ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.rentalRateAmount}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="veh-unit">{dict.form.rateUnitLabel}</Label>
                <select
                  id="veh-unit"
                  value={rentalRateUnit}
                  onChange={(e) => setRentalRateUnit(e.target.value as RentalRateUnit)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                >
                  {RENTAL_RATE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {profileDict.vehicleOwner.rentalUnits[u]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="veh-min-hours">{dict.form.minHoursLabel}</Label>
                <Input
                  id="veh-min-hours"
                  type="number"
                  min={1}
                  value={minimumRentalHours}
                  onChange={(e) => setMinimumRentalHours(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-1 text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includesOperator}
                  onChange={(e) => setIncludesOperator(e.target.checked)}
                />
                <span>{dict.form.includesOperator}</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includesFuel}
                  onChange={(e) => setIncludesFuel(e.target.checked)}
                />
                <span>{dict.form.includesFuel}</span>
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="veh-availability">
                  {dict.form.availabilityLabel}
                </Label>
                <select
                  id="veh-availability"
                  value={availabilityStatus}
                  onChange={(e) =>
                    setAvailabilityStatus(
                      e.target.value as VehicleAvailabilityStatus
                    )
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                >
                  {VEHICLE_AVAILABILITY_STATUSES.map((av) => (
                    <option key={av} value={av}>
                      {profileDict.vehicleOwner.availabilityLabels[av]}
                    </option>
                  ))}
                </select>
              </div>

              {mode === "edit" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="veh-listing-status">
                    {dict.form.listingStatusLabel}
                  </Label>
                  <select
                    id="veh-listing-status"
                    value={listingStatus}
                    onChange={(e) =>
                      setListingStatus(e.target.value as VehicleListingStatus)
                    }
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                  >
                    {VEHICLE_LISTING_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {dict.listingStatuses[st]}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">{dict.form.photosTitle}</CardTitle>
            <CardDescription>{dict.form.photosHint}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploadingPhoto || photos.length >= MAX_VEHICLE_PHOTOS}
              onClick={() => photoInputRef.current?.click()}
            >
              {uploadingPhoto ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Camera className="size-3.5" />
              )}
              {dict.form.uploadPhoto} ({photos.length}/{MAX_VEHICLE_PHOTOS})
            </Button>

            {photos.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((photo) => (
                  <div
                    key={photo.path}
                    className="relative overflow-hidden rounded-lg border border-border"
                  >
                    {photo.signedUrl ? (
                      <img
                        src={photo.signedUrl}
                        alt={title || "Vehicle"}
                        className="h-32 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-32 items-center justify-center bg-muted text-xs">
                        {photo.path}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleRemovePhoto(photo.path)}
                      className="absolute right-1.5 top-1.5 rounded bg-black/70 p-1 text-white hover:bg-black cursor-pointer"
                      aria-label="Remove photo"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Operating Region & Map Pin</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <Label htmlFor="veh-state">State</Label>
                <Input
                  id="veh-state"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="veh-district">District</Label>
                <Input
                  id="veh-district"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="veh-taluk">Taluk</Label>
                <Input
                  id="veh-taluk"
                  value={taluk}
                  onChange={(e) => setTaluk(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="veh-village">Village</Label>
                <Input
                  id="veh-village"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                />
              </div>
            </div>

            <LocationPickerMap
              value={location}
              onChange={setLocation}
              language={language}
            />
            {fieldErrors.location ? (
              <p className="text-xs text-destructive" role="alert">
                {fieldErrors.location}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-3">
          {mode === "create" ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => void submitWithStatus("draft")}
              >
                {dict.form.saveDraft}
              </Button>
              <Button
                type="button"
                disabled={saving}
                onClick={() => void submitWithStatus("active")}
              >
                {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                {dict.form.publishNow}
              </Button>
            </>
          ) : (
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              {dict.form.saveChanges}
            </Button>
          )}
        </div>
      </form>

      {mode === "edit" && initialVehicle ? (
        <Card className="border-primary/25 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="size-4 text-primary" />
              {dict.form.docsTitle}
            </CardTitle>
            <CardDescription>{dict.form.docsHint}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="doc-reg-num">{dict.form.regNumberLabel}</Label>
                <Input
                  id="doc-reg-num"
                  value={regNumber}
                  placeholder="KA-11-AB-1234"
                  onChange={(e) => setRegNumber(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="doc-type-select">{dict.form.docTypeLabel}</Label>
                <select
                  id="doc-type-select"
                  value={docType}
                  onChange={(e) =>
                    setDocType(
                      e.target.value as "rc" | "insurance" | "permit" | "other"
                    )
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                >
                  {VEHICLE_DOCUMENT_TYPES.map((dt) => (
                    <option key={dt} value={dt}>
                      {dt.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <input
              ref={docInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handlePrivateDocUpload}
              className="hidden"
            />

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploadingDoc}
              onClick={() => docInputRef.current?.click()}
            >
              {uploadingDoc ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <FileText className="size-3.5" />
              )}
              {dict.form.uploadDoc}
            </Button>

            <p className="text-xs text-muted-foreground">
              {privateDocs.length} {dict.form.privateDocsCount}
            </p>

            {privateDocs.length > 0 ? (
              <ul className="space-y-2 text-xs">
                {privateDocs.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-muted/25 p-2.5"
                  >
                    <div>
                      <span className="font-semibold uppercase">
                        {doc.document_type}
                      </span>
                      {doc.registration_number ? (
                        <span className="text-muted-foreground">
                          {" "}
                          · {doc.registration_number}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      {doc.signedUrl ? (
                        <a
                          href={doc.signedUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-primary underline"
                        >
                          View Private Copy
                        </a>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleDeletePrivateDoc(doc.id)}
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
