import { useEffect, useState } from "react";

/** Loads the countries and cities the globe and the share form use. */
export function useWorldData() {
  const [state, setState] = useState({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    const base = `${import.meta.env.BASE_URL}world`;
    const get = (name) => fetch(`${base}/${name}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.statusText))));
    Promise.all([get("countries.geojson"), get("cities.json")])
      .then(([countries, cities]) => {
        if (!cancelled) setState({ status: "ready", world: { countries, cities } });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
