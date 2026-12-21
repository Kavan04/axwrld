// Shared by the API and the add-recipe form so both apply the same rules and messages.
import {
  MAX_INGREDIENTS,
  MAX_INGREDIENT_LENGTH,
  MAX_NOTE_LENGTH,
  isValidSourcing,
  normalizeIngredients,
  toIngredient,
} from "./ingredients.js";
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
  PHOTO_MAX_BYTES,
  PLACE_NAME_MAX,
} from "./limits.js";
import { placeFor, publicLocation } from "./geo.js";
import { DIETARY_VALUES, normalizeDietary } from "./recipeOptions.js";

const isPlainObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const isBlank = (value) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");

function requiredText(body, field, label, maxLength, errors) {
  const value = typeof body[field] === "string" ? body[field].trim() : "";
  if (!value) errors[field] = `${label} is required.`;
  else if (value.length > maxLength) errors[field] = `${label} must be ${maxLength} characters or fewer.`;
  return value;
}

function optionalText(body, field, label, maxLength, errors) {
  const raw = body[field];
  if (raw === undefined || raw === null) return "";
  if (typeof raw !== "string") {
    errors[field] = `${label} must be text.`;
    return "";
  }
  const value = raw.trim();
  if (value.length > maxLength) errors[field] = `${label} must be ${maxLength} characters or fewer.`;
  return value;
}

/** A whole number from a number or a numeric string; NaN for anything else. */
function wholeNumber(raw) {
  if (typeof raw === "number") return raw;
  if (typeof raw === "string" && raw.trim() !== "") return Number(raw);
  return NaN;
}

function coordinate(value, min, max) {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : null;
}

const PHOTO_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** Bytes a base64 data URL decodes to. */
export function photoBytes(dataUrl) {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  return Math.floor((base64.length * 3) / 4) - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);
}

function validateIngredients(raw, errors) {
  if (!Array.isArray(raw)) {
    errors.ingredients = "Ingredients must be a list.";
    return [];
  }
  if (raw.some((item) => toIngredient(item) === null)) {
    errors.ingredients = "Each ingredient must be a name or an object with a name.";
    return [];
  }
  if (raw.some((item) => isPlainObject(item) && item.name !== undefined && typeof item.name !== "string")) {
    errors.ingredients = "Each ingredient name must be text.";
    return [];
  }
  const ingredients = normalizeIngredients(raw);
  if (ingredients.length === 0) {
    errors.ingredients = "Add at least one ingredient.";
  } else if (ingredients.length > MAX_INGREDIENTS) {
    errors.ingredients = `Add no more than ${MAX_INGREDIENTS} ingredients.`;
  } else if (ingredients.some((item) => item.name.length > MAX_INGREDIENT_LENGTH)) {
    errors.ingredients = `Each ingredient must be ${MAX_INGREDIENT_LENGTH} characters or fewer.`;
  } else if (ingredients.some((item) => !isValidSourcing(item.sourcing))) {
    errors.ingredients = "Each ingredient's source must be local, grocery or specialty.";
  } else if (ingredients.some((item) => item.note.length > MAX_NOTE_LENGTH)) {
    errors.ingredients = `Keep each "where to find it" note to ${MAX_NOTE_LENGTH} characters or fewer.`;
  }
  return ingredients;
}

/**
 * Validate a recipe as sent to POST /recipes.
 * `world` ({ countries, cities }) names the place the location is in and moves the location to
 * city level (see publicLocation); without it, `place` is null and the location is kept as sent.
 * Returns { value } with the cleaned recipe, or { errors } mapping each invalid field to a message.
 */
export function validateRecipe(body, { world } = {}) {
  if (!isPlainObject(body)) {
    return { errors: { body: "Send the recipe as a JSON object." } };
  }

  const errors = {};
  const name = requiredText(body, "name", "Recipe name", NAME_MAX, errors);
  const country = requiredText(body, "country", "Culture or country", COUNTRY_MAX, errors);

  const prepTimeMinutes = wholeNumber(body.prepTimeMinutes);
  if (!Number.isInteger(prepTimeMinutes) || prepTimeMinutes < PREP_MIN || prepTimeMinutes > PREP_MAX) {
    errors.prepTimeMinutes = `Preparation time must be a whole number of minutes between ${PREP_MIN} and ${PREP_MAX}.`;
  }

  let servings = null;
  if (!isBlank(body.servings)) {
    servings = wholeNumber(body.servings);
    if (!Number.isInteger(servings) || servings < SERVINGS_MIN || servings > SERVINGS_MAX) {
      errors.servings = `Servings must be a whole number between ${SERVINGS_MIN} and ${SERVINGS_MAX}.`;
    }
  }

  const ingredients = validateIngredients(body.ingredients, errors);
  const steps = requiredText(body, "steps", "Recipe steps", STEPS_MAX, errors);
  const story = optionalText(body, "story", "The story", STORY_MAX, errors);
  const sharedBy = requiredText(body, "sharedBy", "Your name", SHARED_BY_MAX, errors);
  const community = optionalText(body, "community", "Community", COMMUNITY_MAX, errors);

  let dietary = [];
  if (body.dietary !== undefined && body.dietary !== null) {
    if (!Array.isArray(body.dietary) || body.dietary.some((tag) => !DIETARY_VALUES.includes(tag))) {
      errors.dietary = `Dietary tags must be chosen from: ${DIETARY_VALUES.join(", ")}.`;
    } else {
      dietary = normalizeDietary(body.dietary);
    }
  }

  // Where the dish is tagged: a point on the globe, named from the world map.
  // The person may write the place name themselves ("Denton, Texas"); the country always
  // comes from the map.
  let location = null;
  let place = null;
  if (!isPlainObject(body.location)) {
    errors.location = "Pick where this dish is from: search for a city or tap the globe.";
  } else {
    const lat = coordinate(body.location.lat, -90, 90);
    const lng = coordinate(body.location.lng, -180, 180);
    if (lat === null || lng === null) {
      errors.location = "Location needs a latitude between -90 and 90 and a longitude between -180 and 180.";
    } else {
      location = { lat, lng };
      if (world) {
        place = placeFor(world, location);
        if (!place) errors.location = "That spot is out at sea. Pick a place on land or near a city.";
        // Store the city, not the doorstep.
        else location = publicLocation(world, location, place);
      }
    }
  }
  const placeName = optionalText(body, "placeName", "Place name", PLACE_NAME_MAX, errors);
  if (place && placeName) place = { ...place, city: placeName };

  let photo = "";
  if (body.photo !== undefined && body.photo !== null && body.photo !== "") {
    if (typeof body.photo !== "string" || !PHOTO_PATTERN.test(body.photo)) {
      errors.photo = "The photo must be a JPEG, PNG or WebP image.";
    } else if (photoBytes(body.photo) > PHOTO_MAX_BYTES) {
      errors.photo = `The photo must be ${Math.round(PHOTO_MAX_BYTES / 1024)} KB or smaller.`;
    } else {
      photo = body.photo;
    }
  }

  if (Object.keys(errors).length > 0) return { errors };
  return {
    value: {
      name,
      country,
      prepTimeMinutes,
      servings,
      ingredients,
      steps,
      story,
      dietary,
      sharedBy,
      community,
      location,
      placeName,
      place,
      photo,
    },
  };
}
