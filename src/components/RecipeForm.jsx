import { forwardRef, useEffect, useRef, useState } from "react";
import { normalizeIngredients } from "../../shared/ingredients.js";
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
} from "../../shared/limits.js";
import { DEFAULT_SOURCING, DIETARY } from "../../shared/recipeOptions.js";
import { PLACE_KIND_LABELS } from "../../shared/campuses.js";
import { validateRecipe } from "../../shared/validateRecipe.js";
import { photoToDataUrl } from "../photo.js";
import IngredientEditor from "./IngredientEditor.jsx";

const KIND_ORDER = ["residence", "union", "dining", "library", "recreation", "academic"];

const FIELD_IDS = {
  photo: "recipe-photo",
  place: "recipe-place",
  name: "recipe-name",
  country: "recipe-country",
  prepTimeMinutes: "recipe-prep-time",
  servings: "recipe-servings",
  ingredients: "recipe-ingredients",
  steps: "recipe-steps",
  dietary: "recipe-dietary-vegetarian",
  story: "recipe-story",
  sharedBy: "recipe-shared-by",
  community: "recipe-community",
};

const FIELD_ORDER = [
  "photo",
  "name",
  "country",
  "place",
  "prepTimeMinutes",
  "servings",
  "ingredients",
  "steps",
  "dietary",
  "story",
  "sharedBy",
  "community",
];

const SHARER_KEY = "axwrld:sharedBy";

const EMPTY_VALUES = {
  name: "",
  country: "",
  prepTimeMinutes: "",
  servings: "",
  steps: "",
  story: "",
  sharedBy: "",
  community: "",
};

const TextField = forwardRef(function TextField(
  { field, label, error, help, multiline = false, optional = false, ...inputProps },
  ref,
) {
  const id = FIELD_IDS[field];
  const Control = multiline ? "textarea" : "input";
  const describedBy = [help ? `${id}-help` : null, error ? `${id}-error` : null].filter(Boolean).join(" ");
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional && <span className="optional"> (optional)</span>}
      </label>
      {help && (
        <p className="field-help" id={`${id}-help`}>
          {help}
        </p>
      )}
      <Control
        ref={ref}
        id={id}
        name={field}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy || undefined}
        {...inputProps}
      />
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
});

/**
 * The add-recipe form. `onSubmit` receives the validated recipe and returns a promise;
 * if it rejects, the error's message (and any per-field messages) are shown in the form.
 */
