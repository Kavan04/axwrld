import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MAP_LIMIT } from "../shared/limits.js";
import { createRecipe, fetchRecipe, fetchRecipes } from "./api.js";
import ExplorePanel from "./components/ExplorePanel.jsx";
import RecipeDetail from "./components/RecipeDetail.jsx";
import RecipeForm from "./components/RecipeForm.jsx";
import RecipeMap, { toLocation } from "./components/RecipeMap.jsx";
import { EMPTY_FILTERS, communityStats, filterRecipes } from "./filters.js";
import { plural } from "./format.js";

const RECIPE_PARAM = "recipe";
const LIST_PAGE_SIZE = 40;

function readRecipeParam() {
  return new URLSearchParams(window.location.search).get(RECIPE_PARAM);
}

/** Keep ?recipe=<id> in the address bar in step with the open recipe, so the link can be shared. */
function writeRecipeParam(id) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set(RECIPE_PARAM, id);
  else url.searchParams.delete(RECIPE_PARAM);
  window.history.replaceState(null, "", url);
}

function shareUrlFor(id) {
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set(RECIPE_PARAM, id);
  return url.toString();
}

export default function App() {
  const [recipes, setRecipes] = useState([]);
  const [loadState, setLoadState] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [selectedId, setSelectedId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(null);
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);
  const mapRef = useRef(null);
  const returnFocusRef = useRef(null);
  const deepLinkHandled = useRef(false);
  // The id from a shared link while its recipe is still being fetched. Anything the
  // person does in the meantime clears it, so a late answer does not take over the page.
  const pendingDeepLink = useRef(null);
  const [listShown, setListShown] = useState(LIST_PAGE_SIZE);

  function showNotice(text, isError = false) {
    setNotice(text);
    setNoticeIsError(isError);
  }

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

  // Open the recipe named in a shared link once the list has loaded. One past the
  // newest-MAP_LIMIT cap is fetched on its own and added to the map.
  useEffect(() => {
    if (loadState !== "ready" || deepLinkHandled.current) return;
    deepLinkHandled.current = true;
    const id = readRecipeParam();
    if (!id) return;
    if (recipes.some((recipe) => recipe.id === id)) {
      setSelectedId(id);
      return;
    }
    pendingDeepLink.current = id;
    fetchRecipe(id)
      .then((recipe) => {
        if (pendingDeepLink.current !== id) return;
        pendingDeepLink.current = null;
        setRecipes((current) => (current.some((item) => item.id === recipe.id) ? current : [...current, recipe]));
        setSelectedId(recipe.id);
      })
      .catch((error) => {
        if (pendingDeepLink.current !== id) return;
        pendingDeepLink.current = null;
        if (error.status === 404) {
          writeRecipeParam(null);
          showNotice("The shared recipe could not be found. It may have been removed.", true);
        } else {
          // Keep the link in the address bar so a reload can try again.
          showNotice(`The shared recipe could not be loaded. ${error.message}`, true);
        }
      });
  }, [loadState, recipes]);

  const stats = useMemo(() => communityStats(recipes), [recipes]);
  const matches = useMemo(() => filterRecipes(recipes, filters), [recipes, filters]);
  const selected = recipes.find((recipe) => recipe.id === selectedId) ?? null;

  // The map shows what the list shows, plus the open recipe even if the filters hide it.
  const mapRecipes = useMemo(
    () => (selected && !matches.includes(selected) ? [...matches, selected] : matches),
    [matches, selected],
  );

  function changeFilters(next) {
    setFilters(next);
    setListShown(LIST_PAGE_SIZE);
  }

  function selectRecipe(id) {
    if (adding) return;
    pendingDeepLink.current = null;
    setSelectedId(id);
    showNotice("");
    writeRecipeParam(id);
  }

  function backToList() {
    pendingDeepLink.current = null;
    const id = selectedId;
    setSelectedId(null);
    writeRecipeParam(null);
    // Put focus back on the card the person came from, if it is still listed.
    requestAnimationFrame(() => {
      const card = [...document.querySelectorAll(".recipe-card")].find((el) => el.dataset.id === id);
      (card ?? document.getElementById("recipe-search"))?.focus();
    });
  }

  function mapCenter() {
    const map = mapRef.current;
    return map ? toLocation(map.getCenter()) : null;
  }

  function startAdding(event) {
    if (adding) {
      document.getElementById("recipe-name")?.focus();
      return;
    }
    returnFocusRef.current = event.currentTarget;
    pendingDeepLink.current = null;
    setSelectedId(null);
    writeRecipeParam(null);
    showNotice("");
    setDraft(mapCenter());
    setAdding(true);
  }

  function closeForm() {
    setAdding(false);
    setDraft(null);
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    requestAnimationFrame(() => target?.focus());
  }

  function handleMapClick(location) {
    if (adding) setDraft(location);
  }

  async function saveRecipe(recipe) {
    const saved = await createRecipe(recipe);
    setRecipes((current) => [saved, ...current].slice(0, MAP_LIMIT));
    setAdding(false);
    setDraft(null);
    returnFocusRef.current = null;
    setSelectedId(saved.id);
    writeRecipeParam(saved.id);
    showNotice(`Saved “${saved.name}”. It is now on the map. Thanks for sharing!`);
  }

  let panel;
  if (adding) {
    panel = (
      <RecipeForm
        location={draft}
        onSubmit={saveRecipe}
        onCancel={closeForm}
        onUseMapCenter={() => setDraft(mapCenter())}
        communities={stats.communities}
      />
    );
  } else if (selected) {
    panel = <RecipeDetail recipe={selected} onBack={backToList} shareUrl={shareUrlFor(selected.id)} />;
  } else if (loadState === "ready") {
    panel = (
      <ExplorePanel
        recipes={matches}
        total={recipes.length}
        filters={filters}
        onFiltersChange={changeFilters}
        shown={listShown}
        onShowMore={() => setListShown((count) => count + LIST_PAGE_SIZE)}
        countries={stats.countries}
        communities={stats.communities}
        onSelect={selectRecipe}
      />
    );
  } else if (loadState === "loading") {
    panel = <p className="panel-message">Loading recipes…</p>;
  } else {
    panel = (
      <div className="load-error" role="alert">
        <p>Recipes could not be loaded. {loadError}</p>
        <button type="button" className="button button-secondary" onClick={loadRecipes}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <div className="brand">
            <h1>axwrld</h1>
            <p className="tagline">
              Pin the dishes you grew up with. Discover what your classmates cook, and how to find the
              ingredients nearby.
            </p>
          </div>
          {loadState === "ready" && (
            <dl className="stats" aria-label="Community so far">
              <div>
                <dt>Recipes</dt>
                <dd>{stats.recipes}</dd>
              </div>
              <div>
                <dt>Countries</dt>
                <dd>{stats.countries.length}</dd>
              </div>
              <div>
                <dt>Contributors</dt>
                <dd>{stats.contributors}</dd>
              </div>
            </dl>
          )}
        </div>
      </header>

      <main className="layout">
        <section className="map-section" aria-labelledby="map-heading">
          <div className="map-toolbar">
            <h2 id="map-heading">Recipe map</h2>
            <button type="button" className="button" onClick={startAdding}>
              {adding ? "Back to the form" : "Pin a recipe"}
            </button>
          </div>
          <p id="map-help" className="map-help">
            {adding
              ? "Click the map where the dish comes from, or drag the pin. With a keyboard, pan with the arrow keys and choose “Use map centre” in the form."
              : "Select a marker or a recipe in the list to open it. Numbered circles group nearby recipes; select one to zoom in."}
          </p>
          {/* Always in the page, so screen readers announce the text when it changes. */}
          <p className={notice ? `notice${noticeIsError ? " notice-error" : ""}` : "visually-hidden"} role="status">
            {notice}
          </p>
          {loadState === "ready" && recipes.length >= MAP_LIMIT && (
            <p className="map-help">Showing the newest {plural(MAP_LIMIT, "recipe")} on the map.</p>
          )}
          <RecipeMap
            ref={mapRef}
            recipes={mapRecipes}
            selected={selected}
            onSelect={selectRecipe}
            draft={adding ? draft : null}
            onMapClick={handleMapClick}
            onMoveDraft={setDraft}
            describedBy="map-help"
          />
        </section>

        <aside className="side-panel" aria-label={adding ? "Pin a recipe" : selected ? "Recipe" : "Explore"}>
          {panel}
        </aside>
      </main>
    </>
  );
}
