// Adds the starter recipes in data/seedRecipes.js that are not in the database yet.
// Usage: MONGODB_URL=... npm run seed
import mongoose from "mongoose";
import { mongoDBURL } from "../config.js";
import { protectLocations, seedMissing } from "../lib/seed.js";

try {
  await mongoose.connect(mongoDBURL);
  const added = await seedMissing();
  console.log(added === 0 ? "Starter recipes are already in the database." : `Added ${added} starter recipes.`);
  const moved = await protectLocations();
  if (moved) console.log(`Moved ${moved} pins to city level.`);
} catch (error) {
  console.error("Seeding failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
