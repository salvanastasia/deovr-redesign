import { useId, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { colors, followersOf, portraits, shapes, topCreators } from "../creators";
import { useRailScroll } from "../useRailScroll";
import { RailScrollbar } from "./RailScrollbar";
import { followingIds, toggleFollow } from "../library";
import { Avatar } from "./Media";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/*
 * Top creators as poster cards: a flat colour, the creator's picture cut into a letter of the DeoVR
 * logo ("o" or "D": the letters' outer outlines, see Logo.tsx), a darker copy of the shape behind it,
 * small corner labels and a spark.
 */

// each card tilts its shape a little, alternating, so the row feels hand-placed
const tilts = [-6, 5, -3, 7, -5, 3];

/** the four-point star, debossed into the card (filter: the inner shadow + rim light defined below) */
function Spark({ filter }: { filter: string }) {
  return (
    <svg className="creator-spark" viewBox="-2 -2 28 28" aria-hidden="true">
      <path filter={`url(#${filter})`} d="M12 0C12.9 7 15.6 10.6 24 12C15.6 13.4 12.9 17 12 24C11.1 17 8.4 13.4 0 12C8.4 10.6 11.1 7 12 0Z" />
    </svg>
  );
}

export function TopCreators() {
  const [creators] = useState(() => topCreators(12));
  const [following, setFollowing] = useState<string[]>(followingIds);
  const uid = useId().replace(/:/g, "");
  // drag the row, or its slim scrollbar (shared with Browse by category: useRailScroll.tsx)
  const { rowRef, bar } = useRailScroll<HTMLOListElement>(creators.length, ".creator-follow");

  return (
    <section className="rail creators" aria-labelledby="top-creators">
      {/* the clip shapes, defined once */}
      <svg className="creator-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          {shapes.map((s) => (
            <clipPath key={s.id} id={`${uid}-${s.id}`} clipPathUnits="objectBoundingBox">
              <path d={s.d} />
            </clipPath>
          ))}
          {/* debossed: pressed into the card — a dark inner shadow along the top-left inside edge,
              a light rim along the bottom-right inside edge, over a fill in the card's own colour */}
          <filter id={`${uid}-deboss`} x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
            <feComponentTransfer in="SourceAlpha" result="hole">
              <feFuncA type="table" tableValues="1 0" />
            </feComponentTransfer>
            <feOffset in="hole" dx="1.1" dy="1.4" result="holeShift" />
            <feGaussianBlur in="holeShift" stdDeviation="0.9" result="holeBlur" />
            <feFlood floodColor="#000" floodOpacity="0.6" />
            <feComposite in2="holeBlur" operator="in" />
            <feComposite in2="SourceAlpha" operator="in" result="shade" />
            <feOffset in="hole" dx="-0.8" dy="-1" result="rimShift" />
            <feGaussianBlur in="rimShift" stdDeviation="0.6" result="rimBlur" />
            <feFlood floodColor="#fff" floodOpacity="0.55" />
            <feComposite in2="rimBlur" operator="in" />
            <feComposite in2="SourceAlpha" operator="in" result="rim" />
            <feMerge>
              <feMergeNode in="SourceGraphic" />
              <feMergeNode in="shade" />
              <feMergeNode in="rim" />
            </feMerge>
          </filter>
        </defs>
      </svg>
      <div className="section-head">
        <h2 id="top-creators">Top creators</h2>
      </div>
      <ol className="creators-row" id={`creators-${uid}`} ref={rowRef}>
        {creators.map((c, i) => {
          const on = following.includes(c.slug);
          const shape = shapes[i % shapes.length];
          const portrait = portraits[c.slug];
          const hasPortraitCutout = c.slug === "beyondvrmedia";
          const portraitName = hasPortraitCutout ? "beyondvrmedia-cutout" : portrait?.name;
          const portraitPath = portraitName && `/creators/${portraitName}`;
          const portraitFormat = hasPortraitCutout ? "png" : portrait?.format ?? "webp";
          const style = {
            "--i": i,
            "--card": portrait?.card ?? colors[i % colors.length],
            "--tilt": `${tilts[i % tilts.length]}deg`,
            "--ar": shape.ar,
            "--clip": `url(#${uid}-${shape.id})`,
          } as CSSProperties;
          return (
            <li key={c.slug} className="creator" style={style}>
              <Link to={`/channel/${c.slug}`} className="creator-link">
                <span className="creator-card">
                  <span className="creator-labels" aria-hidden="true">
                    <span>No. {i + 1}</span>
                    <span>deovr</span>
                    <span>{compact.format(c.views)} views</span>
                  </span>
                  <span className={`creator-cut is-${shape.id}`} aria-hidden="true">
                    <span className="creator-shade" />
                    <span className="creator-shape">
                      {portraitPath ? (
                        <img
                          src={`${portraitPath}-480.${portraitFormat}`}
                          srcSet={`${portraitPath}-480.${portraitFormat} 480w, ${portraitPath}-960.${portraitFormat} 960w`}
                          sizes="216px"
                          style={hasPortraitCutout ? { backgroundColor: portraits["cobra-beyond-reality"]?.card } : undefined}
                          alt=""
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <Avatar slug={c.slug} name={c.name} />
                      )}
                    </span>
                  </span>
                  <Spark filter={`${uid}-deboss`} />
                  <span className="creator-tags" aria-hidden="true">
                    #topcreators #{c.slug.replace(/-/g, "")}
                  </span>
                </span>
                <span className="creator-info">
                  <strong className="creator-name" title={c.name}>{c.name}</strong>
                  <span className="creator-meta">{compact.format(followersOf(c))} followers</span>
                </span>
              </Link>
              <button
                type="button"
                className={on ? "creator-follow is-on" : "creator-follow"}
                aria-pressed={on}
                aria-label={`${on ? "Unfollow" : "Follow"} ${c.name}`}
                onClick={() => setFollowing(toggleFollow(c.slug))}
              >
                {on ? "Following" : "Follow"}
              </button>
            </li>
          );
        })}
      </ol>
      <RailScrollbar bar={bar} controls={`creators-${uid}`} label="Top creators" />
    </section>
  );
}
