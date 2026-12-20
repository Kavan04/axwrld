// Campuses people can browse. Each has its building footprints from OpenStreetMap in
// public/campuses/<id>/buildings.geojson (and boundary.geojson), fetched by the
// unt-campus-3d project's scripts/fetch-osm.mjs. Add a campus by adding its data and an entry here.

export const CAMPUSES = [
  {
    id: "unt",
    name: "University of North Texas",
    short: "UNT",
    city: "Denton, Texas",
    accent: "#00853E",
    // The opening camera: tilted over the heart of campus.
    view: { center: [-97.1500, 33.2105], zoom: 15.6, pitch: 58, bearing: -20 },
  },
];

export const findCampus = (id) => CAMPUSES.find((campus) => campus.id === id) ?? null;

/** "Crumley Hall (CRUM)" → { title: "Crumley Hall", code: "CRUM" }. */
export function splitBuildingName(name) {
  const match = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(name ?? "");
  return match ? { title: match[1], code: match[2] } : { title: name ?? "", code: "" };
}

/** What kind of place a building is, for icons and grouping. */
export function placeKind(name, buildingTag) {
  const n = (name ?? "").toLowerCase();
  if (/garage|parking/.test(n) || buildingTag === "parking") return "academic";
  if (buildingTag === "dormitory" || /residence|dorm/.test(n)) return "residence";
  if (/dining|kitchen|café|cafe|eatery|food|market/.test(n)) return "dining";
  if (/union|student center/.test(n)) return "union";
  if (/library/.test(n)) return "library";
  if (/recreation|\brec\b|gym|stadium|coliseum|natatorium|athletic/.test(n)) return "recreation";
  return "academic";
}

export const PLACE_KIND_LABELS = {
  residence: "Residence hall",
  dining: "Dining",
  union: "Student union",
  library: "Library",
  recreation: "Recreation",
  academic: "Campus building",
};

function ringCentroid(ring) {
  // Area-weighted centroid of a polygon ring, in lng/lat (fine at campus scale).
  let area = 0;
  let x = 0;
  let y = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [x0, y0] = ring[j];
    const [x1, y1] = ring[i];
    const cross = x0 * y1 - x1 * y0;
    area += cross;
    x += (x0 + x1) * cross;
    y += (y0 + y1) * cross;
  }
  if (Math.abs(area) < 1e-14) {
    const n = ring.length;
    return { center: [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n], area: 0 };
  }
  return { center: [x / (3 * area), y / (3 * area)], area: Math.abs(area / 2) };
}

/** Centre of a Polygon or MultiPolygon: the centroid of its largest outer ring. */
export function geometryCenter(geometry) {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  let best = null;
  for (const polygon of polygons) {
    const result = ringCentroid(polygon[0]);
    if (!best || result.area > best.area) best = result;
  }
  return best.center.map((value) => Number(value.toFixed(6)));
}

/**
 * The places recipes can be tagged to: every named building on campus, with an id
 * (its OpenStreetMap id), display name, code, kind and centre. Unnamed buildings are
 * left out because nobody can say "I'm cooking at" one.
 */
export function placesFromBuildings(geojson) {
  return geojson.features
    .filter((feature) => feature.properties?.name)
    .map((feature) => {
      const { title, code } = splitBuildingName(feature.properties.name);
      const [lng, lat] = geometryCenter(feature.geometry);
      return {
        id: feature.properties.osm_id,
        featureId: feature.id,
        name: title,
        code,
        kind: placeKind(title, feature.properties.building),
        location: { lat, lng },
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
