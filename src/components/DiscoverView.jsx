import { DIETARY } from "../../shared/recipeOptions.js";
import { PLACE_KIND_LABELS } from "../../shared/campuses.js";
import { hasActiveFilters, EMPTY_FILTERS } from "../filters.js";
import { formatPrepTime, plural } from "../format.js";
import { API_URL } from "../api.js";
import Avatar, { displayName } from "./Avatar.jsx";
import { SearchIcon } from "./Welcome.jsx";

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
    <span className="dish-thumb dish-thumb-letter" style={{ width: size, height: size }} aria-hidden="true">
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
            {showPlace && recipe.place ? ` · ${recipe.place.name}` : ""}
          </span>
          <span className="recipe-row-meta">
            {recipe.country} · {formatPrepTime(recipe.prepTimeMinutes)}
          </span>
        </span>
      </button>
    </li>
  );
}

function Chip({ checked, onChange, children }) {
  return (
    <label className={`chip${checked ? " is-on" : ""}`}>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

/** Search, filters, the busiest places, and the newest dishes on campus. */
export default function DiscoverView({
  campus,
  recipes,
  total,
  stats,
  topPlaces,
  filters,
  onFiltersChange,
  shown,
  onShowMore,
  onOpenRecipe,
  onOpenPlace,
}) {
  const set = (field, value) => onFiltersChange({ ...filters, [field]: value });
  const active = hasActiveFilters(filters);
  const toggleDiet = (value, on) =>
    set("dietary", on ? [...filters.dietary, value] : filters.dietary.filter((tag) => tag !== value));

  return (
    <section className="view" aria-labelledby="discover-title">
      <header className="view-header">
        <h2 id="discover-title" className="large-title">
          Discover {campus.short}
        </h2>
        <p className="subtle">
          {plural(stats.recipes, "dish", "dishes")} from {plural(stats.countries.length, "culture")} in{" "}
          {plural(stats.places, "place")}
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
          placeholder="Dishes, people, halls, ingredients"
          autoComplete="off"
        />
      </label>

      <div className="chip-row" role="group" aria-label="Filters">
        <Chip checked={filters.easyOnly} onChange={(on) => set("easyOnly", on)}>
          Easy to source
        </Chip>
        <Chip checked={filters.maxMinutes === 30} onChange={(on) => set("maxMinutes", on ? 30 : 0)}>
          30 min or less
        </Chip>
        {DIETARY.map(({ value, label }) => (
          <Chip key={value} checked={filters.dietary.includes(value)} onChange={(on) => toggleDiet(value, on)}>
            {label}
          </Chip>
        ))}
      </div>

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

      <div className="results-line">
        <p role="status">
          {active ? `${plural(recipes.length, "dish", "dishes")} match` : `${plural(total, "dish", "dishes")} on campus`}
        </p>
        {active && (
          <button type="button" className="text-btn" onClick={() => onFiltersChange(EMPTY_FILTERS)}>
            Clear
          </button>
        )}
      </div>

      {!active && topPlaces.length > 0 && (
        <section aria-labelledby="places-title" className="section">
          <h3 id="places-title" className="section-title">
            Busy kitchens
          </h3>
          <ul className="place-strip">
            {topPlaces.map((place) => (
              <li key={place.id}>
                <button type="button" className="place-card" onClick={() => onOpenPlace(place.id)}>
                  <span className="place-card-name">{place.name}</span>
                  <span className="place-card-meta">
                    {plural(place.count, "dish", "dishes")} · {PLACE_KIND_LABELS[place.kind]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="fresh-title" className="section">
        <h3 id="fresh-title" className="section-title">
          {active ? "Matches" : "Fresh on campus"}
        </h3>
        {recipes.length === 0 ? (
          <p className="empty-note">
            {total === 0
              ? "Nobody has shared a dish here yet. Be the first."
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
