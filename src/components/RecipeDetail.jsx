import { useEffect, useRef, useState } from "react";
import { SOURCING, dietaryLabel } from "../../shared/recipeOptions.js";
import { formatPrepTime, splitSteps } from "../format.js";
import SourcingMeter from "./SourcingMeter.jsx";

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  return false;
}

/** The full recipe: story, ingredients grouped by where to get them, and steps. */
export default function RecipeDetail({ recipe, onBack, shareUrl }) {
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
      <button type="button" className="link-button back-button" onClick={onBack}>
        <span aria-hidden="true">←</span> All recipes
      </button>

      <header className="recipe-detail-header">
        <h2 id="recipe-detail-heading" ref={headingRef} tabIndex={-1}>
          {recipe.name}
        </h2>
        <p className="recipe-detail-meta">
          {recipe.country} · {formatPrepTime(recipe.prepTimeMinutes)}
          {recipe.servings ? ` · Serves ${recipe.servings}` : ""}
        </p>
        {recipe.dietary.length > 0 && (
          <ul className="badge-row" aria-label="Dietary">
            {recipe.dietary.map((tag) => (
              <li key={tag} className="badge">
                {dietaryLabel(tag)}
              </li>
            ))}
          </ul>
        )}
      </header>

      {recipe.story && (
        <section className="recipe-story" aria-labelledby="story-heading">
          <h3 id="story-heading">The story</h3>
          <p>{recipe.story}</p>
        </section>
      )}

      <section aria-labelledby="ingredients-heading">
        <h3 id="ingredients-heading">Ingredients and where to find them</h3>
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
        <h3 id="steps-heading">Steps</h3>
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
        <p className="shared-by">
          {recipe.sharedBy ? `Shared by ${recipe.sharedBy}` : "Shared anonymously"}
          {recipe.community ? ` · ${recipe.community}` : ""}
        </p>
        <button type="button" className="button button-secondary" onClick={share}>
          Copy link to this recipe
        </button>
        <p className="field-help" aria-live="polite">
          {copyStatus}
        </p>
      </footer>
    </article>
  );
}
