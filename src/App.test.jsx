import { readFileSync } from "node:fs";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.jsx";

// jsdom has no WebGL, so the 3D campus is replaced by a stand-in that shows what it was
// given and lets a test "tap" a building the way a person would on the real map.
vi.mock("./components/CampusWorld.jsx", () => ({
  default: function FakeWorld(props) {
    window.__world = props;
    return (
      <div data-testid="world" data-selected={props.selectedPlaceId ?? ""} data-idle={String(props.idle)}>
        {[...props.activity.entries()].map(([id, info]) => (
          <span key={id} data-testid="marker">
            {info.name}: {info.count} by {info.people.join(", ")}
          </span>
        ))}
      </div>
    );
  },
}));

vi.mock("./photo.js", () => ({
  photoToDataUrl: vi.fn(async (file) => {
    if (file.name === "bad.gif") throw new Error("Choose a JPEG, PNG or WebP photo.");
    return "data:image/jpeg;base64,AAAA";
  }),
}));

const BUILDINGS = readFileSync("public/campuses/unt/buildings.geojson", "utf8");
const BOUNDARY = readFileSync("public/campuses/unt/boundary.geojson", "utf8");

const CRUMLEY = { id: "way/256787473", name: "Crumley Hall", code: "CRUM", kind: "residence" };
const BRUCE = { id: "way/256787474", name: "Bruce Hall", code: "BRUC", kind: "residence" };
const UNION = { id: "way/518915908", name: "University Union", code: "UU", kind: "union" };
const WILLIS = "way/256766443";

const ing = (name, sourcing = "grocery", note = "") => ({ name, sourcing, note });
const base = { servings: null, story: "", dietary: [], community: "", campus: "unt", hasPhoto: false };
const at = (place) => ({ place, location: { lat: 33.21, lng: -97.15 } });

const savedRecipes = [
  {
    ...base,
    ...at(CRUMLEY),
    id: "r1",
    name: "Shakshuka",
    country: "Tunisia",
    prepTimeMinutes: 30,
    servings: 2,
    ingredients: [ing("eggs"), ing("tomatoes", "local"), ing("harissa", "specialty", "Aldi has it")],
    steps: "Soften the onion.\nSimmer tomatoes and harissa.\nCrack in the eggs.",
    story: "My mum made this every Sunday.",
    dietary: ["vegetarian", "gluten-free"],
    sharedBy: "Josh",
    community: "Jewish Student Union",
    hasPhoto: true,
  },
  {
    ...base,
    ...at(BRUCE),
    id: "r2",
    name: "Pierogi",
    country: "Poland",
    prepTimeMinutes: 90,
    ingredients: [ing("flour"), ing("potato", "local")],
    steps: "Make the dough, fill, boil.",
    dietary: ["vegetarian"],
    sharedBy: "axwrld starter set",
  },
  {
    ...base,
    ...at(CRUMLEY),
    id: "r3",
    name: "Misir wot",
    country: "Ethiopia",
    prepTimeMinutes: 50,
    ingredients: [ing("red lentils"), ing("berbere", "specialty")],
    steps: "Cook onions.\nAdd berbere.\nSimmer lentils.",
    dietary: ["vegetarian", "vegan", "dairy-free"],
    sharedBy: "Hana",
  },
  {
    ...base,
    ...at(UNION),
    id: "r4",
    name: "Crème brûlée",
    country: "France",
    prepTimeMinutes: 240,
    ingredients: [ing("cream"), ing("vanilla pod", "specialty")],
    steps: "Bake the custard, chill, torch the sugar.",
    sharedBy: "Élodie",
  },
  // A recipe from another campus never shows on UNT.
  {
    ...base,
    ...at(CRUMLEY),
    id: "x1",
    name: "Elsewhere stew",
    country: "Peru",
    prepTimeMinutes: 20,
    ingredients: [ing("corn")],
    steps: "Stew.",
    sharedBy: "Zed",
    campus: "other",
  },
];

const json = (body, status = 200) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const API = "http://localhost:5050";
let fetchMock;

/**
 * Mock the network. GET /recipes returns `list`; GET /recipes/:id looks in `extra` then `list`;
 * POST /recipes is answered by `onPost` (by default it echoes the body with an id and the place).
 * The campus files come from public/.
 */
