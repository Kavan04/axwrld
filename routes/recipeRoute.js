import express from "express";
import mongoose from "mongoose";
import { Recipe, toPublicRecipe } from "../models/recipeModel.js";
import { MAP_LIMIT } from "../shared/limits.js";
import { validateRecipe } from "../shared/validateRecipe.js";

const router = express.Router();

const invalidFieldsResponse = (fields) => ({
  error: `Invalid fields: ${Object.keys(fields).join(", ")}.`,
  fields,
});

// Express 5 forwards rejected promises from these handlers to the app's error handler.
router.get("/", async (_req, res) => {
  const recipes = await Recipe.find().sort({ createdAt: -1 }).limit(MAP_LIMIT).lean();
  res.json(recipes.map(toPublicRecipe));
});

// A single recipe, so a shared link still opens one that is past the map's newest-MAP_LIMIT cap.
router.get("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: "Recipe not found." });
  }
  const recipe = await Recipe.findById(req.params.id).lean();
  if (!recipe) return res.status(404).json({ error: "Recipe not found." });
  return res.json(toPublicRecipe(recipe));
});

router.post("/", async (req, res) => {
  const { value, errors } = validateRecipe(req.body);
  if (errors) return res.status(400).json(invalidFieldsResponse(errors));

  try {
    const recipe = await Recipe.create(value);
    return res.status(201).json(toPublicRecipe(recipe.toObject()));
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      const fields = Object.fromEntries(
        Object.entries(error.errors).map(([path, err]) => [path.split(".")[0], err.message]),
      );
      return res.status(400).json(invalidFieldsResponse(fields));
    }
    throw error;
  }
});

export default router;
