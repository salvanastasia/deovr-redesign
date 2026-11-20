import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { channels, programs } from "../data";
import { parseCount } from "../format";
import { followingIds, toggleFollow } from "../library";
import { Avatar } from "./Media";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/** Channels ranked by total views across their videos, then by number of videos. */
function topCreators(limit: number) {
  const stats = new Map<string, { views: number; videos: number }>();
  for (const p of programs) {
    const s = stats.get(p.channel) ?? { views: 0, videos: 0 };
    s.views += parseCount(p.viewsLabel);
    s.videos += 1;
    stats.set(p.channel, s);
  }
  return channels
    .map((c) => ({ ...c, ...(stats.get(c.slug) ?? { views: 0, videos: 0 }) }))
    .filter((c) => c.videos > 0)
    .sort((a, b) => b.views - a.views || b.videos - a.videos)
    .slice(0, limit);
}

export function TopCreators() {
  const [creators] = useState(() => topCreators(12));
  const [following, setFollowing] = useState<string[]>(followingIds);

  return (
    <section className="rail creators" aria-labelledby="top-creators">
      <div className="section-head">
        <h2 id="top-creators">
          Top creators
        </h2>
        <Link to="/channel">See all</Link>
      </div>
      <ol className="creators-row">
        {creators.map((c, i) => {
          const on = following.includes(c.slug);
          return (
            <li key={c.slug} className="creator" style={{ "--i": i } as CSSProperties}>
              <Link to={`/channel/${c.slug}`} className="creator-link">
                <span className="creator-avatar">
                  <Avatar slug={c.slug} name={c.name} />
                </span>
                <strong className="creator-name">{c.name}</strong>
                {c.followers != null ? (
                  <span className="creator-meta">{compact.format(c.followers)} followers</span>
                ) : null}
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
    </section>
  );
}
