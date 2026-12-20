import express from "express";
import mongoose from "mongoose";
import { campusPlaces } from "../lib/campusPlaces.js";
import { Recipe, toPublicRecipe } from "../models/recipeModel.js";
import { MAP_LIMIT } from "../shared/limits.js";
import { validateRecipe } from "../shared/validateRecipe.js";

const router = express.Router();

const invalidFieldsResponse = (fields) => ({
  error: `Invalid fields: ${Object.keys(fields).join(", ")}.`,
  fields,
});

// Whether a recipe has a photo, without sending the photo itself.
const HAS_PHOTO = { $gt: [{ $strLenCP: { $ifNull: ["$photo", ""] } }, 0] };

async function findPublic(match, { limit } = {}) {
  const pipeline = [
    { $match: match },
    { $sort: { createdAt: -1 } },
    ...(limit ? [{ $limit: limit }] : []),
    { $addFields: { hasPhoto: HAS_PHOTO } },
    { $project: { photo: 0 } },
  ];
  return (await Recipe.aggregate(pipeline)).map(toPublicRecipe);
}

// Express 5 forwards rejected promises from these handlers to the app's error handler.
router.get("/", async (req, res) => {
  const campus = typeof req.query.campus === "string" ? req.query.campus : null;
  res.json(await findPublic(campus ? { campus } : {}, { limit: MAP_LIMIT }));
});

// A single recipe, so a shared link still opens one that is past the newest-MAP_LIMIT cap.
router.get("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Recipe not found." });
  const [recipe] = await findPublic({ _id: new mongoose.Types.ObjectId(req.params.id) });
  if (!recipe) return res.status(404).json({ error: "Recipe not found." });
  return res.json(recipe);
});

router.get("/:id/photo", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Photo not found." });
  const recipe = await Recipe.findById(req.params.id).select("+photo").lean();
  const match = /^data:(image\/[a-z]+);base64,(.*)$/.exec(recipe?.photo ?? "");
  if (!match) return res.status(404).json({ error: "Photo not found." });
  res.set("Cache-Control", "public, max-age=31536000, immutable");
  return res.type(match[1]).send(Buffer.from(match[2], "base64"));
});

router.post("/", async (req, res) => {
  const places = typeof req.body?.campus === "string" ? campusPlaces(req.body.campus) : null;
  const { value, errors } = validateRecipe(req.body, { places: places ?? [] });
  if (errors) return res.status(400).json(invalidFieldsResponse(errors));

  const { placeId: _placeId, ...doc } = value;
  try {
    const recipe = await Recipe.create(doc);
    const saved = recipe.toObject();
    return res.status(201).json(toPublicRecipe({ ...saved, hasPhoto: Boolean(doc.photo) }));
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
