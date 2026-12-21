import { Recipe } from "../models/recipeModel.js";
import { seedRecipes } from "../data/seedRecipes.js";
import { validateRecipe } from "../shared/validateRecipe.js";
import { placeFor, publicLocation } from "../shared/geo.js";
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

/**
 * Move every stored pin to city level (see publicLocation), so recipes saved before pins were
 * coarsened no longer carry the exact spot someone tapped. Safe to run on every start: a pin
 * already at city level stays where it is. Returns the number of recipes moved.
 */
export async function protectLocations() {
  const world = loadWorld();
  let moved = 0;
  const cursor = Recipe.collection.find(
    { "location.lat": { $type: "number" }, "location.lng": { $type: "number" } },
    { projection: { location: 1, place: 1 } },
  );
  for await (const doc of cursor) {
    const place = doc.place?.code ? doc.place : placeFor(world, doc.location);
    const safe = publicLocation(world, doc.location, place);
    if (safe.lat !== doc.location.lat || safe.lng !== doc.location.lng) {
      await Recipe.collection.updateOne({ _id: doc._id }, { $set: { location: safe } });
      moved += 1;
    }
  }
  return moved;
}
