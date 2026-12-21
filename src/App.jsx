import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { placeFor, placeKey, placeLabel, publicLocation } from "../shared/geo.js";
import { MAP_LIMIT } from "../shared/limits.js";
import { createRecipe, fetchRecipe, fetchRecipes } from "./api.js";
import DiscoverView, { PAGE_SIZE } from "./components/DiscoverView.jsx";
import PlaceView from "./components/PlaceView.jsx";
import RecipeDetail from "./components/RecipeDetail.jsx";
import RecipeForm from "./components/RecipeForm.jsx";
import Welcome, { DiceIcon } from "./components/Welcome.jsx";
import {
  EMPTY_FILTERS,
  communityStats,
  countryActivity,
  filterRecipes,
  pickSurprise,
  placeActivity,
  sortRecipes,
} from "./filters.js";
import { useWorldData } from "./world/useWorldData.js";

// The globe engine is large; load it alongside the world data instead of before the first paint.
const GlobeWorld = lazy(() => import("./components/GlobeWorld.jsx"));

const ENTERED_KEY = "axwrld:entered";

function readParams() {
  const params = new URLSearchParams(window.location.search);
  return { recipe: params.get("recipe"), country: params.get("country"), place: params.get("place") };
}

/** Keep ?recipe, ?country and ?place in step with what is open, so any view can be shared. */
function writeParams({ recipe, country, place } = {}) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries({ recipe, country, place })) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  window.history.replaceState(null, "", url);
}

function shareUrlFor(recipeId) {
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("recipe", recipeId);
  return url.toString();
}

function initiallyEntered() {
  const { recipe, country, place } = readParams();
  if (recipe || country || place) return true;
  try {
    return localStorage.getItem(ENTERED_KEY) === "1";
  } catch {
    return false;
  }
}

const isPhone = () => window.matchMedia?.("(max-width: 720px)").matches ?? false;

