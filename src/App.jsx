import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CAMPUSES, findCampus } from "../shared/campuses.js";
import { MAP_LIMIT } from "../shared/limits.js";
import { createRecipe, fetchRecipe, fetchRecipes } from "./api.js";
import { useCampusData } from "./campus/useCampusData.js";
import DiscoverView, { PAGE_SIZE } from "./components/DiscoverView.jsx";
import PlaceView from "./components/PlaceView.jsx";
import RecipeDetail from "./components/RecipeDetail.jsx";
import RecipeForm from "./components/RecipeForm.jsx";
import Welcome from "./components/Welcome.jsx";
import {
  EMPTY_FILTERS,
  communityStats,
  filterRecipes,
  placeActivity,
} from "./filters.js";

// The 3D map engine is large; load it alongside the campus data instead of before the first paint.
const CampusWorld = lazy(() => import("./components/CampusWorld.jsx"));

const CAMPUS_KEY = "axwrld:campus";

function readParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    campus: params.get("campus"),
    recipe: params.get("recipe"),
    place: params.get("place"),
  };
}

/** Keep ?campus, ?place and ?recipe in step with what is open, so any view can be shared. */
function writeParams({ campus, place, recipe }) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries({ campus, place, recipe })) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  window.history.replaceState(null, "", url);
}

function shareUrlFor(campusId, recipeId) {
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("campus", campusId);
  url.searchParams.set("recipe", recipeId);
  return url.toString();
}

function initialCampus() {
  const fromUrl = findCampus(readParams().campus);
  if (fromUrl) return fromUrl;
  try {
    return findCampus(localStorage.getItem(CAMPUS_KEY));
  } catch {
    return null;
  }
}

const isPhone = () =>
  window.matchMedia?.("(max-width: 720px)").matches ?? false;

