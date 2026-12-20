import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import { initials, isStarter } from "./Avatar.jsx";

const BASEMAP = "https://tiles.openfreemap.org/styles/positron";
const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;


/** The floating marker over a building where dishes have been shared: up to three faces and a count. */
function markerElement({ name, count, people, selected }) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = `world-marker${selected ? " is-selected" : ""}`;
  el.setAttribute("aria-label", `${name}: ${count} ${count === 1 ? "dish" : "dishes"} shared`);
  const faces = document.createElement("span");
  faces.className = "world-marker-faces";
  for (const person of people.slice(0, 3)) {
    const face = document.createElement("span");
    const starter = isStarter(person);
    face.className = `world-marker-face${starter ? " is-starter" : ""}`;
    face.textContent = starter ? "ax" : initials(person);
    faces.appendChild(face);
  }
  const label = document.createElement("span");
  label.className = "world-marker-count";
  label.textContent = String(count);
  el.append(faces, label);
  return el;
}

/**
 * The 3D campus. The surrounding city stays a flat map; campus buildings are extruded,
 * the ones where people have shared dishes glow in the campus colour, and each of those
 * carries a floating marker. Clicking a building calls onPlaceClick with its place id.
 *
 * Props:
 *  campus       the campus entry (view, accent)
 *  buildings    the campus buildings GeoJSON (features with numeric ids)
 *  boundary     the campus boundary GeoJSON
 *  activity     Map placeId -> { name, location, count, people: string[] }
 *  selectedPlaceId, onPlaceClick(placeId)
 *  idle         true on the welcome screen: the camera slowly circles the campus
 *  focus        { location, zoom } to fly to when it changes
 */
