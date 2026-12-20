import { sourcingSummary } from "../shared/ingredients.js";
import { STARTER_SET } from "../shared/recipeOptions.js";

export const EMPTY_FILTERS = {
  query: "",
  dietary: [],
  country: "",
  community: "",
  maxMinutes: 0,
  easyOnly: false,
};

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
      recipe.place?.name,
      recipe.place?.code,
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

/** Counts for the header, and the choices for the country and community filters. */
/**
 * What the map shows over each building: how many matching dishes were shared there and by whom.
 * Returns a Map of placeId -> { name, location, count, people } (people newest first, no repeats).
 */
export function placeActivity(recipes) {
  const activity = new Map();
  for (const recipe of recipes) {
    if (!recipe.place) continue;
    const entry = activity.get(recipe.place.id) ?? {
      name: recipe.place.name,
      location: recipe.location,
      count: 0,
      people: [],
    };
    entry.count += 1;
    if (!entry.people.includes(recipe.sharedBy)) entry.people.push(recipe.sharedBy);
    activity.set(recipe.place.id, entry);
  }
  return activity;
}

export function communityStats(recipes) {
  const countries = sortedUnique(recipes.map((recipe) => recipe.country));
  const communities = sortedUnique(recipes.map((recipe) => recipe.community));
  // People who shared under a name; the built-in starter recipes are not a person.
  const contributors = new Set(
    recipes
      .map((recipe) => recipe.sharedBy.trim().toLocaleLowerCase())
      .filter((name) => name && name !== STARTER_SET.toLocaleLowerCase()),
  );
  const places = new Set(recipes.map((recipe) => recipe.place?.id).filter(Boolean));
  return { recipes: recipes.length, countries, communities, contributors: contributors.size, places: places.size };
}
