import { useEffect, useState } from "react";
import {
  AlertCircle,
  Columns2,
  Compass,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import type { SupportedLanguage } from "@/types";
import type { PublicLabourSearchResult } from "@/services/discovery";
import type { DiscoverableAvailability } from "@/lib/discovery/validation";
import { getDiscoveryDictionary } from "@/lib/i18n/discovery";
import { getAuthDictionary } from "@/lib/i18n/auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import LanguageToggle from "@/components/auth/LanguageToggle";
import DiscoveryFilters from "@/components/discovery/DiscoveryFilters";
import LabourResultCard from "@/components/discovery/LabourResultCard";
import LabourDiscoveryMap from "@/components/discovery/LabourDiscoveryMap";
import SearchLocationDialog, {
  type SelectedSearchLocation,
} from "@/components/discovery/SearchLocationDialog";
import { cn } from "@/lib/utils";

export interface LabourDiscoveryWorkspaceProps {
  initialLanguage?: SupportedLanguage;
  supabaseConfigured: boolean;
  farmerLocation: {
    latitude: number | null;
    longitude: number | null;
    label: string;
  };
}

type ViewMode = "split" | "list" | "map";

export default function LabourDiscoveryWorkspace({
  initialLanguage = "en",
  supabaseConfigured,
  farmerLocation,
}: LabourDiscoveryWorkspaceProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [dialogOpen, setDialogOpen] = useState(false);

  const hasSavedLocation =
    farmerLocation.latitude !== null && farmerLocation.longitude !== null;

  const [activeLocation, setActiveLocation] =
    useState<SelectedSearchLocation | null>(() =>
      hasSavedLocation
        ? {
            centerLat: farmerLocation.latitude as number,
            centerLng: farmerLocation.longitude as number,
            label: farmerLocation.label,
            radiusKm: 25,
            isCustom: false,
          }
        : null
    );

  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [availability, setAvailability] = useState<
    DiscoverableAvailability | ""
  >("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [results, setResults] = useState<PublicLabourSearchResult[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selectedWorker, setSelectedWorker] =
    useState<PublicLabourSearchResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dict = getDiscoveryDictionary(language);
  const authDict = getAuthDictionary(language);

  useEffect(() => {
    if (!supabaseConfigured || !activeLocation) {
      setResults([]);
      setTotalCount(0);
      setTotalPages(0);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    const params = new URLSearchParams({
      centerLat: String(activeLocation.centerLat),
      centerLng: String(activeLocation.centerLng),
      radiusKm: String(activeLocation.radiusKm),
      verifiedOnly: String(verifiedOnly),
      page: String(page),
      pageSize: "12",
    });

    if (selectedCategories.length > 0) {
      params.set("workCategories", selectedCategories.join(","));
    }
    if (availability) {
      params.set("availability", availability);
    }

    fetch(`/api/discovery/labour?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = (await res.json()) as {
          results?: PublicLabourSearchResult[];
          totalCount?: number;
          totalPages?: number;
          error?: string;
        };

        if (!res.ok) {
          throw new Error(json.error ?? authDict.errors.unexpected);
        }

        setResults(json.results ?? []);
        setTotalCount(json.totalCount ?? 0);
        setTotalPages(json.totalPages ?? 0);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(err instanceof Error ? err.message : authDict.errors.unexpected);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [
    supabaseConfigured,
    activeLocation?.centerLat,
    activeLocation?.centerLng,
    activeLocation?.radiusKm,
    selectedCategories,
    availability,
    verifiedOnly,
    page,
  ]);

  const handleToggleCategory = (category: string) => {
    setPage(1);
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((item) => item !== category)
        : [...prev, category]
    );
  };

  const handleResetFilters = () => {
    setPage(1);
    setSelectedCategories([]);
    setAvailability("");
    setVerifiedOnly(false);
    if (activeLocation) {
      setActiveLocation({ ...activeLocation, radiusKm: 25 });
    }
  };

  const handleResetToProfileLocation = () => {
    if (!hasSavedLocation) return;
    setPage(1);
    setSelectedWorker(null);
    setActiveLocation({
      centerLat: farmerLocation.latitude as number,
      centerLng: farmerLocation.longitude as number,
      label: farmerLocation.label,
      radiusKm: activeLocation?.radiusKm ?? 25,
      isCustom: false,
    });
  };

  const currentRadius = activeLocation?.radiusKm ?? 25;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {dict.pageTitle}
          </h1>
          <p className="text-sm text-muted-foreground">{dict.pageSubtitle}</p>
        </div>
        <LanguageToggle language={language} onChange={setLanguage} />
      </div>

      {!supabaseConfigured ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertTitle>{authDict.notices.supabaseMissingTitle}</AlertTitle>
          <AlertDescription>{authDict.notices.supabaseMissingBody}</AlertDescription>
        </Alert>
      ) : null}

      <Alert>
        <ShieldCheck className="size-4 text-primary" />
        <AlertDescription>{dict.privacyNotice}</AlertDescription>
      </Alert>

      {/* Selected Location Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Compass className="size-3.5 text-primary" />
              {dict.locationSummary.activeCenterLabel}
            </span>
            {activeLocation ? (
              <Badge variant={activeLocation.isCustom ? "default" : "secondary"}>
                {activeLocation.isCustom
                  ? dict.locationSummary.customCenter
                  : dict.locationSummary.myProfileCenter}
              </Badge>
            ) : null}
          </div>
          <p className="text-sm font-semibold text-foreground">
            {activeLocation
              ? `${activeLocation.label} · ${dict.locationSummary.radiusLabel}: ${activeLocation.radiusKm} km`
              : dict.locationSummary.noCenterSaved}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeLocation?.isCustom && hasSavedLocation ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetToProfileLocation}
            >
              <RotateCcw className="size-3.5" />
              {dict.locationSummary.useMyLocation}
            </Button>
          ) : null}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDialogOpen(true)}
          >
            <MapPin className="size-3.5 text-primary" />
            {dict.locationSummary.changeLocation}
          </Button>
        </div>
      </div>

      {/* Filters + View Toggle */}
      <DiscoveryFilters
        radiusKm={currentRadius}
        selectedCategories={selectedCategories}
        availability={availability}
        verifiedOnly={verifiedOnly}
        language={language}
        onRadiusChange={(nextRadius) => {
          setPage(1);
          if (activeLocation) {
            setActiveLocation({ ...activeLocation, radiusKm: nextRadius });
          }
        }}
        onToggleCategory={handleToggleCategory}
        onAvailabilityChange={(nextAvail) => {
          setPage(1);
          setAvailability(nextAvail);
        }}
        onVerifiedOnlyChange={(nextVerified) => {
          setPage(1);
          setVerifiedOnly(nextVerified);
        }}
        onResetFilters={handleResetFilters}
      />

      {activeLocation ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground">
            {isLoading
              ? dict.results.loading
              : totalCount === 1
                ? dict.results.countSingle
                : `${totalCount} ${dict.results.countPlural}`}
          </p>

          <div
            role="group"
            aria-label="Results view mode"
            className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5"
          >
            <button
              type="button"
              aria-pressed={viewMode === "list"}
              onClick={() => setViewMode("list")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer",
                viewMode === "list"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <List className="size-3.5" />
              {dict.views.listView}
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "map"}
              onClick={() => setViewMode("map")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer",
                viewMode === "map"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <MapIcon className="size-3.5" />
              {dict.views.mapView}
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "split"}
              onClick={() => setViewMode("split")}
              className={cn(
                "hidden items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer lg:inline-flex",
                viewMode === "split"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Columns2 className="size-3.5" />
              {dict.views.splitView}
            </button>
          </div>
        </div>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {!activeLocation ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/20 p-10 text-center">
          <MapPin className="size-8 text-primary" />
          <h2 className="text-base font-semibold">
            {dict.results.needsLocationTitle}
          </h2>
          <p className="max-w-md text-sm text-muted-foreground">
            {dict.results.needsLocationBody}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <Button type="button" onClick={() => setDialogOpen(true)}>
              {dict.locationSummary.changeLocation}
            </Button>
            <Button asChild variant="outline">
              <a href="/profile">{dict.results.goToProfileLocation}</a>
            </Button>
          </div>
        </div>
      ) : (
        <div
          className={cn(
            "grid gap-6",
            viewMode === "split" ? "lg:grid-cols-12" : "grid-cols-1"
          )}
        >
          {viewMode !== "map" ? (
            <div
              className={cn(
                "space-y-4",
                viewMode === "split" ? "lg:col-span-6" : ""
              )}
            >
              {isLoading ? (
                <div className="flex items-center justify-center rounded-xl border border-border bg-card p-12 text-sm text-muted-foreground">
                  <Loader2 className="mr-2 size-4 animate-spin text-primary" />
                  {dict.results.loading}
                </div>
              ) : results.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-10 text-center">
                  <p className="text-sm font-semibold">
                    {dict.results.emptyTitle}
                  </p>
                  <p className="max-w-md text-xs text-muted-foreground">
                    {dict.results.emptyBody}
                  </p>
                </div>
              ) : (
                <div
                  className={cn(
                    "grid gap-4",
                    viewMode === "list" ? "md:grid-cols-2" : "grid-cols-1"
                  )}
                >
                  {results.map((worker) => (
                    <LabourResultCard
                      key={worker.userId}
                      worker={worker}
                      language={language}
                      isSelected={selectedWorker?.userId === worker.userId}
                      onSelect={setSelectedWorker}
                    />
                  ))}
                </div>
              )}

              {totalPages > 1 ? (
                <div className="flex items-center justify-between border-t border-border pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page <= 1 || isLoading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    {dict.results.previousPage}
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {dict.results.pageOf} {page} / {totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages || isLoading}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    {dict.results.nextPage}
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          {viewMode !== "list" ? (
            <div
              className={cn(
                viewMode === "split" ? "lg:col-span-6 lg:sticky lg:top-20 lg:self-start" : ""
              )}
            >
              <LabourDiscoveryMap
                centerLat={activeLocation.centerLat}
                centerLng={activeLocation.centerLng}
                radiusKm={activeLocation.radiusKm}
                results={results}
                selectedWorker={selectedWorker}
                onSelectWorker={setSelectedWorker}
                language={language}
                isLoading={isLoading}
              />
            </div>
          ) : null}
        </div>
      )}

      <SearchLocationDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        currentLocation={activeLocation}
        farmerProfileLocation={farmerLocation}
        language={language}
        onApply={(next) => {
          setPage(1);
          setSelectedWorker(null);
          setActiveLocation(next);
        }}
      />
    </div>
  );
}
