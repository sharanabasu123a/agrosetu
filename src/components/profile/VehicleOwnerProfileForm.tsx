import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2, Plus, Trash2 } from "lucide-react";
import type {
  RentalRateUnit,
  SupportedLanguage,
  VehicleAvailabilityStatus,
  VehicleDetailItem,
  VehicleOwnerProfile,
} from "@/types";
import { getAuthDictionary } from "@/lib/i18n/auth";
import { getProfileDictionary } from "@/lib/i18n/profile";
import {
  RENTAL_RATE_UNITS,
  VEHICLE_AVAILABILITY_STATUSES,
  VEHICLE_CATEGORIES,
  validateVehicleOwnerProfileInput,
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
import { cn } from "@/lib/utils";

export interface VehicleOwnerProfileFormProps {
  initialData: VehicleOwnerProfile | null;
  language: SupportedLanguage;
  onSaved?: (updated: VehicleOwnerProfile) => void;
}

function parseInitialVehicles(raw: unknown): VehicleDetailItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is VehicleDetailItem =>
      Boolean(item && typeof item === "object" && "name" in item)
  );
}

export default function VehicleOwnerProfileForm({
  initialData,
  language,
  onSaved,
}: VehicleOwnerProfileFormProps) {
  const [businessName, setBusinessName] = useState(
    initialData?.business_name ?? ""
  );
  const [vehicleCategories, setVehicleCategories] = useState<string[]>(
    initialData?.vehicle_categories ?? []
  );
  const [vehicleDetails, setVehicleDetails] = useState<VehicleDetailItem[]>(() =>
    parseInitialVehicles(initialData?.vehicle_details)
  );
  const [serviceLocationsText, setServiceLocationsText] = useState(
    initialData?.service_locations?.join(", ") ?? ""
  );
  const [availabilityStatus, setAvailabilityStatus] =
    useState<VehicleAvailabilityStatus>(
      initialData?.availability_status ?? "available"
    );
  const [rentalRateAmount, setRentalRateAmount] = useState(
    initialData?.rental_rate_amount
      ? String(initialData.rental_rate_amount)
      : ""
  );
  const [rentalRateUnit, setRentalRateUnit] = useState<RentalRateUnit>(
    initialData?.rental_rate_unit ?? "per_hour"
  );
  const [includesOperator, setIncludesOperator] = useState(
    initialData?.includes_operator ?? true
  );
  const [includesFuel, setIncludesFuel] = useState(
    initialData?.includes_fuel ?? false
  );
  const [rentalNotes, setRentalNotes] = useState(
    initialData?.rental_notes ?? ""
  );

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const authDict = getAuthDictionary(language);
  const dict = getProfileDictionary(language);

  const toggleCategory = (category: string) => {
    setVehicleCategories((prev) =>
      prev.includes(category)
        ? prev.filter((item) => item !== category)
        : [...prev, category]
    );
  };

  const addVehicleRow = () => {
    setVehicleDetails((prev) => [
      ...prev,
      {
        name: "",
        category: vehicleCategories[0] ?? "tractor",
        modelYear: undefined,
        registrationNumber: "",
        capacityNotes: "",
      },
    ]);
  };

  const updateVehicleRow = (
    index: number,
    patch: Partial<VehicleDetailItem>
  ) => {
    setVehicleDetails((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const removeVehicleRow = (index: number) => {
    setVehicleDetails((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSaved(false);

    const validation = validateVehicleOwnerProfileInput({
      businessName,
      vehicleCategories,
      vehicleDetails,
      serviceLocations: serviceLocationsText,
      availabilityStatus,
      rentalRateAmount: rentalRateAmount ? Number(rentalRateAmount) : null,
      rentalRateUnit,
      includesOperator,
      includesFuel,
      rentalNotes,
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
        roleProfile?: VehicleOwnerProfile;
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
        <CardTitle>{dict.vehicleOwner.title}</CardTitle>
        <CardDescription>{dict.vehicleOwner.subtitle}</CardDescription>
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

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="vo-business-name">
                {dict.vehicleOwner.businessName}
              </Label>
              <Input
                id="vo-business-name"
                value={businessName}
                placeholder={dict.vehicleOwner.businessNamePlaceholder}
                disabled={isLoading}
                onChange={(e) => setBusinessName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vo-service-locations">
                {dict.vehicleOwner.serviceLocations}
              </Label>
              <Input
                id="vo-service-locations"
                value={serviceLocationsText}
                placeholder={dict.vehicleOwner.serviceLocationsPlaceholder}
                disabled={isLoading}
                onChange={(e) => setServiceLocationsText(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>{dict.vehicleOwner.vehicleCategories}</Label>
            <div className="flex flex-wrap gap-2">
              {VEHICLE_CATEGORIES.map((category) => {
                const selected = vehicleCategories.includes(category);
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
                    {dict.vehicleOwner.categoryLabels[category] ?? category}
                  </button>
                );
              })}
            </div>
            {fieldErrors.vehicleCategories ? (
              <p className="text-xs text-destructive" role="alert">
                {fieldErrors.vehicleCategories}
              </p>
            ) : null}
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex items-center justify-between gap-2">
              <Label>{dict.vehicleOwner.vehicleDetailsTitle}</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading || vehicleDetails.length >= 15}
                onClick={addVehicleRow}
              >
                <Plus className="size-3.5" />
                {dict.vehicleOwner.addVehicle}
              </Button>
            </div>

            {vehicleDetails.map((item, idx) => (
              <div
                key={`vehicle-row-${idx}`}
                className="grid gap-3 rounded-lg border border-border bg-background p-3 sm:grid-cols-2 lg:grid-cols-5"
              >
                <Input
                  aria-label={dict.vehicleOwner.vehicleName}
                  placeholder={dict.vehicleOwner.vehicleNamePlaceholder}
                  value={item.name}
                  disabled={isLoading}
                  onChange={(e) =>
                    updateVehicleRow(idx, { name: e.target.value })
                  }
                />
                <select
                  aria-label={dict.vehicleOwner.vehicleCategory}
                  value={item.category}
                  disabled={isLoading}
                  onChange={(e) =>
                    updateVehicleRow(idx, { category: e.target.value })
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {VEHICLE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {dict.vehicleOwner.categoryLabels[cat] ?? cat}
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  min={1970}
                  max={2035}
                  aria-label={dict.vehicleOwner.modelYear}
                  placeholder={dict.vehicleOwner.modelYear}
                  value={item.modelYear ?? ""}
                  disabled={isLoading}
                  onChange={(e) =>
                    updateVehicleRow(idx, {
                      modelYear: e.target.value
                        ? Number(e.target.value)
                        : undefined,
                    })
                  }
                />
                <Input
                  aria-label={dict.vehicleOwner.registrationNumber}
                  placeholder={dict.vehicleOwner.registrationNumber}
                  value={item.registrationNumber ?? ""}
                  disabled={isLoading}
                  onChange={(e) =>
                    updateVehicleRow(idx, {
                      registrationNumber: e.target.value,
                    })
                  }
                />
                <div className="flex gap-2">
                  <Input
                    aria-label={dict.vehicleOwner.capacityNotes}
                    placeholder={dict.vehicleOwner.capacityNotes}
                    value={item.capacityNotes ?? ""}
                    disabled={isLoading}
                    onChange={(e) =>
                      updateVehicleRow(idx, { capacityNotes: e.target.value })
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={dict.vehicleOwner.removeVehicle}
                    disabled={isLoading}
                    onClick={() => removeVehicleRow(idx)}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="vo-availability">
                {dict.vehicleOwner.availabilityStatus}
              </Label>
              <select
                id="vo-availability"
                value={availabilityStatus}
                disabled={isLoading}
                onChange={(e) =>
                  setAvailabilityStatus(
                    e.target.value as VehicleAvailabilityStatus
                  )
                }
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
              >
                {VEHICLE_AVAILABILITY_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {dict.vehicleOwner.availabilityLabels[status]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vo-rate">
                {dict.vehicleOwner.rentalRateAmount}
              </Label>
              <Input
                id="vo-rate"
                type="number"
                min={1}
                max={500000}
                value={rentalRateAmount}
                disabled={isLoading}
                aria-invalid={Boolean(fieldErrors.rentalRateAmount)}
                onChange={(e) => setRentalRateAmount(e.target.value)}
              />
              {fieldErrors.rentalRateAmount ? (
                <p className="text-xs text-destructive" role="alert">
                  {fieldErrors.rentalRateAmount}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vo-rate-unit">
                {dict.vehicleOwner.rentalRateUnit}
              </Label>
              <select
                id="vo-rate-unit"
                value={rentalRateUnit}
                disabled={isLoading}
                onChange={(e) =>
                  setRentalRateUnit(e.target.value as RentalRateUnit)
                }
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
              >
                {RENTAL_RATE_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {dict.vehicleOwner.rentalUnits[unit]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                className="size-4 rounded border-input accent-primary"
                checked={includesOperator}
                disabled={isLoading}
                onChange={(e) => setIncludesOperator(e.target.checked)}
              />
              <span>{dict.vehicleOwner.includesOperator}</span>
            </label>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                className="size-4 rounded border-input accent-primary"
                checked={includesFuel}
                disabled={isLoading}
                onChange={(e) => setIncludesFuel(e.target.checked)}
              />
              <span>{dict.vehicleOwner.includesFuel}</span>
            </label>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="vo-rental-notes">{dict.vehicleOwner.rentalNotes}</Label>
            <Textarea
              id="vo-rental-notes"
              value={rentalNotes}
              placeholder={dict.vehicleOwner.rentalNotesPlaceholder}
              disabled={isLoading}
              onChange={(e) => setRentalNotes(e.target.value)}
            />
          </div>

          <Button type="submit" size="lg" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {authDict.actions.savingProfile}
              </>
            ) : (
              dict.vehicleOwner.saveButton
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
