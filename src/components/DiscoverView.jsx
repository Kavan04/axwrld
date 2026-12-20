import { DIETARY } from "../../shared/recipeOptions.js";
import { placeLabel } from "../../shared/geo.js";
import { EMPTY_FILTERS, SORT_OPTIONS, hasActiveFilters } from "../filters.js";
import { formatPrepTime, plural } from "../format.js";
import { API_URL } from "../api.js";
import Avatar, { displayName } from "./Avatar.jsx";
import { DiceIcon, SearchIcon } from "./Welcome.jsx";
import { FILTER_FOODS, FOODS, foodFor, foodStyle } from "../palette.js";

export const PAGE_SIZE = 30;

export function DishThumb({ recipe, size = 64 }) {
  if (recipe.hasPhoto) {
    return (
      <img
        className="dish-thumb"
        src={`${API_URL}/recipes/${recipe.id}/photo`}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="dish-thumb dish-thumb-letter"
      style={{ width: size, height: size, ...foodStyle(foodFor(recipe.name)) }}
      aria-hidden="true"
    >
      {recipe.name.trim()[0]?.toUpperCase()}
    </span>
  );
}

export function RecipeRow({ recipe, onOpen, showPlace = true }) {
  return (
    <li>
      <button type="button" className="recipe-row" data-id={recipe.id} onClick={() => onOpen(recipe.id)}>
        <DishThumb recipe={recipe} />
        <span className="recipe-row-text">
          <span className="recipe-row-title">{recipe.name}</span>
          <span className="recipe-row-by">
            <Avatar name={recipe.sharedBy} size={18} />
            {displayName(recipe.sharedBy)}
            {showPlace && recipe.place ? ` · ${placeLabel(recipe.place)}` : ""}
          </span>
          <span className="recipe-row-meta">
            {recipe.country} · {formatPrepTime(recipe.prepTimeMinutes)}
          </span>
        </span>
      </button>
    </li>
  );
}

function Chip({ checked, onChange, food, children }) {
  return (
    <label className={`chip${checked ? " is-on" : ""}`} style={foodStyle(FOODS[food])}>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

/** Search, filters and sorting, Surprise me, the countries cooking most, and the dishes. */
export default function DiscoverView({
  recipes,
  total,
  stats,
  topCountries,
  filters,
  onFiltersChange,
  shown,
  onShowMore,
  onOpenRecipe,
  onOpenCountry,
  onSurprise,
  spinning,
}) {
  const set = (field, value) => onFiltersChange({ ...filters, [field]: value });
  const active = hasActiveFilters(filters);
  const toggleDiet = (value, on) =>
    set("dietary", on ? [...filters.dietary, value] : filters.dietary.filter((tag) => tag !== value));

  return (
    <section className="view" aria-labelledby="discover-title">
      <header className="view-header">
        <h2 id="discover-title" className="large-title">
          Discover
        </h2>
        <p className="subtle">
          {plural(stats.recipes, "dish", "dishes")} from {plural(stats.countries.length, "culture")}, pinned in{" "}
          {plural(stats.regions, "country", "countries")}
        </p>
      </header>

      <label className="search-field">
        <span className="visually-hidden">Search dishes, people and places</span>
        <SearchIcon />
        <input
          id="discover-search"
          type="search"
          value={filters.query}
          onChange={(event) => set("query", event.target.value)}
          placeholder="Dishes, people, places, ingredients"
          autoComplete="off"
        />
      </label>

      <div className="chip-row" role="group" aria-label="Filters">
        <Chip checked={filters.easyOnly} onChange={(on) => set("easyOnly", on)} food={FILTER_FOODS.easy}>
          Easy to source
        </Chip>
        <Chip checked={filters.maxMinutes === 30} onChange={(on) => set("maxMinutes", on ? 30 : 0)} food={FILTER_FOODS.quick}>
          30 min or less
        </Chip>
        {DIETARY.map(({ value, label }) => (
          <Chip
            key={value}
            checked={filters.dietary.includes(value)}
            onChange={(on) => toggleDiet(value, on)}
            food={FILTER_FOODS[value]}
          >
            {label}
          </Chip>
        ))}
      </div>

      <button type="button" className="surprise-card" onClick={onSurprise} disabled={spinning || recipes.length === 0}>
        <span className="surprise-icon" aria-hidden="true">
          <DiceIcon />
        </span>
        <span className="surprise-text">
          <span className="surprise-title">{spinning ? "Spinning the globe…" : "Surprise me"}</span>{" "}
          <span className="surprise-meta">
            {active ? "Spin to a random dish that matches your filters" : "Spin to a random country and a dish from it"}
          </span>
        </span>
      </button>

      <div className="pill-selects">
      <label className="select-pill">
        <span>Sort</span>
        <select value={filters.sort} onChange={(event) => set("sort", event.target.value)}>
          {SORT_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {stats.countries.length > 1 && (
        <label className="select-pill">
          <span>Culture</span>
          <select value={filters.country} onChange={(event) => set("country", event.target.value)}>
            <option value="">All cultures</option>
            {stats.countries.map((country) => (
              <option key={country} value={country}>
                {country}
              </option>
            ))}
          </select>
        </label>
      )}
      </div>

      <div className="results-line">
        <p role="status">
          {active ? `${plural(recipes.length, "dish", "dishes")} match` : `${plural(total, "dish", "dishes")} on the globe`}
        </p>
        {active && (
          <button type="button" className="text-btn" onClick={() => onFiltersChange(EMPTY_FILTERS)}>
            Clear
          </button>
        )}
      </div>

      {!active && topCountries.length > 0 && (
        <section aria-labelledby="places-title" className="section">
          <h3 id="places-title" className="section-title">
            Countries cooking
          </h3>
          <ul className="place-strip">
            {topCountries.map((country) => (
              <li key={country.code}>
                <button
                  type="button"
                  className="place-card"
                  style={foodStyle(foodFor(country.code))}
                  onClick={() => onOpenCountry(country.code)}
                >
                  <span className="place-card-name">{country.name}</span>
                  <span className="place-card-meta">{plural(country.count, "dish", "dishes")}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="fresh-title" className="section">
        <h3 id="fresh-title" className="section-title">
          {active ? "Matches" : filters.sort === "newest" ? "Fresh from around the world" : "All dishes"}
        </h3>
        {recipes.length === 0 ? (
          <p className="empty-note">
            {total === 0
              ? "Nobody has pinned a dish yet. Be the first."
              : "Nothing matches these filters. Try removing one."}
          </p>
        ) : (
          <>
            <ul className="recipe-list" aria-label="Dishes">
              {recipes.slice(0, shown).map((recipe) => (
                <RecipeRow key={recipe.id} recipe={recipe} onOpen={onOpenRecipe} />
              ))}
            </ul>
            {recipes.length > shown && (
              <button type="button" className="btn btn-quiet show-more" onClick={onShowMore}>
                Show more ({recipes.length - shown})
              </button>
            )}
          </>
        )}
      </section>
    </section>
  );
}
