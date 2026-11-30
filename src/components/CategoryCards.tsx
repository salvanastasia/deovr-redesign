import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { categories, videosInCategory } from "../data";
import { posterMedium } from "../media";
import { useRailScroll } from "../useRailScroll";
import { RailScrollbar } from "./RailScrollbar";

/*
 * "Browse by category" (home, after Suggested for you): one compact card per genre — two of its
 * covers on the left, overlapped and tilted, the name and its real number of videos, an arrow — on a dark base lightly washed with the
 * category's colour (the Top creators palette). Collections
 * (Top Picks, FRAFF) aren't genres, so they stay out; so do genres with fewer than two videos.
 */

const COLLECTIONS = new Set(["top-picks-vr", "fraff-vr"]);
// the brand's poster colours, one per genre
const tints = ["#fdd33c", "#2f8bad", "#b96bf2", "#d6f27a", "#ffbeaa", "#a9dcf2", "#eabdfd", "#c3d2dc", "#ff7a6b"];

const genres = categories
  .filter((c) => !COLLECTIONS.has(c.slug))
  .map((c) => ({ ...c, items: videosInCategory(c.slug) }))
  .filter((c) => c.items.length >= 2);

export function CategoryCards() {
  // drag the row, or its slim scrollbar — the same as Top creators
  const { rowRef, bar } = useRailScroll<HTMLUListElement>(genres.length);
  if (!genres.length) return null;
  return (
    <section className="rail cats" aria-labelledby="browse-categories">
      <div className="section-head">
        <h2 id="browse-categories">Browse by category</h2>
        <Link to="/categories">See all</Link>
      </div>
      <ul className="cats-row" id="cats-row" ref={rowRef}>
        {genres.map((c, i) => (
          <li key={c.slug} style={{ "--i": i, "--tint": tints[i % tints.length] } as CSSProperties}>
            <Link to={`/categories/${c.slug}`} className="cat-card">
              {/* two of its covers, overlapped and tilted opposite ways */}
              <span className="cat-pair" aria-hidden="true">
                {c.items.slice(0, 2).map((p, k) => (
                  <span key={p.id} className={k === 0 ? "cat-tile is-back" : "cat-tile is-front"}>
                    <img src={posterMedium(p.id)} alt="" loading="lazy" decoding="async" />
                  </span>
                ))}
              </span>
              <span className="cat-label">
                <strong>{c.label}</strong>
                <small>
                  {c.items.length} {c.items.length === 1 ? "video" : "videos"}
                </small>
              </span>
              <span className="cat-go" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14m-6-6 6 6-6 6" />
                </svg>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <RailScrollbar bar={bar} controls="cats-row" label="Categories" />
    </section>
  );
}
