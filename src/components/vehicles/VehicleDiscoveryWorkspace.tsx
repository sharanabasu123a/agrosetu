import { useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarCheck,
  Columns2,
  Compass,
  Fuel,
  IndianRupee,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import type { RentalRateUnit, SupportedLanguage, VehicleCategory } from "@/types";
import type { PublicVehicleDiscoveryItem } from "@/services/vehicles";
import { RENTAL_RATE_UNITS } from "@/lib/profile/validation";
import { PRESET_SEARCH_RADII } from "@/lib/discovery/validation";
import { VEHICLE_MARKETPLACE_CATEGORIES } from "@/lib/vehicles/validation";
import { getDiscoveryDictionary } from "@/lib/i18n/discovery";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { getVehicleDictionary } from "@/lib/i18n/vehicles";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import LanguageToggle from "@/components/auth/LanguageToggle";
import SearchLocationDialog, {
  type SelectedSearchLocation,
} from "@/components/discovery/SearchLocationDialog";
import VehicleDiscoveryMap from "@/components/vehicles/VehicleDiscoveryMap";
import { cn } from "@/lib/utils";

export interface VehicleDiscoveryWorkspaceProps {
  initialLanguage?: SupportedLanguage;
  supabaseConfigured: boolean;
  farmerLocation: {
    latitude: number | null;
    longitude: number | null;
    label: string;
  };
}

type ViewMode = "split" | "list" | "map";

export default function VehicleDiscoveryWorkspace({
  initialLanguage = "en",
  supabaseConfigured,
  farmerLocation,
}: VehicleDiscoveryWorkspaceProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [dialogOpen, setDialogOpen] = useState(false);

  const hasSaved =
    farmerLocation.latitude !== null && farmerLocation.longitude !== null;

  const [activeLocation, setActiveLocation] =
    useState<SelectedSearchLocation | null>(() =>
      hasSaved
        ? {
            centerLat: farmerLocation.latitude as number,
            centerLng: farmerLocation.longitude as number,
            label: farmerLocation.label,
            radiusKm: 25,
            isCustom: false,
          }
        : null
    );

  const [selectedCategories, setSelectedCategories] = useState<VehicleCategory[]>(
    []
  );
  const [priceUnit, setPriceUnit] = useState<RentalRateUnit | "">("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [regionFilterEnabled, setRegionFilterEnabled] = useState(false);
  const [page, setPage] = useState(1);

  const [results, setResults] = useState<PublicVehicleDiscoveryItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selectedVehicle, setSelectedVehicle] =
    useState<PublicVehicleDiscoveryItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dict = getVehicleDictionary(language);
  const discoveryDict = getDiscoveryDictionary(language);
  const profileDict = getProfileDictionary(language);

  useEffect(() => {
    if (!supabaseConfigured || !activeLocation) {
      setResults([]);
      setTotalCount(0);
      setTotalPages(0);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({
      centerLat: String(activeLocation.centerLat),
      centerLng: String(activeLocation.centerLng),
      radiusKm: String(activeLocation.radiusKm),
      page: String(page),
      pageSize: "12",
    });

    if (selectedCategories.length > 0) {
      params.set("categories", selectedCategories.join(","));
    }
    if (priceUnit) {
      params.set("priceUnit", priceUnit);
    }
    if (verifiedOnly) {
      params.set("verifiedOnly", "true");
    }
    if (regionFilterEnabled && activeLocation.isCustom) {
      if (activeLocation.state) params.set("state", activeLocation.state);
      if (activeLocation.district) params.set("district", activeLocation.district);
      if (activeLocation.taluk) params.set("taluk", activeLocation.taluk);
      if (activeLocation.village) params.set("village", activeLocation.village);
    }

    fetch(`/api/vehicles/discover?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = (await res.json()) as {
          results?: PublicVehicleDiscoveryItem[];
          totalCount?: number;
          totalPages?: number;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(json.error ?? "Unable to search vehicles.");
        }
        setResults(json.results ?? []);
        setTotalCount(json.totalCount ?? 0);
        setTotalPages(json.totalPages ?? 0);
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError") {
          setError((err as Error).message || "Unable to search vehicles.");
        }
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, [
    supabaseConfigured,
    activeLocation,
    selectedCategories,
    priceUnit,
    verifiedOnly,
    regionFilterEnabled,
    page,
  ]);

  const toggleCategory = (cat: VehicleCategory) => {
    setPage(1);
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {dict.discovery.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {dict.discovery.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LanguageToggle language={language} onChange={setLanguage} />
          <Button asChild variant="outline" size="sm">
            <a href="/farmer/vehicle-bookings">
              <CalendarCheck className="size-3.5" />
              {dict.nav.farmerRentals}
            </a>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDialogOpen(true)}
          >
            <Compass className="size-3.5" />
            {discoveryDict.locationSummary.changeLocation}
          </Button>
        </div>
      </div>

      <Alert>
        <ShieldCheck className="size-4" />
        <AlertDescription>{dict.discovery.privacyBanner}</AlertDescription>
      </Alert>

      {!activeLocation ? (
        <Card className="border-dashed text-center">
          <CardHeader>
            <CardTitle>{discoveryDict.results.needsLocationTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {discoveryDict.results.needsLocationBody}
            </p>
            <Button type="button" onClick={() => setDialogOpen(true)}>
              <Compass className="size-4" />
              {discoveryDict.locationSummary.changeLocation}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="shadow-xs">
            <CardContent className="space-y-4 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 text-sm">
                  <p className="font-medium">
                    <MapPin className="mr-1 inline size-4 text-primary" />
                    {activeLocation.label} · {activeLocation.radiusKm} km
                  </p>
                  {activeLocation.isCustom &&
                  (activeLocation.village || activeLocation.taluk || activeLocation.district) ? (
                    <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={regionFilterEnabled}
                        onChange={(e) => {
                          setPage(1);
                          setRegionFilterEnabled(e.target.checked);
                        }}
                      />
                      <span>
                        Match regional fields strictly (
                        {[
                          activeLocation.village,
                          activeLocation.taluk,
                          activeLocation.district,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                        )
                      </span>
                    </label>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {PRESET_SEARCH_RADII.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setPage(1);
                        setActiveLocation((prev) =>
                          prev ? { ...prev, radiusKm: r } : prev
                        );
                      }}
                      className={cn(
                        "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium",
                        activeLocation.radiusKm === r
                          ? "bg-primary text-primary-foreground"
                          : "border border-border bg-background hover:bg-accent"
                      )}
                    >
                      {r} km
                    </button>
                  ))}

                  {hasSaved && activeLocation.isCustom ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setPage(1);
                        setRegionFilterEnabled(false);
                        setActiveLocation({
                          centerLat: farmerLocation.latitude as number,
                          centerLng: farmerLocation.longitude as number,
                          label: farmerLocation.label,
                          radiusKm: 25,
                          isCustom: false,
                        });
                      }}
                    >
                      <RotateCcw className="size-3.5" />
                      Reset
                    </Button>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-1.5 md:col-span-2">
                  <Label>{dict.discovery.categoryFilterLabel}</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {VEHICLE_MARKETPLACE_CATEGORIES.map((cat) => {
                      const active = selectedCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className={cn(
                            "cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium",
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background hover:bg-accent"
                          )}
                        >
                          {dict.categories[cat]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="veh-price-unit">
                      {dict.discovery.priceUnitFilterLabel}
                    </Label>
                    <select
                      id="veh-price-unit"
                      value={priceUnit}
                      onChange={(e) => {
                        setPage(1);
                        setPriceUnit(e.target.value as RentalRateUnit | "");
                      }}
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                    >
                      <option value="">{dict.discovery.allPriceUnits}</option>
                      {RENTAL_RATE_UNITS.map((unit) => (
                        <option key={unit} value={unit}>
                          {profileDict.vehicleOwner.rentalUnits[unit]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={verifiedOnly}
                      onChange={(e) => {
                        setPage(1);
                        setVerifiedOnly(e.target.checked);
                      }}
                    />
                    <span>{dict.discovery.verifiedOnly}</span>
                  </label>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-muted-foreground">
              {totalCount} vehicles found
            </p>
            <div className="inline-flex rounded-md border border-border bg-background p-0.5">
              {(
                [
                  ["split", Columns2, "Split"],
                  ["list", List, "List"],
                  ["map", MapIcon, "Map"],
                ] as const
              ).map(([mode, Icon, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-xs font-medium",
                    viewMode === mode
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="size-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {error ? (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {loading ? (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              <Loader2 className="mr-2 size-4 animate-spin" />
              {discoveryDict.results.loading}
            </div>
          ) : (
            <div
              className={cn(
                "grid gap-5",
                viewMode === "split" ? "lg:grid-cols-2" : "grid-cols-1"
              )}
            >
              {viewMode !== "list" ? (
                <div className="space-y-3">
                  <VehicleDiscoveryMap
                    centerLat={activeLocation.centerLat}
                    centerLng={activeLocation.centerLng}
                    radiusKm={activeLocation.radiusKm}
                    vehicles={results}
                    selectedVehicleId={selectedVehicle?.id ?? null}
                    onSelectVehicle={setSelectedVehicle}
                  />
                  {selectedVehicle ? (
                    <Card className="border-primary/40 shadow-xs">
                      <CardContent className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs">
                        <div>
                          <p className="font-semibold text-foreground">
                            {selectedVehicle.title}
                          </p>
                          <p className="text-muted-foreground">
                            ₹{selectedVehicle.rentalRateAmount} /{" "}
                            {
                              profileDict.vehicleOwner.rentalUnits[
                                selectedVehicle.rentalRateUnit as RentalRateUnit
                              ]
                            }{" "}
                            · ~{selectedVehicle.approxDistanceKm} km
                          </p>
                        </div>
                        <Button asChild size="sm">
                          <a href={`/vehicles/${selectedVehicle.id}`}>
                            {dict.discovery.viewDetails}
                          </a>
                        </Button>
                      </CardContent>
                    </Card>
                  ) : null}
                </div>
              ) : null}

              {viewMode !== "map" ? (
                results.length === 0 ? (
                  <Card className="border-dashed text-center">
                    <CardHeader>
                      <CardTitle>{dict.discovery.emptyTitle}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground">
                        {dict.discovery.emptyBody}
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {results.map((veh) => {
                      const area = [veh.village, veh.taluk, veh.district]
                        .filter(Boolean)
                        .join(", ");

                      return (
                        <Card key={veh.id} className="shadow-xs">
                          <CardContent className="space-y-3 p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="flex items-start gap-3">
                                {veh.thumbnailUrl ? (
                                  <img
                                    src={veh.thumbnailUrl}
                                    alt={veh.title}
                                    className="size-16 rounded-lg border border-border object-cover"
                                  />
                                ) : null}
                                <div>
                                  <h3 className="font-semibold text-foreground">
                                    {veh.title}
                                  </h3>
                                  <p className="text-xs text-muted-foreground">
                                    {veh.brand} {veh.model} (
                                    {veh.manufacturingYear}) · {veh.ownerName}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap gap-1.5">
                                <Badge variant="secondary">
                                  {dict.categories[veh.category]}
                                </Badge>
                                <Badge
                                  variant={
                                    veh.registrationVerified
                                      ? "default"
                                      : "outline"
                                  }
                                  className="gap-1"
                                >
                                  {veh.registrationVerified ? (
                                    <ShieldCheck className="size-3" />
                                  ) : (
                                    <ShieldAlert className="size-3" />
                                  )}
                                  {veh.registrationVerified
                                    ? dict.detail.regVerified
                                    : dict.detail.regUnverified}
                                </Badge>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                                <IndianRupee className="size-3.5 text-primary" />
                                ₹{veh.rentalRateAmount} /{" "}
                                {
                                  profileDict.vehicleOwner.rentalUnits[
                                    veh.rentalRateUnit as RentalRateUnit
                                  ]
                                }
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="size-3.5 text-primary" />~
                                {veh.approxDistanceKm} km · {area || "Karnataka"}
                              </span>
                              {veh.includesOperator ? (
                                <span className="inline-flex items-center gap-1">
                                  <UserCheck className="size-3.5 text-primary" />
                                  {dict.discovery.operatorIncluded}
                                </span>
                              ) : null}
                              {veh.includesFuel ? (
                                <span className="inline-flex items-center gap-1">
                                  <Fuel className="size-3.5 text-primary" />
                                  {dict.discovery.fuelIncluded}
                                </span>
                              ) : null}
                            </div>

                            <div className="flex items-center justify-between border-t border-border pt-2.5">
                              <Badge variant="outline">
                                {
                                  profileDict.vehicleOwner.availabilityLabels[
                                    veh.availabilityStatus as keyof typeof profileDict.vehicleOwner.availabilityLabels
                                  ]
                                }
                              </Badge>
                              <Button asChild size="sm">
                                <a href={`/vehicles/${veh.id}`}>
                                  {dict.discovery.viewDetails}
                                </a>
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}

                    {totalPages > 1 ? (
                      <div className="flex items-center justify-center gap-2 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          Previous
                        </Button>
                        <span className="text-xs text-muted-foreground">
                          {page} / {totalPages}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={page >= totalPages}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          Next
                        </Button>
                      </div>
                    ) : null}
                  </div>
                )
              ) : null}
            </div>
          )}
        </>
      )}

      <SearchLocationDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        currentLocation={activeLocation}
        farmerProfileLocation={farmerLocation}
        language={language}
        onApply={(next) => {
          setPage(1);
          setActiveLocation(next);
        }}
      />
    </div>
  );
}
