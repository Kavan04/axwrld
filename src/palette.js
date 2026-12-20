// The kitchen palette: every colour in the interface is a food.
// `ink` carries white text at 4.5:1 or better; `wash` and `text` are the soft tint version.

export const FOODS = {
  tomato: { ink: "#c4321b", wash: "#ffe4dc", text: "#8f220f" },
  saffron: { ink: "#a65400", wash: "#fff0d1", text: "#7a3e00" },
  basil: { ink: "#23824a", wash: "#dcf3e3", text: "#175c33" },
  ube: { ink: "#6236c9", wash: "#ebe2ff", text: "#47259a" },
  sky: { ink: "#1f6fd1", wash: "#ddebff", text: "#164f96" },
  berry: { ink: "#b8336a", wash: "#ffdfeb", text: "#86224b" },
  matcha: { ink: "#0f7f7a", wash: "#d7f3f1", text: "#0b5a56" },
  hazelnut: { ink: "#8a5a2b", wash: "#f4e6d6", text: "#63401d" },
};

const ORDER = ["tomato", "saffron", "basil", "ube", "sky", "berry", "matcha", "hazelnut"];

// Each filter keeps one colour, so "Vegan" always looks like vegan.
export const FILTER_FOODS = {
  easy: "sky",
  quick: "tomato",
  vegetarian: "basil",
  vegan: "matcha",
  "gluten-free": "saffron",
  "dairy-free": "ube",
  "nut-free": "hazelnut",
  halal: "berry",
  kosher: "ube",
};

/** A stable food colour for any name: the same dish or country always gets the same one. */
export function foodFor(name = "") {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return FOODS[ORDER[hash % ORDER.length]];
}

/** CSS custom properties for an element tinted with `food`. */
export const foodStyle = (food) => ({ "--food-ink": food.ink, "--food-wash": food.wash, "--food-text": food.text });
