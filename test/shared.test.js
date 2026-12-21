// @vitest-environment node
import { describe, expect, it } from "vitest";
import { seedRecipes } from "../data/seedRecipes.js";
import { normalizeIngredients, sourcingSummary, toIngredient } from "../shared/ingredients.js";
import { DIETARY, STARTER_SET, normalizeDietary } from "../shared/recipeOptions.js";
import { validateRecipe } from "../shared/validateRecipe.js";
import { countryAt, distanceKm, nearestCity, placeFor, placeKey, placeLabel, publicLocation } from "../shared/geo.js";
import { loadWorld } from "../lib/world.js";
import {
  EMPTY_FILTERS,
  communityStats,
  countryActivity,
  filterRecipes,
  hasActiveFilters,
  matchesQuery,
  pickSurprise,
  placeActivity,
  sortRecipes,
} from "../src/filters.js";
import { formatPrepTime, splitSteps } from "../src/format.js";
import { during, smoother, spinEase } from "../src/world/motion.js";
import { FILTER_FOODS, FOODS, foodFor } from "../src/palette.js";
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
      regions: 0,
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

describe("geography", () => {
  const world = loadWorld();

  it("measures great-circle distance", () => {
    expect(distanceKm({ lat: 51.5, lng: -0.13 }, { lat: 48.86, lng: 2.35 })).toBeGreaterThan(330);
    expect(distanceKm({ lat: 51.5, lng: -0.13 }, { lat: 48.86, lng: 2.35 })).toBeLessThan(350);
  });

  it.each([
    [{ lat: 6.52, lng: 3.38 }, "Lagos, Nigeria"],
    [{ lat: 35.68, lng: 139.69 }, "Tokyo, Japan"],
    [{ lat: 38.5, lng: -98.8 }, "United States"],
    [{ lat: 1.29, lng: 103.85 }, "Singapore, Singapore"],
    [{ lat: 64.5, lng: -150 }, "United States"],
  ])("names %j as %s", (location, label) => {
    expect(placeLabel(placeFor(world, location))).toBe(label);
  });

  it("shows a pin at its city, never the exact spot", () => {
    expect(publicLocation(world, { lat: 6.53, lng: 3.37 })).toEqual({ lat: 6.4452, lng: 3.3896 });
    expect(publicLocation(world, { lat: 38.51, lng: -98.81 })).toEqual({ lat: 38.5, lng: -98.75 });
    // Only a city in the pin's own country: a pin in Windsor, Canada is not moved to Detroit.
    expect(publicLocation(world, { lat: 42.3, lng: -83.02 }, { city: "", country: "Canada", code: "CAN" })).toEqual({ lat: 42.25, lng: -83 });
    // Already at city level, it stays put.
    expect(publicLocation(world, { lat: 6.4452, lng: 3.3896 })).toEqual({ lat: 6.4452, lng: 3.3896 });
  });

  it("finds no place out at sea", () => {
    expect(placeFor(world, { lat: -30, lng: -140 })).toBeNull();
  });

  it("finds the country under a point, including holes and multipolygons", () => {
    expect(countryAt(world.countries, { lat: 46.8, lng: 8.2 }).properties.name).toBe("Switzerland");
    expect(countryAt(world.countries, { lat: -29.5, lng: 28.2 }).properties.name).toBe("Lesotho");
    expect(countryAt(world.countries, { lat: -29, lng: 25 }).properties.name).toBe("South Africa");
    expect(countryAt(world.countries, { lat: 21.3, lng: -157.8 }).properties.name).toBe("United States");
    expect(countryAt(world.countries, { lat: -30, lng: -140 })).toBeNull();
  });

  it("finds the nearest city within a radius", () => {
    expect(nearestCity(world.cities, { lat: 48.9, lng: 2.4 }).name).toBe("Paris");
    expect(nearestCity(world.cities, { lat: -30, lng: -140 }, 100)).toBeNull();
  });

  it("groups places by country and city", () => {
    expect(placeKey({ city: "Lagos", country: "Nigeria", code: "NGA" })).toBe("NGA:Lagos");
    expect(placeKey({ city: "", country: "Nepal", code: "NPL" })).toBe("NPL:");
    expect(placeLabel(null)).toBe("");
  });

  it("validates every starter recipe's location against the map, in its own country", () => {
    for (const raw of seedRecipes) {
      const { value, errors } = validateRecipe(raw, { world });
      expect(errors).toBeUndefined();
      expect(value.place.country).toBe(raw.country);
    }
  });
});

