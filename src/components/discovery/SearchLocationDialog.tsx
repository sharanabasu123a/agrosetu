import { useEffect, useRef, useState } from "react";
import { Map as MapLibreMap, Marker, NavigationControl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MapPin, X } from "lucide-react";
import type { SupportedLanguage } from "@/types";
import { resolveMapLibreStyle } from "@/lib/map/style";
import {
  getDistrictsByState,
  getStates,
  getTaluksByDistrict,
  getVillagesByTaluk,
  resolveLocationSelectionCoordinates,
} from "@/lib/discovery/locations";
import { PRESET_SEARCH_RADII } from "@/lib/discovery/validation";
import { getDiscoveryDictionary } from "@/lib/i18n/discovery";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface SelectedSearchLocation {
  centerLat: number;
  centerLng: number;
  label: string;
  radiusKm: number;
  isCustom: boolean;
  state?: string;
  district?: string;
  taluk?: string;
  village?: string;
}

export interface SearchLocationDialogProps {
  open: boolean;
  onClose: () => void;
  currentLocation: SelectedSearchLocation | null;
  farmerProfileLocation: {
    latitude: number | null;
    longitude: number | null;
    label: string;
  };
  language: SupportedLanguage;
  onApply: (next: SelectedSearchLocation) => void;
}

