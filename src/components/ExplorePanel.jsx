import { useEffect, useState } from "react";
import { DIETARY, dietaryLabel } from "../../shared/recipeOptions.js";
import { EMPTY_FILTERS, TIME_OPTIONS, hasActiveFilters } from "../filters.js";
import { formatPrepTime, plural } from "../format.js";
import SourcingMeter from "./SourcingMeter.jsx";

const PAGE_SIZE = 40;

function Filters({ filters, onChange, countries, communities }) {
  const set = (field, value) => onChange({ ...filters, [field]: value });

  function toggleDietary(value) {
    set(
      "dietary",
      filters.dietary.includes(value)
        ? filters.dietary.filter((tag) => tag !== value)
        : [...filters.dietary, value],
    );
  }

  return (
    <div className="filters">
      <div className="field">
        <label htmlFor="recipe-search">Search</label>
        <input
          id="recipe-search"
          type="search"
          value={filters.query}
          onChange={(event) => set("query", event.target.value)}
          placeholder="Dish, country or ingredient"
          autoComplete="off"
        />
      </div>

      <fieldset className="chip-group">
        <legend>Dietary needs</legend>
        {DIETARY.map(({ value, label }) => (
          <label key={value} className="chip">
            <input
              type="checkbox"
              checked={filters.dietary.includes(value)}
              onChange={() => toggleDietary(value)}
            />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>

      <div className="filter-row">
        <div className="field">
          <label htmlFor="filter-country">Country</label>
          <select id="filter-country" value={filters.country} onChange={(event) => set("country", event.target.value)}>
            <option value="">All countries</option>
            {countries.map((country) => (
              <option key={country} value={country}>
                {country}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="filter-time">Time</label>
          <select
            id="filter-time"
            value={filters.maxMinutes}
            onChange={(event) => set("maxMinutes", Number(event.target.value))}
          >
            {TIME_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {communities.length > 0 && (
        <div className="field">
          <label htmlFor="filter-community">Campus group</label>
          <select
            id="filter-community"
            value={filters.community}
            onChange={(event) => set("community", event.target.value)}
          >
            <option value="">Everyone</option>
            {communities.map((community) => (
              <option key={community} value={community}>
                {community}
              </option>
            ))}
          </select>
        </div>
      )}

      <label className="toggle">
        <input
          type="checkbox"
          checked={filters.easyOnly}
          onChange={(event) => set("easyOnly", event.target.checked)}
        />
        <span>
          Easy to source only
          <span className="field-help"> Every ingredient is local or at a regular grocery store.</span>
        </span>
      </label>
    </div>
  );
}

function RecipeCard({ recipe, onSelect }) {
  return (
    <li>
      <button type="button" className="recipe-card" data-id={recipe.id} onClick={() => onSelect(recipe.id)}>
        <span className="recipe-card-title">{recipe.name}</span>
        <span className="recipe-card-meta">
          {recipe.country} · {formatPrepTime(recipe.prepTimeMinutes)}
          {recipe.community ? ` · ${recipe.community}` : ""}
        </span>
        {recipe.dietary.length > 0 && (
          <span className="badge-row">
            {recipe.dietary.map((tag) => (
              <span key={tag} className="badge">
                {dietaryLabel(tag)}
              </span>
            ))}
          </span>
        )}
        <SourcingMeter ingredients={recipe.ingredients} compact />
      </button>
    </li>
  );
}

/** Search, filters and the list of matching recipes. The map shows the same matches. */
export default function ExplorePanel({ recipes, total, filters, onFiltersChange, countries, communities, onSelect }) {
  const [shown, setShown] = useState(PAGE_SIZE);
  const active = hasActiveFilters(filters);

  // Start from the top of the list whenever the filters change.
  useEffect(() => setShown(PAGE_SIZE), [filters]);

  return (
    <section className="explore" aria-labelledby="explore-heading">
      <h2 id="explore-heading">Explore recipes</h2>
      <Filters filters={filters} onChange={onFiltersChange} countries={countries} communities={communities} />

      <div className="results-header">
        <p role="status">
          {active ? `${plural(recipes.length, "recipe")} match out of ${total}.` : `${plural(total, "recipe")} on the map.`}
        </p>
        {active && (
          <button type="button" className="link-button" onClick={() => onFiltersChange(EMPTY_FILTERS)}>
            Clear filters
          </button>
        )}
      </div>

      {recipes.length === 0 ? (
        <p className="empty-state">
          {total === 0
            ? "No recipes yet. Be the first to pin a dish from home."
            : "No recipes match these filters. Try removing one."}
        </p>
      ) : (
        <>
          <ul className="recipe-list" aria-label="Matching recipes">
            {recipes.slice(0, shown).map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} onSelect={onSelect} />
            ))}
          </ul>
          {recipes.length > shown && (
            <button
              type="button"
              className="button button-secondary show-more"
              onClick={() => setShown((count) => count + PAGE_SIZE)}
            >
              Show more ({recipes.length - shown} left)
            </button>
          )}
        </>
      )}
    </section>
  );
}
