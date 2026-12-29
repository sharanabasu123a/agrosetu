import type { SupportedLanguage } from "@/types";
import {
  DISCOVERABLE_AVAILABILITIES,
  PRESET_SEARCH_RADII,
  type DiscoverableAvailability,
} from "@/lib/discovery/validation";
import { LABOUR_WORK_CATEGORIES } from "@/lib/profile/validation";
import { getDiscoveryDictionary } from "@/lib/i18n/discovery";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface DiscoveryFiltersProps {
  radiusKm: number;
  selectedCategories: string[];
  availability: DiscoverableAvailability | "";
  verifiedOnly: boolean;
  language: SupportedLanguage;
  onRadiusChange: (radiusKm: number) => void;
  onToggleCategory: (category: string) => void;
  onAvailabilityChange: (availability: DiscoverableAvailability | "") => void;
  onVerifiedOnlyChange: (verifiedOnly: boolean) => void;
  onResetFilters: () => void;
}

export default function DiscoveryFilters({
  radiusKm,
  selectedCategories,
  availability,
  verifiedOnly,
  language,
  onRadiusChange,
  onToggleCategory,
  onAvailabilityChange,
  onVerifiedOnlyChange,
  onResetFilters,
}: DiscoveryFiltersProps) {
  const dict = getDiscoveryDictionary(language);
  const profileDict = getProfileDictionary(language);

  const hasCustomRadius = !(PRESET_SEARCH_RADII as readonly number[]).includes(
    radiusKm
  );

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">
          {dict.filters.title}
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onResetFilters}
        >
          {dict.filters.clearFilters}
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-1.5">
          <Label>{dict.filters.distancePresetLabel}</Label>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_SEARCH_RADII.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-pressed={radiusKm === preset}
                onClick={() => onRadiusChange(preset)}
                className={cn(
                  "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  radiusKm === preset
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:bg-accent"
                )}
              >
                {preset} km
              </button>
            ))}
            {hasCustomRadius ? (
              <span className="inline-flex items-center rounded-lg border border-primary bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary">
                {radiusKm} km
              </span>
            ) : null}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="filter-availability">
            {dict.filters.availabilityLabel}
          </Label>
          <select
            id="filter-availability"
            value={availability}
            onChange={(e) =>
              onAvailabilityChange(
                e.target.value as DiscoverableAvailability | ""
              )
            }
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">{dict.filters.allEligible}</option>
            {DISCOVERABLE_AVAILABILITIES.map((status) => (
              <option key={status} value={status}>
                {profileDict.labour.availabilityLabels[status]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end pb-1">
          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              className="size-4 rounded border-input accent-primary"
              checked={verifiedOnly}
              onChange={(e) => onVerifiedOnlyChange(e.target.checked)}
            />
            <span>{dict.filters.verifiedOnlyLabel}</span>
          </label>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>{dict.filters.workCategoriesLabel}</Label>
        <div className="flex flex-wrap gap-1.5">
          {LABOUR_WORK_CATEGORIES.map((category) => {
            const active = selectedCategories.includes(category);
            return (
              <button
                key={category}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleCategory(category)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:bg-accent"
                )}
              >
                {profileDict.labour.categoryLabels[category] ?? category}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
