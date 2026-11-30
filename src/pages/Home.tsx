import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useSearchParams } from "react-router-dom";
import { ProgramCard } from "../components/Cards";
import { HomeHero } from "../components/HomeHero";
import { TopCreators } from "../components/TopCreators";
import {
  ageDays,
  categories,
  matchesPeriod,
  periods,
  programs,
  videosIn,
  videosInCategory,
  type Program,
} from "../data";
import { useTitle } from "../hooks";

const grouped = categories
  .map((c) => ({ ...c, items: videosInCategory(c.slug) }))
  .filter((c) => c.items.length >= 2);


function Chevron() {
  return (
    <svg className="feed-drop-chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m7 10 5 5 5-5" />
    </svg>
  );
}

function Toggle({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitemcheckbox" aria-checked={on} className={on ? "feed-drop-item is-on" : "feed-drop-item"} onClick={onClick}>
      <span className="feed-drop-box" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </span>
      <span>{label}</span>
    </button>
  );
}

export function Home({ view = "for-you" }: { view?: "for-you" | "new" | "trending" | "top" | "fraff" }) {
  useTitle("VR Videos");
  const [params] = useSearchParams();
  const period = params.get("period") ?? "weekly";
  // one dropdown open at a time, in one of the two copies of the buttons (inline row or floating);
  // closes on outside tap or Esc
  type Where = "inline" | "float";
  const [menu, setMenuState] = useState<{ kind: "categories" | "settings"; where: Where } | null>(null);
  const toggleMenu = (kind: "categories" | "settings", where: Where) =>
    setMenuState((m) => (m?.kind === kind && m.where === where ? null : { kind, where }));
  const setMenu = (next: null) => setMenuState(next);
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.(".feed-menus")) setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);
  const [onlyPremium, setOnlyPremium] = useState(false);
  const [onlyTop, setOnlyTop] = useState(false);
  // format filters: what a VR viewer actually chooses on
  // multiselect: any ticked projection matches (none ticked = all); the other boxes each narrow it
  const [projections, setProjections] = useState<("180°" | "360°")[]>([]);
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
    if (projections.length && !projections.includes(program.format.projection as "180°" | "360°")) return false;
    if (only3D && !program.format.stereo) return false;
    if (only8K && program.format.resolution !== "8K") return false;
    return true;
  });
  const activeFilters = [onlyPremium, onlyTop, only3D, only8K].filter(Boolean).length + projections.length;

  // desktop: the feed panel rises over the hero; as it climbs the hero fades out and the panel
  // widens to full bleed while its own surface dissolves into the page (--rise: 0 → 1)
  const feedRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const feed = feedRef.current;
    const panel = panelRef.current;
    if (!feed || !panel || view !== "for-you") return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const top = panel.getBoundingClientRect().top;
      const start = top + window.scrollY; // panel top in the page (fixed: only its sides move)
      const end = 84; // just under the navbar
      const p = Math.min(1, Math.max(0, (start - top) / Math.max(1, start - end)));
      feed.style.setProperty("--rise", p.toFixed(3));
      // fully covered: take the hero out of hit-testing and rendering
      feed.classList.toggle("is-risen", p >= 0.98);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [view]);


  // the inline row of buttons sits at the top of the feed; the floating copy only shows once it has
  // scrolled out of view (html.is-feed-bar-seen hides it), so the two never show at once
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const html = document.documentElement;
    const io = new IntersectionObserver(([entry]) => {
      html.classList.toggle("is-feed-bar-seen", entry.isIntersecting);
      if (entry.isIntersecting) setMenuState((m) => (m?.where === "float" ? null : m));
    });
    io.observe(bar);
    return () => {
      io.disconnect();
      html.classList.remove("is-feed-bar-seen");
    };
  }, [view]);

  const menus = (where: Where) => (
        <div className="feed-menus">
          {/* categories dropdown */}
          <div className="feed-drop">
            <button
              type="button"
              className={menu?.kind === "categories" && menu.where === where ? "feed-drop-btn is-on" : "feed-drop-btn"}
              aria-haspopup="menu"
              aria-expanded={menu?.kind === "categories" && menu.where === where}
              onClick={() => toggleMenu("categories", where)}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
                <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
                <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
                <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
              </svg>
              Categories
              <Chevron />
            </button>
            {menu?.kind === "categories" && menu.where === where ? (
              <div className="feed-drop-menu is-grid" role="menu" aria-label="Categories">
                {grouped.map((c) => (
                  <Link key={c.slug} role="menuitem" className="feed-drop-item" to={`/categories/${c.slug}`} onClick={() => setMenu(null)}>
                    <span>{c.label}</span>
                  </Link>
                ))}
                <Link role="menuitem" className="feed-drop-item is-all" to="/categories" onClick={() => setMenu(null)}>
                  <span>All categories</span>
                </Link>
              </div>
            ) : null}
          </div>

          {/* feed settings dropdown: toggles with checkmarks */}
          <div className="feed-drop">
            <button
              type="button"
              className={menu?.kind === "settings" && menu.where === where ? "feed-drop-btn is-icon is-on" : "feed-drop-btn is-icon"}
              aria-haspopup="menu"
              aria-expanded={menu?.kind === "settings" && menu.where === where}
              onClick={() => toggleMenu("settings", where)}
              aria-label={activeFilters ? `Feed settings, ${activeFilters} active` : "Feed settings"}
              title="Feed settings"
            >
              <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                <path d="M2 4.5h7M12 4.5h2M2 11.5h2M7 11.5h7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                <circle cx="10.5" cy="4.5" r="1.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
                <circle cx="5.5" cy="11.5" r="1.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
              </svg>
              {activeFilters ? <span className="feed-settings-count">{activeFilters}</span> : null}
            </button>
            {menu?.kind === "settings" && menu.where === where ? (
              <div className="feed-drop-menu" role="menu" aria-label="Feed settings">
                <p className="feed-drop-kicker">Format</p>
                {(["180°", "360°"] as const).map((p) => (
                  <Toggle key={p} on={projections.includes(p)} label={p} onClick={() => setProjections((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]))} />
                ))}
                <Toggle on={only3D} label="3D" onClick={() => setOnly3D((on) => !on)} />
                <Toggle on={only8K} label="8K" onClick={() => setOnly8K((on) => !on)} />
                <p className="feed-drop-kicker">Show</p>
                <Toggle on={onlyPremium} label="Premium" onClick={() => setOnlyPremium((on) => !on)} />
                <Toggle on={onlyTop} label="Top Picks" onClick={() => setOnlyTop((on) => !on)} />
                {activeFilters ? (
                  <button
                    type="button"
                    className="feed-drop-reset"
                    onClick={() => {
                      setProjections([]);
                      setOnly3D(false);
                      setOnly8K(false);
                      setOnlyPremium(false);
                      setOnlyTop(false);
                    }}
                  >
                    Reset filters
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
  );

  // stuck section titles fade out as their section runs out (i.e. as the next title closes in),
  // so two titles never sit on top of the last row of cards
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      document.querySelectorAll<HTMLElement>(".feed-panel .section-head").forEach((head) => {
        const section = head.parentElement;
        if (!section) return;
        const h = head.getBoundingClientRect();
        const stuck = h.top <= 16;
        const room = section.getBoundingClientRect().bottom - h.bottom;
        const o = stuck ? Math.min(1, Math.max(0, (room - 24) / 140)) : 1;
        head.style.opacity = o === 1 ? "" : o.toFixed(3);
      });
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [view]);

  return (
    <div className="feed" ref={feedRef}>
      {view === "for-you" ? (
        <>
          <HomeHero items={heroItems} />
        </>
      ) : null}
      {/* desktop: everything under the hero sits in one raised panel */}
      <div ref={panelRef} className={view === "for-you" ? "feed-panel" : "feed-panel is-plain"}>
      {view === "for-you" ? null : <h1 className="sr-only">VR Videos</h1>}
      {/* Categories + filters at the top of the feed (and the period on Trending); a floating copy
          (portal below) takes over once this row scrolls away */}
      <div className="feed-bar" ref={barRef}>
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
        {menus("inline")}
      </div>

      {/* Categories + filters: fixed (top right on desktop while the navbar is compact, bottom left on phones) */}
      {createPortal(<div className="feed-float">{menus("float")}</div>, document.body)}

      <section className="feed-section">
      {view === "for-you" ? (
        <div className="section-head">
          <h2>Suggested for you</h2>
        </div>
      ) : null}
      {visible.length === 0 ? <p className="empty">No videos in this view.</p> : null}
      <div className="cards">
        {(view === "for-you" ? visible.slice(0, 8) : visible).map((program) => (
          <ProgramCard key={`${view}-${program.id}`} program={program} onHide={(id) => setHidden((list) => [...list, id])} />
        ))}
      </div>
      </section>

      {view === "for-you" ? (
        <>
          {/* the rest of the library, already grouped by category; top creators halfway down */}
          {grouped.map(({ slug, label, items }, i) => (
            <Fragment key={slug}>
              {i === 2 ? <TopCreators /> : null}
              <Rail title={label} href={`/categories/${slug}`} items={items.filter((p) => !hidden.includes(p.id))} onHide={(id) => setHidden((list) => [...list, id])} />
            </Fragment>
          ))}
        </>
      ) : null}
      </div>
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

