import { useEffect, useRef, useState } from "react";
import { Map as MapLibreMap, Marker, NavigationControl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Crosshair, Lock, MapPin, ShieldCheck, Trash2 } from "lucide-react";
import type { SupportedLanguage } from "@/types";
import { resolveMapLibreStyle } from "@/lib/map/style";
import { getProfileDictionary } from "@/lib/i18n/profile";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface LocationPickerValue {
  latitude: number | null;
  longitude: number | null;
  locationLabel: string;
  serviceRadiusKm: number;
  shareExactLocation: boolean;
}

export interface LocationPickerMapProps {
  value: LocationPickerValue;
  onChange: (next: LocationPickerValue) => void;
  language: SupportedLanguage;
  disabled?: boolean;
  error?: string;
}

const DEFAULT_KARNATAKA_CENTER: [number, number] = [76.6394, 12.9716];

export default function LocationPickerMap({
  value,
  onChange,
  language,
  disabled = false,
  error,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const latestValueRef = useRef(value);
  latestValueRef.current = value;

  const [mapError, setMapError] = useState<string | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);

  const dict = getProfileDictionary(language);
  const hasCoordinates = value.latitude !== null && value.longitude !== null;

  const placeOrMoveMarker = (
    map: MapLibreMap,
    lng: number,
    lat: number,
    shouldNotify: boolean
  ) => {
    const roundedLat = Number(lat.toFixed(6));
    const roundedLng = Number(lng.toFixed(6));

    if (!markerRef.current) {
      const marker = new Marker({ color: "#1b5e20", draggable: !disabled })
        .setLngLat([roundedLng, roundedLat])
        .addTo(map);

      marker.on("dragend", () => {
        const pos = marker.getLngLat();
        onChange({
          ...latestValueRef.current,
          latitude: Number(pos.lat.toFixed(6)),
          longitude: Number(pos.lng.toFixed(6)),
        });
      });

      markerRef.current = marker;
    } else {
      markerRef.current.setLngLat([roundedLng, roundedLat]);
    }

    if (shouldNotify) {
      onChange({
        ...latestValueRef.current,
        latitude: roundedLat,
        longitude: roundedLng,
      });
    }
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }

    const initialCenter: [number, number] =
      value.longitude !== null && value.latitude !== null
        ? [value.longitude, value.latitude]
        : DEFAULT_KARNATAKA_CENTER;

    try {
      const map = new MapLibreMap({
        container: containerRef.current,
        style: resolveMapLibreStyle(),
        center: initialCenter,
        zoom: value.latitude !== null ? 11 : 6.2,
      });

      map.addControl(new NavigationControl(), "top-right");

      if (value.longitude !== null && value.latitude !== null) {
        placeOrMoveMarker(map, value.longitude, value.latitude, false);
      }

      map.on("click", (event) => {
        if (disabled) return;
        placeOrMoveMarker(map, event.lngLat.lng, event.lngLat.lat, true);
      });

      map.on("error", () => {
        // Keep background canvas interactive when tile network is offline.
      });

      mapRef.current = map;
    } catch (err) {
      setMapError(
        err instanceof Error ? err.message : dict.location.mapFallbackTitle
      );
    }

    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (value.latitude !== null && value.longitude !== null) {
      placeOrMoveMarker(map, value.longitude, value.latitude, false);
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [value.latitude, value.longitude]);

  const handleUseCurrentLocation = () => {
    setGeoError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError(dict.location.geolocationUnsupported);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        if (mapRef.current) {
          mapRef.current.flyTo({ center: [lng, lat], zoom: 12 });
          placeOrMoveMarker(mapRef.current, lng, lat, true);
        } else {
          onChange({
            ...value,
            latitude: lat,
            longitude: lng,
          });
        }
      },
      () => {
        setGeoError(dict.location.geolocationDenied);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleClearPin = () => {
    setGeoError(null);
    onChange({
      ...value,
      latitude: null,
      longitude: null,
    });
  };

  return (
    <div className="space-y-4 rounded-xl border border-border bg-muted/20 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h4 className="text-sm font-semibold text-foreground">
            {dict.location.title}
          </h4>
          <p className="text-xs text-muted-foreground">{dict.location.subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={handleUseCurrentLocation}
          >
            <Crosshair className="size-3.5" />
            {dict.location.useCurrentLocation}
          </Button>
          {hasCoordinates ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={handleClearPin}
            >
              <Trash2 className="size-3.5" />
              {dict.location.clearPin}
            </Button>
          ) : null}
        </div>
      </div>

      {geoError ? (
        <Alert variant="destructive">
          <AlertDescription>{geoError}</AlertDescription>
        </Alert>
      ) : null}

      {mapError ? (
        <div className="flex h-56 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-background p-4 text-center">
          <MapPin className="size-5 text-primary" />
          <p className="text-sm font-medium">{dict.location.mapFallbackTitle}</p>
          <p className="max-w-md text-xs text-muted-foreground">{mapError}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div
            ref={containerRef}
            aria-label={dict.location.title}
            className="h-64 w-full"
          />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="location-label">{dict.location.locationLabel}</Label>
          <Input
            id="location-label"
            name="locationLabel"
            value={value.locationLabel}
            placeholder={dict.location.locationLabelPlaceholder}
            disabled={disabled}
            onChange={(e) =>
              onChange({ ...value, locationLabel: e.target.value })
            }
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="service-radius-km">
            {dict.location.serviceRadiusKm}
          </Label>
          <Input
            id="service-radius-km"
            name="serviceRadiusKm"
            type="number"
            min={1}
            max={250}
            value={value.serviceRadiusKm}
            disabled={disabled}
            onChange={(e) =>
              onChange({
                ...value,
                serviceRadiusKm: Math.max(
                  1,
                  Math.min(250, Number(e.target.value) || 1)
                ),
              })
            }
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/80 bg-background px-3 py-2 text-xs">
        <span className="text-muted-foreground">
          {dict.location.coordinatesLabel}:
        </span>
        <span className="font-mono font-medium text-foreground">
          {hasCoordinates
            ? `${value.latitude?.toFixed(5)}, ${value.longitude?.toFixed(5)}`
            : dict.location.noPinSelected}
        </span>
      </div>

      <div className="space-y-2 rounded-lg border border-border bg-background p-3">
        <label className="flex items-start gap-2.5 text-sm font-medium cursor-pointer">
          <input
            type="checkbox"
            className="mt-0.5 size-4 rounded border-input accent-primary"
            checked={value.shareExactLocation}
            disabled={disabled}
            onChange={(e) =>
              onChange({ ...value, shareExactLocation: e.target.checked })
            }
          />
          <span>{dict.location.privacyToggleLabel}</span>
        </label>
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          {value.shareExactLocation ? (
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
          ) : (
            <Lock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
          )}
          <span>
            {value.shareExactLocation
              ? dict.location.privacyPublicNotice
              : dict.location.privacyPrivateNotice}
          </span>
        </p>
      </div>

      {error ? (
        <p className="text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
