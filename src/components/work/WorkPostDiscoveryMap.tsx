import { useEffect, useRef, useState } from "react";
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  type GeoJSONSource,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Loader2, MapPin, X } from "lucide-react";
import type { SupportedLanguage } from "@/types";
import type { PublicWorkDiscoveryResult } from "@/services/work";
import { resolveMapLibreStyle } from "@/lib/map/style";
import {
  buildRadiusCircleGeoJson,
  computeBoundingBoxForRadius,
} from "@/lib/discovery/geo";
import { getDiscoveryDictionary } from "@/lib/i18n/discovery";
import { getWorkDictionary } from "@/lib/i18n/work";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface WorkPostDiscoveryMapProps {
  centerLat: number | null;
  centerLng: number | null;
  radiusKm: number;
  results: PublicWorkDiscoveryResult[];
  selectedPost: PublicWorkDiscoveryResult | null;
  onSelectPost: (post: PublicWorkDiscoveryResult | null) => void;
  language: SupportedLanguage;
  isLoading?: boolean;
}

const SOURCE_ID = "work-radius-source";
const FILL_ID = "work-radius-fill";
const LINE_ID = "work-radius-line";
const DEFAULT_CENTER: [number, number] = [76.8951, 12.5218];

export default function WorkPostDiscoveryMap({
  centerLat,
  centerLng,
  radiusKm,
  results,
  selectedPost,
  onSelectPost,
  language,
  isLoading = false,
}: WorkPostDiscoveryMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const centerMarkerRef = useRef<Marker | null>(null);
  const postMarkersRef = useRef<Marker[]>([]);
  const styleReadyRef = useRef(false);
  const onSelectRef = useRef(onSelectPost);
  onSelectRef.current = onSelectPost;

  const [mapError, setMapError] = useState<string | null>(null);

  const discoveryDict = getDiscoveryDictionary(language);
  const workDict = getWorkDictionary(language);

  const syncRadius = (
    map: MapLibreMap,
    lat: number | null,
    lng: number | null,
    radius: number
  ) => {
    if (!styleReadyRef.current || lat === null || lng === null) return;
    const circle = buildRadiusCircleGeoJson(lat, lng, radius);
    const existing = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
    if (existing) {
      existing.setData(circle);
    } else {
      map.addSource(SOURCE_ID, { type: "geojson", data: circle });
      map.addLayer({
        id: FILL_ID,
        type: "fill",
        source: SOURCE_ID,
        paint: { "fill-color": "#2e7d32", "fill-opacity": 0.12 },
      });
      map.addLayer({
        id: LINE_ID,
        type: "line",
        source: SOURCE_ID,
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

    try {
      const map = new MapLibreMap({
        container: containerRef.current,
        style: resolveMapLibreStyle(),
        center:
          centerLat !== null && centerLng !== null
            ? [centerLng, centerLat]
            : DEFAULT_CENTER,
        zoom: 10,
      });

      map.addControl(new NavigationControl(), "top-right");
      map.on("load", () => {
        styleReadyRef.current = true;
        syncRadius(map, centerLat, centerLng, radiusKm);
      });
      map.on("error", () => {});

      mapRef.current = map;
    } catch (err) {
      setMapError(
        err instanceof Error ? err.message : "MapLibre GL JS preview unavailable."
      );
    }

    return () => {
      centerMarkerRef.current?.remove();
      centerMarkerRef.current = null;
      postMarkersRef.current.forEach((m) => m.remove());
      postMarkersRef.current = [];
      styleReadyRef.current = false;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    centerMarkerRef.current?.remove();
    centerMarkerRef.current = null;

    if (centerLat !== null && centerLng !== null) {
      const el = document.createElement("div");
      el.className =
        "flex size-7 items-center justify-center rounded-full border-2 border-white bg-amber-600 text-white shadow-md";
      centerMarkerRef.current = new Marker({ element: el })
        .setLngLat([centerLng, centerLat])
        .addTo(map);

      syncRadius(map, centerLat, centerLng, radiusKm);
      const bounds = computeBoundingBoxForRadius(centerLat, centerLng, radiusKm);
      try {
        map.fitBounds(bounds, { padding: 36, duration: 400, maxZoom: 13 });
      } catch {
        map.setCenter([centerLng, centerLat]);
      }
    }
  }, [centerLat, centerLng, radiusKm]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    postMarkersRef.current.forEach((m) => m.remove());
    postMarkersRef.current = [];

    for (const post of results) {
      const isSelected = selectedPost?.id === post.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.ariaLabel = `${post.title} (~${post.approxDistanceKm} km)`;
      btn.className = isSelected
        ? "flex size-7 items-center justify-center rounded-full border-2 border-white bg-primary text-primary-foreground shadow-lg scale-110 cursor-pointer"
        : "flex size-6 items-center justify-center rounded-full border-2 border-white bg-emerald-700 text-white shadow-md hover:scale-110 cursor-pointer";
      btn.textContent = "W";

      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSelectRef.current(post);
      });

      const marker = new Marker({ element: btn })
        .setLngLat([post.approxLongitude, post.approxLatitude])
        .addTo(map);
      postMarkersRef.current.push(marker);
    }
  }, [results, selectedPost?.id]);

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-muted/30">
      {mapError ? (
        <div className="flex h-[420px] w-full flex-col items-center justify-center gap-2 p-6 text-center">
          <MapPin className="size-6 text-primary" />
          <p className="text-sm font-medium">MapLibre Work Discovery Fallback</p>
          <p className="max-w-md text-xs text-muted-foreground">{mapError}</p>
        </div>
      ) : (
        <div
          ref={containerRef}
          aria-label={workDict.labourDiscovery.title}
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

      {selectedPost ? (
        <div
          role="region"
          aria-label={selectedPost.title}
          className="absolute inset-x-3 bottom-3 z-10 rounded-xl border border-border bg-background/95 p-3.5 shadow-lg backdrop-blur-sm sm:left-auto sm:right-3 sm:w-80"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-foreground">
                {selectedPost.title}
              </p>
              <p className="text-xs text-muted-foreground">
                {[selectedPost.village, selectedPost.taluk, selectedPost.district]
                  .filter(Boolean)
                  .join(", ") || discoveryDict.results.approximatePinNote}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={discoveryDict.results.closePreview}
              onClick={() => onSelectPost(null)}
              className="size-7"
            >
              <X className="size-3.5" />
            </Button>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge variant="default">~{selectedPost.approxDistanceKm} km</Badge>
            <Badge variant="secondary">
              ₹{selectedPost.wageAmount} ({workDict.wageTypes[selectedPost.wageType as keyof typeof workDict.wageTypes] ?? selectedPost.wageType})
            </Badge>
          </div>

          <div className="mt-3">
            <Button asChild size="sm" className="w-full">
              <a href={`/work/${selectedPost.id}`}>
                {workDict.labourDiscovery.viewDetails}
              </a>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
