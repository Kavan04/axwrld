import { readFileSync } from "node:fs";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.jsx";

// jsdom has no WebGL, so the globe is replaced by a stand-in that shows what it was given
// and lets a test tap a country, a marker or a spot, or finish a spin.
vi.mock("./components/GlobeWorld.jsx", () => ({
  default: function FakeGlobe(props) {
    window.__globe = props;
    return (
      <div
        data-testid="globe"
        data-idle={String(props.idle)}
        data-selected={props.selectedKey ?? ""}
        data-country={props.selectedCountry ?? ""}
        data-spinning={props.spin ? "yes" : "no"}
        data-draft={props.draft ? `${props.draft.lat},${props.draft.lng}` : String(props.draft)}
      >
        {[...props.activity.entries()].map(([key, info]) => (
          <span key={key} data-testid="marker">
            {info.name}: {info.count} by {info.people.join(", ")}
          </span>
        ))}
        <span data-testid="tinted">{[...props.activeCountries].sort().join(",")}</span>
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

const COUNTRIES = readFileSync("public/world/countries.geojson", "utf8");
const CITIES = readFileSync("public/world/cities.json", "utf8");

const ing = (name, sourcing = "grocery", note = "") => ({ name, sourcing, note });
const base = { servings: null, story: "", dietary: [], community: "", hasPhoto: false };

const savedRecipes = [
  {
    ...base,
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
    location: { lat: 36.8, lng: 10.18 },
    place: { city: "Tunis", country: "Tunisia", code: "TUN" },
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
    sharedBy: "axwrld starter set",
    location: { lat: 50.06, lng: 19.94 },
    place: { city: "Kraków", country: "Poland", code: "POL" },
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
    location: { lat: 36.81, lng: 10.17 },
    place: { city: "Tunis", country: "Tunisia", code: "TUN" },
  },
  {
    ...base,
    id: "r4",
    name: "Crème brûlée",
    country: "France",
    prepTimeMinutes: 240,
    ingredients: [ing("cream"), ing("vanilla pod", "specialty")],
    steps: "Bake the custard, chill, torch the sugar.",
    sharedBy: "Élodie",
    location: { lat: 46.5, lng: 2.5 },
    place: { city: "", country: "France", code: "FRA" },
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
 * POST /recipes is answered by `onPost` (by default it echoes the body with an id).
 * The world files come from public/.
 */
function mockApi({ list = savedRecipes, extra = [], onPost, recipesFail = false } = {}) {
  fetchMock = vi.fn(async (url, options = {}) => {
    const method = options.method || "GET";
    if (url.endsWith("/world/countries.geojson")) return json(COUNTRIES);
    if (url.endsWith("/world/cities.json")) return json(CITIES);
    if (method === "POST") {
      expect(url).toBe(`${API}/recipes`);
      const body = JSON.parse(options.body);
      if (onPost) return onPost(body);
      const { placeName, photo, ...rest } = body;
      return json({ ...rest, id: "new-id", hasPhoto: Boolean(photo) }, 201);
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

/** Render on the globe (as a returning visitor or a shared link would be). */
async function renderGlobe({ url = "/", ...options } = {}) {
  localStorage.setItem("axwrld:entered", "1");
  window.history.replaceState(null, "", url);
  mockApi(options);
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("heading", { name: "Discover" });
  return user;
}

const discover = () => screen.getByRole("region", { name: "Discover" });
const resultsStatus = () => within(discover()).getByRole("status");
const listedNames = () =>
  within(screen.getByRole("list", { name: "Dishes" }))
    .getAllByRole("button")
    .map((button) => button.querySelector(".recipe-row-title").textContent);
const globe = () => window.__globe;
const finishSpin = () => act(() => globe().onSpinEnd(globe().spin.key));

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

describe("the welcome screen", () => {
  it("shows the turning globe, then explores it", async () => {
    mockApi();
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole("heading", { name: "Taste the world." })).toBeInTheDocument();
    expect(await screen.findByText("4 dishes from 3 countries so far")).toBeInTheDocument();
    expect(await screen.findByTestId("globe")).toHaveAttribute("data-idle", "true");
    expect(screen.queryAllByTestId("marker")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Explore the globe" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Explore the globe" }));
    expect(await screen.findByRole("heading", { name: "Discover" })).toBeInTheDocument();
    expect(screen.getByTestId("globe")).toHaveAttribute("data-idle", "false");
    expect(localStorage.getItem("axwrld:entered")).toBe("1");
  });

  it("goes straight to a spin with Surprise me", async () => {
    mockApi();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("4 dishes from 3 countries so far");
    await user.click(screen.getByRole("button", { name: "Surprise me" }));
    expect(screen.getByTestId("globe")).toHaveAttribute("data-spinning", "yes");
    finishSpin();
    expect(await screen.findByText(/^You landed in /)).toBeInTheDocument();
  });

  it("is remembered, and the wordmark leads back to it", async () => {
    const user = await renderGlobe();
    await user.click(screen.getByRole("button", { name: "axwrld home" }));
    expect(screen.getByRole("heading", { name: "Taste the world." })).toBeInTheDocument();
    expect(localStorage.getItem("axwrld:entered")).toBeNull();
  });
});

describe("discovering dishes on the globe", () => {
  it("shows counts, markers per place, tinted countries and who shared what where", async () => {
    await renderGlobe();

    expect(within(discover()).getByText("4 dishes from 4 cultures, pinned in 3 countries")).toBeInTheDocument();
    expect(listedNames()).toEqual(["Shakshuka", "Pierogi", "Misir wot", "Crème brûlée"]);
    const josh = screen.getByRole("button", { name: /Shakshuka/ });
    expect(josh).toHaveTextContent("Josh · Tunis, Tunisia");
    expect(josh.querySelector("img")).toHaveAttribute("src", `${API}/recipes/r1/photo`);
    expect(screen.getByRole("button", { name: /Pierogi/ })).toHaveTextContent("axwrld starter recipe · Kraków, Poland");
    expect(screen.getByRole("button", { name: /Crème brûlée/ })).toHaveTextContent("Élodie · France");

    expect(screen.getAllByTestId("marker").map((marker) => marker.textContent)).toEqual([
      "Tunis, Tunisia: 2 by Josh, Hana",
      "Kraków, Poland: 1 by axwrld starter set",
      "France: 1 by Élodie",
    ]);
    expect(screen.getByTestId("tinted")).toHaveTextContent("FRA,POL,TUN");
    const cooking = screen.getByRole("heading", { name: "Countries cooking" }).closest("section");
    expect(within(cooking).getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Tunisia2 dishes",
      "France1 dish",
      "Poland1 dish",
    ]);
  });

  it("searches dishes, people, places and ingredients, ignoring case and accents", async () => {
    const user = await renderGlobe();
    const search = screen.getByRole("searchbox", { name: "Search dishes, people and places" });

    await user.type(search, "josh");
    expect(listedNames()).toEqual(["Shakshuka"]);
    expect(resultsStatus()).toHaveTextContent("1 dish match");

    await user.clear(search);
    await user.type(search, "tunis");
    expect(listedNames()).toEqual(["Shakshuka", "Misir wot"]);
    expect(screen.getAllByTestId("marker")).toHaveLength(1);
    expect(screen.getByTestId("tinted")).toHaveTextContent(/^TUN$/);

    await user.clear(search);
    await user.type(search, "krakow");
    expect(listedNames()).toEqual(["Pierogi"]);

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

  it("filters by diet, time, culture and easy sourcing, and updates the globe", async () => {
    const user = await renderGlobe();

    await user.click(screen.getByRole("checkbox", { name: "Vegan" }));
    expect(listedNames()).toEqual(["Misir wot"]);
    expect(screen.getAllByTestId("marker").map((marker) => marker.textContent)).toEqual(["Tunis, Tunisia: 1 by Hana"]);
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

  it("sorts by newest, quickest, easiest to source and name", async () => {
    const user = await renderGlobe();
    const sort = screen.getByRole("combobox", { name: "Sort" });
    expect(sort).toHaveValue("newest");
    await user.selectOptions(sort, "quickest");
    expect(listedNames()).toEqual(["Shakshuka", "Misir wot", "Pierogi", "Crème brûlée"]);
    expect(screen.getByRole("heading", { name: "All dishes" })).toBeInTheDocument();
    await user.selectOptions(sort, "easiest");
    expect(listedNames()[0]).toBe("Pierogi");
    await user.selectOptions(sort, "name");
    expect(listedNames()).toEqual(["Crème brûlée", "Misir wot", "Pierogi", "Shakshuka"]);
    // Sorting is not a filter: nothing to clear.
    expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
  });

  it("says when nothing matches", async () => {
    const user = await renderGlobe();
    await user.type(screen.getByRole("searchbox", { name: "Search dishes, people and places" }), "zzz");
    expect(screen.getByText("Nothing matches these filters. Try removing one.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Surprise me Spin to a random dish/ })).toBeDisabled();
  });

  it("invites the first dish when nobody has pinned one yet", async () => {
    await renderGlobe({ list: [] });
    expect(screen.getByText("Nobody has pinned a dish yet. Be the first.")).toBeInTheDocument();
    expect(screen.queryByText("Countries cooking")).not.toBeInTheDocument();
  });

  it("shows a visible error with a retry when dishes cannot be loaded", async () => {
    localStorage.setItem("axwrld:entered", "1");
    mockApi({ recipesFail: true });
    render(<App />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Dishes could not be loaded. Could not reach the recipe server/);
    expect(within(alert).getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("lists 30 at a time", async () => {
    const many = Array.from({ length: 65 }, (_, i) => ({ ...savedRecipes[2], id: `m${i}`, name: `Dish ${i}` }));
    const user = await renderGlobe({ list: many });
    expect(listedNames()).toHaveLength(30);
    await user.click(screen.getByRole("button", { name: "Show more (35)" }));
    expect(listedNames()).toHaveLength(60);
    await user.click(screen.getByRole("button", { name: "Show more (5)" }));
    expect(listedNames()).toHaveLength(65);
  });

  it("jumps to search with /", async () => {
    const user = await renderGlobe();
    await user.click(screen.getByRole("button", { name: /Shakshuka/ }));
    await screen.findByRole("heading", { name: "Shakshuka" });
    document.activeElement.blur();
    await user.keyboard("/");
    await waitFor(() =>
      expect(screen.getByRole("searchbox", { name: "Search dishes, people and places" })).toHaveFocus(),
    );
  });
});

describe("Surprise me", () => {
  it("spins the globe to a random dish, then opens it, and can spin again", async () => {
    const user = await renderGlobe();
    await user.click(screen.getByRole("button", { name: /Surprise me Spin to a random country/ }));

    expect(screen.getByTestId("globe")).toHaveAttribute("data-spinning", "yes");
    expect(screen.getByRole("button", { name: /Spinning the globe/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Spinning…" })).toBeDisabled();
    const target = globe().spin.location;
    expect(savedRecipes.some((recipe) => recipe.location.lat === target.lat && recipe.location.lng === target.lng)).toBe(true);

    finishSpin();
    expect(screen.getByTestId("globe")).toHaveAttribute("data-spinning", "no");
    const heading = await screen.findByRole("heading", { level: 2, name: /Shakshuka|Pierogi|Misir wot|Crème brûlée/ });
    expect(screen.getByText(/^You landed in .+\. Tonight: .+\.$/)).toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get("recipe")).toBeTruthy();

    const first = heading.textContent;
    await user.click(screen.getByRole("button", { name: "Spin again" }));
    finishSpin();
    await waitFor(() => expect(screen.getByRole("heading", { level: 2 }).textContent).not.toBe(first));
  });

  it("lands only on dishes that match the filters", async () => {
    const user = await renderGlobe();
    await user.click(screen.getByRole("checkbox", { name: "Vegan" }));
    for (let i = 0; i < 3; i += 1) {
      await user.click(
        screen.queryByRole("button", { name: /Surprise me Spin to a random dish/ }) ??
          screen.getByRole("button", { name: "Spin again" }),
      );
      finishSpin();
      expect(await screen.findByRole("heading", { name: "Misir wot" })).toBeInTheDocument();
    }
  });
});

describe("exploring a country or a place", () => {
  it("opens a country tapped on the globe, with its dishes and people", async () => {
    const user = await renderGlobe();
    act(() => globe().onCountryClick("TUN"));

    expect(await screen.findByRole("heading", { name: "Tunisia" })).toBeInTheDocument();
    expect(screen.getByText("2 dishes from Tunisia, Ethiopia")).toBeInTheDocument();
    expect(screen.getByText(/Josh and Hana\s+share here/)).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Dishes from Tunisia" })).getAllByRole("button")).toHaveLength(2);
    expect(screen.getByTestId("globe")).toHaveAttribute("data-country", "TUN");
    expect(new URLSearchParams(window.location.search).get("country")).toBe("TUN");

    await user.click(screen.getByRole("button", { name: "Discover" }));
    expect(screen.getByRole("heading", { name: "Discover" })).toBeInTheDocument();
    expect(window.location.search).toBe("");
  });

  it("opens a country with nothing pinned yet and invites a dish from there", async () => {
    const user = await renderGlobe();
    act(() => globe().onCountryClick("JPN"));
    expect(await screen.findByRole("heading", { name: "Japan" })).toBeInTheDocument();
    expect(screen.getByText("No dishes pinned here yet.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Share a dish from Japan" }));
    expect(await screen.findByRole("heading", { name: "Share a dish" })).toBeInTheDocument();
    expect(screen.getByText(/Pinned in .*Japan/)).toBeInTheDocument();
  });

  it("opens a place from its marker, names one person correctly and leaves the starter set out", async () => {
    await renderGlobe();
    act(() => globe().onPlaceClick("FRA:"));
    expect(await screen.findByRole("heading", { name: "France" })).toBeInTheDocument();
    expect(screen.getByText(/Élodie\s+shares here/)).toBeInTheDocument();
    act(() => globe().onPlaceClick("POL:Kraków"));
    await screen.findByRole("heading", { name: "Kraków" });
    expect(screen.getByText("Poland")).toBeInTheDocument();
    expect(screen.queryByText(/shares? here/)).not.toBeInTheDocument();
    expect(screen.getByTestId("globe")).toHaveAttribute("data-selected", "POL:Kraków");
  });

  it("opens from the Countries cooking row", async () => {
    const user = await renderGlobe();
    await user.click(screen.getByRole("button", { name: /^Poland/ }));
    expect(await screen.findByRole("heading", { name: "Poland" })).toBeInTheDocument();
  });

  it("opens the country or place named in a shared link", async () => {
    localStorage.setItem("axwrld:entered", "1");
    window.history.replaceState(null, "", "/?country=FRA");
    mockApi();
    const { unmount } = render(<App />);
    expect(await screen.findByRole("heading", { name: "France" })).toBeInTheDocument();
    unmount();

    window.history.replaceState(null, "", `/?place=${encodeURIComponent("TUN:Tunis")}`);
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Tunis" })).toBeInTheDocument();
  });

  it("skips the welcome screen for a shared link", async () => {
    window.history.replaceState(null, "", "/?recipe=r3");
    mockApi();
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Misir wot" })).toBeInTheDocument();
  });
});

describe("reading a dish", () => {
  it("opens the dish with its person, place, story, ingredients and steps, and goes back", async () => {
    const user = await renderGlobe();
    await user.click(screen.getByRole("button", { name: /Shakshuka/ }));

    const heading = await screen.findByRole("heading", { name: "Shakshuka" });
    expect(heading).toHaveFocus();
    expect(new URLSearchParams(window.location.search).get("recipe")).toBe("r1");
    expect(screen.getByText("from Tunis, Tunisia")).toBeInTheDocument();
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
    expect(screen.getByTestId("globe")).toHaveAttribute("data-selected", "TUN:Tunis");
    expect(screen.queryByRole("button", { name: "Spin again" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Discover" }));
    expect(await screen.findByRole("heading", { name: "Discover" })).toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get("recipe")).toBeNull();
  });

  it("goes back to the country it was opened from, and on to more from its place", async () => {
    const user = await renderGlobe();
    act(() => globe().onCountryClick("TUN"));
    await screen.findByRole("heading", { name: "Tunisia" });
    await user.click(screen.getByRole("button", { name: /Misir wot/ }));
    await screen.findByRole("heading", { name: "Misir wot" });

    await user.click(screen.getByRole("button", { name: "Tunisia" }));
    expect(await screen.findByRole("heading", { name: "Tunisia" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Shakshuka/ }));
    await user.click(await screen.findByRole("button", { name: /More from Tunis/ }));
    expect(await screen.findByRole("heading", { name: "Tunis" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Discover" }));
    await user.click(screen.getByRole("button", { name: /Crème brûlée/ }));
    await user.click(await screen.findByRole("button", { name: /More from France/ }));
    expect(await screen.findByRole("heading", { name: "France" })).toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get("country")).toBe("FRA");
  });

  it("credits starter recipes to axwrld and shows a letter when there is no photo", async () => {
    const user = await renderGlobe();
    await user.click(screen.getByRole("button", { name: /Pierogi/ }));
    await screen.findByRole("heading", { name: "Pierogi" });
    expect(screen.getByText("axwrld starter recipe")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Pierogi" })).not.toBeInTheDocument();
  });

  it("copies the dish's link", async () => {
    const user = await renderGlobe();
    // After userEvent.setup(), which installs its own clipboard.
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await user.click(screen.getByRole("button", { name: /Shakshuka/ }));
    await user.click(await screen.findByRole("button", { name: "Copy link to this dish" }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/?recipe=r1`);
    expect(await screen.findByText("Link copied.")).toBeInTheDocument();
  });

  it("fetches a shared dish that is not in the list", async () => {
    window.history.replaceState(null, "", "/?recipe=old1");
    mockApi({ extra: [{ ...savedRecipes[2], id: "old1", name: "Old dish" }] });
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Old dish" })).toBeInTheDocument();
  });

  it("explains when a shared link points to a missing dish, and drops it from the address", async () => {
    await renderGlobe({ url: "/?recipe=gone" });
    expect(
      await screen.findByText("That shared dish could not be found. It may have been removed."),
    ).toBeInTheDocument();
    expect(window.location.search).toBe("");
  });

  it("keeps a shared link when the server fails for another reason", async () => {
    window.history.replaceState(null, "", "/?recipe=r9");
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
    window.history.replaceState(null, "", "/?recipe=slow");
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
    await screen.findByRole("heading", { name: "Discover" });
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
    const user = await renderGlobe(options);
    await user.click(screen.getByRole("button", { name: "Share a dish" }));
    await screen.findByRole("heading", { name: "Share a dish" });
    return user;
  }

  async function fillRequired(user) {
    await user.type(screen.getByLabelText("Recipe name"), "Tea");
    await user.type(screen.getByLabelText("Where it's from"), "Chengdu, China");
    await user.type(screen.getByLabelText("Total time (minutes)"), "5");
    await user.type(screen.getByLabelText("Steps"), "Brew.");
    await user.type(screen.getByLabelText("Your name"), "Li");
  }

  it("labels every field, starts at the dish name, and lets the globe pick", async () => {
    await openForm();
    expect(screen.getByLabelText("Recipe name")).toHaveFocus();
    for (const label of [
      "Culture or country",
      "Where it's from",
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
    expect(screen.getByText("No pin yet")).toBeInTheDocument();
    expect(
      screen.getByText("Tap the globe to pin where your dish is from. Pins sit on the nearest city, never your street."),
    ).toBeInTheDocument();
    expect(screen.getByTestId("globe")).toHaveAttribute("data-draft", "null");
    expect(document.querySelectorAll("#city-options option").length).toBeGreaterThan(1000);
  });

  it("pins the place from a city search, and fills in the culture", async () => {
    const user = await openForm();
    await user.type(screen.getByLabelText("Where it's from"), "Lagos, Nigeria");
    expect(screen.getByText("Pinned in Lagos, Nigeria")).toBeInTheDocument();
    expect(screen.getByLabelText("Culture or country")).toHaveValue("Nigeria");
    expect(screen.getByTestId("globe").dataset.draft).toMatch(/^6\.\d+,3\.\d+$/);
  });

  it("pins the place where the globe is tapped, and keeps a culture already written", async () => {
    const user = await openForm();
    await user.type(screen.getByLabelText("Culture or country"), "Ethiopia");
    act(() => globe().onPick({ lat: 38.9, lng: -77.04 }));
    expect(screen.getByText("Pinned in Washington, D.C., United States")).toBeInTheDocument();
    expect(screen.getByLabelText("Culture or country")).toHaveValue("Ethiopia");
    // Tapping a country while sharing pins it rather than leaving the form.
    act(() => globe().onCountryClick("JPN"));
    expect(screen.getByRole("heading", { name: "Share a dish" })).toBeInTheDocument();
  });

  it("moves a tapped pin to the nearest city, so the exact spot is never shown or sent", async () => {
    await openForm();
    act(() => globe().onPick({ lat: 6.5301, lng: 3.3712 }));
    expect(screen.getByTestId("globe")).toHaveAttribute("data-draft", "6.4452,3.3896");
    expect(screen.getByText("Pinned in Lagos, Nigeria")).toBeInTheDocument();
  });

  it("says when the pin is out at sea", async () => {
    const user = await openForm();
    act(() => globe().onPick({ lat: -30, lng: -140 }));
    expect(screen.getByText("Pinned in the open sea")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Recipe name"), "Sea soup");
    await user.click(screen.getByRole("button", { name: "Share dish" }));
    expect(screen.getByText("That spot is out at sea. Pick a place on land or near a city.")).toBeInTheDocument();
  });

  it("shows what is missing, focuses it, and sends nothing", async () => {
    const user = await openForm();
    await user.click(screen.getByRole("button", { name: "Share dish" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Please fix 7 fields before saving.");
    expect(screen.getByLabelText("Recipe name")).toHaveFocus();
    expect(screen.getByText("Pick where this dish is from: search for a city or tap the globe.")).toBeInTheDocument();
    expect(screen.getByText("Your name is required.")).toBeInTheDocument();
    expect(screen.getByLabelText("Where it's from")).toHaveAttribute("aria-invalid", "true");
    expect(postCalls()).toHaveLength(0);
  });

  it("works from the keyboard alone, sends the dish with its place, and opens it", async () => {
    const user = await openForm();
    await user.keyboard("Shakshuka");
    await user.tab();
    await user.keyboard("Tunisia");
    await user.tab();
    expect(screen.getByLabelText("Where it's from")).toHaveFocus();
    await user.keyboard("Tunis, Tunisia");
    await tabTo(user, screen.getByLabelText("Place name (optional)"));
    await user.keyboard("La Marsa");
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
    const sent = JSON.parse(postCalls()[0][1].body);
    expect(sent).toEqual({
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
      location: { lat: expect.any(Number), lng: expect.any(Number) },
      placeName: "La Marsa",
      place: { city: "La Marsa", country: "Tunisia", code: "TUN" },
      photo: "",
    });
    expect(sent.location.lat).toBeCloseTo(36.8, 0);
    expect(screen.getByText("Pinned “Shakshuka” in La Marsa, Tunisia. Thanks for sharing!")).toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get("recipe")).toBe("new-id");
    expect(localStorage.getItem("axwrld:sharedBy")).toBe("Josh");
    expect(screen.getByTestId("globe")).toHaveAttribute("data-draft", "undefined");
  });

  it("remembers your name for next time without counting it as unsaved work", async () => {
    localStorage.setItem("axwrld:sharedBy", "Josh");
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = await openForm();
    expect(screen.getByLabelText("Your name")).toHaveValue("Josh");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(confirm).not.toHaveBeenCalled();
    expect(await screen.findByRole("heading", { name: "Discover" })).toBeInTheDocument();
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
      onPost: () => json({ error: "Invalid fields: location.", fields: { location: "That spot is out at sea." } }, 400),
    });
    await fillRequired(user);
    await user.type(screen.getByLabelText("Ingredient name"), "tea{Enter}");
    await user.click(screen.getByRole("button", { name: "Share dish" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("The recipe was not saved. Invalid fields: location.");
    expect(screen.getByText("That spot is out at sea.")).toBeInTheDocument();
    expect(screen.getByLabelText("Where it's from")).toHaveFocus();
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
    expect(await screen.findByRole("heading", { name: "Discover" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Share a dish" })).toHaveFocus());
    expect(screen.getByTestId("globe")).toHaveAttribute("data-draft", "undefined");
    confirm.mockRestore();
  });

  it("lets Escape close the city suggestions without closing the form", async () => {
    const user = await openForm();
    await user.type(screen.getByLabelText("Where it's from"), "Lag");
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

  it("stops the share when Surprise me is pressed, and spins instead", async () => {
    const user = await openForm();
    await user.click(screen.getByRole("button", { name: "Surprise me" }));
    expect(screen.getByTestId("globe")).toHaveAttribute("data-spinning", "yes");
    expect(screen.getByTestId("globe")).toHaveAttribute("data-draft", "undefined");
  });
});