export default function SearchLocationDialog({
  open,
  onClose,
  currentLocation,
  farmerProfileLocation,
  language,
  onApply,
}: SearchLocationDialogProps) {
  const dict = getDiscoveryDictionary(language);
  const states = getStates();

  const [selectedState, setSelectedState] = useState("Karnataka");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [selectedTaluk, setSelectedTaluk] = useState("");
  const [selectedVillage, setSelectedVillage] = useState("");
  const [radiusKm, setRadiusKm] = useState(currentLocation?.radiusKm ?? 25);
  const [pinLat, setPinLat] = useState<number>(
    currentLocation?.centerLat ??
      farmerProfileLocation.latitude ??
      12.5218
  );
  const [pinLng, setPinLng] = useState<number>(
    currentLocation?.centerLng ??
      farmerProfileLocation.longitude ??
      76.8951
  );
  const [customLabel, setCustomLabel] = useState(
    currentLocation?.label ?? "Mandya, Karnataka"
  );
  const [mapError, setMapError] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);

  const districts = getDistrictsByState(selectedState);
  const taluks = selectedDistrict
    ? getTaluksByDistrict(selectedState, selectedDistrict)
    : [];
  const villages =
    selectedDistrict && selectedTaluk
      ? getVillagesByTaluk(selectedState, selectedDistrict, selectedTaluk)
      : [];

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !mapContainerRef.current || mapRef.current) return;

    try {
      const map = new MapLibreMap({
        container: mapContainerRef.current,
        style: resolveMapLibreStyle(),
        center: [pinLng, pinLat],
        zoom: 9,
      });

      map.addControl(new NavigationControl(), "top-right");

      const marker = new Marker({ color: "#d97706", draggable: true })
        .setLngLat([pinLng, pinLat])
        .addTo(map);

      marker.on("dragend", () => {
        const pos = marker.getLngLat();
        const nextLat = Number(pos.lat.toFixed(5));
        const nextLng = Number(pos.lng.toFixed(5));
        setPinLat(nextLat);
        setPinLng(nextLng);
        setCustomLabel(`Map Pin (${nextLat}, ${nextLng})`);
      });

      map.on("click", (ev) => {
        const nextLat = Number(ev.lngLat.lat.toFixed(5));
        const nextLng = Number(ev.lngLat.lng.toFixed(5));
        marker.setLngLat([nextLng, nextLat]);
        setPinLat(nextLat);
        setPinLng(nextLng);
        setCustomLabel(`Map Pin (${nextLat}, ${nextLng})`);
      });

      map.on("error", () => {});

      markerRef.current = marker;
      mapRef.current = map;
    } catch (err) {
      setMapError(
        err instanceof Error ? err.message : "Map selection fallback active."
      );
    }

    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [open]);

  const updateMapCenter = (lat: number, lng: number, label: string) => {
    setPinLat(lat);
    setPinLng(lng);
    setCustomLabel(label);
    if (markerRef.current && mapRef.current) {
      markerRef.current.setLngLat([lng, lat]);
      mapRef.current.flyTo({ center: [lng, lat], zoom: 10 });
    }
  };

  const handleRegionChange = (
    nextState: string,
    nextDistrict: string,
    nextTaluk: string,
    nextVillage: string
  ) => {
    setSelectedState(nextState);
    setSelectedDistrict(nextDistrict);
    setSelectedTaluk(nextTaluk);
    setSelectedVillage(nextVillage);

    const resolved = resolveLocationSelectionCoordinates({
      state: nextState,
      district: nextDistrict || undefined,
      taluk: nextTaluk || undefined,
      village: nextVillage || undefined,
    });
    if (resolved) {
      updateMapCenter(resolved.latitude, resolved.longitude, resolved.label);
    }
  };

  if (!open) return null;

  const hasSavedProfileCoords =
    farmerProfileLocation.latitude !== null &&
    farmerProfileLocation.longitude !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="search-location-dialog-title"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-background p-5 shadow-xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="search-location-dialog-title"
              className="text-lg font-semibold text-foreground"
            >
              {dict.dialog.title}
            </h2>
            <p className="text-xs text-muted-foreground">
              {dict.dialog.subtitle}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={dict.dialog.close}
            onClick={onClose}
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="mt-4 space-y-4">
          {hasSavedProfileCoords ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onApply({
                  centerLat: farmerProfileLocation.latitude as number,
                  centerLng: farmerProfileLocation.longitude as number,
                  label: farmerProfileLocation.label,
                  radiusKm,
                  isCustom: false,
                });
                onClose();
              }}
            >
              <MapPin className="size-3.5 text-primary" />
              {dict.dialog.useProfilePin}
            </Button>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="search-state">{dict.dialog.stateLabel}</Label>
              <select
                id="search-state"
                value={selectedState}
                onChange={(e) =>
                  handleRegionChange(e.target.value, "", "", "")
                }
                className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
              >
                {states.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="search-district">
                {dict.dialog.districtLabel}
              </Label>
              <select
                id="search-district"
                value={selectedDistrict}
                onChange={(e) =>
                  handleRegionChange(selectedState, e.target.value, "", "")
                }
                className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
              >
                <option value="">{dict.dialog.anyOption}</option>
                {districts.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="search-taluk">{dict.dialog.talukLabel}</Label>
              <select
                id="search-taluk"
                value={selectedTaluk}
                disabled={!selectedDistrict}
                onChange={(e) =>
                  handleRegionChange(
                    selectedState,
                    selectedDistrict,
                    e.target.value,
                    ""
                  )
                }
                className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm disabled:opacity-50"
              >
                <option value="">{dict.dialog.anyOption}</option>
                {taluks.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="search-village">{dict.dialog.villageLabel}</Label>
              <select
                id="search-village"
                value={selectedVillage}
                disabled={!selectedTaluk}
                onChange={(e) =>
                  handleRegionChange(
                    selectedState,
                    selectedDistrict,
                    selectedTaluk,
                    e.target.value
                  )
                }
                className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm disabled:opacity-50"
              >
                <option value="">{dict.dialog.anyOption}</option>
                {villages.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">
              {dict.dialog.orPickOnMap}: {dict.dialog.mapHint}
            </p>
            {mapError ? (
              <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                {mapError}
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-border">
                <div
                  ref={mapContainerRef}
                  aria-label={dict.dialog.title}
                  className="h-52 w-full"
                />
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="dialog-custom-radius">
                {dict.dialog.customRadiusLabel}
              </Label>
              <div className="flex flex-wrap items-center gap-1.5">
                {PRESET_SEARCH_RADII.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRadiusKm(preset)}
                    className={
                      radiusKm === preset
                        ? "rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground cursor-pointer"
                        : "rounded-md border border-border bg-background px-2.5 py-1 text-xs text-foreground hover:bg-accent cursor-pointer"
                    }
                  >
                    {preset} km
                  </button>
                ))}
                <Input
                  id="dialog-custom-radius"
                  type="number"
                  min={1}
                  max={200}
                  value={radiusKm}
                  onChange={(e) =>
                    setRadiusKm(
                      Math.max(1, Math.min(200, Number(e.target.value) || 1))
                    )
                  }
                  className="h-8 w-20"
                />
              </div>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
              <p className="font-medium text-foreground">
                {dict.dialog.selectedPreview}: {customLabel}
              </p>
              <p className="mt-1 font-mono text-muted-foreground">
                {pinLat.toFixed(4)}, {pinLng.toFixed(4)} &middot; {radiusKm} km
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            {dict.dialog.close}
          </Button>
          <Button
            type="button"
            onClick={() => {
              onApply({
                centerLat: pinLat,
                centerLng: pinLng,
                label: customLabel,
                radiusKm,
                isCustom: true,
                state: selectedState || undefined,
                district: selectedDistrict || undefined,
                taluk: selectedTaluk || undefined,
                village: selectedVillage || undefined,
              });
              onClose();
            }}
          >
            {dict.dialog.applyLocation}
          </Button>
        </div>
      </div>
    </div>
  );
}
