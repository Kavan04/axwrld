import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import { initials, isStarter } from "./Avatar.jsx";
import SpaceBackdrop from "./SpaceBackdrop.jsx";
import { during, easeOutCubic, mix, spinEase } from "../world/motion.js";

const BASEMAP = "https://tiles.openfreemap.org/styles/positron";
// NASA's Blue Marble with shaded relief and sea-floor depth: public domain, no key needed.
const EARTH_TILES =
  "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg";
const SAFFRON = "#ffb020";
const COUNTRY_TINT = [
  "case",
  ["boolean", ["feature-state", "selected"], false],
  0.45,
  ["boolean", ["feature-state", "hover"], false],
  ["case", ["boolean", ["feature-state", "active"], false], 0.52, 0.14],
  ["boolean", ["feature-state", "active"], false],
  0.36,
  0,
];
const TOMATO = "#ff5a36";
// The whole globe, sized to the screen: about two thirds of its shorter side.
const homeZoom = () =>
  Math.min(2.3, Math.max(0.7, Math.log2(Math.min(window.innerWidth, window.innerHeight) / 900) + 2.05));
export const HOME_VIEW = { center: [12, 22], pitch: 0, bearing: 0 };
// The globe's radius on screen at the home zoom, which the planets are laid out around.
const homeRadius = () => ((512 * 2 ** homeZoom()) / (2 * Math.PI)) * Math.cos((HOME_VIEW.center[1] * Math.PI) / 180);
const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** The floating marker over a place where dishes have been shared: up to three faces and a count. */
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

function pinElement() {
  const el = document.createElement("div");
  el.className = "draft-pin";
  el.setAttribute("aria-hidden", "true");
  return el;
}

const IDLE_SPEED = 5; // degrees a second on the welcome screen

/**
 * The 3D globe. Countries with matching dishes are tinted; each place with dishes carries a
 * floating marker. While a dish is being shared, tapping the globe (or dragging the pin)
 * picks its location.
 *
 * Props:
 *  countries      the countries GeoJSON (features with numeric ids and properties.code)
 *  activity       Map placeKey -> { name, location, count, people }
 *  activeCountries Set of country codes with matching dishes
 *  selectedKey    placeKey of the open place or dish (its marker turns dark)
 *  selectedCountry code of the open country (it turns dark)
 *  draft          { lat, lng } of the pin while sharing, or null
 *  onPlaceClick(key), onCountryClick(code), onPick({ lat, lng })
 *  idle           true on the welcome screen: the globe slowly turns
 *  focus          { location, zoom, key } to fly to when it changes
 *  spin           { location, key } to spin the globe to (Surprise me), then call onSpinEnd(key)
 *  padding        the part of the map covered by the sheet
 */
