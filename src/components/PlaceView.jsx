import { plural } from "../format.js";
import Avatar, { displayName, isStarter } from "./Avatar.jsx";
import { RecipeRow } from "./DiscoverView.jsx";

/** A city or a country: who has shared dishes there, and an invitation to add one. */
export default function PlaceView({ title, eyebrow, recipes, onOpenRecipe, onShareHere, onBack, showPlace = false }) {
  const people = [...new Set(recipes.map((recipe) => recipe.sharedBy))].filter((name) => !isStarter(name));
  const cultures = [...new Set(recipes.map((recipe) => recipe.country))];

  return (
    <section className="view" aria-labelledby="place-title">
      <button type="button" className="text-btn back-link" onClick={onBack}>
        <span aria-hidden="true">‹</span> Discover
      </button>
      <header className="view-header">
        <p className="eyebrow">{eyebrow}</p>
        <h2 id="place-title" className="large-title" tabIndex={-1}>
          {title}
        </h2>
        <p className="subtle">
          {recipes.length === 0
            ? "No dishes pinned here yet."
            : `${plural(recipes.length, "dish", "dishes")}${cultures.length ? ` from ${cultures.slice(0, 3).join(", ")}${cultures.length > 3 ? ` and ${cultures.length - 3} more` : ""}` : ""}`}
        </p>
      </header>

      {people.length > 0 && (
        <div className="people-row" aria-label="People sharing here">
          <span className="avatar-stack">
            {people.slice(0, 5).map((name) => (
              <Avatar key={name} name={name} size={30} />
            ))}
          </span>
          <span className="subtle">
            {people.length > 2 ? people.slice(0, 2).map(displayName).join(", ") : people.map(displayName).join(" and ")}
            {people.length > 2 ? ` and ${plural(people.length - 2, "other")}` : ""}
            {people.length === 1 ? " shares here" : " share here"}
          </span>
        </div>
      )}

      <button type="button" className="btn btn-primary" onClick={onShareHere}>
        Share a dish from {title}
      </button>

      {recipes.length > 0 && (
        <ul className="recipe-list" aria-label={`Dishes from ${title}`}>
          {recipes.map((recipe) => (
            <RecipeRow key={recipe.id} recipe={recipe} onOpen={onOpenRecipe} showPlace={showPlace} />
          ))}
        </ul>
      )}
    </section>
  );
}
