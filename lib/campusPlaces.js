import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { findCampus, placesFromBuildings } from "../shared/campuses.js";

const cache = new Map();

/** Taggable places for a campus, read once from public/campuses/<id>/buildings.geojson. */
export function campusPlaces(campusId) {
  if (!findCampus(campusId)) return null;
  if (!cache.has(campusId)) {
    const file = fileURLToPath(new URL(`../public/campuses/${campusId}/buildings.geojson`, import.meta.url));
    cache.set(campusId, placesFromBuildings(JSON.parse(readFileSync(file, "utf8"))));
  }
  return cache.get(campusId);
}
