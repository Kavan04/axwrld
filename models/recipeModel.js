import mongoose from "mongoose";
import { MAX_INGREDIENTS, MAX_INGREDIENT_LENGTH, MAX_NOTE_LENGTH, toIngredient } from "../shared/ingredients.js";
import {
  COMMUNITY_MAX,
  COUNTRY_MAX,
  NAME_MAX,
  PREP_MAX,
  PREP_MIN,
  SERVINGS_MAX,
  SERVINGS_MIN,
  SHARED_BY_MAX,
  STEPS_MAX,
  STORY_MAX,
} from "../shared/limits.js";
import { DIETARY_VALUES, SOURCING_VALUES } from "../shared/recipeOptions.js";

const locationSchema = new mongoose.Schema(
  {
    lat: { type: Number, required: true, min: -90, max: 90 },
    lng: { type: Number, required: true, min: -180, max: 180 },
  },
  { _id: false },
);

const ingredientSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: MAX_INGREDIENT_LENGTH },
    sourcing: { type: String, required: true, enum: SOURCING_VALUES },
    note: { type: String, trim: true, maxlength: MAX_NOTE_LENGTH, default: "" },
  },
  { _id: false },
);

const placeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    code: { type: String, default: "" },
    kind: { type: String, default: "academic" },
  },
  { _id: false },
);

const recipeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: NAME_MAX },
    country: { type: String, required: true, trim: true, maxlength: COUNTRY_MAX },
    prepTimeMinutes: { type: Number, required: true, min: PREP_MIN, max: PREP_MAX },
    servings: { type: Number, min: SERVINGS_MIN, max: SERVINGS_MAX, default: null },
    ingredients: {
      type: [ingredientSchema],
      validate: {
        validator: (items) => items.length > 0 && items.length <= MAX_INGREDIENTS,
        message: `A recipe needs between 1 and ${MAX_INGREDIENTS} ingredients.`,
      },
    },
    steps: { type: String, required: true, trim: true, maxlength: STEPS_MAX },
    story: { type: String, trim: true, maxlength: STORY_MAX, default: "" },
    dietary: { type: [{ type: String, enum: DIETARY_VALUES }], default: [] },
    sharedBy: { type: String, trim: true, maxlength: SHARED_BY_MAX, default: "" },
    community: { type: String, trim: true, maxlength: COMMUNITY_MAX, default: "" },
    location: { type: locationSchema, required: true },
    campus: { type: String, index: true },
    place: { type: placeSchema },
    // A resized photo as a data URL. Left out of list responses; served by GET /recipes/:id/photo.
    photo: { type: String, default: "", select: false },
  },
  { timestamps: true },
);

export const Recipe = mongoose.models.Recipe || mongoose.model("Recipe", recipeSchema);

/**
 * The public JSON shape of a stored recipe (a plain object from .lean() or .toObject()).
 * Recipes saved before ingredient sourcing existed stored ingredients as plain
 * strings; they are returned as grocery-store items so the client sees one shape.
 */
export function toPublicRecipe(doc) {
  const { _id, __v, photo, ...rest } = doc;
  return {
    ...rest,
    hasPhoto: Boolean(photo) || Boolean(rest.hasPhoto),
    campus: rest.campus ?? null,
    place: rest.place ?? null,
    id: String(_id),
    servings: rest.servings ?? null,
    story: rest.story ?? "",
    dietary: rest.dietary ?? [],
    sharedBy: rest.sharedBy ?? "",
    community: rest.community ?? "",
    ingredients: (rest.ingredients ?? []).map(toIngredient).filter((item) => item && item.name),
  };
}
