// Downloads Natural Earth's countries (1:110m) and populated places (1:50m), which are
// public domain, and writes the slimmed copies the globe uses to public/world/.
// Usage: npm run fetch-world
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const BASE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson";
const out = fileURLToPath(new URL("../public/world/", import.meta.url));
const round = (value) => Math.round(value * 1e4) / 1e4;
const roundCoords = (coords) => (typeof coords[0] === "number" ? coords.map(round) : coords.map(roundCoords));

async function get(name) {
  const response = await fetch(`${BASE}/${name}.geojson`);
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  return response.json();
}

const [countries, places] = await Promise.all([
  get("ne_110m_admin_0_countries"),
  get("ne_50m_populated_places_simple"),
]);

// Natural Earth's short names, with its abbreviations spelled out.
const COMMON = {
  "United States of America": "United States",
  "Dem. Rep. Congo": "DR Congo",
  "Central African Rep.": "Central African Republic",
  "Bosnia and Herz.": "Bosnia and Herzegovina",
  "Dominican Rep.": "Dominican Republic",
  "Eq. Guinea": "Equatorial Guinea",
  "S. Sudan": "South Sudan",
  "Solomon Is.": "Solomon Islands",
  "Falkland Is.": "Falkland Islands",
  "W. Sahara": "Western Sahara",
  "N. Cyprus": "Northern Cyprus",
  "Fr. S. Antarctic Lands": "French Southern Lands",
  eSwatini: "Eswatini",
};

const names = new Map();
const countryFeatures = countries.features.map((feature, index) => {
  const p = feature.properties;
  const name = COMMON[p.NAME] ?? p.NAME;
  names.set(p.ADM0_A3, name);
  return {
    type: "Feature",
    id: index + 1,
    properties: { code: p.ADM0_A3, name, continent: p.CONTINENT },
    geometry: { type: feature.geometry.type, coordinates: roundCoords(feature.geometry.coordinates) },
  };
});

const cities = places.features
  .map(({ properties: p }) => ({
    name: p.name,
    country: names.get(p.adm0_a3) ?? p.adm0name,
    code: p.adm0_a3,
    lat: round(p.latitude),
    lng: round(p.longitude),
    pop: p.pop_max,
  }))
  .sort((a, b) => b.pop - a.pop);

mkdirSync(out, { recursive: true });
writeFileSync(`${out}countries.geojson`, JSON.stringify({ type: "FeatureCollection", features: countryFeatures }));
writeFileSync(`${out}cities.json`, JSON.stringify(cities));
console.log(`Wrote ${countryFeatures.length} countries and ${cities.length} cities to public/world/.`);
