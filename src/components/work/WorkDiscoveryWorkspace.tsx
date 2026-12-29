import { useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Columns2,
  Compass,
  IndianRupee,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Users,
  Utensils,
} from "lucide-react";
import type { SupportedLanguage, WorkWageType } from "@/types";
import type { PublicWorkDiscoveryResult } from "@/services/work";
import { PRESET_SEARCH_RADII } from "@/lib/discovery/validation";
import { LABOUR_WORK_CATEGORIES } from "@/lib/profile/validation";
import { WORK_WAGE_TYPES } from "@/lib/work/validation";
import { getAuthDictionary } from "@/lib/i18n/auth";
import { getDiscoveryDictionary } from "@/lib/i18n/discovery";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { getWorkDictionary } from "@/lib/i18n/work";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import LanguageToggle from "@/components/auth/LanguageToggle";
import SearchLocationDialog, {
  type SelectedSearchLocation,
} from "@/components/discovery/SearchLocationDialog";
import WorkPostDiscoveryMap from "@/components/work/WorkPostDiscoveryMap";
import { cn } from "@/lib/utils";

export interface WorkDiscoveryWorkspaceProps {
  initialLanguage?: SupportedLanguage;
  supabaseConfigured: boolean;
  labourLocation: {
    latitude: number | null;
    longitude: number | null;
    label: string;
  };
}

type ViewMode = "split" | "list" | "map";

