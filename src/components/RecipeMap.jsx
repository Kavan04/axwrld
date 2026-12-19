import { divIcon, point } from "leaflet";
import { forwardRef, useEffect, useRef } from "react";
import { MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import MarkerClusterGroup from "./MarkerClusterGroup.jsx";

const pinIcon = (selected) =>
  divIcon({
    className: `recipe-pin${selected ? " recipe-pin-selected" : ""}`,
    html: '<span class="recipe-pin-shape"></span>',
    iconSize: [30, 40],
    iconAnchor: [15, 40],
    tooltipAnchor: [0, -36],
  });

const recipeIcon = pinIcon(false);
const selectedIcon = pinIcon(true);

const draftIcon = divIcon({
  className: "draft-pin",
  html: '<span class="draft-pin-dot"></span>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function clusterIcon(cluster) {
  const count = cluster.getChildCount();
  const size = count < 10 ? 36 : count < 50 ? 44 : 52;
  return divIcon({
    html: `<span>${count}</span>`,
    className: "recipe-cluster",
    iconSize: point(size, size, true),
  });
}

/** Plain {lat, lng} with longitude wrapped into -180..180, as the API expects. */
export function toLocation(latLng) {
  const wrapped = latLng.wrap();
  return { lat: Number(wrapped.lat.toFixed(6)), lng: Number(wrapped.lng.toFixed(6)) };
}

function MapAccessibility({ label, describedBy }) {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    container.setAttribute("role", "region");
    container.setAttribute("aria-label", label);
    container.setAttribute("aria-describedby", describedBy);
  }, [map, label, describedBy]);
  return null;
}

// The map changes size when the side panel changes; tell Leaflet so its centre and tiles stay correct.
function TrackContainerSize() {
  const map = useMap();
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

function MapClicks({ onClick }) {
  useMapEvents({
    click(event) {
      onClick(toLocation(event.latlng));
    },
  });
  return null;
}

/** Brings the selected recipe into view, opening its cluster if it is inside one. */
function FocusSelected({ selected, clusterRef, markerRefs }) {
  const map = useMap();
  const lastFocused = useRef(null);
  useEffect(() => {
    if (!selected || lastFocused.current === selected.id) {
      if (!selected) lastFocused.current = null;
      return;
    }
    lastFocused.current = selected.id;
    const marker = markerRefs.current.get(selected.id);
    const cluster = clusterRef.current;
    if (marker && cluster?.hasLayer(marker)) {
      cluster.zoomToShowLayer(marker, () => map.panTo(marker.getLatLng()));
    } else {
      map.setView([selected.location.lat, selected.location.lng], Math.max(map.getZoom(), 5));
    }
  }, [map, selected, clusterRef, markerRefs]);
  return null;
}

/**
 * Leaflet map: a clustered marker per recipe, the selected recipe highlighted,
 * and, while adding a recipe, a draggable pin.
 */
const RecipeMap = forwardRef(function RecipeMap(
  { recipes, selected, onSelect, draft, onMapClick, onMoveDraft, describedBy },
  ref,
) {
  const clusterRef = useRef(null);
  const markerRefs = useRef(new Map());

  return (
    <MapContainer ref={ref} className="recipe-map" center={[20, 10]} zoom={2} minZoom={2} worldCopyJump>
      <MapAccessibility label="World map of recipes" describedBy={describedBy} />
      <TrackContainerSize />
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      <MapClicks onClick={onMapClick} />
      <FocusSelected selected={selected} clusterRef={clusterRef} markerRefs={markerRefs} />

      <MarkerClusterGroup
        ref={clusterRef}
        chunkedLoading
        showCoverageOnHover={false}
        maxClusterRadius={45}
        iconCreateFunction={clusterIcon}
      >
        {recipes.map((recipe) => {
          const isSelected = recipe.id === selected?.id;
          return (
            <Marker
              key={recipe.id}
              ref={(marker) => {
                if (marker) markerRefs.current.set(recipe.id, marker);
                else markerRefs.current.delete(recipe.id);
              }}
              position={[recipe.location.lat, recipe.location.lng]}
              icon={isSelected ? selectedIcon : recipeIcon}
              title={`${recipe.name}, ${recipe.country}`}
              zIndexOffset={isSelected ? 1000 : 0}
              eventHandlers={{ click: () => onSelect(recipe.id) }}
            >
              <Tooltip direction="top">
                <strong>{recipe.name}</strong> · {recipe.country}
              </Tooltip>
            </Marker>
          );
        })}
      </MarkerClusterGroup>

      {draft && (
        <Marker
          position={[draft.lat, draft.lng]}
          icon={draftIcon}
          title="New recipe location (drag to move)"
          draggable
          zIndexOffset={2000}
          eventHandlers={{ dragend: (event) => onMoveDraft(toLocation(event.target.getLatLng())) }}
        />
      )}
    </MapContainer>
  );
});

export default RecipeMap;
