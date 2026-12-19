// The sharedBy name on the starter recipes in data/seedRecipes.js. It is not counted as a contributor.
export const STARTER_SET = "axwrld starter set";

// Fixed vocabularies shared by the API, the database schema, the form and the filters.
// The phase-2 AI Chef reads the same values when it suggests substitutions.

/** Where a cook can get an ingredient, from easiest to hardest to find. */
export const SOURCING = [
  {
    value: "local",
    label: "Local",
    description: "Farmers market, campus garden, or easy to grow",
  },
  {
    value: "grocery",
    label: "Grocery store",
    description: "Any regular supermarket",
  },
  {
    value: "specialty",
    label: "Specialty or online",
    description: "International market, or order it online",
  },
];

export const SOURCING_VALUES = SOURCING.map((option) => option.value);
export const DEFAULT_SOURCING = "grocery";

export const sourcingLabel = (value) =>
  SOURCING.find((option) => option.value === value)?.label ?? value;

export const DIETARY = [
  { value: "vegetarian", label: "Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "gluten-free", label: "Gluten-free" },
  { value: "dairy-free", label: "Dairy-free" },
  { value: "nut-free", label: "Nut-free" },
  { value: "halal", label: "Halal" },
  { value: "kosher", label: "Kosher" },
];

export const DIETARY_VALUES = DIETARY.map((option) => option.value);

export const dietaryLabel = (value) =>
  DIETARY.find((option) => option.value === value)?.label ?? value;

/**
 * Keep known dietary tags in a stable order, without duplicates.
 * A vegan dish is also vegetarian and dairy-free, so those are added for it;
 * that way the "Vegetarian" filter finds vegan dishes too.
 */
export function normalizeDietary(values) {
  const chosen = new Set(values);
  if (chosen.has("vegan")) {
    chosen.add("vegetarian");
    chosen.add("dairy-free");
  }
  return DIETARY_VALUES.filter((value) => chosen.has(value));
}
