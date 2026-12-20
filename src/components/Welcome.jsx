import { useEffect, useRef, useState } from "react";
import { CAMPUSES } from "../../shared/campuses.js";

/**
 * The first screen, over the slowly circling campus: what axwrld is, then
 * "Browse your campus", which turns the card into a campus picker.
 */
export default function Welcome({ onChoose, dishCounts }) {
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef(null);
  const startRef = useRef(null);

  useEffect(() => {
    (picking ? searchRef : startRef).current?.focus();
  }, [picking]);

  const q = query.trim().toLocaleLowerCase();
  const matches = CAMPUSES.filter((campus) =>
    !q || [campus.name, campus.short, campus.city].some((text) => text.toLocaleLowerCase().includes(q)),
  );

  return (
    <div className="welcome">
      <section className="welcome-card glass" aria-labelledby="welcome-title">
        {!picking ? (
          <div className="welcome-intro" key="intro">
            <p className="wordmark">axwrld</p>
            <h1 id="welcome-title">
              Taste your campus.
            </h1>
            <p className="welcome-lede">
              Students share the dishes they grew up with, tagged to the halls where they cook them. Explore the
              buildings around you and meet the cultures inside.
            </p>
            <button ref={startRef} type="button" className="btn btn-primary btn-large" onClick={() => setPicking(true)}>
              Browse your campus
            </button>
          </div>
        ) : (
          <div className="welcome-picker" key="picker">
            <button type="button" className="icon-btn back" onClick={() => setPicking(false)} aria-label="Back">
              <Chevron />
            </button>
            <h1 id="welcome-title" className="picker-title">
              Choose your campus
            </h1>
            <label className="search-field">
              <span className="visually-hidden">Find your campus</span>
              <SearchIcon />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="University or city"
                autoComplete="off"
              />
            </label>
            {matches.length > 0 ? (
              <ul className="campus-list" aria-label="Campuses">
                {matches.map((campus) => (
                  <li key={campus.id}>
                    <button type="button" className="campus-row" onClick={() => onChoose(campus)}>
                      <span className="campus-mark" style={{ background: campus.accent }} aria-hidden="true">
                        {campus.short}
                      </span>
                      <span className="campus-row-text">
                        <span className="campus-row-name">{campus.name}</span>
                        <span className="campus-row-meta">
                          {campus.city}
                          {dishCounts?.[campus.id] ? ` · ${dishCounts[campus.id]} dishes shared` : ""}
                        </span>
                      </span>
                      <Chevron right />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty-note">No campus matches “{query.trim()}”.</p>
            )}
            <p className="fine-print">More campuses are on the way. Each one is mapped from OpenStreetMap.</p>
          </div>
        )}
      </section>
    </div>
  );
}

export function Chevron({ right = false }) {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" className={right ? "chev chev-right" : "chev"}>
      <path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SearchIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true" className="search-icon">
      <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="m13 13 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