export default function GlobeWorld({
  countries,
  activity,
  activeCountries,
  selectedKey,
  selectedCountry,
  draft,
  onPlaceClick,
  onCountryClick,
  onPick,
  idle,
  focus,
  spin,
  onSpinEnd,
  padding,
}) {
  const containerRef = useRef(null);
  const spaceRef = useRef(null);
  const coastRef = useRef(0);
  const mapRef = useRef(null);
  const readyRef = useRef(false);
  const markersRef = useRef([]);
  const pinRef = useRef(null);
  const hoverRef = useRef(null);
  const selectedRef = useRef(null);
  const spinningRef = useRef(false);
  const handlers = useRef({});
  handlers.current = { onPlaceClick, onCountryClick, onPick, onSpinEnd };
  const pickingRef = useRef(false);
  const paddingRef = useRef(padding);
  paddingRef.current = padding;
  // draft is null (no pin yet) or a location while sharing; undefined otherwise.
  pickingRef.current = draft !== undefined;

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current || !countries) return undefined;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: BASEMAP,
      ...HOME_VIEW,
      zoom: homeZoom(),
      minZoom: 0.8,
      maxZoom: 12,
      attributionControl: false,
      renderWorldCopies: false,
      fadeDuration: 200,
    });
    mapRef.current = map;
    window.__globeMap = map;
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution:
          'Imagery: <a href="https://earthdata.nasa.gov/gibs" target="_blank" rel="noopener">NASA Blue Marble</a> · Countries and cities: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>',
      }),
      "bottom-right",
    );
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");

    map.on("style.load", () => {
      map.setProjection({ type: "globe" });
      // A thin blue atmosphere around the Earth, glowing against space.
      map.setSky({
        "sky-color": "#4f8fe8",
        "horizon-color": "#a9d6ff",
        "fog-color": "#a9d6ff",
        "sky-horizon-blend": 0.5,
        "horizon-fog-blend": 0.6,
        "fog-ground-blend": 0.8,
        "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 7, 0],
      });
    });

    map.on("load", () => {
      containerRef.current
        ?.querySelector(".maplibregl-ctrl-attrib.maplibregl-compact-show")
        ?.classList.remove("maplibregl-compact-show");
      const layers = map.getStyle().layers;
      // The Earth itself: satellite colour and relief up close to a country; past that, the
      // street map takes over for detail.
      const firstLine = layers.find((layer) => layer.type === "line" || layer.type === "symbol")?.id;
      map.addSource("earth", { type: "raster", tiles: [EARTH_TILES], tileSize: 256, maxzoom: 8 });
      map.addLayer(
        {
          id: "earth",
          type: "raster",
          source: "earth",
          paint: {
            "raster-opacity": ["interpolate", ["linear"], ["zoom"], 5.5, 1, 7.5, 0],
            "raster-saturation": 0.12,
            "raster-fade-duration": 250,
          },
        },
        firstLine,
      );
      // Light names on the dark Earth; the street map's own dark names once it takes over.
      const labelColor = ["interpolate", ["linear"], ["zoom"], 5.5, "#ffffff", 7.5, "#3a3a3c"];
      const haloColor = ["interpolate", ["linear"], ["zoom"], 5.5, "rgba(14,10,40,0.72)", 7.5, "rgba(255,255,255,0.9)"];
      for (const layer of layers) {
        if (layer.type === "fill-extrusion") {
          map.removeLayer(layer.id);
        } else if (layer.type === "line") {
          // Roads, rivers and borders appear only once the street map does.
          map.setLayerZoomRange(layer.id, Math.max(layer.minzoom ?? 0, 6.5), layer.maxzoom ?? 24);
        } else if (layer.type === "symbol" && map.getLayoutProperty(layer.id, "text-field")) {
          // One script on the map: English names where the tiles have them.
          map.setLayoutProperty(layer.id, "text-field", ["coalesce", ["get", "name:en"], ["get", "name_en"], ["get", "name"]]);
          map.setPaintProperty(layer.id, "text-color", labelColor);
          map.setPaintProperty(layer.id, "text-halo-color", haloColor);
          map.setPaintProperty(layer.id, "text-halo-width", 1.2);
        }
      }
      const firstSymbol = map.getStyle().layers.find((layer) => layer.type === "symbol")?.id;
      map.addSource("countries", { type: "geojson", data: countries });
      map.addLayer(
        {
          id: "countries-fill",
          type: "fill",
          source: "countries",
          paint: {
            "fill-color": [
              "case",
              ["boolean", ["feature-state", "selected"], false],
              TOMATO,
              ["boolean", ["feature-state", "active"], false],
              SAFFRON,
              "#ffffff",
            ],
            // The outlines are drawn for the whole globe; up close they are coarser than the imagery,
            // so the tint fades back as you zoom in.
            "fill-opacity": ["interpolate", ["linear"], ["zoom"], 3, COUNTRY_TINT, 6, ["*", 0.4, COUNTRY_TINT]],
          },
        },
        firstSymbol,
      );
      map.addLayer(
        {
          id: "countries-line",
          type: "line",
          source: "countries",
          paint: {
            "line-color": [
              "case",
              ["boolean", ["feature-state", "selected"], false],
              "#ffd0c2",
              ["boolean", ["feature-state", "active"], false],
              "#ffd27a",
              "#ffffff",
            ],
            "line-width": [
              "case",
              ["any", ["boolean", ["feature-state", "selected"], false], ["boolean", ["feature-state", "active"], false]],
              1.3,
              0.6,
            ],
            "line-opacity": [
              "case",
              ["any", ["boolean", ["feature-state", "selected"], false], ["boolean", ["feature-state", "active"], false]],
              0.9,
              0.35,
            ],
          },
        },
        firstSymbol,
      );
      readyRef.current = true;
      map.fire("globe:ready");
      map.setPadding(paddingRef.current ?? { top: 0, bottom: 0, left: 0, right: 0 });
      moveSpace();
    });

    // Space moves with the camera.
    const moveSpace = () => {
      const center = map.getCenter();
      spaceRef.current?.update({
        lng: center.lng,
        lat: center.lat,
        zoom: map.getZoom(),
        padding: map.getPadding(),
        homeZoom: homeZoom(),
        radius: homeRadius(),
      });
    };
    map.on("move", moveSpace);
    map.on("resize", moveSpace);

    map.on("mousemove", "countries-fill", (event) => {
      const id = event.features[0]?.id;
      if (hoverRef.current !== id) {
        if (hoverRef.current != null) map.setFeatureState({ source: "countries", id: hoverRef.current }, { hover: false });
        hoverRef.current = id;
        if (id != null) map.setFeatureState({ source: "countries", id }, { hover: true });
      }
      map.getCanvas().style.cursor = pickingRef.current ? "crosshair" : "pointer";
    });
    map.on("mouseleave", "countries-fill", () => {
      if (hoverRef.current != null) map.setFeatureState({ source: "countries", id: hoverRef.current }, { hover: false });
      hoverRef.current = null;
      map.getCanvas().style.cursor = pickingRef.current ? "crosshair" : "";
    });
    map.on("click", (event) => {
      if (spinningRef.current) return;
      if (pickingRef.current) {
        handlers.current.onPick?.({ lat: event.lngLat.lat, lng: event.lngLat.wrap().lng });
        return;
      }
      const feature = map.queryRenderedFeatures(event.point, { layers: ["countries-fill"] })[0];
      if (feature) handlers.current.onCountryClick?.(feature.properties.code);
    });

    return () => {
      readyRef.current = false;
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      pinRef.current?.remove();
      pinRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [countries]);

  const whenReady = (apply) => {
    const map = mapRef.current;
    if (!map) return () => {};
    if (readyRef.current) {
      apply(map);
      return () => {};
    }
    const run = () => apply(map);
    map.once("globe:ready", run);
    return () => map.off("globe:ready", run);
  };

  // Tint the countries with matching dishes.
  useEffect(
    () =>
      whenReady((map) => {
        for (const feature of countries.features) {
          map.setFeatureState({ source: "countries", id: feature.id }, { active: activeCountries.has(feature.properties.code) });
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeCountries, countries],
  );

  // The open country turns dark.
  useEffect(
    () =>
      whenReady((map) => {
        if (selectedRef.current != null) map.setFeatureState({ source: "countries", id: selectedRef.current }, { selected: false });
        const feature = countries.features.find((f) => f.properties.code === selectedCountry);
        selectedRef.current = feature?.id ?? null;
        if (feature) map.setFeatureState({ source: "countries", id: feature.id }, { selected: true });
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedCountry, countries],
  );

  // One floating marker per place with dishes.
  useEffect(
    () =>
      whenReady((map) => {
        markersRef.current.forEach((marker) => marker.remove());
        markersRef.current = [...activity.entries()].map(([key, info]) => {
          const element = markerElement({ ...info, selected: key === selectedKey });
          element.addEventListener("click", (event) => {
            event.stopPropagation();
            if (spinningRef.current) return;
            // While sharing, a tap on a marker pins the dish to that place.
            if (pickingRef.current) handlers.current.onPick?.({ lat: info.location.lat, lng: info.location.lng });
            else handlers.current.onPlaceClick?.(key);
          });
          return new maplibregl.Marker({ element, anchor: "bottom", offset: [0, -4] })
            .setLngLat([info.location.lng, info.location.lat])
            .addTo(map);
        });
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activity, selectedKey],
  );

  // The draft pin while sharing.
  useEffect(
    () =>
      whenReady((map) => {
        if (!draft) {
          pinRef.current?.remove();
          pinRef.current = null;
          return;
        }
        if (!pinRef.current) {
          pinRef.current = new maplibregl.Marker({ element: pinElement(), anchor: "bottom", draggable: true })
            .setLngLat([draft.lng, draft.lat])
            .addTo(map);
          pinRef.current.on("dragend", () => {
            const lngLat = pinRef.current.getLngLat();
            handlers.current.onPick?.({ lat: lngLat.lat, lng: lngLat.wrap().lng });
          });
        } else {
          pinRef.current.setLngLat([draft.lng, draft.lat]);
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draft],
  );

  // Keep the globe centred in the part of the screen the sheet leaves free.
  // Leaving the welcome screen, the turning globe coasts to a stop as it slides over,
  // instead of halting dead: the easing starts at the speed it was turning.
  useEffect(() => {
    const map = mapRef.current;
    const coasting = performance.now() - coastRef.current < 250;
    coastRef.current = 0;
    if (!map || !readyRef.current || !padding) return;
    if (reduceMotion()) {
      map.jumpTo({ padding });
      return;
    }
    const duration = 900;
    const center = map.getCenter();
    map.easeTo({
      padding,
      duration,
      easing: easeOutCubic,
      // easeOutCubic starts at 3x its average speed, so this distance matches the idle turn.
      ...(coasting ? { center: [center.lng + (IDLE_SPEED * duration) / 1000 / 3, center.lat] } : {}),
    });
  }, [padding]);

  // Fly to whatever is in focus.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focus || spinningRef.current) return;
    const target = {
      center: [focus.location.lng, focus.location.lat],
      zoom: focus.zoom ?? 4,
      padding: padding ?? { top: 0, bottom: 0, left: 0, right: 0 },
    };
    if (reduceMotion()) map.jumpTo(target);
    else map.flyTo({ ...target, duration: 1500, curve: 1.4, essential: false });
  }, [focus, padding]);

  // Surprise me: the globe spins at least one full turn and lands on the dish's place.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !spin) return undefined;
    let frame = 0;
    let cancelled = false;
    const target = { lng: spin.location.lng, lat: spin.location.lat };
    const endZoom = 4.2;
    const endPadding = padding ?? { top: 0, bottom: 0, left: 0, right: 0 };
    const finish = () => {
      spinningRef.current = false;
      handlers.current.onSpinEnd?.(spin.key);
    };

    map.stop();
    if (reduceMotion()) {
      map.jumpTo({ center: [target.lng, target.lat], zoom: endZoom, padding: endPadding });
      finish();
      return undefined;
    }

    spinningRef.current = true;
    const start = map.getCenter();
    const startZoom = map.getZoom();
    const startPadding = map.getPadding();
    // Always spin eastward, at least one whole turn, so it reads as the world spinning.
    const delta = ((((target.lng - start.lng) % 360) + 360) % 360) + 360;
    const lowest = Math.min(startZoom, homeZoom() - 0.3);
    const duration = 4000;
    const t0 = performance.now();
    const side = (key, t) => mix(startPadding[key] ?? 0, endPadding[key] ?? 0, t);

    const step = (now) => {
      if (cancelled) return;
      const t = Math.min(1, (now - t0) / duration);
      // Every part of the move starts and ends at rest and overlaps the next, so speeds never jump:
      // pull back to see the whole globe while it gathers speed, then dive in as it slows.
      const zoom = startZoom + (lowest - startZoom) * during(t, 0, 0.35) + (endZoom - lowest) * during(t, 0.42, 1);
      const slide = during(t, 0, 0.3);
      map.jumpTo({
        center: [start.lng + delta * spinEase(t), mix(start.lat, target.lat, during(t, 0.1, 0.95))],
        zoom,
        padding: { top: side("top", slide), bottom: side("bottom", slide), left: side("left", slide), right: side("right", slide) },
      });
      if (t < 1) frame = requestAnimationFrame(step);
      else finish();
    };
    frame = requestAnimationFrame(step);

    // Grabbing the globe ends the spin at once and still opens the dish.
    const interrupt = () => {
      if (!spinningRef.current) return;
      cancelled = true;
      cancelAnimationFrame(frame);
      map.jumpTo({ center: [target.lng, target.lat], zoom: endZoom, padding: endPadding });
      finish();
    };
    const canvas = map.getCanvasContainer();
    canvas.addEventListener("pointerdown", interrupt);
    canvas.addEventListener("wheel", interrupt, { passive: true });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      spinningRef.current = false;
      canvas.removeEventListener("pointerdown", interrupt);
      canvas.removeEventListener("wheel", interrupt);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spin]);

  // On the welcome screen the globe slowly turns.
  useEffect(() => {
    if (!idle || reduceMotion()) return undefined;
    let frame = 0;
    let stopped = false;
    let turning = false;
    const cleanupReady = whenReady((map) => {
      const begin = performance.now();
      let last = begin;
      turning = true;
      const turn = (now) => {
        if (stopped) return;
        // Ease up to speed rather than lurching into motion.
        const speed = IDLE_SPEED * during(now - begin, 0, 1500);
        const center = map.getCenter();
        map.jumpTo({ center: [center.lng + ((now - last) / 1000) * speed, center.lat] });
        last = now;
        frame = requestAnimationFrame(turn);
      };
      frame = requestAnimationFrame(turn);
      // A hand on the globe stops it.
      map.getCanvasContainer().addEventListener("pointerdown", stop, { once: true });
    });
    function stop() {
      stopped = true;
      turning = false;
      cancelAnimationFrame(frame);
    }
    return () => {
      if (turning) coastRef.current = performance.now();
      stop();
      cleanupReady();
      mapRef.current?.getCanvasContainer().removeEventListener("pointerdown", stop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idle]);

  return (
    <>
      <SpaceBackdrop ref={spaceRef} />
      <div ref={containerRef} className="world" role="region" aria-label="3D globe of shared dishes" />
    </>
  );
}
