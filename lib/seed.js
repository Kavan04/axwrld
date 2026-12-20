import { Recipe } from "../models/recipeModel.js";
import { seedRecipes } from "../data/seedRecipes.js";
import { validateRecipe } from "../shared/validateRecipe.js";
import { loadWorld } from "./world.js";

/**
 * Add each starter recipe that is not in the database yet (matched by name and country),
 * so running it twice never duplicates anything and never touches recipes people added.
 * Starter recipes saved by earlier versions (without a world place, or moved onto a campus)
 * get their own location and place back.
 * Returns the number of recipes added.
 */
export async function seedMissing(recipes = seedRecipes) {
  let added = 0;
  for (const raw of recipes) {
    const { value: checked, errors } = validateRecipe(raw, { world: loadWorld() });
    if (errors) {
      throw new Error(`Starter recipe "${raw.name}" is invalid: ${JSON.stringify(errors)}`);
    }
    const { placeName: _placeName, ...value } = checked;
    // Timestamps are set by hand inside $setOnInsert: Mongoose's own would also
    // $set updatedAt on every run, changing recipes that are already there.
    const now = new Date();
    const result = await Recipe.updateOne(
      { name: value.name, country: value.country },
      { $setOnInsert: { ...value, createdAt: now, updatedAt: now } },
      { upsert: true, runValidators: true, timestamps: false },
    );
    added += result.upsertedCount;
    // Earlier versions stored starter recipes without a world place (or on a campus building).
    // Only the starter set's own copies are touched, never a student's recipe.
    if (!result.upsertedCount) {
      // The raw collection: Mongoose would quietly drop the $unset of a field no longer in the schema.
      await Recipe.collection.updateOne(
        { name: value.name, country: value.country, sharedBy: value.sharedBy, "place.country": { $exists: false } },
        { $set: { place: value.place, location: value.location }, $unset: { campus: "" } },
      );
    }
  }
  return added;
}
