import { useEffect, useRef, useState } from "react";
import { SOURCING, dietaryLabel } from "../../shared/recipeOptions.js";
import { formatPrepTime, splitSteps } from "../format.js";
import { API_URL } from "../api.js";
import { placeLabel } from "../../shared/geo.js";
import Avatar, { displayName } from "./Avatar.jsx";
import SourcingMeter from "./SourcingMeter.jsx";
import { FILTER_FOODS, FOODS, foodFor, foodStyle } from "../palette.js";

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  return false;
}

/** The full recipe: story, ingredients grouped by where to get them, and steps. */
export default function RecipeDetail({ recipe, onBack, backLabel = "Discover", onOpenPlace, onSpinAgain, shareUrl }) {
  const headingRef = useRef(null);
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    headingRef.current?.focus();
    setCopyStatus("");
  }, [recipe.id]);

  async function share() {
    try {
      setCopyStatus((await copyText(shareUrl)) ? "Link copied." : `Copy this link: ${shareUrl}`);
    } catch {
      setCopyStatus(`Copy this link: ${shareUrl}`);
    }
  }

  const steps = splitSteps(recipe.steps);

  return (
    <article className="recipe-detail" aria-labelledby="recipe-detail-heading">
      <div className="detail-nav">
        <button type="button" className="text-btn back-link" onClick={onBack}>
          <span aria-hidden="true">‹</span> {backLabel}
        </button>
        {onSpinAgain && (
          <button type="button" className="btn btn-quiet btn-small" onClick={onSpinAgain}>
            Spin again
          </button>
        )}
      </div>

      <div
        className={`dish-hero${recipe.hasPhoto ? "" : " dish-hero-empty"}`}
        style={recipe.hasPhoto ? undefined : foodStyle(foodFor(recipe.name))}
      >
        {recipe.hasPhoto ? (
          <img src={`${API_URL}/recipes/${recipe.id}/photo`} alt={recipe.name} />
        ) : (
          <span className="dish-hero-letter" aria-hidden="true">
            {recipe.name.trim()[0]?.toUpperCase()}
          </span>
        )}
        <span className="hero-pill glass">{formatPrepTime(recipe.prepTimeMinutes)}</span>
        <div className="person-chip glass">
          <Avatar name={recipe.sharedBy} size={34} />
          <span className="person-chip-text">
            <span className="person-chip-name">{displayName(recipe.sharedBy)}</span>
            <span className="person-chip-meta">
              {recipe.place ? `from ${placeLabel(recipe.place)}` : "somewhere on the globe"}
            </span>
          </span>
        </div>
      </div>

      <header className="recipe-detail-header">
        <p className="eyebrow">{recipe.country}</p>
        <h2 id="recipe-detail-heading" className="display-title" ref={headingRef} tabIndex={-1}>
          {recipe.name}
        </h2>
        <ul className="pill-row" aria-label="About this dish">
          <li className="pill">{formatPrepTime(recipe.prepTimeMinutes)}</li>
          {recipe.servings ? <li className="pill">Serves {recipe.servings}</li> : null}
          {recipe.dietary.map((tag) => (
            <li key={tag} className="pill pill-diet" style={foodStyle(FOODS[FILTER_FOODS[tag] ?? "basil"])}>
              {dietaryLabel(tag)}
            </li>
          ))}
        </ul>
      </header>

      {recipe.story && (
        <section className="recipe-story" aria-labelledby="story-heading">
          <h3 id="story-heading" className="section-title">The story</h3>
          <p>{recipe.story}</p>
        </section>
      )}

      <section aria-labelledby="ingredients-heading">
        <h3 id="ingredients-heading" className="section-title">Ingredients and where to find them</h3>
        <SourcingMeter ingredients={recipe.ingredients} />
        {SOURCING.map(({ value, label, description }) => {
          const items = recipe.ingredients.filter((item) => item.sourcing === value);
          if (items.length === 0) return null;
          return (
            <div key={value} className="ingredient-group">
              <h4>
                <span className={`sourcing-dot sourcing-${value}`} aria-hidden="true" />
                {label} <span className="ingredient-group-count">({items.length})</span>
              </h4>
              <p className="field-help">{description}</p>
              <ul className="ingredient-list">
                {items.map((item) => (
                  <li key={item.name}>
                    {item.name}
                    {item.note && <span className="ingredient-note"> · {item.note}</span>}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      <section aria-labelledby="steps-heading">
        <h3 id="steps-heading" className="section-title">Cooking steps</h3>
        {steps.length > 1 ? (
          <ol className="step-list">
            {steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        ) : (
          <p>{recipe.steps}</p>
        )}
      </section>

      <footer className="recipe-detail-footer">
        {recipe.place && (
          <button type="button" className="place-link" onClick={() => onOpenPlace?.(recipe.place)}>
            <span className="place-link-kind">{recipe.place.city ? recipe.place.country : "Country"}</span>
            <span className="place-link-name">More from {recipe.place.city || recipe.place.country}</span>
            <span aria-hidden="true">›</span>
          </button>
        )}
        {recipe.community && <p className="subtle">Shared with {recipe.community}</p>}
        <button type="button" className="btn btn-quiet" onClick={share}>
          Copy link to this dish
        </button>
        <p className="field-help" aria-live="polite">
          {copyStatus}
        </p>
      </footer>
    </article>
  );
}
