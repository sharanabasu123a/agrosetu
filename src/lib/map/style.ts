import type { StyleSpecification } from "maplibre-gl";
import { getMapLibreStyleUrl } from "@/lib/env";

export const DEFAULT_MAPLIBRE_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "&copy; OpenStreetMap contributors",
    },
  },
  layers: [
    {
      id: "background",
      type: "background",
      paint: {
        "background-color": "#eef4ec",
      },
    },
    {
      id: "osm-tiles",
      type: "raster",
      source: "osm",
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

export function resolveMapLibreStyle(): string | StyleSpecification {
  return getMapLibreStyleUrl() ?? DEFAULT_MAPLIBRE_STYLE;
}
