import { useEffect, useRef } from "react";

/** The first screen, over the slowly turning globe. */
export default function Welcome({ onExplore, onSurprise, dishCount, countryCount }) {
  const startRef = useRef(null);
  useEffect(() => {
    startRef.current?.focus();
  }, []);

  return (
    <div className="welcome">
      <section className="welcome-card glass" aria-labelledby="welcome-title">
        <div className="welcome-intro">
          <p className="wordmark">axwrld</p>
          <h1 id="welcome-title">Taste the world.</h1>
          <p className="welcome-lede">
            People pin the dishes they grew up with to the places they come from. Spin the globe, land somewhere
            new, and cook something you have never tried.
          </p>
          {dishCount > 0 && (
            <p className="subtle welcome-count">
              {dishCount} {dishCount === 1 ? "dish" : "dishes"} from {countryCount}{" "}
              {countryCount === 1 ? "country" : "countries"} so far
            </p>
          )}
          <div className="welcome-actions">
            <button ref={startRef} type="button" className="btn btn-primary btn-large" onClick={onExplore}>
              Explore the globe
            </button>
            <button type="button" className="btn btn-quiet btn-large" onClick={onSurprise} disabled={!dishCount}>
              <DiceIcon /> Surprise me
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export function DiceIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
      <rect x="2.5" y="2.5" width="15" height="15" rx="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="7" cy="7" r="1.4" fill="currentColor" />
      <circle cx="13" cy="13" r="1.4" fill="currentColor" />
      <circle cx="10" cy="10" r="1.4" fill="currentColor" />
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
