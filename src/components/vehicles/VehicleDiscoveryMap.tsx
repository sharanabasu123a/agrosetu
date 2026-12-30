import { useEffect, useRef, useState } from "react";
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  type GeoJSONSource,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { PublicVehicleDiscoveryItem } from "@/services/vehicles";
import { buildRadiusCircleGeoJson } from "@/lib/discovery/geo";
import { resolveMapLibreStyle } from "@/lib/map/style";

export interface VehicleDiscoveryMapProps {
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  vehicles: PublicVehicleDiscoveryItem[];
  selectedVehicleId?: string | null;
  onSelectVehicle?: (vehicle: PublicVehicleDiscoveryItem) => void;
}

const RADIUS_SOURCE_ID = "vehicle-search-radius-source";
const RADIUS_FILL_ID = "vehicle-search-radius-fill";
const RADIUS_LINE_ID = "vehicle-search-radius-line";

export default function VehicleDiscoveryMap({
  centerLat,
  centerLng,
  radiusKm,
  vehicles,
  selectedVehicleId,
  onSelectVehicle,
}: VehicleDiscoveryMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const centerMarkerRef = useRef<Marker | null>(null);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    try {
      const map = new MapLibreMap({
        container: containerRef.current,
        style: resolveMapLibreStyle(),
        center: [centerLng, centerLat],
        zoom: radiusKm <= 15 ? 11 : radiusKm <= 50 ? 9.5 : 8,
      });

      map.addControl(new NavigationControl(), "top-right");

      map.on("load", () => {
        if (!map.getSource(RADIUS_SOURCE_ID)) {
          map.addSource(RADIUS_SOURCE_ID, {
            type: "geojson",
            data: buildRadiusCircleGeoJson(centerLat, centerLng, radiusKm),
          });
          map.addLayer({
            id: RADIUS_FILL_ID,
            type: "fill",
            source: RADIUS_SOURCE_ID,
            paint: { "fill-color": "#1b5e20", "fill-opacity": 0.1 },
          });
          map.addLayer({
            id: RADIUS_LINE_ID,
            type: "line",
            source: RADIUS_SOURCE_ID,
            paint: {
              "line-color": "#1b5e20",
              "line-width": 2,
              "line-dasharray": [2, 2],
            },
          });
        }
        setMapReady(true);
      });

      map.on("error", () => {});
      mapRef.current = map;
    } catch {
      // Fallback cleanly in headless/no-WebGL environments
    }

    return () => {
      markersRef.current.forEach((m) => m.remove());
      centerMarkerRef.current?.remove();
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    try {
      map.flyTo({
        center: [centerLng, centerLat],
        zoom: radiusKm <= 15 ? 11 : radiusKm <= 50 ? 9.5 : 8,
        essential: true,
      });

      const src = map.getSource(RADIUS_SOURCE_ID) as GeoJSONSource | undefined;
      src?.setData(buildRadiusCircleGeoJson(centerLat, centerLng, radiusKm));

      centerMarkerRef.current?.remove();
      centerMarkerRef.current = new Marker({ color: "#b45309" })
        .setLngLat([centerLng, centerLat])
        .addTo(map);
    } catch {
      // No-op when WebGL disabled
    }
  }, [centerLat, centerLng, radiusKm, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    vehicles.forEach((veh) => {
      try {
        const marker = new Marker({
          color: veh.id === selectedVehicleId ? "#0f766e" : "#1b5e20",
        })
          .setLngLat([veh.approxLongitude, veh.approxLatitude])
          .setPopup(
            new Popup({ offset: 18 }).setHTML(
              `<strong>${veh.title}</strong><br/>₹${veh.rentalRateAmount} · ~${veh.approxDistanceKm} km`
            )
          )
          .addTo(map);

        marker.getElement().addEventListener("click", () => {
          onSelectVehicle?.(veh);
        });
        markersRef.current.push(marker);
      } catch {
        // Ignore in headless tests
      }
    });
  }, [vehicles, selectedVehicleId, onSelectVehicle]);

  return (
    <div
      ref={containerRef}
      data-testid="vehicle-discovery-map"
      className="h-80 w-full rounded-xl border border-border bg-muted/30 sm:h-[26rem]"
    />
  );
}