export default function App() {
  const worldData = useWorldData();
  const world = worldData.status === "ready" ? worldData.world : null;
  const [entered, setEntered] = useState(initiallyEntered);

  const [recipes, setRecipes] = useState([]);
  const [loadState, setLoadState] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [shown, setShown] = useState(PAGE_SIZE);
  // What the sheet shows: discover, place (a city), country, recipe, or the share form.
  const [view, setView] = useState({ name: "discover" });
  const [draft, setDraft] = useState(null);
  const [focus, setFocus] = useState(null);
  const [spin, setSpin] = useState(null);
  const [notice, setNotice] = useState({ text: "", error: false });
  const [sheetOpen, setSheetOpen] = useState(true);
  const deepLinkHandled = useRef(false);
  const pendingDeepLink = useRef(null);
  const returnFocusRef = useRef(null);
  const sheetRef = useRef(null);
  const lastSurprise = useRef(null);

  const showNotice = (text, error = false) => setNotice({ text, error });

  const loadRecipes = useCallback(async () => {
    setLoadState("loading");
    try {
      setRecipes(await fetchRecipes());
      setLoadState("ready");
    } catch (error) {
      setLoadError(error.message);
      setLoadState("error");
    }
  }, []);

  useEffect(() => {
    loadRecipes();
  }, [loadRecipes]);

  const stats = useMemo(() => communityStats(recipes), [recipes]);
  const matches = useMemo(() => sortRecipes(filterRecipes(recipes, filters), filters.sort), [recipes, filters]);
  const activity = useMemo(() => placeActivity(entered ? matches : []), [matches, entered]);
  const activeCountries = useMemo(
    () => new Set(entered ? matches.map((recipe) => recipe.place?.code).filter(Boolean) : []),
    [matches, entered],
  );
  const topCountries = useMemo(() => countryActivity(recipes).slice(0, 10), [recipes]);
  const countryNames = useMemo(
    () => new Map(world ? world.countries.features.map((f) => [f.properties.code, f.properties.name]) : []),
    [world],
  );

  const selectedRecipe = view.name === "recipe" ? recipes.find((recipe) => recipe.id === view.id) ?? null : null;

  // The sheet covers the left of the map on a desktop, the bottom on a phone; fly-to keeps targets clear of it.
  const padding = useMemo(() => {
    // On a phone the welcome card sits at the bottom, so the globe turns in the space above it.
    if (!entered) return { top: 0, bottom: isPhone() ? Math.round(window.innerHeight * 0.5) : 0, left: 0, right: 0 };
    return isPhone()
      ? { top: 70, bottom: Math.round(window.innerHeight * 0.45), left: 0, right: 0 }
      : { top: 0, bottom: 0, left: 430, right: 0 };
  }, [entered]);

  const flyTo = useCallback((location, zoom = 4) => {
    setFocus({ location, zoom, key: `${location.lat},${location.lng}:${Date.now()}` });
  }, []);

  const countryCenter = useCallback(
    (code) => {
      const inCountry = recipes.filter((recipe) => recipe.place?.code === code);
      if (inCountry.length) return inCountry[0].location;
      const city = world?.cities.find((item) => item.code === code);
      return city ? { lat: city.lat, lng: city.lng } : null;
    },
    [recipes, world],
  );

  function enter() {
    setEntered(true);
    try {
      localStorage.setItem(ENTERED_KEY, "1");
    } catch {
      // Private browsing: the welcome screen just shows again next time.
    }
  }

  function backToWelcome() {
    setEntered(false);
    setView({ name: "discover" });
    setSpin(null);
    try {
      localStorage.removeItem(ENTERED_KEY);
    } catch {
      // ignore
    }
    writeParams({});
  }

  // Open the recipe, country or place named in a shared link once everything has loaded.
  useEffect(() => {
    if (!entered || loadState !== "ready" || !world || deepLinkHandled.current) return;
    deepLinkHandled.current = true;
    const { recipe: recipeId, country, place } = readParams();
    if (!recipeId) {
      if (country && countryNames.has(country)) {
        setView({ name: "country", code: country });
        const center = countryCenter(country);
        if (center) flyTo(center, 3.4);
      } else if (place) {
        const entry = placeActivity(recipes).get(place);
        if (entry) {
          setView({ name: "place", key: place });
          flyTo(entry.location, 5);
        }
      }
      return;
    }
    const known = recipes.find((recipe) => recipe.id === recipeId);
    if (known) {
      setView({ name: "recipe", id: recipeId, from: { name: "discover" } });
      flyTo(known.location, 5);
      return;
    }
    pendingDeepLink.current = recipeId;
    fetchRecipe(recipeId)
      .then((recipe) => {
        if (pendingDeepLink.current !== recipeId) return;
        pendingDeepLink.current = null;
        setRecipes((current) => (current.some((item) => item.id === recipe.id) ? current : [...current, recipe]));
        setView({ name: "recipe", id: recipe.id, from: { name: "discover" } });
        flyTo(recipe.location, 5);
      })
      .catch((error) => {
        if (pendingDeepLink.current !== recipeId) return;
        pendingDeepLink.current = null;
        if (error.status === 404) {
          writeParams({});
          showNotice("That shared dish could not be found. It may have been removed.", true);
        } else {
          showNotice(`That shared dish could not be loaded. ${error.message}`, true);
        }
      });
  }, [entered, loadState, world, recipes, countryNames, countryCenter, flyTo]);

  function go(next) {
    pendingDeepLink.current = null;
    setView(next);
    setSheetOpen(true);
    showNotice("");
    writeParams({
      recipe: next.name === "recipe" ? next.id : null,
      country: next.name === "country" ? next.code : null,
      place: next.name === "place" ? next.key : null,
    });
    requestAnimationFrame(() => sheetRef.current?.scrollTo?.({ top: 0 }));
  }

  function openRecipe(id) {
    const recipe = recipes.find((item) => item.id === id);
    go({ name: "recipe", id, from: view.name === "recipe" ? view.from : view });
    if (recipe) flyTo(recipe.location, 5);
  }

  function openPlace(key) {
    const entry = placeActivity(recipes).get(key);
    go({ name: "place", key });
    if (entry) flyTo(entry.location, 5);
  }

  function openCountry(code) {
    go({ name: "country", code });
    const center = countryCenter(code);
    if (center) flyTo(center, 3.4);
  }

  // "More from …" on a dish: its city when it has one, otherwise its country.
  function openRecipePlace(place) {
    if (place.city) openPlace(placeKey(place));
    else openCountry(place.code);
  }

  function back(from) {
    const target = from ?? { name: "discover" };
    go(target);
    if (target.name === "discover") {
      requestAnimationFrame(() => document.getElementById("discover-search")?.focus({ preventScroll: true }));
    }
  }

  function handleCountryClick(code) {
    if (view.name === "form") return;
    openCountry(code);
  }

  function handlePlaceClick(key) {
    if (view.name === "form") return;
    openPlace(key);
  }

  function startSharing(event, location = null) {
    if (view.name === "form") {
      document.getElementById("recipe-name")?.focus();
      return;
    }
    returnFocusRef.current = event?.currentTarget ?? null;
    setDraft(location);
    go({ name: "form", from: view });
  }

  // A pin jumps to the nearest city as it is placed, so people see that their exact spot is
  // never shared. Out at sea it stays put, and the form says why it cannot be saved.
  const cityLevel = useCallback(
    (location) => {
      if (!world) return location;
      const place = placeFor(world, location);
      return place ? publicLocation(world, location, place) : location;
    },
    [world],
  );

  function pickLocation(location) {
    setDraft(cityLevel(location));
  }

  function chooseLocationFromForm(location) {
    const safe = cityLevel(location);
    setDraft(safe);
    flyTo(safe, 5);
  }

  function closeForm() {
    go(view.from ?? { name: "discover" });
    setDraft(null);
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    requestAnimationFrame(() => target?.isConnected && target.focus());
  }

  async function saveRecipe(recipe) {
    const saved = await createRecipe(recipe);
    setRecipes((current) => [saved, ...current].slice(0, MAP_LIMIT));
    returnFocusRef.current = null;
    setDraft(null);
    go({ name: "recipe", id: saved.id, from: { name: "discover" } });
    flyTo(saved.location, 5);
    showNotice(`Pinned “${saved.name}” in ${placeLabel(saved.place) || "the world"}. Thanks for sharing!`);
  }

  // Surprise me: a random matching dish (a random country first, then a dish there).
  function surprise() {
    if (spin) return;
    enter();
    const pick = pickSurprise(matches.length ? matches : recipes, { avoidId: lastSurprise.current });
    if (!pick) {
      showNotice("Nothing to spin to yet. Share the first dish!", true);
      return;
    }
    lastSurprise.current = pick.id;
    if (view.name === "form") setDraft(null);
    setView((current) => (current.name === "form" ? { name: "discover" } : current));
    showNotice("");
    // On a phone, lower the sheet so the spin can be seen.
    if (isPhone()) setSheetOpen(false);
    setSpin({ location: pick.location, key: `${pick.id}:${Date.now()}`, recipeId: pick.id });
  }

  function handleSpinEnd() {
    const landed = spin && recipes.find((recipe) => recipe.id === spin.recipeId);
    setSpin(null);
    if (!landed) return;
    go({ name: "recipe", id: landed.id, from: { name: "discover" }, surprise: true });
    showNotice(`You landed in ${placeLabel(landed.place)}. Tonight: ${landed.name}.`);
  }

  // "/" jumps to search.
  useEffect(() => {
    function onKey(event) {
      if (event.key === "/" && entered && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) {
        event.preventDefault();
        if (view.name !== "discover") go({ name: "discover" });
        requestAnimationFrame(() => document.getElementById("discover-search")?.focus());
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  let sheet = null;
  if (entered) {
    if (loadState === "loading" || worldData.status === "loading") {
      sheet = <p className="sheet-message">Loading the globe…</p>;
    } else if (loadState === "error" || worldData.status === "error") {
      sheet = (
        <div className="sheet-message" role="alert">
          <p>{loadState === "error" ? `Dishes could not be loaded. ${loadError}` : "The globe could not be loaded."}</p>
          <button type="button" className="btn btn-quiet" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      );
    } else if (view.name === "form") {
      sheet = (
        <RecipeForm
          world={world}
          location={draft}
          onLocationChange={chooseLocationFromForm}
          onSubmit={saveRecipe}
          onCancel={closeForm}
          communities={stats.communities}
        />
      );
    } else if (selectedRecipe) {
      const from = view.from ?? { name: "discover" };
      const fromLabel =
        from.name === "place"
          ? placeActivity(recipes).get(from.key)?.name
          : from.name === "country"
            ? countryNames.get(from.code)
            : null;
      sheet = (
        <RecipeDetail
          recipe={selectedRecipe}
          onBack={() => back(from)}
          backLabel={fromLabel ?? "Discover"}
          onOpenPlace={openRecipePlace}
          onSpinAgain={view.surprise ? surprise : undefined}
          shareUrl={shareUrlFor(selectedRecipe.id)}
        />
      );
    } else if (view.name === "place") {
      const inPlace = matches.filter((recipe) => recipe.place && placeKey(recipe.place) === view.key);
      const any = recipes.find((recipe) => recipe.place && placeKey(recipe.place) === view.key);
      const title = any?.place.city || any?.place.country || "This place";
      sheet = (
        <PlaceView
          title={title}
          eyebrow={any?.place.city ? any.place.country : "Country"}
          recipes={inPlace}
          onOpenRecipe={openRecipe}
          onShareHere={(event) => startSharing(event, any?.location ?? null)}
          onBack={() => back({ name: "discover" })}
        />
      );
    } else if (view.name === "country") {
      const name = countryNames.get(view.code) ?? "This country";
      sheet = (
        <PlaceView
          title={name}
          eyebrow="Country"
          recipes={matches.filter((recipe) => recipe.place?.code === view.code)}
          onOpenRecipe={openRecipe}
          onShareHere={(event) => startSharing(event, countryCenter(view.code))}
          onBack={() => back({ name: "discover" })}
          showPlace
        />
      );
    } else {
      sheet = (
        <DiscoverView
          recipes={matches}
          total={recipes.length}
          stats={stats}
          topCountries={topCountries}
          filters={filters}
          onFiltersChange={(next) => {
            setFilters(next);
            setShown(PAGE_SIZE);
          }}
          shown={shown}
          onShowMore={() => setShown((count) => count + PAGE_SIZE)}
          onOpenRecipe={openRecipe}
          onOpenCountry={openCountry}
          onSurprise={surprise}
          spinning={Boolean(spin)}
        />
      );
    }
  }

  const selectedKey =
    view.name === "place" ? view.key : selectedRecipe?.place ? placeKey(selectedRecipe.place) : null;

  return (
    <div className={`app${entered ? " in-world" : " at-welcome"}${spin ? " is-spinning" : ""}`}>
      {world && (
        <Suspense fallback={null}>
          <GlobeWorld
            countries={world.countries}
            activity={activity}
            activeCountries={activeCountries}
            selectedKey={entered ? selectedKey : null}
            selectedCountry={entered && view.name === "country" ? view.code : null}
            draft={entered && view.name === "form" ? draft : undefined}
            onPlaceClick={handlePlaceClick}
            onCountryClick={handleCountryClick}
            onPick={pickLocation}
            idle={!entered}
            focus={focus}
            spin={spin}
            onSpinEnd={handleSpinEnd}
            padding={padding}
          />
        </Suspense>
      )}

      {!entered && (
        <Welcome
          onExplore={enter}
          onSurprise={surprise}
          dishCount={loadState === "ready" ? recipes.length : 0}
          countryCount={stats.regions}
        />
      )}

      {entered && (
        <>
          <header className="topbar glass">
            <button type="button" className="topbar-campus" onClick={backToWelcome} aria-label="axwrld home">
              <span className="wordmark">axwrld</span>
            </button>
            <div className="topbar-actions">
              <button
                type="button"
                className="btn btn-quiet btn-small"
                onClick={surprise}
                disabled={Boolean(spin) || loadState !== "ready"}
              >
                <DiceIcon /> {spin ? "Spinning…" : "Surprise me"}
              </button>
              <button type="button" className="btn btn-primary btn-small" onClick={(event) => startSharing(event)}>
                {view.name === "form" ? "Back to your dish" : "Share a dish"}
              </button>
            </div>
          </header>

          <main
            ref={sheetRef}
            className={`sheet glass${sheetOpen ? "" : " is-collapsed"}`}
            aria-label={
              view.name === "form"
                ? "Share a dish"
                : view.name === "recipe"
                  ? "Dish"
                  : view.name === "place" || view.name === "country"
                    ? "Place"
                    : "Discover"
            }
          >
            <button
              type="button"
              className="sheet-grabber"
              onClick={() => setSheetOpen((open) => !open)}
              aria-expanded={sheetOpen}
              aria-label={sheetOpen ? "Show more of the globe" : "Show the panel"}
            >
              <span aria-hidden="true" />
            </button>
            <p className={notice.text ? `notice${notice.error ? " notice-error" : ""}` : "visually-hidden"} role="status">
              {notice.text}
            </p>
            {view.name === "form" && (
              <p className="sheet-hint">
                Tap the globe to pin where your dish is from. Pins sit on the nearest city, never your street.
              </p>
            )}
            <div className="sheet-body" key={`${view.name}:${view.id ?? view.code ?? view.key ?? ""}`}>
              {sheet}
            </div>
          </main>
        </>
      )}
    </div>
  );
}
