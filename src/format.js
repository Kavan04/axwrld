export function formatPrepTime(minutes) {
  const days = Math.floor(minutes / 1440);
  if (days >= 1 && minutes % 1440 === 0) return days === 1 ? "1 day" : `${days} days`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${minutes} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function formatLocation({ lat, lng }) {
  const latText = `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? "N" : "S"}`;
  const lngText = `${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? "E" : "W"}`;
  return `${latText}, ${lngText}`;
}

/** Recipe steps as a list: one per non-empty line. */
export function splitSteps(steps) {
  return steps
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
