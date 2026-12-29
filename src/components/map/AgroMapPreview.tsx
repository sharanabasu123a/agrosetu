import { useEffect, useRef, useState } from "react";
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MapPin } from "lucide-react";
import { resolveMapLibreStyle } from "@/lib/map/style";

export interface AgroMapPreviewProps {
  center?: [number, number];
  zoom?: number;
}

export default function AgroMapPreview({
  center = [78.9629, 20.5937],
  zoom = 4.2,
}: AgroMapPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }

    try {
      const map = new MapLibreMap({
        container: containerRef.current,
        style: resolveMapLibreStyle(),
        center,
        zoom,
      });

      map.addControl(new NavigationControl(), "top-right");

      new Marker({ color: "#1b5e20" })
        .setLngLat(center)
        .setPopup(
          new Popup({ offset: 20 }).setHTML(
            "<strong>Agro Setu Hub</strong><br/>Geospatial service radius preview"
          )
        )
        .addTo(map);

      map.on("error", () => {
        // Tile network errors in offline mode keep the base background layer intact without crashing.
      });

      mapRef.current = map;
    } catch (error) {
      setMapError(
        error instanceof Error ? error.message : "WebGL map preview unavailable in this browser."
      );
    }

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [center, zoom]);

  if (mapError) {
    return (
      <div className="flex h-80 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 p-6 text-center">
        <MapPin className="size-6 text-primary" />
        <p className="text-sm font-medium">MapLibre GL JS Preview Fallback</p>
        <p className="max-w-md text-xs text-muted-foreground">{mapError}</p>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-muted/30">
      <div
        ref={containerRef}
        aria-label="Agro Setu regional coverage map"
        className="h-80 w-full"
      />
    </div>
  );
}