describe("sorting and surprises", () => {
  const at = (code, city = "") => ({ city, country: code, code });
  const list = [
    { id: "a", name: "Bun cha", prepTimeMinutes: 40, ingredients: [{ name: "x", sourcing: "specialty" }], place: at("VNM", "Hanoi") },
    { id: "b", name: "Arepa", prepTimeMinutes: 30, ingredients: [{ name: "x", sourcing: "grocery" }], place: at("VEN") },
    { id: "c", name: "Chapati", prepTimeMinutes: 30, ingredients: [{ name: "x", sourcing: "local" }, { name: "y", sourcing: "specialty" }], place: at("KEN") },
    { id: "d", name: "Dosa", prepTimeMinutes: 90, ingredients: [{ name: "x", sourcing: "local" }], place: at("IND") },
    { id: "e", name: "Idli", prepTimeMinutes: 20, ingredients: [{ name: "x", sourcing: "grocery" }], place: at("IND") },
    { id: "f", name: "No place", prepTimeMinutes: 5, ingredients: [{ name: "x", sourcing: "grocery" }], place: null },
  ];
  const ids = (recipes) => recipes.map((recipe) => recipe.id).join("");

  it("sorts by newest (server order), quickest, easiest to source and name", () => {
    expect(ids(sortRecipes(list, "newest"))).toBe("abcdef");
    expect(ids(sortRecipes(list, "quickest"))).toBe("febcad");
    expect(ids(sortRecipes(list, "easiest"))).toBe("febdca");
    expect(ids(sortRecipes(list, "name"))).toBe("bacdef");
    expect(ids(list)).toBe("abcdef");
  });

  it("picks a random country first, then a random dish in it", () => {
    // Four countries with places; IND has two dishes but no more chance than the others.
    expect(pickSurprise(list, { random: () => 0 }).id).toBe("a");
    expect(pickSurprise(list, { random: () => 0.99 }).id).toBe("e");
    const seq = [0.8, 0];
    expect(pickSurprise(list, { random: () => seq.shift() }).id).toBe("d");
  });

  it("avoids landing on the same dish twice in a row, unless it is the only one", () => {
    expect(pickSurprise(list, { random: () => 0, avoidId: "a" }).id).toBe("b");
    expect(pickSurprise([list[0]], { random: () => 0, avoidId: "a" }).id).toBe("a");
    expect(pickSurprise([list[5]])).toBeNull();
    expect(pickSurprise([])).toBeNull();
  });

  it("counts dishes per country and per place", () => {
    expect(countryActivity(list).map((c) => `${c.code}${c.count}`)).toEqual(["IND2", "KEN1", "VEN1", "VNM1"]);
    const activity = placeActivity(list);
    expect([...activity.keys()]).toEqual(["VNM:Hanoi", "VEN:", "KEN:", "IND:"]);
    expect(activity.get("IND:").count).toBe(2);
  });
});

describe("globe motion", () => {
  const speedAt = (ease, t, h = 1e-3) => (ease(Math.min(1, t + h)) - ease(Math.max(0, t - h))) / (2 * h);

  it("spins from rest to rest, always forward, without a sudden start", () => {
    expect(spinEase(0)).toBe(0);
    expect(spinEase(1)).toBeCloseTo(1, 10);
    let last = 0;
    for (let i = 1; i <= 200; i += 1) {
      const value = spinEase(i / 200);
      expect(value).toBeGreaterThanOrEqual(last);
      last = value;
    }
    expect(speedAt(spinEase, 0.001)).toBeLessThan(0.05);
    expect(speedAt(spinEase, 0.999)).toBeLessThan(0.05);
    // Most of the turn happens early, then it glides.
    expect(spinEase(0.5)).toBeGreaterThan(0.75);
  });

  it("eases each part of a move in and out within its own window", () => {
    expect(during(0.1, 0.2, 0.6)).toBe(0);
    expect(during(0.4, 0.2, 0.6)).toBeCloseTo(0.5, 10);
    expect(during(0.9, 0.2, 0.6)).toBe(1);
    expect(speedAt((t) => during(t, 0.2, 0.6), 0.2)).toBeCloseTo(0, 2);
    expect(smoother(0.5)).toBeCloseTo(0.5, 10);
  });
});

describe("the kitchen palette", () => {
  // WCAG relative luminance contrast against white.
  const contrastWithWhite = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
  };

  it("keeps white text readable on every filter colour, and dark text on every wash", () => {
    for (const food of Object.values(FOODS)) {
      expect(contrastWithWhite(food.ink)).toBeGreaterThanOrEqual(4.5);
      expect(contrastWithWhite(food.text) / contrastWithWhite(food.wash)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("gives every dietary filter a colour and every name the same colour each time", () => {
    for (const { value } of DIETARY) expect(FOODS[FILTER_FOODS[value]]).toBeDefined();
    expect(foodFor("Nigeria")).toBe(foodFor("Nigeria"));
  });
});
