// Geography shared by the server and the browser: which country a point is in,
// the nearest city, and the place name a recipe is tagged with.

const EARTH_KM = 6371;
const toRad = (deg) => (deg * Math.PI) / 180;

/** Great-circle distance in km. */
export function distanceKm(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function inPolygon(point, polygon) {
  return inRing(point, polygon[0]) && !polygon.slice(1).some((hole) => inRing(point, hole));
}

/** The country feature containing { lat, lng }, or null (open sea, or an island too small for the map). */
export function countryAt(countries, { lat, lng }) {
  const point = [lng, lat];
  return (
    countries.features.find(({ geometry }) =>
      geometry.type === "Polygon"
        ? inPolygon(point, geometry.coordinates)
        : geometry.coordinates.some((polygon) => inPolygon(point, polygon)),
    ) ?? null
  );
}

/** The nearest city to { lat, lng } within maxKm, or null. */
export function nearestCity(cities, location, maxKm = Infinity) {
  let best = null;
  let bestKm = maxKm;
  for (const city of cities) {
    const km = distanceKm(location, city);
    if (km <= bestKm) {
      best = city;
      bestKm = km;
    }
  }
  return best;
}

/** How near a city has to be for a pin to be called by its name. */
export const CITY_RADIUS_KM = 50;
const CITY_EXACT_KM = 25;

/**
 * The place a recipe pinned at { lat, lng } is tagged with:
 * { city, country, code }, where city is "" when no city is near.
 * Returns null in open ocean far from any city.
 */
export function placeFor(world, location) {
  const city = nearestCity(world.cities, location, CITY_RADIUS_KM);
  // A city this close is better evidence than the world-scale outlines, which blur borders
  // and leave out small countries such as Singapore.
  if (city && distanceKm(location, city) <= CITY_EXACT_KM) {
    return { city: city.name, country: city.country, code: city.code };
  }
  const country = countryAt(world.countries, location);
  if (country) {
    const sameCountry = city && city.code === country.properties.code;
    return { city: sameCountry ? city.name : "", country: country.properties.name, code: country.properties.code };
  }
  // Small islands are missing from the world-scale country shapes; a nearby city still names them.
  const near = city ?? nearestCity(world.cities, location, 400);
  return near ? { city: city ? near.name : "", country: near.country, code: near.code } : null;
}

/** Away from any listed city, pins are rounded to this grid (about 28 km at the equator). */
export const GRID_DEG = 0.25;

/**
 * Where a pin is stored and shown. Never the exact spot someone tapped, which could be their
 * home: the nearest listed city in the same country (within CITY_RADIUS_KM), or failing that the
 * spot rounded to a quarter-degree grid. `place` is the place already worked out from the exact spot.
 */
export function publicLocation(world, location, place = placeFor(world, location)) {
  const sameCountry = place ? world.cities.filter((city) => city.code === place.code) : world.cities;
  const city = nearestCity(sameCountry, location, CITY_RADIUS_KM);
  if (city) return { lat: city.lat, lng: city.lng };
  const snap = (value) => Math.round(value / GRID_DEG) * GRID_DEG;
  return { lat: snap(location.lat), lng: snap(location.lng) };
}

/** "Lagos, Nigeria", or "Nigeria" when no city is near. */
export const placeLabel = (place) => (place ? [place.city, place.country].filter(Boolean).join(", ") : "");

/** Key for grouping recipes on the globe: one marker per city (or per country, away from cities). */
export const placeKey = (place) => (place ? `${place.code}:${place.city}` : "");
