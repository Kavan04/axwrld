// @vitest-environment node
import { describe, expect, it } from "vitest";
import { seedRecipes } from "../data/seedRecipes.js";
import { normalizeIngredients, sourcingSummary, toIngredient } from "../shared/ingredients.js";
import { STARTER_SET, normalizeDietary } from "../shared/recipeOptions.js";
import { validateRecipe } from "../shared/validateRecipe.js";
import { EMPTY_FILTERS, communityStats, filterRecipes, hasActiveFilters, matchesQuery } from "../src/filters.js";
import { formatPrepTime, splitSteps } from "../src/format.js";
import { sourcingSentence } from "../src/components/SourcingMeter.jsx";

const ing = (name, sourcing = "grocery") => ({ name, sourcing, note: "" });

describe("ingredients", () => {
  it("turns strings and objects into one shape", () => {
    expect(toIngredient("  basmati   rice ")).toEqual({ name: "basmati rice", sourcing: "grocery", note: "" });
    expect(toIngredient({ name: "okra", sourcing: "local" })).toEqual({ name: "okra", sourcing: "local", note: "" });
    expect(toIngredient({ name: "okra", sourcing: "" })).toEqual({ name: "okra", sourcing: "grocery", note: "" });
    expect(toIngredient(null)).toBeNull();
    expect(toIngredient(["a"])).toBeNull();
  });

  it("normalises a list case-insensitively, first one wins", () => {
    expect(normalizeIngredients(["Rice", { name: "RICE", sourcing: "local" }, "", "Salt"])).toEqual([
      ing("Rice"),
      ing("Salt"),
    ]);
  });

  it("summarises how easy a recipe is to shop for", () => {
    const easy = sourcingSummary([ing("a", "local"), ing("b")]);
    expect(easy).toEqual({ counts: { local: 1, grocery: 1, specialty: 0 }, total: 2, easy: true });
    expect(sourcingSentence(easy)).toBe("All 2 ingredients are local or at a grocery store.");

    const hard = sourcingSummary([ing("a"), ing("b", "specialty")]);
    expect(hard.easy).toBe(false);
    expect(sourcingSentence(hard)).toBe("1 of 2 is local or at a grocery store; 1 needs a specialty shop or online order.");
    expect(sourcingSentence(sourcingSummary([]))).toBe("No ingredients listed.");
    expect(sourcingSentence(sourcingSummary([ing("a")]))).toBe("The ingredient is local or at a grocery store.");
    expect(sourcingSentence(sourcingSummary([ing("a", "specialty")]))).toBe(
      "The ingredient needs a specialty shop or online order.",
    );
    expect(sourcingSentence(sourcingSummary([ing("a", "specialty"), ing("b", "specialty")]))).toBe(
      "All 2 ingredients need a specialty shop or online order.",
    );
    expect(sourcingSentence(sourcingSummary([ing("a"), ing("b", "specialty"), ing("c", "specialty")]))).toBe(
      "1 of 3 is local or at a grocery store; 2 need a specialty shop or online order.",
    );
  });
});

describe("dietary tags", () => {
  it("adds vegetarian and dairy-free to vegan, in a fixed order, once each", () => {
    expect(normalizeDietary(["nut-free", "vegan", "vegan"])).toEqual(["vegetarian", "vegan", "dairy-free", "nut-free"]);
    expect(normalizeDietary([])).toEqual([]);
  });
});

describe("starter recipes", () => {
  it("are all valid recipes with a story, credited to the starter set", () => {
    for (const recipe of seedRecipes) {
      const { errors } = validateRecipe(recipe);
      expect(errors, recipe.name).toBeUndefined();
      expect(recipe.story.length, recipe.name).toBeGreaterThan(40);
      expect(recipe.sharedBy).toBe(STARTER_SET);
    }
  });

  it("have unique names and cover many countries", () => {
    const names = seedRecipes.map((recipe) => recipe.name);
    expect(new Set(names).size).toBe(names.length);
    expect(new Set(seedRecipes.map((recipe) => recipe.country)).size).toBeGreaterThanOrEqual(15);
  });

  it("tag vegan dishes consistently (a vegan dish lists no dairy, eggs or meat by name)", () => {
    const animal = /\b(chicken|beef|pork|lamb|goat|fish|egg|eggs|(?<!coconut )milk|butter|cream|cheese|yogurt|ghee|paneer|feta|crayfish)\b/i;
    for (const recipe of seedRecipes.filter((r) => r.dietary.includes("vegan"))) {
      for (const item of recipe.ingredients) {
        expect(animal.test(item.name), `${recipe.name}: ${item.name}`).toBe(false);
      }
    }
  });
});

