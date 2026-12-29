import { useEffect, useRef, useState } from "react";
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  type GeoJSONSource,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Loader2, MapPin, ShieldAlert, ShieldCheck, X } from "lucide-react";
import type { SupportedLanguage } from "@/types";
import type { PublicLabourSearchResult } from "@/services/discovery";
import { resolveMapLibreStyle } from "@/lib/map/style";
import {
  buildRadiusCircleGeoJson,
  computeBoundingBoxForRadius,
} from "@/lib/discovery/geo";
import { getDiscoveryDictionary } from "@/lib/i18n/discovery";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface LabourDiscoveryMapProps {
  centerLat: number | null;
  centerLng: number | null;
  radiusKm: number;
  results: PublicLabourSearchResult[];
  selectedWorker: PublicLabourSearchResult | null;
  onSelectWorker: (worker: PublicLabourSearchResult | null) => void;
  language: SupportedLanguage;
  isLoading?: boolean;
}

const RADIUS_SOURCE_ID = "search-radius-source";
const RADIUS_FILL_LAYER_ID = "search-radius-fill";
const RADIUS_LINE_LAYER_ID = "search-radius-line";

const DEFAULT_CENTER: [number, number] = [76.8951, 12.5218];

export default function LabourDiscoveryMap({
  centerLat,
  centerLng,
  radiusKm,
  results,
  selectedWorker,
  onSelectWorker,
  language,
  isLoading = false,
}: LabourDiscoveryMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const centerMarkerRef = useRef<Marker | null>(null);
  const labourMarkersRef = useRef<Marker[]>([]);
  const styleReadyRef = useRef(false);
  const onSelectRef = useRef(onSelectWorker);
  onSelectRef.current = onSelectWorker;

  const [mapError, setMapError] = useState<string | null>(null);

  const discoveryDict = getDiscoveryDictionary(language);
  const profileDict = getProfileDictionary(language);

  const syncRadiusLayer = (
    map: MapLibreMap,
    lat: number | null,
    lng: number | null,
    radius: number
  ) => {
    if (!styleReadyRef.current || lat === null || lng === null) return;
    const circle = buildRadiusCircleGeoJson(lat, lng, radius);
    const existingSource = map.getSource(RADIUS_SOURCE_ID) as
      | GeoJSONSource
      | undefined;

    if (existingSource) {
      existingSource.setData(circle);
    } else {
      map.addSource(RADIUS_SOURCE_ID, {
        type: "geojson",
        data: circle,
      });
      map.addLayer({
        id: RADIUS_FILL_LAYER_ID,
        type: "fill",
        source: RADIUS_SOURCE_ID,
        paint: {
          "fill-color": "#2e7d32",
          "fill-opacity": 0.12,
        },
      });
      map.addLayer({
        id: RADIUS_LINE_LAYER_ID,
        type: "line",
        source: RADIUS_SOURCE_ID,
        paint: {
          "line-color": "#1b5e20",
          "line-width": 2,
          "line-dasharray": [3, 2],
        },
      });
    }
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      centerLat !== null && centerLng !== null
        ? [centerLng, centerLat]
        : DEFAULT_CENTER;

    try {
      const map = new MapLibreMap({
        container: containerRef.current,
        style: resolveMapLibreStyle(),
        center: initialCenter,
        zoom: 10,
      });

      map.addControl(new NavigationControl(), "top-right");

      map.on("load", () => {
        styleReadyRef.current = true;
        syncRadiusLayer(map, centerLat, centerLng, radiusKm);
      });

      map.on("error", () => {
        // Offline tile errors keep vector/geojson overlays operational.
      });

      mapRef.current = map;
    } catch (err) {
      setMapError(
        err instanceof Error ? err.message : "MapLibre GL JS preview unavailable."
      );
    }

    return () => {
      centerMarkerRef.current?.remove();
      centerMarkerRef.current = null;
      labourMarkersRef.current.forEach((m) => m.remove());
      labourMarkersRef.current = [];
      styleReadyRef.current = false;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  // Update search center marker, radius polygon, and viewport bounds
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    centerMarkerRef.current?.remove();
    centerMarkerRef.current = null;

    if (centerLat !== null && centerLng !== null) {
      const el = document.createElement("div");
      el.className =
        "flex size-7 items-center justify-center rounded-full border-2 border-white bg-amber-600 text-white shadow-md";
      el.title = discoveryDict.locationSummary.activeCenterLabel;

      centerMarkerRef.current = new Marker({ element: el })
        .setLngLat([centerLng, centerLat])
        .addTo(map);

      syncRadiusLayer(map, centerLat, centerLng, radiusKm);

      const bounds = computeBoundingBoxForRadius(centerLat, centerLng, radiusKm);
      try {
        map.fitBounds(bounds, { padding: 36, duration: 400, maxZoom: 13 });
      } catch {
        map.setCenter([centerLng, centerLat]);
      }
    }
  }, [centerLat, centerLng, radiusKm]);

  // Update approximate labour markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    labourMarkersRef.current.forEach((m) => m.remove());
    labourMarkersRef.current = [];

    for (const worker of results) {
      const isSelected = selectedWorker?.userId === worker.userId;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.ariaLabel = `${worker.fullName} (~${worker.approxDistanceKm} km)`;
      btn.className = isSelected
        ? "flex size-7 items-center justify-center rounded-full border-2 border-white bg-primary text-primary-foreground shadow-lg scale-110 transition-transform cursor-pointer"
        : "flex size-6 items-center justify-center rounded-full border-2 border-white bg-emerald-700 text-white shadow-md hover:scale-110 transition-transform cursor-pointer";
      btn.textContent = "L";

      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSelectRef.current(worker);
      });

      const marker = new Marker({ element: btn })
        .setLngLat([worker.approxLongitude, worker.approxLatitude])
        .addTo(map);

      labourMarkersRef.current.push(marker);
    }
  }, [results, selectedWorker?.userId]);

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-muted/30">
      {mapError ? (
        <div className="flex h-[420px] w-full flex-col items-center justify-center gap-2 p-6 text-center">
          <MapPin className="size-6 text-primary" />
          <p className="text-sm font-medium">MapLibre Discovery Fallback</p>
          <p className="max-w-md text-xs text-muted-foreground">{mapError}</p>
        </div>
      ) : (
        <div
          ref={containerRef}
          aria-label={discoveryDict.pageTitle}
          className="h-[420px] w-full lg:h-[540px]"
        />
      )}

      {isLoading ? (
        <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-[1px]">
          <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium shadow-sm">
            <Loader2 className="size-4 animate-spin text-primary" />
            {discoveryDict.results.loading}
          </div>
        </div>
      ) : null}

      {!isLoading && centerLat !== null && results.length === 0 ? (
        <div className="pointer-events-none absolute inset-x-4 top-4 flex justify-center">
          <div className="rounded-lg border border-border bg-background/95 px-3.5 py-2 text-xs text-muted-foreground shadow-sm">
            {discoveryDict.results.emptyTitle}
          </div>
        </div>
      ) : null}

      {selectedWorker ? (
        <div
          role="region"
          aria-label={discoveryDict.results.selectedWorkerPreview}
          className="absolute inset-x-3 bottom-3 z-10 rounded-xl border border-border bg-background/95 p-3.5 shadow-lg backdrop-blur-sm sm:left-auto sm:right-3 sm:w-80"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-foreground">
                {selectedWorker.fullName}
              </p>
              <p className="text-xs text-muted-foreground">
                {[selectedWorker.village, selectedWorker.taluk, selectedWorker.district]
                  .filter(Boolean)
                  .join(", ") || discoveryDict.results.approximatePinNote}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={discoveryDict.results.closePreview}
              onClick={() => onSelectWorker(null)}
              className="size-7"
            >
              <X className="size-3.5" />
            </Button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge variant="default">
              ~{selectedWorker.approxDistanceKm} km
            </Badge>
            <Badge
              variant={selectedWorker.roleVerified ? "secondary" : "outline"}
              className="gap-1"
            >
              {selectedWorker.roleVerified ? (
                <ShieldCheck className="size-3 text-primary" />
              ) : (
                <ShieldAlert className="size-3 text-muted-foreground" />
              )}
              {selectedWorker.roleVerified
                ? profileDict.common.verified
                : profileDict.common.unverified}
            </Badge>
          </div>

          <div className="mt-2 flex flex-wrap gap-1">
            {selectedWorker.workCategories.slice(0, 4).map((cat) => (
              <span
                key={cat}
                className="rounded bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-secondary-foreground"
              >
                {profileDict.labour.categoryLabels[cat] ?? cat}
              </span>
            ))}
          </div>

          <p className="mt-2 text-[11px] text-muted-foreground">
            {discoveryDict.results.approximatePinNote}
          </p>
        </div>
      ) : null}
    </div>
  );
}
