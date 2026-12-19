import { createPathComponent } from "@react-leaflet/core";
import Leaflet from "leaflet";
// The plugin adds L.MarkerClusterGroup to the global L that Leaflet sets up on import.
import "leaflet.markercluster";
import "leaflet.markercluster/dist/MarkerCluster.css";

const L = globalThis.L ?? Leaflet;

/**
 * react-leaflet wrapper for Leaflet.markercluster: markers rendered inside it are
 * grouped into numbered clusters that split apart as the map zooms in.
 * Takes the plugin's options as props (maxClusterRadius, iconCreateFunction, ...).
 */
const MarkerClusterGroup = createPathComponent(function createMarkerClusterGroup({ children: _children, ...options }, context) {
  const group = new L.MarkerClusterGroup(options);
  return { instance: group, context: { ...context, layerContainer: group } };
});

export default MarkerClusterGroup;