describe("starter recipe dietary tags match their ingredients", () => {
  const meat =
    "chicken|beef|pork|lamb|goat|fish|crayfish|shrimp|prawns?|bacon|ham|lard|sausage|anchov(y|ies)|gelatin|sirloin|brisket|bones|bonito";
  const dairy = "(?<!coconut )milk|butter|cream|crema|cheese|queso|yogurt|ghee|paneer|feta|twaróg";
  const checks = {
    vegetarian: new RegExp(`\\b(${meat})\\b`, "i"),
    vegan: new RegExp(`\\b(${meat}|${dairy}|eggs?|honey)\\b`, "i"),
    "nut-free": /\b(peanuts?|almonds?|cashews?|walnuts?|pistachios?|hazelnuts?|pecans?)\b/i,
    "dairy-free": /\b((?<!coconut )milk|butter|cream|crema|cheese|queso|yogurt|ghee|paneer|feta|twaróg)\b/i,
    "gluten-free":
      /\b((?<!rice |yam )flour|(?<!rice )noodles|wheat|barley|rye|couscous|semolina|malt|bulgur|soy sauce|phyllo|pasta|ditalini|bread|doubanjiang)\b/i,
  };
  for (const [tag, pattern] of Object.entries(checks)) {
    it(`${tag} dishes list nothing that rules it out`, () => {
      for (const recipe of seedRecipes.filter((r) => r.dietary.includes(tag))) {
        for (const item of recipe.ingredients) {
          expect(pattern.test(item.name), `${recipe.name}: ${item.name}`).toBe(false);
        }
      }
    });
  }

  it("no vegetarian dish names a cheese that is always made with animal rennet", () => {
    for (const recipe of seedRecipes.filter((r) => r.dietary.includes("vegetarian"))) {
      for (const item of recipe.ingredients) expect(item.name, recipe.name).not.toMatch(/parmesan|parmigiano|pecorino/i);
    }
  });
});

describe("filters", () => {
  const recipes = [
    { name: "Jollof", country: "Nigeria", community: "ASA", prepTimeMinutes: 60, dietary: ["dairy-free"], sharedBy: "Tolu", ingredients: [ing("rice"), ing("scotch bonnet", "specialty")] },
    { name: "Crème brûlée", country: "France", community: "", prepTimeMinutes: 240, dietary: ["vegetarian"], sharedBy: STARTER_SET, ingredients: [ing("cream")] },
    { name: "Dal", country: "Nepal", community: "", prepTimeMinutes: 30, dietary: ["vegetarian", "vegan"], sharedBy: " tolu ", ingredients: [ing("lentils", "local")] },
  ];

  it("matches every search word against name, country, community and ingredients, ignoring accents", () => {
    expect(matchesQuery(recipes[1], "creme")).toBe(true);
    expect(matchesQuery(recipes[0], "nigeria bonnet")).toBe(true);
    expect(matchesQuery(recipes[0], "asa")).toBe(true);
    expect(matchesQuery(recipes[0], "nigeria lentils")).toBe(false);
    expect(matchesQuery(recipes[0], "   ")).toBe(true);
  });

  it("combines filters", () => {
    const names = (filters) => filterRecipes(recipes, { ...EMPTY_FILTERS, ...filters }).map((r) => r.name);
    expect(names({})).toEqual(["Jollof", "Crème brûlée", "Dal"]);
    expect(names({ dietary: ["vegetarian"] })).toEqual(["Crème brûlée", "Dal"]);
    expect(names({ dietary: ["vegetarian", "vegan"] })).toEqual(["Dal"]);
    expect(names({ maxMinutes: 60 })).toEqual(["Jollof", "Dal"]);
    expect(names({ easyOnly: true })).toEqual(["Crème brûlée", "Dal"]);
    expect(names({ country: "Nepal" })).toEqual(["Dal"]);
    expect(names({ community: "ASA" })).toEqual(["Jollof"]);
  });

  it("knows when any filter is on", () => {
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, query: "  " })).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, easyOnly: true })).toBe(true);
  });

  it("counts people, not the starter set, as contributors", () => {
    expect(communityStats(recipes)).toEqual({
      recipes: 3,
      countries: ["France", "Nepal", "Nigeria"],
      communities: ["ASA"],
      contributors: 1,
      places: 0,
    });
  });
});

describe("formatting", () => {
  it("formats times", () => {
    expect(formatPrepTime(45)).toBe("45 min");
    expect(formatPrepTime(60)).toBe("1 h");
    expect(formatPrepTime(75)).toBe("1 h 15 min");
    expect(formatPrepTime(1440)).toBe("1 day");
    expect(formatPrepTime(10080)).toBe("7 days");
    expect(formatPrepTime(1500)).toBe("25 h");
  });

  it("splits steps on lines, dropping blanks", () => {
    expect(splitSteps("One.\r\n\n  Two.  \nThree.")).toEqual(["One.", "Two.", "Three."]);
  });
});