export default function CampusWorld({ campus, buildings, boundary, activity, selectedPlaceId, onPlaceClick, idle, focus, padding }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const readyRef = useRef(false);
  const markersRef = useRef([]);
  const hoverRef = useRef(null);
  const selectedRef = useRef(null);
  const onClickRef = useRef(onPlaceClick);
  onClickRef.current = onPlaceClick;
  const placeByFeature = useRef(new Map());

  // Create the map once per campus.
  useEffect(() => {
    if (!containerRef.current || !buildings) return undefined;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: BASEMAP,
      ...campus.view,
      maxPitch: 70,
      attributionControl: false,
    });
    mapRef.current = map;
    window.__campusMap = map;
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution:
          'Campus buildings © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
      }),
      "bottom-right",
    );
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true, showCompass: true }), "bottom-right");

    placeByFeature.current = new Map(
      buildings.features.filter((f) => f.properties.name).map((f) => [f.id, f.properties.osm_id]),
    );

    map.on("load", () => {
      // The credits start folded behind the (i) button; one tap shows them.
      containerRef.current
        ?.querySelector(".maplibregl-ctrl-attrib.maplibregl-compact-show")
        ?.classList.remove("maplibregl-compact-show");
      // The city stays flat: drop any 3D buildings the basemap ships with.
      for (const layer of map.getStyle().layers) {
        if (layer.type === "fill-extrusion") map.removeLayer(layer.id);
      }
      const firstSymbol = map.getStyle().layers.find((layer) => layer.type === "symbol")?.id;
      map.addSource("campus", { type: "geojson", data: boundary });
      map.addSource("buildings", { type: "geojson", data: buildings });
      map.addLayer(
        { id: "campus-fill", type: "fill", source: "campus", paint: { "fill-color": campus.accent, "fill-opacity": 0.045 } },
        firstSymbol,
      );
      map.addLayer(
        {
          id: "campus-line",
          type: "line",
          source: "campus",
          paint: { "line-color": campus.accent, "line-width": 1.5, "line-opacity": 0.35, "line-dasharray": [2, 2] },
        },
        firstSymbol,
      );
      map.addLayer({
        id: "buildings-3d",
        type: "fill-extrusion",
        source: "buildings",
        paint: {
          "fill-extrusion-color": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            "#1d1d1f",
            ["boolean", ["feature-state", "active"], false],
            ["case", ["boolean", ["feature-state", "hover"], false], "#2fb36a", campus.accent],
            ["boolean", ["feature-state", "hover"], false],
            "#cfd3d6",
            "#eceef0",
          ],
          "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 13, 0, 14.4, ["get", "height"]],
          "fill-extrusion-base": ["get", "min_height"],
          "fill-extrusion-opacity": 0.94,
          "fill-extrusion-vertical-gradient": true,
        },
      });
      readyRef.current = true;
      map.fire("campus:ready");
    });

    map.on("mousemove", "buildings-3d", (event) => {
      const id = event.features[0]?.id;
      if (!placeByFeature.current.has(id)) return;
      if (hoverRef.current !== id) {
        if (hoverRef.current != null) map.setFeatureState({ source: "buildings", id: hoverRef.current }, { hover: false });
        hoverRef.current = id;
        map.setFeatureState({ source: "buildings", id }, { hover: true });
      }
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "buildings-3d", () => {
      if (hoverRef.current != null) map.setFeatureState({ source: "buildings", id: hoverRef.current }, { hover: false });
      hoverRef.current = null;
      map.getCanvas().style.cursor = "";
    });
    map.on("click", (event) => {
      const feature = map.queryRenderedFeatures(event.point, { layers: ["buildings-3d"] })[0];
      const placeId = feature && placeByFeature.current.get(feature.id);
      if (placeId) onClickRef.current?.(placeId);
    });

    return () => {
      readyRef.current = false;
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, [campus, buildings, boundary]);

  // Glow and markers follow the activity (recipes shared, after filters).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    const apply = () => {
      const activeFeatureIds = new Set();
      for (const feature of buildings.features) {
        const active = activity.has(feature.properties.osm_id);
        if (active) activeFeatureIds.add(feature.id);
        map.setFeatureState({ source: "buildings", id: feature.id }, { active });
      }
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [...activity.entries()].map(([placeId, info]) => {
        const element = markerElement({ ...info, selected: placeId === selectedPlaceId });
        element.addEventListener("click", (event) => {
          event.stopPropagation();
          onClickRef.current?.(placeId);
        });
        return new maplibregl.Marker({ element, anchor: "bottom", offset: [0, -6] })
          .setLngLat([info.location.lng, info.location.lat])
          .addTo(map);
      });
    };
    if (readyRef.current) apply();
    else map.once("campus:ready", apply);
    return () => map.off("campus:ready", apply);
  }, [activity, buildings, selectedPlaceId]);

  // The selected building turns dark.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    const apply = () => {
      if (selectedRef.current != null) map.setFeatureState({ source: "buildings", id: selectedRef.current }, { selected: false });
      const feature = buildings.features.find((f) => f.properties.osm_id === selectedPlaceId);
      selectedRef.current = feature?.id ?? null;
      if (feature) map.setFeatureState({ source: "buildings", id: feature.id }, { selected: true });
    };
    if (readyRef.current) apply();
    else map.once("campus:ready", apply);
    return () => map.off("campus:ready", apply);
  }, [selectedPlaceId, buildings]);

  // Fly to whatever is in focus.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focus) return;
    const target = {
      center: [focus.location.lng, focus.location.lat],
      zoom: focus.zoom ?? 17.2,
      pitch: 60,
      bearing: map.getBearing(),
      padding: padding ?? { top: 0, bottom: 0, left: 0, right: 0 },
    };
    if (reduceMotion()) map.jumpTo(target);
    else map.flyTo({ ...target, duration: 1400, curve: 1.3, essential: false });
  }, [focus, padding]);

  // On the welcome screen the camera slowly circles campus.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !idle || reduceMotion()) return undefined;
    let frame = 0;
    let last = performance.now();
    const spin = (now) => {
      map.setBearing(map.getBearing() + ((now - last) / 1000) * 3);
      last = now;
      frame = requestAnimationFrame(spin);
    };
    const start = () => {
      last = performance.now();
      frame = requestAnimationFrame(spin);
    };
    if (readyRef.current) start();
    else map.once("campus:ready", start);
    return () => {
      cancelAnimationFrame(frame);
      map.off("campus:ready", start);
    };
  }, [idle]);

  return <div ref={containerRef} className="world" role="region" aria-label={`3D map of the ${campus.name} campus`} />;
}
