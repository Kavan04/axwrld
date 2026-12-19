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

/** True when a search query matches the recipe's name, country, community or any ingredient. */
export function matchesQuery(recipe, query) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = fold(
    [recipe.name, recipe.country, recipe.community, ...recipe.ingredients.map((item) => item.name)].join(" "),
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
export function communityStats(recipes) {
  const countries = sortedUnique(recipes.map((recipe) => recipe.country));
  const communities = sortedUnique(recipes.map((recipe) => recipe.community));
  // People who shared under a name; the built-in starter recipes are not a person.
  const contributors = new Set(
    recipes
      .map((recipe) => recipe.sharedBy.trim().toLocaleLowerCase())
      .filter((name) => name && name !== STARTER_SET.toLocaleLowerCase()),
  );
  return { recipes: recipes.length, countries, communities, contributors: contributors.size };
}
