import {
  Briefcase,
  CheckCircle2,
  Clock,
  IndianRupee,
  MapPin,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { SupportedLanguage } from "@/types";
import type { PublicLabourSearchResult } from "@/services/discovery";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { getDiscoveryDictionary } from "@/lib/i18n/discovery";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface LabourResultCardProps {
  worker: PublicLabourSearchResult;
  language: SupportedLanguage;
  isSelected?: boolean;
  onSelect?: (worker: PublicLabourSearchResult) => void;
}

export default function LabourResultCard({
  worker,
  language,
  isSelected = false,
  onSelect,
}: LabourResultCardProps) {
  const profileDict = getProfileDictionary(language);
  const discoveryDict = getDiscoveryDictionary(language);

  const areaLabel = [worker.village, worker.taluk, worker.district, worker.state]
    .filter(Boolean)
    .join(", ");

  const availabilityLabel =
    profileDict.labour.availabilityLabels[
      worker.availabilityStatus as keyof typeof profileDict.labour.availabilityLabels
    ] ?? worker.availabilityStatus;

  const wageUnitLabel =
    profileDict.labour.wageUnits[
      worker.expectedWageUnit as keyof typeof profileDict.labour.wageUnits
    ] ?? worker.expectedWageUnit;

  return (
    <Card
      className={cn(
        "transition-all",
        isSelected
          ? "border-primary ring-2 ring-primary/25"
          : "hover:border-primary/40",
        onSelect ? "cursor-pointer" : ""
      )}
      onClick={() => onSelect?.(worker)}
    >
      <CardHeader className="space-y-2 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="text-lg">{worker.fullName}</CardTitle>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="size-3.5 shrink-0 text-primary" />
              <span>{areaLabel || discoveryDict.results.approximatePinNote}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="default" className="gap-1">
              ~{worker.approxDistanceKm} km {discoveryDict.results.approxDistanceAway}
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={worker.roleVerified ? "secondary" : "outline"}
            className="gap-1"
          >
            {worker.roleVerified ? (
              <ShieldCheck className="size-3 text-primary" />
            ) : (
              <ShieldAlert className="size-3 text-muted-foreground" />
            )}
            {worker.roleVerified
              ? profileDict.common.verified
              : profileDict.common.unverified}
          </Badge>

          <Badge
            variant={
              worker.availabilityStatus === "available" ? "secondary" : "outline"
            }
            className="gap-1"
          >
            {worker.availabilityStatus === "available" ? (
              <CheckCircle2 className="size-3 text-primary" />
            ) : (
              <Clock className="size-3 text-muted-foreground" />
            )}
            {availabilityLabel}
          </Badge>

          <Badge variant="outline" className="gap-1">
            <Briefcase className="size-3" />
            {worker.experienceYears} {discoveryDict.results.experienceYears}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 text-sm">
        <div className="flex flex-wrap gap-1.5">
          {worker.workCategories.map((cat) => (
            <span
              key={cat}
              className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground"
            >
              {profileDict.labour.categoryLabels[cat] ?? cat}
            </span>
          ))}
        </div>

        {worker.skills.length > 0 ? (
          <p className="text-xs text-muted-foreground">
            {worker.skills.join(" · ")}
          </p>
        ) : null}

        {worker.workDescription ? (
          <p className="line-clamp-2 text-xs leading-relaxed text-foreground/85">
            {worker.workDescription}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold text-foreground">
            <IndianRupee className="size-3.5 text-primary" />
            {worker.expectedWageAmount
              ? `${worker.expectedWageAmount} · ${wageUnitLabel}`
              : discoveryDict.results.noWageListed}
          </span>

          <span className="text-muted-foreground">
            {discoveryDict.results.serviceRadius} {worker.serviceRadiusKm} km
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
