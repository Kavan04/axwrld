// Ingredients are the training input for the phase-2 recipe model, so the
// browser and the API normalise them with these functions.
import { DEFAULT_SOURCING, SOURCING_VALUES } from "./recipeOptions.js";

export const MAX_INGREDIENTS = 50;
export const MAX_INGREDIENT_LENGTH = 60;
export const MAX_NOTE_LENGTH = 120;

/** Trim and collapse inner whitespace; returns "" for anything that is not a string. */
export function cleanIngredient(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

/**
 * Turn one ingredient into { name, sourcing, note }. A plain string is accepted
 * (older clients sent only names) and is treated as a grocery-store item.
 * Returns null when the value is neither a string nor an object.
 */
export function toIngredient(value) {
  if (typeof value === "string") {
    return { name: cleanIngredient(value), sourcing: DEFAULT_SOURCING, note: "" };
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  return {
    name: cleanIngredient(value.name),
    sourcing: value.sourcing === undefined || value.sourcing === "" ? DEFAULT_SOURCING : value.sourcing,
    note: cleanIngredient(value.note),
  };
}

/**
 * Clean a list of ingredients: drop the ones without a name, and remove
 * case-insensitive duplicate names (the first one wins).
 * Values that are not strings or objects are dropped too; validateRecipe reports them.
 */
export function normalizeIngredients(values) {
  const seen = new Set();
  const result = [];
  for (const value of values) {
    const ingredient = toIngredient(value);
    if (!ingredient || !ingredient.name) continue;
    const key = ingredient.name.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(ingredient);
  }
  return result;
}

export const isValidSourcing = (value) => SOURCING_VALUES.includes(value);

/**
 * How easy a recipe is to shop for: counts per sourcing level, and whether
 * every ingredient can be found locally or at a regular grocery store.
 */
export function sourcingSummary(ingredients) {
  const counts = { local: 0, grocery: 0, specialty: 0 };
  for (const ingredient of ingredients) {
    if (counts[ingredient.sourcing] !== undefined) counts[ingredient.sourcing] += 1;
  }
  return { counts, total: ingredients.length, easy: counts.specialty === 0 };
}
