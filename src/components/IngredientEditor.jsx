import { useRef, useState } from "react";
import {
  MAX_INGREDIENT_LENGTH,
  MAX_NOTE_LENGTH,
  cleanIngredient,
  normalizeIngredients,
} from "../../shared/ingredients.js";
import { DEFAULT_SOURCING, SOURCING } from "../../shared/recipeOptions.js";

function SourcingSelect({ id, value, onChange, label }) {
  return (
    <select id={id} value={value} onChange={(event) => onChange(event.target.value)} aria-label={label}>
      {SOURCING.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/**
 * Ingredient entry. Each ingredient has a name, where to get it (local, grocery
 * store, or specialty/online) and an optional note on where to find it.
 * Enter, a comma, or the Add button adds what is typed; commas add several at once.
 */
export default function IngredientEditor({ id, items, onChange, draft, onDraftChange, error }) {
  const inputRef = useRef(null);
  const [draftSourcing, setDraftSourcing] = useState(DEFAULT_SOURCING);
  const [hint, setHint] = useState("");
  const helpId = `${id}-help`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  function addDraft() {
    const names = draft.split(",").map(cleanIngredient).filter(Boolean);
    if (names.length === 0) return;

    const tooLong = names.find((name) => name.length > MAX_INGREDIENT_LENGTH);
    if (tooLong) {
      setHint(`Keep each ingredient to ${MAX_INGREDIENT_LENGTH} characters or fewer.`);
      return;
    }

    const next = normalizeIngredients([...items, ...names.map((name) => ({ name, sourcing: draftSourcing }))]);
    const added = next.slice(items.length).map((item) => item.name);
    setHint(added.length === 0 ? `“${names[0]}” is already in the list.` : `Added ${added.join(", ")}.`);
    onChange(next);
    onDraftChange("");
  }

  function update(index, changes) {
    onChange(items.map((item, i) => (i === index ? { ...item, ...changes } : item)));
  }

  function remove(index) {
    const { name } = items[index];
    onChange(items.filter((_, i) => i !== index));
    setHint(`Removed ${name}.`);
    inputRef.current?.focus();
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addDraft();
    }
  }

  return (
    <fieldset className="field ingredient-editor" aria-describedby={error ? errorId : undefined}>
      <legend>Ingredients</legend>
      <p className="field-help" id={helpId}>
        Add one at a time and say where people can get it, so others know how easy the dish is to make
        nearby. Press Enter or type a comma to add.
      </p>
      <div className="ingredient-entry">
        <label htmlFor={id} className="visually-hidden">
          Ingredient name
        </label>
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={draft}
          placeholder="e.g. basmati rice"
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={handleKeyDown}
          aria-describedby={`${helpId} ${hintId}${error ? ` ${errorId}` : ""}`}
          aria-invalid={error ? "true" : undefined}
          autoComplete="off"
        />
        <SourcingSelect
          id={`${id}-sourcing`}
          value={draftSourcing}
          onChange={setDraftSourcing}
          label="Where to get the new ingredient"
        />
        <button type="button" className="button button-secondary" onClick={addDraft}>
          Add
        </button>
      </div>
      <p id={hintId} className="field-help" aria-live="polite">
        {hint}
      </p>
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
      {items.length > 0 && (
        <ul className="ingredient-rows" aria-label="Added ingredients">
          {items.map((item, index) => (
            <li key={item.name} className="ingredient-row">
              <span className={`sourcing-dot sourcing-${item.sourcing}`} aria-hidden="true" />
              <span className="ingredient-row-name">{item.name}</span>
              <SourcingSelect
                id={`${id}-sourcing-${index}`}
                value={item.sourcing}
                onChange={(sourcing) => update(index, { sourcing })}
                label={`Where to get ${item.name}`}
              />
              <input
                type="text"
                className="ingredient-row-note"
                value={item.note}
                onChange={(event) => update(index, { note: event.target.value })}
                placeholder="Where to find it (optional)"
                aria-label={`Where to find ${item.name} (optional)`}
                maxLength={MAX_NOTE_LENGTH}
              />
              <button
                type="button"
                className="tag-remove"
                onClick={() => remove(index)}
                aria-label={`Remove ${item.name}`}
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
