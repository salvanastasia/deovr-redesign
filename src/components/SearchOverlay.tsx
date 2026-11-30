import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getChannel, hrefFor, searchPrograms, watchState } from "../data";

const rolling = ["8K travel", "Japan", "live concerts", "nature", "creators", "passthrough", "guided tours"];
const HOLD = 2200;

/** Rolling half of the placeholder: words slide up one by one, looping seamlessly. */
export function RollingWord() {
  const [index, setIndex] = useState(0);
  const [snap, setSnap] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setSnap(false);
      setIndex((i) => i + 1);
    }, HOLD);
    return () => window.clearInterval(timer);
  }, []);

  // after landing on the duplicated first word, jump back to the real one without animating
  useEffect(() => {
    if (index !== rolling.length) return;
    const timer = window.setTimeout(() => {
      setSnap(true);
      setIndex(0);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [index]);

  const words = [...rolling, rolling[0]];
  return (
    <span className="search-roll">
      <span
        className={snap ? "search-roll-track is-snap" : "search-roll-track"}
        style={{ transform: `translateY(${-index * 1.12}em)` }}
      >
        {words.map((word, i) => (
          <span key={`${word}-${i}`} className={i === index ? "is-on" : undefined}>
            {word}
          </span>
        ))}
      </span>
    </span>
  );
}

export function SearchOverlay({
  query,
  onQuery,
  onClose,
}: {
  query: string;
  onQuery: (value: string) => void;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const results = query.trim() ? searchPrograms(query) : [];

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div
      className="search"
      role="dialog"
      aria-modal="true"
      aria-label="Search"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="search-inner">
        <div className="search-field">
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            aria-label="Search videos and channels"
            spellCheck={false}
            autoComplete="off"
          />
          {query ? null : (
            <span className="search-ph" aria-hidden="true">
              <span className="search-ph-fixed">Search</span> <RollingWord />
            </span>
          )}
          <span className="search-line" aria-hidden="true" />
          <button type="button" className="search-esc" onClick={onClose} aria-label="Close search">
            <kbd>Esc</kbd>
          </button>
        </div>

        {query.trim() ? (
          <>
            <p className="search-count">
              {String(results.length).padStart(2, "0")} {results.length === 1 ? "result" : "results"}
            </p>
            <div className="rows search-rows">
              {results.length === 0 ? <p className="empty">No videos for this search.</p> : null}
              {results.map((program, i) => (
                <Link
                  key={program.id}
                  to={hrefFor(program)}
                  state={watchState(program)}
                  className="row is-plain"
                  style={{ animationDelay: `${Math.min(i, 12) * 28}ms` }}
                  onClick={onClose}
                >
                  <span className="row-index">{program.index}</span>
                  <span className="row-title" title={program.title}>{program.title}</span>
                  <span className="hide-s">{getChannel(program.channel)?.name}</span>
                  <span className="hide-s">{program.viewsLabel} views</span>
                  <span className="row-arrow" aria-hidden="true">
                    →
                  </span>
                </Link>
              ))}
            </div>
          </>
        ) : (
          <p className="search-hint">
            Type to search videos and channels <span aria-hidden="true">·</span> <kbd>/</kbd> to open anytime
          </p>
        )}
      </div>
    </div>
  );
}
