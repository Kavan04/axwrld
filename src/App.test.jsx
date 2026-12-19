import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAP_LIMIT } from "../shared/limits.js";
import App from "./App.jsx";

const ing = (name, sourcing = "grocery", note = "") => ({ name, sourcing, note });

const base = { servings: null, story: "", dietary: [], sharedBy: "", community: "" };

const savedRecipes = [
  {
    ...base,
    id: "r1",
    name: "Jollof rice",
    country: "Nigeria",
    prepTimeMinutes: 75,
    servings: 6,
    ingredients: [ing("rice"), ing("tomato", "local"), ing("scotch bonnet", "specialty", "African market")],
    steps: "Blend the peppers.\nFry the base, then simmer the rice in it.",
    story: "Eaten across West Africa.",
    dietary: ["dairy-free", "gluten-free"],
    sharedBy: "Tolu",
    community: "African Students Association",
    location: { lat: 6.5244, lng: 3.3792 },
  },
  {
    ...base,
    id: "r2",
    name: "Pierogi",
    country: "Poland",
    prepTimeMinutes: 90,
    ingredients: [ing("flour"), ing("potato", "local")],
    steps: "Make the dough, fill, boil.",
    dietary: ["vegetarian"],
    location: { lat: 52.2297, lng: 21.0122 },
  },
  {
    ...base,
    id: "r3",
    name: "Misir wot",
    country: "Ethiopia",
    prepTimeMinutes: 50,
    ingredients: [ing("red lentils"), ing("berbere", "specialty")],
    steps: "Cook onions.\nAdd berbere.\nSimmer lentils.",
    dietary: ["vegetarian", "vegan", "dairy-free"],
    sharedBy: "Hana",
    location: { lat: 9.03, lng: 38.74 },
  },
];

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const API = "http://localhost:5050";
let fetchMock;

/**
 * Mock the API. GET /recipes returns `list`; GET /recipes/:id looks in `extra` then `list`;
 * POST /recipes is answered by `onPost` (by default it echoes the body with an id).
 */
