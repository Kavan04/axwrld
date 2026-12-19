import { render, waitFor } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import RecipeMap from "./RecipeMap.jsx";

const recipe = (id, name, lat, lng) => ({ id, name, country: "Somewhere", location: { lat, lng } });
const recipes = [recipe("a", "Jollof", 6.5, 3.4), recipe("b", "Pierogi", 52.2, 21), recipe("c", "Pho", 21, 105.8)];

/** Every recipe marker on the map, including those folded into clusters. */
function markers(map) {
  const found = [];
  map.eachLayer((layer) => {
    if (typeof layer.getAllChildMarkers === "function" || typeof layer.getLayers !== "function") return;
    if (layer.options?.maxClusterRadius !== undefined) found.push(...layer.getLayers());
  });
  return found;
}

const view = (map) =>
  Object.fromEntries(markers(map).map((m) => [m.options.title, m.options.icon.options.className]));

function renderMap(props) {
  const ref = createRef();
  const utils = render(
    <RecipeMap ref={ref} recipes={recipes} selected={null} onSelect={vi.fn()} onMapClick={vi.fn()} onMoveDraft={vi.fn()} describedBy="x" {...props} />,
  );
  return { ...utils, ref, rerenderMap: (next) => utils.rerender(<RecipeMap ref={ref} recipes={recipes} selected={null} onSelect={vi.fn()} onMapClick={vi.fn()} onMoveDraft={vi.fn()} describedBy="x" {...props} {...next} />) };
}

describe("RecipeMap", () => {
  it("puts one marker per recipe in the cluster group", async () => {
    const { ref } = renderMap();
    await waitFor(() => expect(Object.keys(view(ref.current)).sort()).toEqual(["Jollof, Somewhere", "Pho, Somewhere", "Pierogi, Somewhere"]));
  });

  it("highlights the selected recipe and updates when the selection changes", async () => {
    const { ref, rerenderMap } = renderMap();
    rerenderMap({ selected: recipes[1] });
    await waitFor(() => expect(view(ref.current)["Pierogi, Somewhere"]).toBe("recipe-pin recipe-pin-selected"));
    expect(view(ref.current)["Jollof, Somewhere"]).toBe("recipe-pin");

    rerenderMap({ selected: recipes[0] });
    await waitFor(() => expect(view(ref.current)["Jollof, Somewhere"]).toBe("recipe-pin recipe-pin-selected"));
    expect(view(ref.current)["Pierogi, Somewhere"]).toBe("recipe-pin");
  });

  it("removes and re-adds markers as the filtered list changes", async () => {
    const { ref, rerenderMap } = renderMap();
    rerenderMap({ recipes: [recipes[2]] });
    await waitFor(() => expect(Object.keys(view(ref.current))).toEqual(["Pho, Somewhere"]));
    rerenderMap({ recipes });
    await waitFor(() => expect(Object.keys(view(ref.current))).toHaveLength(3));
  });

  it("selects a recipe when its marker is clicked", async () => {
    const onSelect = vi.fn();
    const { ref } = renderMap({ onSelect });
    await waitFor(() => expect(markers(ref.current)).toHaveLength(3));
    markers(ref.current).find((m) => m.options.title.startsWith("Pho")).fire("click");
    expect(onSelect).toHaveBeenCalledWith("c");
  });
});
