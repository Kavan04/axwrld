import { sourcingSummary } from "../../shared/ingredients.js";
import { SOURCING } from "../../shared/recipeOptions.js";

/** How easy a recipe is to shop for, as a bar split by sourcing level plus a sentence. */
export function sourcingSentence({ counts, total, easy }) {
  if (total === 0) return "No ingredients listed.";
  const nearby = counts.local + counts.grocery;
  const one = total === 1;
  if (easy) {
    return one
      ? "The ingredient is local or at a grocery store."
      : `All ${total} ingredients are local or at a grocery store.`;
  }
  if (one) return "The ingredient needs a specialty shop or online order.";
  const shop = `${counts.specialty} ${counts.specialty === 1 ? "needs" : "need"} a specialty shop or online order.`;
  if (nearby === 0) return `All ${total} ingredients need a specialty shop or online order.`;
  return `${nearby} of ${total} ${nearby === 1 ? "is" : "are"} local or at a grocery store; ${shop}`;
}

export default function SourcingMeter({ ingredients, compact = false }) {
  const summary = sourcingSummary(ingredients);
  const sentence = sourcingSentence(summary);
  return (
    <div className={`sourcing-meter${compact ? " sourcing-meter-compact" : ""}`}>
      <div className="sourcing-bar" aria-hidden="true">
        {SOURCING.map(({ value }) =>
          summary.counts[value] ? (
            <span
              key={value}
              className={`sourcing-segment sourcing-${value}`}
              style={{ flexGrow: summary.counts[value] }}
            />
          ) : null,
        )}
      </div>
      <p className="sourcing-text">
        {compact ? (
          summary.easy ? (
            <span className="easy-badge">Easy to source</span>
          ) : (
            <span>{summary.counts.specialty} specialty {summary.counts.specialty === 1 ? "item" : "items"}</span>
          )
        ) : (
          sentence
        )}
        {compact && <span className="visually-hidden"> {sentence}</span>}
      </p>
    </div>
  );
}
