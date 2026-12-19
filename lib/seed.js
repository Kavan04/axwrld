import { Recipe } from "../models/recipeModel.js";
import { seedRecipes } from "../data/seedRecipes.js";
import { validateRecipe } from "../shared/validateRecipe.js";

/**
 * Add each starter recipe that is not in the database yet (matched by name and country),
 * so running it twice never duplicates anything and never touches recipes people added.
 * Returns the number of recipes added.
 */
export async function seedMissing(recipes = seedRecipes) {
  let added = 0;
  for (const raw of recipes) {
    const { value, errors } = validateRecipe(raw);
    if (errors) {
      throw new Error(`Starter recipe "${raw.name}" is invalid: ${JSON.stringify(errors)}`);
    }
    // Timestamps are set by hand inside $setOnInsert: Mongoose's own would also
    // $set updatedAt on every run, changing recipes that are already there.
    const now = new Date();
    const result = await Recipe.updateOne(
      { name: value.name, country: value.country },
      { $setOnInsert: { ...value, createdAt: now, updatedAt: now } },
      { upsert: true, runValidators: true, timestamps: false },
    );
    added += result.upsertedCount;
  }
  return added;
}