export default function App() {
  const [campus, setCampus] = useState(initialCampus);
  // The welcome screen shows the first campus circling behind it.
  const worldCampus = campus ?? CAMPUSES[0];
  const campusData = useCampusData(worldCampus);

  const [recipes, setRecipes] = useState([]);
  const [loadState, setLoadState] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [shown, setShown] = useState(PAGE_SIZE);
  // What the sheet shows: discover, a place, a recipe, or the share form.
  const [view, setView] = useState({ name: "discover" });
  const [draftPlaceId, setDraftPlaceId] = useState(null);
  const [focus, setFocus] = useState(null);
  const [notice, setNotice] = useState({ text: "", error: false });
  const [sheetOpen, setSheetOpen] = useState(true);
  const deepLinkHandled = useRef(false);
  const pendingDeepLink = useRef(null);
  const returnFocusRef = useRef(null);
  const sheetRef = useRef(null);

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

  const places = campusData.status === "ready" ? campusData.places : [];
  const placeById = useMemo(
    () => new Map(places.map((place) => [place.id, place])),
    [places],
  );

  const campusRecipes = useMemo(
    () =>
      campus ? recipes.filter((recipe) => recipe.campus === campus.id) : [],
    [recipes, campus],
  );
  const stats = useMemo(() => communityStats(campusRecipes), [campusRecipes]);
  const matches = useMemo(
    () => filterRecipes(campusRecipes, filters),
    [campusRecipes, filters],
  );
  const activity = useMemo(
    () => placeActivity(campus ? matches : []),
    [matches, campus],
  );
  const dishCounts = useMemo(() => {
    const counts = {};
    for (const recipe of recipes)
      counts[recipe.campus] = (counts[recipe.campus] ?? 0) + 1;
    return counts;
  }, [recipes]);

  const topPlaces = useMemo(
    () =>
      [...placeActivity(campusRecipes).entries()]
        .map(([id, info]) => ({
          id,
          ...info,
          kind: placeById.get(id)?.kind ?? "academic",
        }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
        .slice(0, 8),
    [campusRecipes, placeById],
  );

  const selectedRecipe =
    view.name === "recipe"
      ? (recipes.find((recipe) => recipe.id === view.id) ?? null)
      : null;
  const openPlace =
    view.name === "place" ? (placeById.get(view.id) ?? null) : null;

  // The sheet covers the left of the map on a desktop, the bottom on a phone; fly-to keeps targets clear of it.
  const padding = useMemo(
    () =>
      isPhone()
        ? {
            top: 80,
            bottom: Math.round(window.innerHeight * 0.45),
            left: 0,
            right: 0,
          }
        : { top: 80, bottom: 0, left: 440, right: 0 },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [campus],
  );

  const flyToPlace = useCallback(
    (placeId) => {
      const place = placeById.get(placeId);
      if (place)
        setFocus({
          location: place.location,
          zoom: 17.3,
          key: `${placeId}:${Date.now()}`,
        });
    },
    [placeById],
  );

  function chooseCampus(next) {
    setCampus(next);
    setView({ name: "discover" });
    setFilters(EMPTY_FILTERS);
    setSheetOpen(true);
    try {
      localStorage.setItem(CAMPUS_KEY, next.id);
    } catch {
      // Private browsing: the campus just isn't remembered.
    }
    writeParams({ campus: next.id });
    setFocus({
      location: { lng: next.view.center[0], lat: next.view.center[1] },
      zoom: next.view.zoom,
      key: next.id,
    });
  }

  function leaveCampus() {
    setCampus(null);
    setView({ name: "discover" });
    try {
      localStorage.removeItem(CAMPUS_KEY);
    } catch {
      // ignore
    }
    writeParams({});
  }

  // Open the place or recipe named in a shared link once everything has loaded.
  useEffect(() => {
    if (
      !campus ||
      loadState !== "ready" ||
      campusData.status !== "ready" ||
      deepLinkHandled.current
    )
      return;
    deepLinkHandled.current = true;
    const { recipe: recipeId, place: placeId } = readParams();
    if (placeId && placeById.has(placeId) && !recipeId) {
      setView({ name: "place", id: placeId });
      flyToPlace(placeId);
      return;
    }
    if (!recipeId) return;
    const known = recipes.find((recipe) => recipe.id === recipeId);
    if (known) {
      setView({ name: "recipe", id: recipeId, from: { name: "discover" } });
      if (known.place) flyToPlace(known.place.id);
      return;
    }
    pendingDeepLink.current = recipeId;
    fetchRecipe(recipeId)
      .then((recipe) => {
        if (pendingDeepLink.current !== recipeId) return;
        pendingDeepLink.current = null;
        setRecipes((current) =>
          current.some((item) => item.id === recipe.id)
            ? current
            : [...current, recipe],
        );
        setView({ name: "recipe", id: recipe.id, from: { name: "discover" } });
        if (recipe.place) flyToPlace(recipe.place.id);
      })
      .catch((error) => {
        if (pendingDeepLink.current !== recipeId) return;
        pendingDeepLink.current = null;
        if (error.status === 404) {
          writeParams({ campus: campus.id });
          showNotice(
            "That shared dish could not be found. It may have been removed.",
            true,
          );
        } else {
          showNotice(
            `That shared dish could not be loaded. ${error.message}`,
            true,
          );
        }
      });
  }, [campus, loadState, campusData.status, recipes, placeById, flyToPlace]);

  function go(next) {
    pendingDeepLink.current = null;
    setView(next);
    setSheetOpen(true);
    showNotice("");
    writeParams({
      campus: campus?.id,
      place: next.name === "place" ? next.id : null,
      recipe: next.name === "recipe" ? next.id : null,
    });
    requestAnimationFrame(() => sheetRef.current?.scrollTo?.({ top: 0 }));
  }

  function openRecipe(id) {
    const recipe = recipes.find((item) => item.id === id);
    go({ name: "recipe", id, from: view.name === "recipe" ? view.from : view });
    if (recipe?.place) flyToPlace(recipe.place.id);
  }

  function openPlaceView(placeId) {
    go({ name: "place", id: placeId });
    flyToPlace(placeId);
  }

  function back(from) {
    const target = from ?? { name: "discover" };
    go(target);
    if (target.name === "discover") {
      requestAnimationFrame(() =>
        document
          .getElementById("discover-search")
          ?.focus({ preventScroll: true }),
      );
    }
  }

  // Clicking a building: while sharing it picks the place; otherwise it opens the building.
  function handleBuildingClick(placeId) {
    if (!campus) return;
    if (view.name === "form") {
      setDraftPlaceId(placeId);
      flyToPlace(placeId);
      return;
    }
    openPlaceView(placeId);
  }

  function startSharing(event, placeId = null) {
    if (view.name === "form") {
      document.getElementById("recipe-name")?.focus();
      return;
    }
    returnFocusRef.current = event?.currentTarget ?? null;
    setDraftPlaceId(placeId);
    go({ name: "form", from: view });
  }

  function closeForm() {
    const from = view.from ?? { name: "discover" };
    go(from);
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    requestAnimationFrame(() => target?.isConnected && target.focus());
  }

  async function saveRecipe(recipe) {
    const saved = await createRecipe(recipe);
    setRecipes((current) => [saved, ...current].slice(0, MAP_LIMIT));
    returnFocusRef.current = null;
    go({ name: "recipe", id: saved.id, from: { name: "discover" } });
    if (saved.place) flyToPlace(saved.place.id);
    showNotice(
      `Shared “${saved.name}” at ${saved.place?.name ?? "your campus"}. Thanks!`,
    );
  }

  // "/" jumps to search from anywhere on campus.
  useEffect(() => {
    function onKey(event) {
      if (
        event.key === "/" &&
        campus &&
        !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)
      ) {
        event.preventDefault();
        if (view.name !== "discover") go({ name: "discover" });
        requestAnimationFrame(() =>
          document.getElementById("discover-search")?.focus(),
        );
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  let sheet = null;
  if (campus) {
    if (
      loadState === "loading" ||
      campusData.status === "loading" ||
      campusData.status === "idle"
    ) {
      sheet = <p className="sheet-message">Loading {campus.short}…</p>;
    } else if (loadState === "error" || campusData.status === "error") {
      sheet = (
        <div className="sheet-message" role="alert">
          <p>
            {loadState === "error"
              ? `Dishes could not be loaded. ${loadError}`
              : "This campus map could not be loaded."}
          </p>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </div>
      );
    } else if (view.name === "form") {
      sheet = (
        <RecipeForm
          campus={campus}
          places={places}
          placeId={draftPlaceId}
          onPlaceChange={(id) => {
            setDraftPlaceId(id);
            if (id) flyToPlace(id);
          }}
          onSubmit={saveRecipe}
          onCancel={closeForm}
          communities={stats.communities}
        />
      );
    } else if (selectedRecipe) {
      const from = view.from ?? { name: "discover" };
      const fromPlace = from.name === "place" ? placeById.get(from.id) : null;
      sheet = (
        <RecipeDetail
          recipe={selectedRecipe}
          onBack={() => back(from)}
          backLabel={fromPlace ? fromPlace.name : "Discover"}
          onOpenPlace={openPlaceView}
          shareUrl={shareUrlFor(campus.id, selectedRecipe.id)}
        />
      );
    } else if (openPlace) {
      sheet = (
        <PlaceView
          place={openPlace}
          recipes={matches.filter(
            (recipe) => recipe.place?.id === openPlace.id,
          )}
          onOpenRecipe={openRecipe}
          onShareHere={(event) => startSharing(event, openPlace.id)}
          onBack={() => back({ name: "discover" })}
        />
      );
    } else {
      sheet = (
        <DiscoverView
          campus={campus}
          recipes={matches}
          total={campusRecipes.length}
          stats={stats}
          topPlaces={topPlaces}
          filters={filters}
          onFiltersChange={(next) => {
            setFilters(next);
            setShown(PAGE_SIZE);
          }}
          shown={shown}
          onShowMore={() => setShown((count) => count + PAGE_SIZE)}
          onOpenRecipe={openRecipe}
          onOpenPlace={openPlaceView}
        />
      );
    }
  }

  const selectedPlaceId =
    view.name === "place"
      ? view.id
      : view.name === "form"
        ? draftPlaceId
        : (selectedRecipe?.place?.id ?? null);

  return (
    <div className={`app${campus ? " in-campus" : " at-welcome"}`}>
      {campusData.status === "ready" && (
        <Suspense fallback={null}>
          <CampusWorld
            campus={worldCampus}
            buildings={campusData.buildings}
            boundary={campusData.boundary}
            activity={activity}
            selectedPlaceId={campus ? selectedPlaceId : null}
            onPlaceClick={handleBuildingClick}
            idle={!campus}
            focus={focus}
            padding={padding}
          />
        </Suspense>
      )}

      {!campus && <Welcome onChoose={chooseCampus} dishCounts={dishCounts} />}

      {campus && (
        <>
          <header className="topbar glass">
            <button
              type="button"
              className="topbar-campus"
              onClick={leaveCampus}
              aria-label={`${campus.name}. Change campus`}
            >
              <span className="wordmark">axwrld</span>
              <span className="topbar-sep" aria-hidden="true" />
              <span
                className="campus-dot"
                style={{ background: campus.accent }}
                aria-hidden="true"
              />
              <span className="topbar-name">{campus.short}</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={(event) => startSharing(event)}
            >
              {view.name === "form" ? "Back to your dish" : "Share a dish"}
            </button>
          </header>

          <main
            ref={sheetRef}
            className={`sheet glass${sheetOpen ? "" : " is-collapsed"}`}
            aria-label={
              view.name === "form"
                ? "Share a dish"
                : view.name === "recipe"
                  ? "Dish"
                  : view.name === "place"
                    ? "Place"
                    : "Discover"
            }
          >
            <button
              type="button"
              className="sheet-grabber"
              onClick={() => setSheetOpen((open) => !open)}
              aria-expanded={sheetOpen}
              aria-label={sheetOpen ? "Show more of the map" : "Show the panel"}
            >
              <span aria-hidden="true" />
            </button>
            <p
              className={
                notice.text
                  ? `notice${notice.error ? " notice-error" : ""}`
                  : "visually-hidden"
              }
              role="status"
            >
              {notice.text}
            </p>
            <div className="sheet-body" key={`${view.name}:${view.id ?? ""}`}>
              {sheet}
            </div>
          </main>
        </>
      )}
    </div>
  );
}