export default function WorkDiscoveryWorkspace({
  initialLanguage = "en",
  supabaseConfigured,
  labourLocation,
}: WorkDiscoveryWorkspaceProps) {
  const [language, setLanguage] = useState<SupportedLanguage>(initialLanguage);
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [dialogOpen, setDialogOpen] = useState(false);

  const hasSaved =
    labourLocation.latitude !== null && labourLocation.longitude !== null;

  const [activeLocation, setActiveLocation] =
    useState<SelectedSearchLocation | null>(() =>
      hasSaved
        ? {
            centerLat: labourLocation.latitude as number,
            centerLng: labourLocation.longitude as number,
            label: labourLocation.label,
            radiusKm: 25,
            isCustom: false,
          }
        : null
    );

  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [wageType, setWageType] = useState<WorkWageType | "">("");
  const [page, setPage] = useState(1);

  const [results, setResults] = useState<PublicWorkDiscoveryResult[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selectedPost, setSelectedPost] =
    useState<PublicWorkDiscoveryResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dict = getWorkDictionary(language);
  const discoveryDict = getDiscoveryDictionary(language);
  const profileDict = getProfileDictionary(language);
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
      page: String(page),
      pageSize: "12",
    });

    if (selectedCategories.length > 0) {
      params.set("workCategories", selectedCategories.join(","));
    }
    if (wageType) {
      params.set("wageType", wageType);
    }

    fetch(`/api/work-posts/discover?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = (await res.json()) as {
          results?: PublicWorkDiscoveryResult[];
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
        if (err instanceof DOMException && err.name === "AbortError") return;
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
    wageType,
    page,
  ]);

  const toggleCategory = (cat: string) => {
    setPage(1);
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  const resetFilters = () => {
    setPage(1);
    setSelectedCategories([]);
    setWageType("");
    if (activeLocation) {
      setActiveLocation({ ...activeLocation, radiusKm: 25 });
    }
  };

  const currentRadius = activeLocation?.radiusKm ?? 25;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {dict.labourDiscovery.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {dict.labourDiscovery.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LanguageToggle language={language} onChange={setLanguage} />
          <Button asChild variant="outline" size="sm">
            <a href="/labour/applications">{dict.nav.myApplications}</a>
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

      <Alert>
        <ShieldCheck className="size-4 text-primary" />
        <AlertDescription>{dict.labourDiscovery.privacyBanner}</AlertDescription>
      </Alert>

      {/* Active Search Center */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Compass className="size-3.5 text-primary" />
              {discoveryDict.locationSummary.activeCenterLabel}
            </span>
            {activeLocation ? (
              <Badge variant={activeLocation.isCustom ? "default" : "secondary"}>
                {activeLocation.isCustom
                  ? discoveryDict.locationSummary.customCenter
                  : discoveryDict.locationSummary.myProfileCenter}
              </Badge>
            ) : null}
          </div>
          <p className="text-sm font-semibold text-foreground">
            {activeLocation
              ? `${activeLocation.label} · ${discoveryDict.locationSummary.radiusLabel}: ${activeLocation.radiusKm} km`
              : discoveryDict.locationSummary.noCenterSaved}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeLocation?.isCustom && hasSaved ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setPage(1);
                setActiveLocation({
                  centerLat: labourLocation.latitude as number,
                  centerLng: labourLocation.longitude as number,
                  label: labourLocation.label,
                  radiusKm: currentRadius,
                  isCustom: false,
                });
              }}
            >
              <RotateCcw className="size-3.5" />
              {discoveryDict.locationSummary.useMyLocation}
            </Button>
          ) : null}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDialogOpen(true)}
          >
            <MapPin className="size-3.5 text-primary" />
            {discoveryDict.locationSummary.changeLocation}
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">{discoveryDict.filters.title}</h2>
          <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>
            {discoveryDict.filters.clearFilters}
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label>{discoveryDict.filters.distancePresetLabel}</Label>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_SEARCH_RADII.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={currentRadius === preset}
                  onClick={() => {
                    setPage(1);
                    if (activeLocation) {
                      setActiveLocation({ ...activeLocation, radiusKm: preset });
                    }
                  }}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer",
                    currentRadius === preset
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background hover:bg-accent"
                  )}
                >
                  {preset} km
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="work-filter-wage-type">
              {dict.labourDiscovery.wageTypeFilterLabel}
            </Label>
            <select
              id="work-filter-wage-type"
              value={wageType}
              onChange={(e) => {
                setPage(1);
                setWageType(e.target.value as WorkWageType | "");
              }}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">{dict.labourDiscovery.allWageTypes}</option>
              {WORK_WAGE_TYPES.map((wt) => (
                <option key={wt} value={wt}>
                  {dict.wageTypes[wt]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>{discoveryDict.filters.workCategoriesLabel}</Label>
          <div className="flex flex-wrap gap-1.5">
            {LABOUR_WORK_CATEGORIES.map((category) => {
              const active = selectedCategories.includes(category);
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleCategory(category)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium cursor-pointer",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background hover:bg-accent"
                  )}
                >
                  {profileDict.labour.categoryLabels[category] ?? category}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {activeLocation ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground">
            {isLoading
              ? discoveryDict.results.loading
              : `${totalCount} ${totalCount === 1 ? "work post" : "work posts"}`}
          </p>

          <div
            role="group"
            aria-label="Work discovery view mode"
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
                  : "text-muted-foreground"
              )}
            >
              <List className="size-3.5" />
              {discoveryDict.views.listView}
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "map"}
              onClick={() => setViewMode("map")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer",
                viewMode === "map"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground"
              )}
            >
              <MapIcon className="size-3.5" />
              {discoveryDict.views.mapView}
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "split"}
              onClick={() => setViewMode("split")}
              className={cn(
                "hidden items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer lg:inline-flex",
                viewMode === "split"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground"
              )}
            >
              <Columns2 className="size-3.5" />
              {discoveryDict.views.splitView}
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
            {discoveryDict.results.needsLocationTitle}
          </h2>
          <p className="max-w-md text-sm text-muted-foreground">
            {discoveryDict.results.needsLocationBody}
          </p>
          <Button type="button" onClick={() => setDialogOpen(true)}>
            {discoveryDict.locationSummary.changeLocation}
          </Button>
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
                  {discoveryDict.results.loading}
                </div>
              ) : results.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-10 text-center">
                  <p className="text-sm font-semibold">
                    {dict.labourDiscovery.emptyTitle}
                  </p>
                  <p className="max-w-md text-xs text-muted-foreground">
                    {dict.labourDiscovery.emptyBody}
                  </p>
                </div>
              ) : (
                <div className="grid gap-4">
                  {results.map((post) => {
                    const spotsOpen = Math.max(
                      0,
                      post.requiredWorkers - post.acceptedWorkersCount
                    );
                    const area = [
                      post.village,
                      post.taluk,
                      post.district,
                      post.state,
                    ]
                      .filter(Boolean)
                      .join(", ");

                    return (
                      <Card
                        key={post.id}
                        className={cn(
                          "cursor-pointer transition-all",
                          selectedPost?.id === post.id
                            ? "border-primary ring-2 ring-primary/25"
                            : "hover:border-primary/40"
                        )}
                        onClick={() => setSelectedPost(post)}
                      >
                        <CardHeader className="space-y-2 pb-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1">
                              <CardTitle className="text-lg">
                                {post.title}
                              </CardTitle>
                              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                                <MapPin className="size-3.5 text-primary" />
                                {area || discoveryDict.results.approximatePinNote}
                              </p>
                            </div>
                            <Badge variant="default">
                              ~{post.approxDistanceKm} km
                            </Badge>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="outline">
                              {profileDict.labour.categoryLabels[
                                post.workCategory
                              ] ?? post.workCategory}
                            </Badge>
                            <Badge
                              variant={post.farmerVerified ? "secondary" : "outline"}
                              className="gap-1"
                            >
                              {post.farmerVerified ? (
                                <ShieldCheck className="size-3 text-primary" />
                              ) : (
                                <ShieldAlert className="size-3 text-muted-foreground" />
                              )}
                              {post.farmerName}
                            </Badge>
                            {post.myApplicationStatus ? (
                              <Badge variant="secondary">
                                {dict.labourDiscovery.appliedBadge}:{" "}
                                {dict.applicationStatuses[post.myApplicationStatus]}
                              </Badge>
                            ) : null}
                          </div>
                        </CardHeader>

                        <CardContent className="space-y-3 text-sm">
                          <p className="line-clamp-2 text-xs text-foreground/85">
                            {post.description}
                          </p>

                          <div className="flex flex-wrap gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 font-semibold">
                              <IndianRupee className="size-3.5 text-primary" />
                              {post.wageAmount} (
                              {dict.wageTypes[post.wageType as WorkWageType] ??
                                post.wageType}
                              )
                            </span>
                            <span className="inline-flex items-center gap-1 text-muted-foreground">
                              <Users className="size-3.5" />
                              {spotsOpen} {dict.labourDiscovery.spotsLeft}
                            </span>
                            <span className="inline-flex items-center gap-1 text-muted-foreground">
                              <Calendar className="size-3.5" />
                              {post.startDate}
                            </span>
                            {post.foodProvided ? (
                              <Badge variant="outline" className="gap-1">
                                <Utensils className="size-3" />
                                {dict.labourDiscovery.foodBadge}
                              </Badge>
                            ) : null}
                            {post.accommodationProvided ? (
                              <Badge variant="outline">
                                {dict.labourDiscovery.stayBadge}
                              </Badge>
                            ) : null}
                          </div>

                          <div className="border-t border-border pt-2.5">
                            <Button asChild size="sm">
                              <a href={`/work/${post.id}`}>
                                {dict.labourDiscovery.viewDetails}
                              </a>
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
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
                    {discoveryDict.results.previousPage}
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {discoveryDict.results.pageOf} {page} / {totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages || isLoading}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    {discoveryDict.results.nextPage}
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          {viewMode !== "list" ? (
            <div
              className={cn(
                viewMode === "split"
                  ? "lg:col-span-6 lg:sticky lg:top-20 lg:self-start"
                  : ""
              )}
            >
              <WorkPostDiscoveryMap
                centerLat={activeLocation.centerLat}
                centerLng={activeLocation.centerLng}
                radiusKm={activeLocation.radiusKm}
                results={results}
                selectedPost={selectedPost}
                onSelectPost={setSelectedPost}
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
        farmerProfileLocation={labourLocation}
        language={language}
        onApply={(next) => {
          setPage(1);
          setSelectedPost(null);
          setActiveLocation(next);
        }}
      />
    </div>
  );
}
