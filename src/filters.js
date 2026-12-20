import { sourcingSummary } from "../shared/ingredients.js";
import { placeKey, placeLabel } from "../shared/geo.js";
import { STARTER_SET } from "../shared/recipeOptions.js";

export const EMPTY_FILTERS = {
  query: "",
  dietary: [],
  country: "",
  community: "",
  maxMinutes: 0,
  easyOnly: false,
  sort: "newest",
};

export const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "quickest", label: "Quickest" },
  { value: "easiest", label: "Easiest to source" },
  { value: "name", label: "A to Z" },
];

/** Share of a recipe's ingredients that are local or at a grocery store. */
const easyShare = (recipe) => {
  const { counts, total } = sourcingSummary(recipe.ingredients);
  return total ? (counts.local + counts.grocery) / total : 0;
};

/** A sorted copy. "newest" keeps the server's order, which is newest first. */
export function sortRecipes(recipes, sort) {
  const list = [...recipes];
  if (sort === "quickest") list.sort((a, b) => a.prepTimeMinutes - b.prepTimeMinutes || a.name.localeCompare(b.name));
  else if (sort === "easiest") list.sort((a, b) => easyShare(b) - easyShare(a) || a.prepTimeMinutes - b.prepTimeMinutes);
  else if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
}

export const TIME_OPTIONS = [
  { value: 0, label: "Any time" },
  { value: 30, label: "30 min or less" },
  { value: 60, label: "1 hour or less" },
  { value: 120, label: "2 hours or less" },
];

const fold = (text) =>
  String(text ?? "")
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

/** True when a search query matches the dish, culture, who shared it, where, their group, or an ingredient. */
export function matchesQuery(recipe, query) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = fold(
    [
      recipe.name,
      recipe.country,
      recipe.community,
      recipe.sharedBy,
      recipe.place?.city,
      recipe.place?.country,
      ...recipe.ingredients.map((item) => item.name),
    ].join(" "),
  );
  return words.every((word) => haystack.includes(word));
}

export function filterRecipes(recipes, filters) {
  return recipes.filter(
    (recipe) =>
      matchesQuery(recipe, filters.query) &&
      filters.dietary.every((tag) => recipe.dietary.includes(tag)) &&
      (!filters.country || recipe.country === filters.country) &&
      (!filters.community || recipe.community === filters.community) &&
      (!filters.maxMinutes || recipe.prepTimeMinutes <= filters.maxMinutes) &&
      (!filters.easyOnly || sourcingSummary(recipe.ingredients).easy),
  );
}

export const hasActiveFilters = (filters) =>
  Boolean(
    filters.query.trim() ||
      filters.dietary.length ||
      filters.country ||
      filters.community ||
      filters.maxMinutes ||
      filters.easyOnly,
  );

const sortedUnique = (values) =>
  [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));

/**
 * What the globe shows over each place: how many matching dishes were shared there and by whom.
 * Returns a Map of placeKey -> { name, place, location, count, people } (people newest first, no repeats).
 * A place's marker sits on its first (newest) recipe.
 */
export function placeActivity(recipes) {
  const activity = new Map();
  for (const recipe of recipes) {
    if (!recipe.place) continue;
    const key = placeKey(recipe.place);
    const entry = activity.get(key) ?? {
      name: placeLabel(recipe.place),
      place: recipe.place,
      location: recipe.location,
      count: 0,
      people: [],
    };
    entry.count += 1;
    if (!entry.people.includes(recipe.sharedBy)) entry.people.push(recipe.sharedBy);
    activity.set(key, entry);
  }
  return activity;
}

/** Countries with dishes tagged in them, most dishes first: [{ code, name, count }]. */
export function countryActivity(recipes) {
  const byCode = new Map();
  for (const recipe of recipes) {
    if (!recipe.place) continue;
    const entry = byCode.get(recipe.place.code) ?? { code: recipe.place.code, name: recipe.place.country, count: 0 };
    entry.count += 1;
    byCode.set(recipe.place.code, entry);
  }
  return [...byCode.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * The dish "Surprise me" lands on: first a random country among those with matching
 * dishes (so countries with many recipes don't always win), then a random dish there.
 * `random` is injectable for tests.
 */
export function pickSurprise(recipes, { random = Math.random, avoidId = null } = {}) {
  const pool = recipes.filter((recipe) => recipe.place && recipe.id !== avoidId);
  const candidates = pool.length ? pool : recipes.filter((recipe) => recipe.place);
  if (candidates.length === 0) return null;
  const countries = [...new Set(candidates.map((recipe) => recipe.place.code))];
  const code = countries[Math.floor(random() * countries.length)];
  const inCountry = candidates.filter((recipe) => recipe.place.code === code);
  return inCountry[Math.floor(random() * inCountry.length)];
}

/** Counts for the header, and the choices for the country and community filters. */

export function communityStats(recipes) {
  const countries = sortedUnique(recipes.map((recipe) => recipe.country));
  const communities = sortedUnique(recipes.map((recipe) => recipe.community));
  // People who shared under a name; the built-in starter recipes are not a person.
  const contributors = new Set(
    recipes
      .map((recipe) => recipe.sharedBy.trim().toLocaleLowerCase())
      .filter((name) => name && name !== STARTER_SET.toLocaleLowerCase()),
  );
  const places = new Set(recipes.map((recipe) => recipe.place && placeKey(recipe.place)).filter(Boolean));
  const regions = new Set(recipes.map((recipe) => recipe.place?.code).filter(Boolean));
  return {
    recipes: recipes.length,
    countries,
    communities,
    contributors: contributors.size,
    places: places.size,
    regions: regions.size,
  };
}
