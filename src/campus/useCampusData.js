import { useEffect, useState } from "react";
import { placesFromBuildings } from "../../shared/campuses.js";

/** Loads a campus's buildings and boundary, and the places recipes can be tagged to. */
export function useCampusData(campus) {
  const [state, setState] = useState({ status: "idle" });

  useEffect(() => {
    if (!campus) return undefined;
    let cancelled = false;
    setState({ status: "loading" });
    const base = `${import.meta.env.BASE_URL}campuses/${campus.id}`;
    Promise.all([
      fetch(`${base}/buildings.geojson`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.statusText)))),
      fetch(`${base}/boundary.geojson`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.statusText)))),
    ])
      .then(([buildings, boundary]) => {
        if (!cancelled) setState({ status: "ready", buildings, boundary, places: placesFromBuildings(buildings) });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [campus]);

  return state;
}