function mockApi({ list = savedRecipes, extra = [], onPost } = {}) {
  fetchMock = vi.fn(async (url, options = {}) => {
    const method = options.method || "GET";
    if (method === "POST") {
      expect(url).toBe(`${API}/recipes`);
      const body = JSON.parse(options.body);
      return onPost ? onPost(body) : json({ ...body, id: "new-id" }, 201);
    }
    if (url === `${API}/recipes`) return json(list);
    const id = decodeURIComponent(url.slice(`${API}/recipes/`.length));
    const found = [...extra, ...list].find((recipe) => recipe.id === id);
    return found ? json(found) : json({ error: "Recipe not found." }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
}

const postCalls = () => fetchMock.mock.calls.filter(([, options]) => options?.method === "POST");

async function renderLoaded(options) {
  mockApi(options);
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("heading", { name: "Explore recipes" });
  return user;
}

const resultsStatus = () => within(screen.getByRole("region", { name: "Explore recipes" })).getByRole("status");
const listedNames = () =>
  within(screen.getByRole("list", { name: "Matching recipes" }))
    .getAllByRole("button")
    .map((button) => button.querySelector(".recipe-card-title").textContent);

/** Press Tab until `element` has focus, the way a keyboard user would reach it. */
async function tabTo(user, element) {
  for (let i = 0; i < 150 && document.activeElement !== element; i += 1) await user.tab();
  expect(element).toHaveFocus();
}

beforeEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("exploring recipes", () => {
  it("shows the page landmarks, headings and community stats", async () => {
    await renderLoaded();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "axwrld" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Recipe map" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "World map of recipes" })).toBeInTheDocument();

    const stats = screen.getByLabelText("Community so far");
    expect(stats).toHaveTextContent("Recipes3");
    expect(stats).toHaveTextContent("Countries3");
    expect(stats).toHaveTextContent("Contributors2");
  });

  it("lists every recipe with its country, time, dietary tags and how easy it is to source", async () => {
    await renderLoaded();

    expect(resultsStatus()).toHaveTextContent("3 recipes on the map.");
    expect(listedNames()).toEqual(["Jollof rice", "Pierogi", "Misir wot"]);

    const jollof = screen.getByRole("button", { name: /Jollof rice/ });
    expect(jollof).toHaveTextContent("Nigeria · 1 h 15 min · African Students Association");
    expect(jollof).toHaveTextContent("Dairy-free");
    expect(jollof).toHaveTextContent("1 specialty item");
    expect(jollof).toHaveTextContent(
      "2 of 3 are local or at a grocery store; 1 needs a specialty shop or online order.",
    );
    expect(screen.getByRole("button", { name: /Pierogi/ })).toHaveTextContent("Easy to source");
  });

  it("searches by ingredient, ignoring case and accents, and can clear the search", async () => {
    const user = await renderLoaded();

    await user.type(screen.getByLabelText("Search"), "LENTILS");
    expect(listedNames()).toEqual(["Misir wot"]);
    expect(resultsStatus()).toHaveTextContent("1 recipe match out of 3.");

    await user.clear(screen.getByLabelText("Search"));
    await user.type(screen.getByLabelText("Search"), "polánd");
    expect(listedNames()).toEqual(["Pierogi"]);

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByLabelText("Search")).toHaveValue("");
    expect(listedNames()).toHaveLength(3);
  });

  it("filters by dietary needs, country, time, campus group and easy sourcing", async () => {
    const user = await renderLoaded();
    const dietary = screen.getByRole("group", { name: "Dietary needs" });

    await user.click(within(dietary).getByRole("checkbox", { name: "Vegetarian" }));
    expect(listedNames()).toEqual(["Pierogi", "Misir wot"]);
    await user.click(within(dietary).getByRole("checkbox", { name: "Vegan" }));
    expect(listedNames()).toEqual(["Misir wot"]);
    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    await user.selectOptions(screen.getByLabelText("Country"), "Poland");
    expect(listedNames()).toEqual(["Pierogi"]);
    await user.selectOptions(screen.getByLabelText("Country"), "");

    await user.selectOptions(screen.getByLabelText("Time"), "60");
    expect(listedNames()).toEqual(["Misir wot"]);
    await user.selectOptions(screen.getByLabelText("Time"), "0");

    await user.selectOptions(screen.getByLabelText("Campus group"), "African Students Association");
    expect(listedNames()).toEqual(["Jollof rice"]);
    await user.selectOptions(screen.getByLabelText("Campus group"), "");

    await user.click(screen.getByRole("checkbox", { name: /Easy to source only/ }));
    expect(listedNames()).toEqual(["Pierogi"]);
  });

  it("says when nothing matches", async () => {
    const user = await renderLoaded();
    await user.type(screen.getByLabelText("Search"), "sushi");
    expect(screen.getByText("No recipes match these filters. Try removing one.")).toBeInTheDocument();
    expect(resultsStatus()).toHaveTextContent("0 recipes match out of 3.");
  });

  it("invites the first recipe when the map is empty", async () => {
    await renderLoaded({ list: [] });
    expect(screen.getByText("No recipes yet. Be the first to pin a dish from home.")).toBeInTheDocument();
  });

  it("shows a visible error with a retry when recipes cannot be loaded", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const user = userEvent.setup();
    render(<App />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/recipes could not be loaded/i);
    expect(alert).toHaveTextContent(API);

    mockApi();
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("3 recipes on the map.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("lists 40 at a time, and says when the map is at its cap", async () => {
    const list = Array.from({ length: MAP_LIMIT }, (_, i) => ({ ...savedRecipes[1], id: `p${i}`, name: `Recipe ${i}` }));
    const user = await renderLoaded({ list });

    expect(screen.getByText(`Showing the newest ${MAP_LIMIT} recipes on the map.`)).toBeInTheDocument();
    expect(listedNames()).toHaveLength(40);
    await user.click(screen.getByRole("button", { name: `Show more (${MAP_LIMIT - 40} left)` }));
    expect(listedNames()).toHaveLength(80);
  }, 20_000);
});

describe("reading a recipe", () => {
  it("opens the full recipe from the list, with a shareable link, and goes back", async () => {
    const user = await renderLoaded();
    const card = screen.getByRole("button", { name: /Jollof rice/ });

    await user.click(card);

    const detail = screen.getByRole("article");
    const heading = within(detail).getByRole("heading", { level: 2, name: "Jollof rice" });
    expect(heading).toHaveFocus();
    expect(detail).toHaveTextContent("Nigeria · 1 h 15 min · Serves 6");
    expect(within(detail).getByRole("list", { name: "Dietary" })).toHaveTextContent("Dairy-freeGluten-free");
    expect(within(detail).getByRole("heading", { name: "The story" })).toBeInTheDocument();
    expect(detail).toHaveTextContent("Eaten across West Africa.");

    // Ingredients are grouped by where to get them, with the note shown.
    expect(within(detail).getByRole("heading", { name: "Local (1)" })).toBeInTheDocument();
    expect(within(detail).getByRole("heading", { name: "Grocery store (1)" })).toBeInTheDocument();
    expect(within(detail).getByRole("heading", { name: "Specialty or online (1)" })).toBeInTheDocument();
    expect(detail).toHaveTextContent("scotch bonnet · African market");

    const steps = within(detail).getAllByRole("listitem").filter((li) => li.closest("ol"));
    expect(steps.map((li) => li.textContent)).toEqual([
      "Blend the peppers.",
      "Fry the base, then simmer the rice in it.",
    ]);
    expect(detail).toHaveTextContent("Shared by Tolu · African Students Association");
    expect(window.location.search).toBe("?recipe=r1");

    await user.click(within(detail).getByRole("button", { name: /All recipes/ }));
    expect(screen.getByRole("heading", { name: "Explore recipes" })).toBeInTheDocument();
    expect(window.location.search).toBe("");
    await waitFor(() => expect(screen.getByRole("button", { name: /Jollof rice/ })).toHaveFocus());
  });

  it("copies the recipe's link", async () => {
    const user = await renderLoaded();
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

    await user.click(screen.getByRole("button", { name: /Pierogi/ }));
    await user.click(screen.getByRole("button", { name: "Copy link to this recipe" }));

    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/?recipe=r2`);
    expect(await screen.findByText("Link copied.")).toBeInTheDocument();
  });

  it("shows a recipe without a story or name as shared anonymously", async () => {
    const user = await renderLoaded();
    await user.click(screen.getByRole("button", { name: /Pierogi/ }));
    const detail = screen.getByRole("article");
    expect(within(detail).queryByRole("heading", { name: "The story" })).not.toBeInTheDocument();
    expect(detail).toHaveTextContent("Shared anonymously");
  });

  it("opens the recipe named in a shared link", async () => {
    window.history.replaceState(null, "", "/?recipe=r3");
    mockApi();
    render(<App />);
    expect(await screen.findByRole("heading", { level: 2, name: "Misir wot" })).toBeInTheDocument();
  });

  it("fetches a shared recipe that is not in the map's list", async () => {
    const older = { ...savedRecipes[1], id: "old1", name: "Bigos" };
    window.history.replaceState(null, "", "/?recipe=old1");
    mockApi({ extra: [older] });
    render(<App />);
    expect(await screen.findByRole("heading", { level: 2, name: "Bigos" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(`${API}/recipes/old1`, undefined);
  });

  it("explains when a shared link points to a missing recipe", async () => {
    window.history.replaceState(null, "", "/?recipe=gone");
    mockApi();
    render(<App />);
    expect(await screen.findByText(/The shared recipe could not be found/)).toBeInTheDocument();
    expect(window.location.search).toBe("");
    expect(screen.getByRole("heading", { name: "Explore recipes" })).toBeInTheDocument();
  });
});

describe("pinning a recipe", () => {
  async function openForm(user) {
    await user.click(screen.getByRole("button", { name: "Pin a recipe" }));
    return screen.getByRole("complementary", { name: "Pin a recipe" });
  }

  it("opens the form with a pin at the map centre; clicking the map moves the pin", async () => {
    const user = await renderLoaded();
    const form = await openForm(user);

    expect(screen.getByLabelText("Recipe name")).toHaveFocus();
    expect(form).toHaveTextContent(/Pinned at: .*°/);
    expect(screen.getByTitle("New recipe location (drag to move)")).toBeInTheDocument();
    const before = within(form).getByText("Pinned at:").parentElement.textContent;

    fireEvent.click(screen.getByRole("region", { name: "World map of recipes" }), { clientX: 40, clientY: 30 });
    await waitFor(() =>
      expect(within(form).getByText("Pinned at:").parentElement.textContent).not.toBe(before),
    );
  });

  it("does not open the form when the map is clicked while exploring", async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole("region", { name: "World map of recipes" }), { clientX: 40, clientY: 30 });
    expect(screen.queryByRole("complementary", { name: "Pin a recipe" })).not.toBeInTheDocument();
  });

  it("labels every field", async () => {
    const user = await renderLoaded();
    await openForm(user);
    for (const label of [
      "Recipe name",
      "Country or culture",
      "Total time (minutes)",
      "Servings (optional)",
      "Ingredient name",
      "Where to get the new ingredient",
      "Steps",
      "The story behind it (optional)",
      "Your name (optional)",
      "Campus group (optional)",
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
    expect(screen.getByRole("group", { name: "Ingredients" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Dietary (optional)" })).toBeInTheDocument();
  });

  it("adds ingredients with where to get them, edits and removes them", async () => {
    const user = await renderLoaded();
    await openForm(user);
    const input = screen.getByLabelText("Ingredient name");

    await user.selectOptions(screen.getByLabelText("Where to get the new ingredient"), "local");
    await user.type(input, "  Tomato {Enter}");
    await user.selectOptions(screen.getByLabelText("Where to get the new ingredient"), "grocery");
    await user.type(input, "basil, garlic,");
    await user.type(input, "TOMATO");
    await user.click(screen.getByRole("button", { name: "Add" }));

    const rows = () =>
      within(screen.getByRole("list", { name: "Added ingredients" }))
        .getAllByRole("listitem")
        .map((row) => row.querySelector(".ingredient-row-name").textContent);
    expect(rows()).toEqual(["Tomato", "basil", "garlic"]);
    expect(screen.getByLabelText("Where to get Tomato")).toHaveValue("local");
    expect(screen.getByLabelText("Where to get basil")).toHaveValue("grocery");
    expect(screen.getByText("“TOMATO” is already in the list.")).toBeInTheDocument();
    expect(input).toHaveValue("");

    await user.selectOptions(screen.getByLabelText("Where to get basil"), "specialty");
    expect(screen.getByLabelText("Where to get basil")).toHaveValue("specialty");

    await user.click(screen.getByRole("button", { name: "Remove basil" }));
    expect(rows()).toEqual(["Tomato", "garlic"]);
    expect(input).toHaveFocus();
  });

  it("shows validation messages and does not send an incomplete recipe", async () => {
    const user = await renderLoaded();
    await openForm(user);

    await user.click(screen.getByRole("button", { name: "Save recipe" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Please fix 5 fields before saving.");
    expect(screen.getByText("Recipe name is required.")).toBeInTheDocument();
    expect(screen.getByText("Country is required.")).toBeInTheDocument();
    expect(screen.getByText(/Preparation time must be a whole number/)).toBeInTheDocument();
    expect(screen.getByText("Add at least one ingredient.")).toBeInTheDocument();
    expect(screen.getByText("Recipe steps is required.")).toBeInTheDocument();
    const name = screen.getByLabelText("Recipe name");
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription("Recipe name is required.");
    expect(postCalls()).toHaveLength(0);
  });

  it("rejects servings out of range in the form", async () => {
    const user = await renderLoaded();
    await openForm(user);
    await user.type(screen.getByLabelText("Servings (optional)"), "500");
    await user.click(screen.getByRole("button", { name: "Save recipe" }));
    expect(screen.getByText(/Servings must be a whole number between 1 and 100/)).toBeInTheDocument();
  });

  it("shows the server's message when a save is rejected", async () => {
    const user = await renderLoaded({
      onPost: () => json({ error: "Invalid fields: country.", fields: { country: "Country is not recognised." } }, 400),
    });
    await openForm(user);
    await user.type(screen.getByLabelText("Recipe name"), "Pho");
    await user.type(screen.getByLabelText("Country or culture"), "Atlantis");
    await user.type(screen.getByLabelText("Total time (minutes)"), "45");
    await user.type(screen.getByLabelText("Ingredient name"), "noodles");
    await user.type(screen.getByLabelText("Steps"), "Simmer.");

    await user.click(screen.getByRole("button", { name: "Save recipe" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("The recipe was not saved. Invalid fields: country.");
    expect(screen.getByText("Country is not recognised.")).toBeInTheDocument();
    expect(screen.getByLabelText("Country or culture")).toHaveFocus();
    expect(screen.getByRole("complementary", { name: "Pin a recipe" })).toBeInTheDocument();
  });

  it("Escape closes the form and returns focus to the Pin a recipe button", async () => {
    const user = await renderLoaded();
    const button = screen.getByRole("button", { name: "Pin a recipe" });
    await openForm(user);

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("complementary", { name: "Pin a recipe" })).not.toBeInTheDocument();
    expect(screen.queryByTitle("New recipe location (drag to move)")).not.toBeInTheDocument();
    await waitFor(() => expect(button).toHaveFocus());
  });

  it("works from the keyboard alone, sends the full recipe, and opens it once saved", async () => {
    const user = await renderLoaded({ list: [] });
    const pinButton = screen.getByRole("button", { name: "Pin a recipe" });

    await tabTo(user, pinButton);
    await user.keyboard("{Enter}");
    await screen.findByRole("complementary", { name: "Pin a recipe" });
    expect(screen.getByLabelText("Recipe name")).toHaveFocus();

    await user.keyboard("Phở");
    await tabTo(user, screen.getByLabelText("Country or culture"));
    await user.keyboard("Vietnam");
    await tabTo(user, screen.getByLabelText("Total time (minutes)"));
    await user.keyboard("240");
    await tabTo(user, screen.getByLabelText("Servings (optional)"));
    await user.keyboard("6");
    await tabTo(user, screen.getByLabelText("Where to get the new ingredient"));
    await user.selectOptions(document.activeElement, "specialty");
    await tabTo(user, screen.getByLabelText("Ingredient name"));
    await user.keyboard("rice noodles{Enter}");
    await tabTo(user, screen.getByLabelText("Where to get the new ingredient"));
    await user.selectOptions(document.activeElement, "grocery");
    await tabTo(user, screen.getByLabelText("Ingredient name"));
    await user.keyboard("beef{Enter}star anise");
    await tabTo(user, screen.getByLabelText("Steps"));
    await user.keyboard("Simmer the broth.{Enter}Pour over noodles.");
    await tabTo(user, screen.getByRole("checkbox", { name: "Gluten-free" }));
    await user.keyboard(" ");
    await tabTo(user, screen.getByLabelText("The story behind it (optional)"));
    await user.keyboard("My dad's Sunday breakfast.");
    await tabTo(user, screen.getByLabelText("Your name (optional)"));
    await user.keyboard("Minh");
    await tabTo(user, screen.getByLabelText("Campus group (optional)"));
    await user.keyboard("Vietnamese Student Association");
    await tabTo(user, screen.getByRole("button", { name: "Save recipe" }));
    await user.keyboard("{Enter}");

    expect(await screen.findByRole("heading", { level: 2, name: "Phở" })).toBeInTheDocument();
    expect(screen.getByText("Saved “Phở”. It is now on the map. Thanks for sharing!")).toBeInTheDocument();
    expect(window.location.search).toBe("?recipe=new-id");

    expect(postCalls()).toHaveLength(1);
    const sent = JSON.parse(postCalls()[0][1].body);
    expect(sent).toEqual({
      name: "Phở",
      country: "Vietnam",
      prepTimeMinutes: 240,
      servings: 6,
      ingredients: [
        { name: "rice noodles", sourcing: "specialty", note: "" },
        { name: "beef", sourcing: "grocery", note: "" },
        { name: "star anise", sourcing: "grocery", note: "" },
      ],
      steps: "Simmer the broth.\nPour over noodles.",
      story: "My dad's Sunday breakfast.",
      dietary: ["gluten-free"],
      sharedBy: "Minh",
      community: "Vietnamese Student Association",
      location: { lat: expect.any(Number), lng: expect.any(Number) },
    });
    expect(sent.location.lat).toBeCloseTo(20, 0);
    expect(sent.location.lng).toBeCloseTo(10, 0);

    await user.click(screen.getByRole("button", { name: /All recipes/ }));
    expect(listedNames()).toEqual(["Phở"]);
    expect(screen.getByLabelText("Community so far")).toHaveTextContent("Contributors1");
  }, 30_000);

  it("adds a where-to-find note to an ingredient", async () => {
    const user = await renderLoaded();
    await openForm(user);
    await user.type(screen.getByLabelText("Recipe name"), "Elote");
    await user.type(screen.getByLabelText("Country or culture"), "Mexico");
    await user.type(screen.getByLabelText("Total time (minutes)"), "25");
    await user.type(screen.getByLabelText("Ingredient name"), "cotija{Enter}");
    await user.type(screen.getByLabelText("Where to find cotija (optional)"), "Latin market on Main St");
    await user.type(screen.getByLabelText("Steps"), "Grill.");
    await user.click(screen.getByRole("button", { name: "Save recipe" }));

    await screen.findByRole("heading", { level: 2, name: "Elote" });
    const sent = JSON.parse(postCalls()[0][1].body);
    expect(sent.ingredients).toEqual([{ name: "cotija", sourcing: "grocery", note: "Latin market on Main St" }]);
    expect(sent.servings).toBeNull();
    expect(sent.dietary).toEqual([]);
  });
});

describe("review regressions", () => {
  async function openForm(user) {
    await user.click(screen.getByRole("button", { name: "Pin a recipe" }));
    return screen.getByRole("complementary", { name: "Pin a recipe" });
  }

  async function fillRequired(user, { ingredient = true } = {}) {
    await user.type(screen.getByLabelText("Recipe name"), "Misir");
    await user.type(screen.getByLabelText("Country or culture"), "Ethiopia");
    await user.type(screen.getByLabelText("Total time (minutes)"), "50");
    if (ingredient) await user.type(screen.getByLabelText("Ingredient name"), "lentils{Enter}");
    await user.type(screen.getByLabelText("Steps"), "Simmer.");
  }

  it("saves text left in the ingredient box with the source chosen next to it", async () => {
    const user = await renderLoaded();
    await openForm(user);
    await fillRequired(user, { ingredient: false });
    await user.selectOptions(screen.getByLabelText("Where to get the new ingredient"), "specialty");
    await user.type(screen.getByLabelText("Ingredient name"), "berbere");
    await user.click(screen.getByRole("button", { name: "Save recipe" }));

    await screen.findByRole("heading", { level: 2, name: "Misir" });
    expect(JSON.parse(postCalls()[0][1].body).ingredients).toEqual([
      { name: "berbere", sourcing: "specialty", note: "" },
    ]);
  });

  it("asks before Escape or Cancel throws away a started recipe", async () => {
    const confirm = vi.fn().mockReturnValue(false);
    vi.stubGlobal("confirm", confirm);
    const user = await renderLoaded();
    await openForm(user);
    await user.type(screen.getByLabelText("Recipe name"), "Elote");

    await user.keyboard("{Escape}");
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Recipe name")).toHaveValue("Elote");

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("complementary", { name: "Pin a recipe" })).toBeInTheDocument();

    confirm.mockReturnValue(true);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("complementary", { name: "Pin a recipe" })).not.toBeInTheDocument();
  });

  it("lets Escape close a dropdown or suggestion list without closing the form", async () => {
    const confirm = vi.fn().mockReturnValue(true);
    vi.stubGlobal("confirm", confirm);
    const user = await renderLoaded();
    await openForm(user);
    await user.type(screen.getByLabelText("Campus group (optional)"), "Lat{Escape}");
    expect(screen.getByRole("complementary", { name: "Pin a recipe" })).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Campus group (optional)"));
    await user.clear(screen.getByLabelText("Ingredient name"));
    screen.getByLabelText("Where to get the new ingredient").focus();
    await user.keyboard("{Escape}");

    expect(confirm).not.toHaveBeenCalled();
    expect(screen.getByRole("complementary", { name: "Pin a recipe" })).toBeInTheDocument();
  });

  it("points focus at the location, with its error, when there is no pin", async () => {
    const { default: RecipeForm } = await import("./components/RecipeForm.jsx");
    const user = userEvent.setup();
    render(<RecipeForm location={null} onSubmit={vi.fn()} onCancel={vi.fn()} onUseMapCenter={vi.fn()} />);
    await fillRequired(user);
    await user.click(screen.getByRole("button", { name: "Save recipe" }));

    const group = screen.getByRole("group", { name: "Pinned at: No pin yet" });
    expect(group).toHaveFocus();
    expect(group).toHaveAccessibleDescription(/Location must include lat and lng/);
  });

  it("does not let a slow shared link take over after the person picks another recipe", async () => {
    let resolveSlow;
    window.history.replaceState(null, "", "/?recipe=old1");
    mockApi();
    const listFetch = fetchMock;
    vi.stubGlobal(
      "fetch",
      vi.fn((url, options) =>
        url.endsWith("/recipes/old1")
          ? new Promise((resolve) => {
              resolveSlow = () => resolve(json({ ...savedRecipes[1], id: "old1", name: "Bigos" }));
            })
          : listFetch(url, options),
      ),
    );
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole("button", { name: /Pierogi/ }));
    expect(screen.getByRole("heading", { level: 2, name: "Pierogi" })).toBeInTheDocument();

    resolveSlow();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByRole("heading", { level: 2, name: "Pierogi" })).toBeInTheDocument();
    expect(window.location.search).toBe("?recipe=r2");
  });

  it("keeps a shared link when the server fails for a reason other than not found", async () => {
    window.history.replaceState(null, "", "/?recipe=old1");
    mockApi();
    const listFetch = fetchMock;
    vi.stubGlobal(
      "fetch",
      vi.fn((url, options) =>
        url.endsWith("/recipes/old1") ? Promise.resolve(json({ error: "Database is down." }, 500)) : listFetch(url, options),
      ),
    );
    render(<App />);
    expect(await screen.findByText("The shared recipe could not be loaded. Database is down.")).toBeInTheDocument();
    expect(window.location.search).toBe("?recipe=old1");
    expect(screen.getByText(/could not be loaded/)).toHaveClass("notice-error");
  });

  it("keeps the save confirmation in a live region that was already on the page", async () => {
    const user = await renderLoaded();
    const status = within(screen.getByRole("region", { name: "Recipe map" })).getByRole("status");
    expect(status).toHaveTextContent("");
    await openForm(user);
    await fillRequired(user);
    await user.click(screen.getByRole("button", { name: "Save recipe" }));
    await screen.findByRole("heading", { level: 2, name: "Misir" });
    expect(status).toHaveTextContent("Saved “Misir”.");
  });

  it("returns to a card further down the list after Show more", async () => {
    const list = Array.from({ length: 60 }, (_, i) => ({ ...savedRecipes[1], id: `p${i}`, name: `Recipe ${i}` }));
    const user = await renderLoaded({ list });
    await user.click(screen.getByRole("button", { name: "Show more (20 left)" }));
    await user.click(screen.getByRole("button", { name: /Recipe 55/ }));
    await user.click(screen.getByRole("button", { name: /All recipes/ }));

    expect(listedNames()).toHaveLength(60);
    await waitFor(() => expect(screen.getByRole("button", { name: /Recipe 55/ })).toHaveFocus());
  });
});
