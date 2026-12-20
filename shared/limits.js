// Field limits shared by the API validation, the database schema and the add-recipe form.

export const NAME_MAX = 120;
export const COUNTRY_MAX = 80;
export const PREP_MIN = 1;
export const PREP_MAX = 10080;
export const STEPS_MAX = 10000;
export const STORY_MAX = 2000;
export const SHARED_BY_MAX = 60;
export const COMMUNITY_MAX = 80;
export const SERVINGS_MIN = 1;
export const SERVINGS_MAX = 100;

export const PLACE_NAME_MAX = 80;
export const PHOTO_MAX_BYTES = 450 * 1024; // a resized JPEG; the browser shrinks photos before upload

// Upper bound on markers sent to the map in one GET /recipes response.
export const MAP_LIMIT = 1000;