export default function RecipeForm({ campus, places, placeId, onPlaceChange, onSubmit, onCancel, communities = [] }) {
  const [values, setValues] = useState(() => ({
    ...EMPTY_VALUES,
    sharedBy: (typeof localStorage !== "undefined" && localStorage.getItem(SHARER_KEY)) || "",
  }));
  const [photo, setPhoto] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [ingredients, setIngredients] = useState([]);
  const [ingredientDraft, setIngredientDraft] = useState("");
  const [draftSourcing, setDraftSourcing] = useState(DEFAULT_SOURCING);
  const [dietary, setDietary] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const nameRef = useRef(null);
  const savedSharer = useRef(values.sharedBy);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  async function choosePhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPhotoBusy(true);
    try {
      setPhoto(await photoToDataUrl(file));
      setErrors(({ photo: _photo, ...rest }) => rest);
    } catch (error) {
      setErrors((current) => ({ ...current, photo: error.message }));
    } finally {
      setPhotoBusy(false);
    }
  }

  const update = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));

  function toggleDietary(value) {
    setDietary((current) => (current.includes(value) ? current.filter((tag) => tag !== value) : [...current, value]));
  }

  function showErrors(fieldErrors, message) {
    setErrors(fieldErrors);
    setFormError(message);
    const first = FIELD_ORDER.find((field) => fieldErrors[field]);
    if (first) document.getElementById(FIELD_IDS[first])?.focus();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    // Text still in the ingredient box counts as ingredients, so it is not silently lost.
    // It gets the source chosen next to the box, just as if Add had been pressed.
    const leftover = ingredientDraft.split(",").map((name) => ({ name, sourcing: draftSourcing }));
    const allIngredients = normalizeIngredients([...ingredients, ...leftover]);
    setIngredients(allIngredients);
    setIngredientDraft("");

    const { value, errors: fieldErrors } = validateRecipe({
      ...values,
      ingredients: allIngredients,
      dietary,
      photo,
      campus: campus.id,
      placeId: placeId ?? "",
    }, { places });
    if (fieldErrors) {
      const count = Object.keys(fieldErrors).length;
      showErrors(fieldErrors, `Please fix ${count} ${count === 1 ? "field" : "fields"} before saving.`);
      return;
    }

    setErrors({});
    setFormError("");
    setSaving(true);
    try {
      await onSubmit(value);
      try {
        localStorage.setItem(SHARER_KEY, value.sharedBy);
      } catch {
        // Private browsing: just don't remember the name.
      }
    } catch (error) {
      setSaving(false);
      showErrors(error.fields || {}, `The recipe was not saved. ${error.message}`);
    }
  }

  const isDirty =
    Object.entries(values).some(([field, value]) =>
      field === "sharedBy" ? value.trim() !== savedSharer.current.trim() : value.trim() !== "",
    ) ||
    photo !== "" ||
    ingredients.length > 0 ||
    ingredientDraft.trim() !== "" ||
    dietary.length > 0;

  // Escape closes the form, but never silently throws away what someone has written.
  // In a dropdown, or a field with suggestions that has text in it, Escape only closes the list.
  function handleKeyDown(event) {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const target = event.target;
    if (target.tagName === "SELECT") return;
    if (target.hasAttribute?.("list") && target.value !== "") return;
    event.stopPropagation();
    if (isDirty && !window.confirm("Discard this recipe? What you have written will be lost.")) return;
    onCancel();
  }

  function handleCancelClick() {
    if (isDirty && !window.confirm("Discard this recipe? What you have written will be lost.")) return;
    onCancel();
  }

  return (
    <form className="recipe-form" onSubmit={handleSubmit} onKeyDown={handleKeyDown} noValidate>
      <h2 id="recipe-form-heading" className="large-title">
        Share a dish
      </h2>
      <p className="subtle form-intro">
        Something from home, tagged to the place on campus where you make it.
      </p>

      <div className="field">
        <span className="field-label">
          Photo <span className="optional">(optional)</span>
        </span>
        <label className={`photo-drop${photo ? " has-photo" : ""}`} htmlFor={FIELD_IDS.photo}>
          {photo ? (
            <img src={photo} alt="Your dish" />
          ) : (
            <span className="photo-drop-hint">{photoBusy ? "Preparing photo…" : "Add a photo of your dish"}</span>
          )}
        </label>
        <input
          id={FIELD_IDS.photo}
          className="visually-hidden"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic"
          onChange={choosePhoto}
          aria-invalid={errors.photo ? "true" : undefined}
          aria-describedby={errors.photo ? `${FIELD_IDS.photo}-error` : undefined}
        />
        {photo && (
          <button type="button" className="text-btn" onClick={() => setPhoto("")}>
            Remove photo
          </button>
        )}
        {errors.photo && (
          <p id={`${FIELD_IDS.photo}-error`} className="field-error">
            {errors.photo}
          </p>
        )}
      </div>

      <TextField
        field="name"
        label="Recipe name"
        value={values.name}
        onChange={update("name")}
        error={errors.name}
        ref={nameRef}
        maxLength={NAME_MAX}
        autoComplete="off"
      />
      <TextField
        field="country"
        label="Culture or country"
        value={values.country}
        onChange={update("country")}
        error={errors.country}
        maxLength={COUNTRY_MAX}
        autoComplete="country-name"
      />

      <div className="field">
        <label htmlFor={FIELD_IDS.place}>Where on campus</label>
        <p className="field-help" id={`${FIELD_IDS.place}-help`}>
          The hall or building where you cook or share it. You can also tap a building on the map.
        </p>
        <select
          id={FIELD_IDS.place}
          value={placeId ?? ""}
          onChange={(event) => onPlaceChange(event.target.value || null)}
          aria-invalid={errors.place ? "true" : undefined}
          aria-describedby={[`${FIELD_IDS.place}-help`, errors.place ? `${FIELD_IDS.place}-error` : null]
            .filter(Boolean)
            .join(" ")}
        >
          <option value="">Choose a place</option>
          {KIND_ORDER.map((kind) => {
            const group = places.filter((place) => place.kind === kind);
            return group.length ? (
              <optgroup key={kind} label={PLACE_KIND_LABELS[kind]}>
                {group.map((place) => (
                  <option key={place.id} value={place.id}>
                    {place.name}
                  </option>
                ))}
              </optgroup>
            ) : null;
          })}
        </select>
        {errors.place && (
          <p id={`${FIELD_IDS.place}-error`} className="field-error">
            {errors.place}
          </p>
        )}
      </div>
      <div className="filter-row">
        <TextField
          field="prepTimeMinutes"
          label="Total time (minutes)"
          type="number"
          inputMode="numeric"
          min={PREP_MIN}
          max={PREP_MAX}
          step={1}
          value={values.prepTimeMinutes}
          onChange={update("prepTimeMinutes")}
          error={errors.prepTimeMinutes}
        />
        <TextField
          field="servings"
          label="Servings"
          optional
          type="number"
          inputMode="numeric"
          min={SERVINGS_MIN}
          max={SERVINGS_MAX}
          step={1}
          value={values.servings}
          onChange={update("servings")}
          error={errors.servings}
        />
      </div>
      <IngredientEditor
        id={FIELD_IDS.ingredients}
        items={ingredients}
        onChange={setIngredients}
        draft={ingredientDraft}
        onDraftChange={setIngredientDraft}
        draftSourcing={draftSourcing}
        onDraftSourcingChange={setDraftSourcing}
        error={errors.ingredients}
      />
      <TextField
        field="steps"
        label="Steps"
        help="Write each step on its own line."
        multiline
        rows={6}
        value={values.steps}
        onChange={update("steps")}
        error={errors.steps}
        maxLength={STEPS_MAX}
      />

      <fieldset className="field chip-group">
        <legend>
          Dietary <span className="optional">(optional)</span>
        </legend>
        <p className="field-help">Tick everything the recipe already is, as written.</p>
        {DIETARY.map(({ value, label }) => (
          <label key={value} className="chip">
            <input
              id={`recipe-dietary-${value}`}
              type="checkbox"
              checked={dietary.includes(value)}
              onChange={() => toggleDietary(value)}
            />
            <span>{label}</span>
          </label>
        ))}
        {errors.dietary && <p className="field-error">{errors.dietary}</p>}
      </fieldset>

      <TextField
        field="story"
        label="The story behind it"
        optional
        help="Where it comes from, when your family makes it, or what it means to you."
        multiline
        rows={4}
        value={values.story}
        onChange={update("story")}
        error={errors.story}
        maxLength={STORY_MAX}
      />
      <div className="filter-row">
        <TextField
          field="sharedBy"
          label="Your name"
          help="How other students will see you, like “Josh” or “Josh M.”"
          value={values.sharedBy}
          onChange={update("sharedBy")}
          error={errors.sharedBy}
          maxLength={SHARED_BY_MAX}
          autoComplete="given-name"
        />
        <TextField
          field="community"
          label="Campus group"
          optional
          help="A club, team or class."
          value={values.community}
          onChange={update("community")}
          error={errors.community}
          maxLength={COMMUNITY_MAX}
          list="community-options"
          autoComplete="off"
        />
      </div>
      <datalist id="community-options">
        {communities.map((community) => (
          <option key={community} value={community} />
        ))}
      </datalist>

      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}

      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-large" disabled={saving || photoBusy}>
          {saving ? "Sharing…" : "Share dish"}
        </button>
        <button type="button" className="btn btn-quiet" onClick={handleCancelClick}>
          Cancel
        </button>
      </div>
    </form>
  );
}