function mockApi({ list = savedRecipes, extra = [], onPost, recipesFail = false } = {}) {
  fetchMock = vi.fn(async (url, options = {}) => {
    const method = options.method || "GET";
    if (url.endsWith("/campuses/unt/buildings.geojson")) return json(BUILDINGS);
    if (url.endsWith("/campuses/unt/boundary.geojson")) return json(BOUNDARY);
    if (method === "POST") {
      expect(url).toBe(`${API}/recipes`);
      const body = JSON.parse(options.body);
      if (onPost) return onPost(body);
      const { placeId, photo, ...rest } = body;
      return json({ ...rest, id: "new-id", place: { ...CRUMLEY, id: placeId }, hasPhoto: Boolean(photo) }, 201);
    }
    if (url === `${API}/recipes`) {
      if (recipesFail) throw new TypeError("Failed to fetch");
      return json(list);
    }
    const id = decodeURIComponent(url.slice(`${API}/recipes/`.length));
    const found = [...extra, ...list].find((recipe) => recipe.id === id);
    return found ? json(found) : json({ error: "Recipe not found." }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
}

const postCalls = () => fetchMock.mock.calls.filter(([, options]) => options?.method === "POST");

/** Render already on UNT (as a returning visitor or a shared link would be). */
async function renderCampus({ url = "/?campus=unt", ...options } = {}) {
  window.history.replaceState(null, "", url);
  mockApi(options);
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("heading", { name: "Discover UNT" });
  return user;
}

const discover = () => screen.getByRole("region", { name: "Discover UNT" });
const resultsStatus = () => within(discover()).getByRole("status");
const listedNames = () =>
  within(screen.getByRole("list", { name: "Dishes" }))
    .getAllByRole("button")
    .map((button) => button.querySelector(".recipe-row-title").textContent);
const tapBuilding = (placeId) => act(() => window.__world.onPlaceClick(placeId));

/** Press Tab until `element` has focus, the way a keyboard user would reach it. */
async function tabTo(user, element) {
  for (let i = 0; i < 200 && document.activeElement !== element; i += 1) await user.tab();
  expect(element).toHaveFocus();
}

beforeEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("choosing a campus", () => {
  it("starts on the welcome screen over the circling campus, then picks a campus", async () => {
    mockApi();
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole("heading", { name: "Taste your campus." })).toBeInTheDocument();
    expect(await screen.findByTestId("world")).toHaveAttribute("data-idle", "true");
    expect(screen.queryAllByTestId("marker")).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "Browse your campus" }));
    expect(screen.getByRole("heading", { name: "Choose your campus" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Find your campus" })).toHaveFocus();
    const unt = await screen.findByRole("button", { name: /University of North Texas.*4 dishes shared/ });

    await user.click(unt);
    expect(await screen.findByRole("heading", { name: "Discover UNT" })).toBeInTheDocument();
    expect(screen.getByTestId("world")).toHaveAttribute("data-idle", "false");
    expect(new URLSearchParams(window.location.search).get("campus")).toBe("unt");
    expect(localStorage.getItem("axwrld:campus")).toBe("unt");
  });

  it("says when no campus matches the search, and goes back", async () => {
    mockApi();
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Browse your campus" }));
    const search = screen.getByRole("searchbox", { name: "Find your campus" });
    await user.type(search, "hogwarts");
    expect(screen.getByText("No campus matches “hogwarts”.")).toBeInTheDocument();
    await user.clear(search);
    await user.type(search, "denton");
    expect(screen.getByRole("button", { name: /University of North Texas/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("button", { name: "Browse your campus" })).toHaveFocus();
  });

  it("remembers the campus, and the campus button leads back to the picker", async () => {
    localStorage.setItem("axwrld:campus", "unt");
    mockApi();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { name: "Discover UNT" });

    await user.click(screen.getByRole("button", { name: "University of North Texas. Change campus" }));
    expect(screen.getByRole("heading", { name: "Taste your campus." })).toBeInTheDocument();
    expect(localStorage.getItem("axwrld:campus")).toBeNull();
    expect(window.location.search).toBe("");
  });
});

describe("discovering dishes on campus", () => {
  it("shows only this campus: counts, places on the map, and who shared what where", async () => {
    await renderCampus();

    expect(within(discover()).getByText("4 dishes from 4 cultures in 3 places")).toBeInTheDocument();
    expect(listedNames()).toEqual(["Shakshuka", "Pierogi", "Misir wot", "Crème brûlée"]);
    const josh = screen.getByRole("button", { name: /Shakshuka/ });
    expect(josh).toHaveTextContent("Josh · Crumley Hall");
    expect(josh).toHaveTextContent("Tunisia · 30 min");
    expect(josh.querySelector("img")).toHaveAttribute("src", `${API}/recipes/r1/photo`);
    expect(screen.getByRole("button", { name: /Pierogi/ })).toHaveTextContent("axwrld starter recipe · Bruce Hall");

    expect(screen.getAllByTestId("marker").map((marker) => marker.textContent)).toEqual([
      "Crumley Hall: 2 by Josh, Hana",
      "Bruce Hall: 1 by axwrld starter set",
      "University Union: 1 by Élodie",
    ]);
    const kitchens = screen.getByRole("heading", { name: "Busy kitchens" }).closest("section");
    expect(within(kitchens).getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Crumley Hall2 dishes · Residence hall",
      "Bruce Hall1 dish · Residence hall",
      "University Union1 dish · Student union",
    ]);
  });

  it("searches dishes, people, halls and ingredients, ignoring case and accents", async () => {
    const user = await renderCampus();
    const search = screen.getByRole("searchbox", { name: "Search dishes, people and places" });

    await user.type(search, "josh");
    expect(listedNames()).toEqual(["Shakshuka"]);
    expect(resultsStatus()).toHaveTextContent("1 dish match");

    await user.clear(search);
    await user.type(search, "crumley");
    expect(listedNames()).toEqual(["Shakshuka", "Misir wot"]);
    expect(screen.getAllByTestId("marker")).toHaveLength(1);

    await user.clear(search);
    await user.type(search, "CREME");
    expect(listedNames()).toEqual(["Crème brûlée"]);

    await user.clear(search);
    await user.type(search, "berbere");
    expect(listedNames()).toEqual(["Misir wot"]);

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(search).toHaveValue("");
    expect(listedNames()).toHaveLength(4);
  });

  it("filters by diet, time, culture and easy sourcing, and updates the map", async () => {
    const user = await renderCampus();

    await user.click(screen.getByRole("checkbox", { name: "Vegan" }));
    expect(listedNames()).toEqual(["Misir wot"]);
    expect(screen.getAllByTestId("marker").map((marker) => marker.textContent)).toEqual(["Crumley Hall: 1 by Hana"]);
    await user.click(screen.getByRole("checkbox", { name: "Vegan" }));

    await user.click(screen.getByRole("checkbox", { name: "30 min or less" }));
    expect(listedNames()).toEqual(["Shakshuka"]);
    await user.click(screen.getByRole("checkbox", { name: "30 min or less" }));

    await user.selectOptions(screen.getByRole("combobox", { name: "Culture" }), "Poland");
    expect(listedNames()).toEqual(["Pierogi"]);
    await user.selectOptions(screen.getByRole("combobox", { name: "Culture" }), "");

    await user.click(screen.getByRole("checkbox", { name: "Easy to source" }));
    expect(listedNames()).toEqual(["Pierogi"]);
  });

  it("says when nothing matches", async () => {
    const user = await renderCampus();
    await user.type(screen.getByRole("searchbox", { name: "Search dishes, people and places" }), "zzz");
    expect(screen.getByText("Nothing matches these filters. Try removing one.")).toBeInTheDocument();
  });

  it("invites the first dish when nobody has shared on this campus yet", async () => {
    await renderCampus({ list: [] });
    expect(screen.getByText("Nobody has shared a dish here yet. Be the first.")).toBeInTheDocument();
    expect(screen.queryByText("Busy kitchens")).not.toBeInTheDocument();
  });

  it("shows a visible error with a retry when dishes cannot be loaded", async () => {
    window.history.replaceState(null, "", "/?campus=unt");
    mockApi({ recipesFail: true });
    render(<App />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Dishes could not be loaded. Could not reach the recipe server/);
    expect(within(alert).getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("lists 30 at a time", async () => {
    const many = Array.from({ length: 65 }, (_, i) => ({ ...savedRecipes[2], id: `m${i}`, name: `Dish ${i}` }));
    const user = await renderCampus({ list: many });
    expect(listedNames()).toHaveLength(30);
    await user.click(screen.getByRole("button", { name: "Show more (35)" }));
    expect(listedNames()).toHaveLength(60);
    await user.click(screen.getByRole("button", { name: "Show more (5)" }));
    expect(listedNames()).toHaveLength(65);
  });

  it("jumps to search with /", async () => {
    const user = await renderCampus();
    await user.click(screen.getByRole("button", { name: /Shakshuka/ }));
    await screen.findByRole("heading", { name: "Shakshuka" });
    document.activeElement.blur();
    await user.keyboard("/");
    await waitFor(() =>
      expect(screen.getByRole("searchbox", { name: "Search dishes, people and places" })).toHaveFocus(),
    );
  });
});

describe("exploring a building", () => {
  it("opens a building from the map with its dishes and the people who cook there", async () => {
    const user = await renderCampus();
    tapBuilding(CRUMLEY.id);

    expect(await screen.findByRole("heading", { name: "Crumley Hall" })).toBeInTheDocument();
    expect(screen.getByText("Residence hall · CRUM")).toBeInTheDocument();
    expect(screen.getByText("2 dishes from Tunisia, Ethiopia")).toBeInTheDocument();
    expect(screen.getByText(/Josh and Hana\s+cook here/)).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Dishes at Crumley Hall" })).getAllByRole("button")).toHaveLength(2);
    expect(screen.getByTestId("world")).toHaveAttribute("data-selected", CRUMLEY.id);
    expect(new URLSearchParams(window.location.search).get("place")).toBe(CRUMLEY.id);

    await user.click(screen.getByRole("button", { name: "Discover" }));
    expect(screen.getByRole("heading", { name: "Discover UNT" })).toBeInTheDocument();
    expect(window.location.search).toBe("?campus=unt");
  });

  it("names one person correctly and leaves the starter set out of the people", async () => {
    await renderCampus();
    tapBuilding(UNION.id);
    expect(await screen.findByText(/Élodie\s+cooks here/)).toBeInTheDocument();
    tapBuilding(BRUCE.id);
    await screen.findByRole("heading", { name: "Bruce Hall" });
    expect(screen.queryByText(/cooks? here/)).not.toBeInTheDocument();
  });

  it("opens a building with nothing shared yet and invites a dish from there", async () => {
    const user = await renderCampus();
    tapBuilding(WILLIS);
    expect(await screen.findByRole("heading", { name: "Willis Library" })).toBeInTheDocument();
    expect(screen.getByText("No dishes shared here yet.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Share a dish from Willis Library" }));
    expect(await screen.findByRole("heading", { name: "Share a dish" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Where on campus" })).toHaveValue(WILLIS);
  });

  it("opens from the busy kitchens strip", async () => {
    const user = await renderCampus();
    await user.click(screen.getByRole("button", { name: /^Bruce Hall/ }));
    expect(await screen.findByRole("heading", { name: "Bruce Hall" })).toBeInTheDocument();
  });

  it("opens the building named in a shared link", async () => {
    window.history.replaceState(null, "", `/?campus=unt&place=${encodeURIComponent(UNION.id)}`);
    mockApi();
    render(<App />);
    expect(await screen.findByRole("heading", { name: "University Union" })).toBeInTheDocument();
  });
});

describe("reading a dish", () => {
  it("opens the dish with its person, place, story, ingredients and steps, and goes back", async () => {
    const user = await renderCampus();
    await user.click(screen.getByRole("button", { name: /Shakshuka/ }));

    const heading = await screen.findByRole("heading", { name: "Shakshuka" });
    expect(heading).toHaveFocus();
    expect(new URLSearchParams(window.location.search).get("recipe")).toBe("r1");
    expect(screen.getByText("cooks at Crumley Hall")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Shakshuka" })).toHaveAttribute("src", `${API}/recipes/r1/photo`);
    const about = within(screen.getByRole("list", { name: "About this dish" }));
    expect(about.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "30 min",
      "Serves 2",
      "Vegetarian",
      "Gluten-free",
    ]);
    expect(screen.getByText("My mum made this every Sunday.")).toBeInTheDocument();
    expect(screen.getByText(/Aldi has it/)).toBeInTheDocument();
    const steps = screen.getByRole("heading", { name: "Cooking steps" }).closest("section");
    expect(within(steps).getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByText("Shared with Jewish Student Union")).toBeInTheDocument();
    expect(screen.getByTestId("world")).toHaveAttribute("data-selected", CRUMLEY.id);

    await user.click(screen.getByRole("button", { name: "Discover" }));
    expect(await screen.findByRole("heading", { name: "Discover UNT" })).toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get("recipe")).toBeNull();
  });

  it("goes back to the building it was opened from, and on to more from that place", async () => {
    const user = await renderCampus();
    tapBuilding(CRUMLEY.id);
    await screen.findByRole("heading", { name: "Crumley Hall" });
    await user.click(screen.getByRole("button", { name: /Misir wot/ }));
    await screen.findByRole("heading", { name: "Misir wot" });

    await user.click(screen.getByRole("button", { name: "Crumley Hall" }));
    expect(await screen.findByRole("heading", { name: "Crumley Hall" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Shakshuka/ }));
    await user.click(await screen.findByRole("button", { name: /More from Crumley Hall/ }));
    expect(await screen.findByRole("heading", { name: "Crumley Hall" })).toBeInTheDocument();
  });

  it("credits starter recipes to axwrld and shows a letter when there is no photo", async () => {
    const user = await renderCampus();
    await user.click(screen.getByRole("button", { name: /Pierogi/ }));
    await screen.findByRole("heading", { name: "Pierogi" });
    expect(screen.getByText("axwrld starter recipe")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Pierogi" })).not.toBeInTheDocument();
  });

  it("copies the dish's link", async () => {
    const user = await renderCampus();
    // After userEvent.setup(), which installs its own clipboard.
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await user.click(screen.getByRole("button", { name: /Shakshuka/ }));
    await user.click(await screen.findByRole("button", { name: "Copy link to this dish" }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/?campus=unt&recipe=r1`);
    expect(await screen.findByText("Link copied.")).toBeInTheDocument();
  });

  it("opens the dish named in a shared link", async () => {
    window.history.replaceState(null, "", "/?campus=unt&recipe=r3");
    mockApi();
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Misir wot" })).toBeInTheDocument();
  });

  it("fetches a shared dish that is not in the list", async () => {
    window.history.replaceState(null, "", "/?campus=unt&recipe=old1");
    mockApi({ extra: [{ ...savedRecipes[2], id: "old1", name: "Old dish" }] });
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Old dish" })).toBeInTheDocument();
  });

  it("explains when a shared link points to a missing dish, and drops it from the address", async () => {
    await renderCampus({ url: "/?campus=unt&recipe=gone" });
    expect(
      await screen.findByText("That shared dish could not be found. It may have been removed."),
    ).toBeInTheDocument();
    expect(window.location.search).toBe("?campus=unt");
  });

  it("keeps a shared link when the server fails for another reason", async () => {
    window.history.replaceState(null, "", "/?campus=unt&recipe=r9");
    mockApi();
    const inner = fetchMock.getMockImplementation();
    fetchMock.mockImplementation(async (url, options) =>
      url === `${API}/recipes/r9` ? json({ error: "Database is down." }, 500) : inner(url, options),
    );
    render(<App />);
    expect(await screen.findByText("That shared dish could not be loaded. Database is down.")).toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get("recipe")).toBe("r9");
  });

  it("does not let a slow shared link take over after the person opens something else", async () => {
    let release;
    window.history.replaceState(null, "", "/?campus=unt&recipe=slow");
    mockApi();
    const inner = fetchMock.getMockImplementation();
    fetchMock.mockImplementation(async (url, options) => {
      if (url === `${API}/recipes/slow`) {
        await new Promise((resolve) => {
          release = resolve;
        });
        return json({ ...savedRecipes[2], id: "slow", name: "Slow dish" });
      }
      return inner(url, options);
    });
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { name: "Discover UNT" });
    await waitFor(() => expect(release).toBeTypeOf("function"));
    await user.click(screen.getByRole("button", { name: /Pierogi/ }));
    await screen.findByRole("heading", { name: "Pierogi" });
    await act(async () => release());
    expect(screen.getByRole("heading", { name: "Pierogi" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Slow dish" })).not.toBeInTheDocument();
  });
});

describe("sharing a dish", () => {
  async function openForm(options) {
    const user = await renderCampus(options);
    await user.click(screen.getByRole("button", { name: "Share a dish" }));
    await screen.findByRole("heading", { name: "Share a dish" });
    return user;
  }

  async function fillRequired(user) {
    await user.type(screen.getByLabelText("Recipe name"), "Tea");
    await user.type(screen.getByLabelText("Culture or country"), "China");
    await user.selectOptions(screen.getByRole("combobox", { name: "Where on campus" }), CRUMLEY.id);
    await user.type(screen.getByLabelText("Total time (minutes)"), "5");
    await user.type(screen.getByLabelText("Steps"), "Brew.");
    await user.type(screen.getByLabelText("Your name"), "Li");
  }

  it("labels every field and starts at the dish name", async () => {
    await openForm();
    expect(screen.getByLabelText("Recipe name")).toHaveFocus();
    for (const label of [
      "Culture or country",
      "Where on campus",
      "Total time (minutes)",
      "Servings (optional)",
      "Steps",
      "The story behind it (optional)",
      "Your name",
      "Campus group (optional)",
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
    expect(screen.getByRole("group", { name: "Dietary (optional)" })).toBeInTheDocument();
    const places = screen.getByRole("combobox", { name: "Where on campus" });
    expect(within(places).getByRole("group", { name: "Residence hall" })).toBeInTheDocument();
    expect(within(places).getByRole("option", { name: "Crumley Hall" })).toBeInTheDocument();
    expect(within(places).getAllByRole("option").length).toBeGreaterThan(100);
  });

  it("shows what is missing, focuses it, and sends nothing", async () => {
    const user = await openForm();
    await user.click(screen.getByRole("button", { name: "Share dish" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Please fix 7 fields before saving.");
    expect(screen.getByLabelText("Recipe name")).toHaveFocus();
    expect(screen.getByText("Choose where on campus you're sharing this.")).toBeInTheDocument();
    expect(screen.getByText("Your name is required.")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Where on campus" })).toHaveAttribute("aria-invalid", "true");
    expect(postCalls()).toHaveLength(0);
  });

  it("picks the place when a building is tapped on the map while sharing", async () => {
    await openForm();
    tapBuilding(UNION.id);
    expect(screen.getByRole("combobox", { name: "Where on campus" })).toHaveValue(UNION.id);
    expect(screen.getByRole("heading", { name: "Share a dish" })).toBeInTheDocument();
    expect(screen.getByTestId("world")).toHaveAttribute("data-selected", UNION.id);
  });

  it("works from the keyboard alone, sends the dish to its campus place, and opens it", async () => {
    const user = await openForm();
    await user.keyboard("Shakshuka");
    await user.tab();
    await user.keyboard("Tunisia");
    await user.tab();
    expect(screen.getByRole("combobox", { name: "Where on campus" })).toHaveFocus();
    await user.selectOptions(screen.getByRole("combobox", { name: "Where on campus" }), CRUMLEY.id);
    await tabTo(user, screen.getByLabelText("Total time (minutes)"));
    await user.keyboard("30");
    await tabTo(user, screen.getByLabelText("Ingredient name"));
    await user.keyboard("eggs{Enter}tomatoes{Enter}");
    await tabTo(user, screen.getByLabelText("Steps"));
    await user.keyboard("Simmer.{Enter}Crack eggs.");
    await tabTo(user, screen.getByRole("checkbox", { name: "Vegetarian" }));
    await user.keyboard(" ");
    await tabTo(user, screen.getByLabelText("Your name"));
    await user.keyboard("Josh");
    await tabTo(user, screen.getByRole("button", { name: "Share dish" }));
    await user.keyboard("{Enter}");

    expect(await screen.findByRole("heading", { name: "Shakshuka" })).toBeInTheDocument();
    expect(postCalls()).toHaveLength(1);
    expect(JSON.parse(postCalls()[0][1].body)).toEqual({
      name: "Shakshuka",
      country: "Tunisia",
      prepTimeMinutes: 30,
      servings: null,
      ingredients: [ing("eggs"), ing("tomatoes")],
      steps: "Simmer.\nCrack eggs.",
      story: "",
      dietary: ["vegetarian"],
      sharedBy: "Josh",
      community: "",
      campus: "unt",
      placeId: CRUMLEY.id,
      place: { id: CRUMLEY.id, name: "Crumley Hall", code: "CRUM", kind: "residence" },
      location: expect.objectContaining({ lat: expect.any(Number), lng: expect.any(Number) }),
      photo: "",
    });
    expect(screen.getByText("Shared “Shakshuka” at Crumley Hall. Thanks!")).toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get("recipe")).toBe("new-id");
    expect(localStorage.getItem("axwrld:sharedBy")).toBe("Josh");
  });

  it("remembers your name for next time without counting it as unsaved work", async () => {
    localStorage.setItem("axwrld:sharedBy", "Josh");
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = await openForm();
    expect(screen.getByLabelText("Your name")).toHaveValue("Josh");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(confirm).not.toHaveBeenCalled();
    expect(await screen.findByRole("heading", { name: "Discover UNT" })).toBeInTheDocument();
    confirm.mockRestore();
  });

  it("explains a photo it cannot use", async () => {
    await openForm();
    const input = document.getElementById("recipe-photo");
    fireEvent.change(input, { target: { files: [new File(["x"], "bad.gif", { type: "image/gif" })] } });
    expect(await screen.findByText("Choose a JPEG, PNG or WebP photo.")).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("attaches a photo and sends it, and can remove it", async () => {
    const user = await openForm();
    const input = document.getElementById("recipe-photo");
    await user.upload(input, new File(["x"], "dish.jpg", { type: "image/jpeg" }));
    expect(await screen.findByRole("img", { name: "Your dish" })).toHaveAttribute("src", "data:image/jpeg;base64,AAAA");
    await user.click(screen.getByRole("button", { name: "Remove photo" }));
    expect(screen.queryByRole("img", { name: "Your dish" })).not.toBeInTheDocument();

    await user.upload(input, new File(["x"], "dish.jpg", { type: "image/jpeg" }));
    await screen.findByRole("img", { name: "Your dish" });
    await fillRequired(user);
    await user.type(screen.getByLabelText("Ingredient name"), "tea{Enter}");
    await user.click(screen.getByRole("button", { name: "Share dish" }));
    await screen.findByRole("heading", { name: "Tea" });
    expect(JSON.parse(postCalls()[0][1].body).photo).toBe("data:image/jpeg;base64,AAAA");
  });

  it("shows the server's message when a share is rejected", async () => {
    const user = await openForm({
      onPost: () =>
        json({ error: "Invalid fields: place.", fields: { place: "That place isn't on this campus." } }, 400),
    });
    await fillRequired(user);
    await user.type(screen.getByLabelText("Ingredient name"), "tea{Enter}");
    await user.click(screen.getByRole("button", { name: "Share dish" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("The recipe was not saved. Invalid fields: place.");
    expect(screen.getByText("That place isn't on this campus.")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Where on campus" })).toHaveFocus();
  });

  it("asks before Escape or Cancel throws away a started dish, and returns focus", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = await openForm();
    await user.type(screen.getByLabelText("Recipe name"), "Soup");
    await user.keyboard("{Escape}");
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("heading", { name: "Share a dish" })).toBeInTheDocument();

    confirm.mockReturnValue(true);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(await screen.findByRole("heading", { name: "Discover UNT" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Share a dish" })).toHaveFocus());
    confirm.mockRestore();
  });

  it("lets Escape close a dropdown without closing the form", async () => {
    const user = await openForm();
    screen.getByRole("combobox", { name: "Where on campus" }).focus();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("heading", { name: "Share a dish" })).toBeInTheDocument();
  });

  it("saves text left in the ingredient box with the source chosen next to it", async () => {
    const user = await openForm();
    await fillRequired(user);
    await user.selectOptions(screen.getByLabelText("Where to get the new ingredient"), "specialty");
    await user.type(screen.getByLabelText("Ingredient name"), "oolong");
    await user.click(screen.getByRole("button", { name: "Share dish" }));
    await screen.findByRole("heading", { name: "Tea" });
    expect(JSON.parse(postCalls()[0][1].body).ingredients).toEqual([ing("oolong", "specialty")]);
  });
});
