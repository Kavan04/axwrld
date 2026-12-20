import { STARTER_SET } from "../../shared/recipeOptions.js";

// Soft, distinct colours picked from the name, so the same person always looks the same.
const TINTS = ["#ffd9c7", "#d6e9ff", "#d9f2df", "#f3dcff", "#fff0b8", "#ffd6e2", "#d4f1f0", "#e6e1ff"];

function tintFor(name) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

export function initials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export const isStarter = (name) => name.trim().toLocaleLowerCase() === STARTER_SET.toLocaleLowerCase();

/** A round initials avatar. Starter recipes get the axwrld mark instead of a person. */
export default function Avatar({ name, size = 36 }) {
  const starter = isStarter(name);
  return (
    <span
      className={`avatar${starter ? " avatar-starter" : ""}`}
      style={{ width: size, height: size, fontSize: size * 0.38, background: starter ? undefined : tintFor(name) }}
      aria-hidden="true"
    >
      {starter ? "ax" : initials(name)}
    </span>
  );
}

/** How a sharer is named on screen. */
export const displayName = (name) => (isStarter(name) ? "axwrld starter recipe" : name);
