import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

let world = null;

/** The countries and cities the globe uses, read once from public/world/. */
export function loadWorld() {
  if (!world) {
    const read = (name) =>
      JSON.parse(readFileSync(fileURLToPath(new URL(`../public/world/${name}`, import.meta.url)), "utf8"));
    world = { countries: read("countries.geojson"), cities: read("cities.json") };
  }
  return world;
}
