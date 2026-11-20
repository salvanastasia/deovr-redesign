import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ProgramCard } from "../components/Cards";
import { HomeHero } from "../components/HomeHero";
import { TopCreators } from "../components/TopCreators";
import {
  ageDays,
  matchesPeriod,
  periods,
  programs,
  videosIn,
  type Program,
} from "../data";
import { useTitle } from "../hooks";

export function Home({ view = "for-you" }: { view?: "for-you" | "new" | "trending" | "top" | "fraff" }) {
  useTitle("VR Videos");
  const [params] = useSearchParams();
  const period = params.get("period") ?? "weekly";
  const [settings, setSettings] = useState(false);
  const [onlyPremium, setOnlyPremium] = useState(false);
  const [onlyTop, setOnlyTop] = useState(false);
  // format filters: what a VR viewer actually chooses on
  const [projection, setProjection] = useState<"all" | "180°" | "360°">("all");
  const [only3D, setOnly3D] = useState(false);
  const [only8K, setOnly8K] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);

  const base = sourceFor(view, period);
  // featured first, then top picks: the hero rotates through five
  const heroItems = [...programs.filter((p) => p.featured), ...programs.filter((p) => p.topPick && !p.featured)].slice(0, 5);
  const visible = base.filter((program) => {
    if (hidden.includes(program.id)) return false;
    if (onlyPremium && !program.premium) return false;
    if (onlyTop && !program.topPick) return false;
    if (projection !== "all" && program.format.projection !== projection) return false;
    if (only3D && !program.format.stereo) return false;
    if (only8K && program.format.resolution !== "8K") return false;
    return true;
  });
  const activeFilters = [onlyPremium, onlyTop, projection !== "all", only3D, only8K].filter(Boolean).length;
  const count = (test: (p: Program) => boolean) => base.filter((p) => !hidden.includes(p.id) && test(p)).length;

  return (
    <div className="feed">
      {view === "for-you" ? (
        <>
          <HomeHero items={heroItems} />
          <h2 className="feed-title">VR Videos</h2>
        </>
      ) : (
        <h1 className="feed-title">VR Videos</h1>
      )}
      <div className="feed-bar">
        <nav className="seg" aria-label="Feed">
          <Link className={view === "for-you" ? "seg-item is-on" : "seg-item"} to="/">
            For You
          </Link>
          <Link className={view === "new" ? "seg-item is-on" : "seg-item"} to="/videos/new">
            New
          </Link>
          <Link className={view === "trending" ? "seg-item is-on" : "seg-item"} to="/videos/trending?period=weekly">
            Trending
          </Link>
        </nav>
        {view === "trending" ? (
        <nav className="seg seg-period" aria-label="Period">
          {periods.map((item) => (
            <Link
              key={item.id}
              className={period === item.id ? "seg-item is-on" : "seg-item"}
              to={`/videos/trending?period=${item.id}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        ) : null}
        <nav className="seg" aria-label="Collections">
          <Link className={view === "top" ? "seg-item is-on" : "seg-item"} to="/categories/top-picks-vr">
            Top Picks
          </Link>
          <Link className={view === "fraff" ? "seg-item is-on" : "seg-item"} to="/categories/fraff-vr">
            FRAFF
          </Link>
        </nav>
        <button
          type="button"
          className={settings ? "feed-settings is-on" : "feed-settings"}
          aria-expanded={settings}
          onClick={() => setSettings((open) => !open)}
        >
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <path d="M2 4.5h7M12 4.5h2M2 11.5h2M7 11.5h7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="10.5" cy="4.5" r="1.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="5.5" cy="11.5" r="1.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
          </svg>
          Feed Settings
          {activeFilters ? <span className="feed-settings-count">{activeFilters}</span> : null}
        </button>
      </div>
      {settings ? (
        <div className="settings">
          <div className="settings-group" role="group" aria-label="Format">
            <span className="settings-label">Format</span>
            {(["180°", "360°"] as const).map((p) => (
              <button
                key={p}
                type="button"
                className={projection === p ? "chip is-on" : "chip"}
                aria-pressed={projection === p}
                onClick={() => setProjection((cur) => (cur === p ? "all" : p))}
              >
                {p} <small>{count((x) => x.format.projection === p)}</small>
              </button>
            ))}
            <button type="button" className={only3D ? "chip is-on" : "chip"} aria-pressed={only3D} onClick={() => setOnly3D((on) => !on)}>
              3D <small>{count((x) => x.format.stereo)}</small>
            </button>
            <button type="button" className={only8K ? "chip is-on" : "chip"} aria-pressed={only8K} onClick={() => setOnly8K((on) => !on)}>
              8K <small>{count((x) => x.format.resolution === "8K")}</small>
            </button>
          </div>
          <div className="settings-group" role="group" aria-label="Collections">
            <span className="settings-label">Show</span>
            <button type="button" className={onlyPremium ? "chip is-on" : "chip"} onClick={() => setOnlyPremium((on) => !on)} aria-pressed={onlyPremium}>
              Premium
            </button>
            <button type="button" className={onlyTop ? "chip is-on" : "chip"} onClick={() => setOnlyTop((on) => !on)} aria-pressed={onlyTop}>
              Top Picks
            </button>
          </div>
        </div>
      ) : null}

      {visible.length === 0 ? <p className="empty">No videos in this view.</p> : null}
      <div className="cards">
        {visible.map((program) => (
          <ProgramCard key={`${view}-${program.id}`} program={program} onHide={(id) => setHidden((list) => [...list, id])} />
        ))}
      </div>

      {view === "for-you" ? (
        <>
          <Rail title="FRAFF" kicker="Featured" href="/categories/fraff-vr" items={videosIn("FRAFF")} onHide={(id) => setHidden((list) => [...list, id])} />
          <Rail title="Top picks" href="/categories/top-picks-vr" items={videosIn("Top picks")} onHide={(id) => setHidden((list) => [...list, id])} />
          <TopCreators />
          <CategoryRail />
          <Rail title="Trending This Month" items={videosIn("Trending This Month")} onHide={(id) => setHidden((list) => [...list, id])} />
        </>
      ) : null}
    </div>
  );
}

function sourceFor(view: "for-you" | "new" | "trending" | "top" | "fraff", period: string) {
  if (view === "new") return [...programs].sort((a, b) => ageOf(a) - ageOf(b));
  if (view === "trending") return videosIn("Trending This Month").filter((program) => matchesPeriod(program.when, period));
  if (view === "top") return videosIn("Top picks");
  if (view === "fraff") return videosIn("FRAFF");
  return videosIn("For You");
}

function ageOf(program: Program) {
  return ageDays(program.when);
}

function Rail({
  title,
  kicker,
  href,
  items,
  onHide,
}: {
  title: string;
  kicker?: string;
  href?: string;
  items: Program[];
  onHide: (id: string) => void;
}) {
  return (
    <section className="rail">
      <div className="section-head">
        <h2>
          {title}
          {kicker ? <small>{kicker}</small> : null}
        </h2>
        {href ? <Link to={href}>See all</Link> : null}
      </div>
      <div className="cards">
        {items.map((program) => (
          <ProgramCard key={`${title}-${program.id}`} program={program} onHide={onHide} />
        ))}
      </div>
    </section>
  );
}

function CategoryRail() {
  const names = [
    ["city-vr", "City"],
    ["guided-tour-vr", "Guided Tour"],
    ["travel-vr", "Travel"],
    ["art-vr", "Artistic"],
    ["nature-vr", "Nature"],
    ["music-vr", "Music"],
    ["dance-vr", "Dance"],
    ["gameplay-vr", "Gameplay"],
  ] as const;
  return (
    <section className="rail">
      <div className="section-head">
        <h2>Categories</h2>
        <Link to="/categories">See all</Link>
      </div>
      <div className="chips">
        {names.map(([slug, label]) => (
          <Link key={slug} className="chip" to={`/categories/${slug}`}>
            {label}
          </Link>
        ))}
      </div>
    </section>
  );
}
