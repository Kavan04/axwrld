import { Recipe } from "../models/recipeModel.js";
import { seedRecipes } from "../data/seedRecipes.js";
import { validateRecipe } from "../shared/validateRecipe.js";
import { campusPlaces } from "./campusPlaces.js";

/**
 * Add each starter recipe that is not in the database yet (matched by name and country),
 * so running it twice never duplicates anything and never touches recipes people added.
 * Starter recipes left over from before campuses are given their campus place.
 * Returns the number of recipes added.
 */
export async function seedMissing(recipes = seedRecipes) {
  let added = 0;
  for (const raw of recipes) {
    const { value: checked, errors } = validateRecipe(raw, { places: campusPlaces(raw.campus) ?? [] });
    if (errors) {
      throw new Error(`Starter recipe "${raw.name}" is invalid: ${JSON.stringify(errors)}`);
    }
    const { placeId: _placeId, ...value } = checked;
    // Timestamps are set by hand inside $setOnInsert: Mongoose's own would also
    // $set updatedAt on every run, changing recipes that are already there.
    const now = new Date();
    const result = await Recipe.updateOne(
      { name: value.name, country: value.country },
      { $setOnInsert: { ...value, createdAt: now, updatedAt: now } },
      { upsert: true, runValidators: true, timestamps: false },
    );
    added += result.upsertedCount;
    // Starter recipes saved before campuses existed have no campus: move them onto theirs.
    // Only the starter set's own copies (never a student's recipe) are touched.
    if (!result.upsertedCount) {
      await Recipe.updateOne(
        { name: value.name, country: value.country, sharedBy: value.sharedBy, campus: { $exists: false } },
        { $set: { campus: value.campus, place: value.place, location: value.location } },
        { timestamps: false },
      );
    }
  }
  return added;
}
