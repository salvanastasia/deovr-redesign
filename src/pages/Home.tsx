import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ProgramCard } from "../components/Cards";
import { CategoryCards } from "../components/CategoryCards";
import { ConnectVR } from "../components/ConnectVR";
import { HomeHero } from "../components/HomeHero";
import { TopCreators } from "../components/TopCreators";
import {
  ageDays,
  categories,
  categoryOf,
  matchesPeriod,
  periods,
  programs,
  videosIn,
  videosInCategory,
  type Program,
} from "../data";
import { useTitle } from "../hooks";
import { readInterests } from "../interests";
import { CONNECT_EVENT } from "../vrConnect";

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
  // one panel open at a time (Customize top left, Connect VR top right);
  // closes on outside tap or Esc
  type Menu = "categories" | "vr";
  const [menu, setMenu] = useState<Menu | null>(null);
  const toggleMenu = (kind: Menu) => setMenu((m) => (m === kind ? null : kind));
  useEffect(() => {
    if (!menu || menu === "vr") return; // ConnectVR handles its own dismiss
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.(".feed-menus, .vr-connect")) setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);
  // "Play in VR" without a headset (PlayInVR.tsx) opens the Connect VR card here, over the player when
  // it's open; once a headset pairs, the video that asked opens straight in VR mode
  const navigate = useNavigate();
  const wantsVr = useRef<string | null>(null);
  useEffect(() => {
    const html = document.documentElement;
    html.dataset.connectVr = "on";
    const onAsk = (e: Event) => {
      wantsVr.current = (e as CustomEvent<{ id?: string }>).detail?.id ?? null;
      setMenu("vr");
    };
    window.addEventListener(CONNECT_EVENT, onAsk);
    return () => {
      delete html.dataset.connectVr;
      window.removeEventListener(CONNECT_EVENT, onAsk);
    };
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("is-connect-front", menu === "vr");
    if (menu !== "vr") wantsVr.current = null;
    return () => document.documentElement.classList.remove("is-connect-front");
  }, [menu]);
  const onPaired = () => {
    const id = wantsVr.current;
    wantsVr.current = null;
    if (!id) return;
    setMenu(null);
    navigate(`?play=${encodeURIComponent(id)}`, { state: { autoplay: true, mode: "vr" } });
  };

  // categories: multiselect, none ticked = all; starts from the interests picked in the welcome
  const [cats, setCats] = useState<string[]>(readInterests);
  useEffect(() => {
    const onPick = (e: Event) => setCats((e as CustomEvent<string[]>).detail ?? []);
    window.addEventListener("deovr:interests", onPick);
    return () => window.removeEventListener("deovr:interests", onPick);
  }, []);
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
  // one test for every list on the page (the grid and the category rows)
  const keep = (program: Program) => {
    if (hidden.includes(program.id)) return false;
    if (cats.length && !cats.includes(categoryOf(program) ?? "")) return false;
    if (onlyPremium && !program.premium) return false;
    if (onlyTop && !program.topPick) return false;
    if (projections.length && !projections.includes(program.format.projection as "180°" | "360°")) return false;
    if (only3D && !program.format.stereo) return false;
    if (only8K && program.format.resolution !== "8K") return false;
    return true;
  };
  const visible = base.filter(keep);
  const allCats = grouped.length > 0 && grouped.every((c) => cats.includes(c.slug));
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
      // the ambient background shapes (body::before/::after) stay away while the hero is on screen
      // and fade in as it goes
      document.documentElement.style.setProperty("--ambient", p.toFixed(3));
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
      document.documentElement.style.removeProperty("--ambient");
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [view]);


  // hide the floats when they would collide with the full navbar; the compact bar leaves room
  useEffect(() => {
    const html = document.documentElement;
    let frame = 0;
    const update = () => {
      frame = 0;
      const left = document.querySelector<HTMLElement>(".feed-float-left");
      const right = document.querySelector<HTMLElement>(".feed-float-right");
      const bar = document.querySelector<HTMLElement>(".dock-bar");
      if (!left || !right || !bar) return;
      const desktop = window.matchMedia("(min-width: 901px)").matches;
      if (!desktop) {
        html.classList.remove("is-feed-float-tight");
        return;
      }
      const b = bar.getBoundingClientRect();
      const l = left.getBoundingClientRect();
      const r = right.getBoundingClientRect();
      const tight = l.right > b.left - 12 || r.left < b.right + 12;
      html.classList.toggle("is-feed-float-tight", tight);
    };
    const onResize = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("resize", onResize);
    const bar = document.querySelector(".dock-bar");
    const ro = bar ? new ResizeObserver(onResize) : null;
    if (bar) ro?.observe(bar);
    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
      cancelAnimationFrame(frame);
      html.classList.remove("is-feed-float-tight");
    };
  }, [view]);

  // one "Customize" button for the feed: it grows into a compact panel with the categories and the
  // filters. An invisible copy of the button holds its place, so nothing moves while it opens
  const customized = cats.length + activeFilters;
  const filterMenus = (
    <div className="feed-menus">
      <div className="feed-drop cats-drop">
        <span className="feed-drop-btn cats-sizer" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
            <path d="M2 4.5h7M12 4.5h2M2 11.5h2M7 11.5h7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="10.5" cy="4.5" r="1.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="5.5" cy="11.5" r="1.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
          </svg>
          Customize
          {customized ? <span className="feed-settings-count">{customized}</span> : null}
          <Chevron />
        </span>
        <div className={menu === "categories" ? "cats-sheet is-open" : "cats-sheet"}>
          <button
            type="button"
            className="feed-drop-btn cats-sheet-head"
            aria-haspopup="menu"
            aria-expanded={menu === "categories"}
            aria-label={customized ? `Customize your feed, ${customized} active` : "Customize your feed"}
            onClick={() => toggleMenu("categories")}
          >
            <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
              <path d="M2 4.5h7M12 4.5h2M2 11.5h2M7 11.5h7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="10.5" cy="4.5" r="1.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <circle cx="5.5" cy="11.5" r="1.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
            </svg>
            Customize
            {customized ? <span className="feed-settings-count">{customized}</span> : null}
            <Chevron />
          </button>
          <div className="cats-sheet-body" inert={!(menu === "categories")}>
            <div className="cats-sheet-inner" role="menu" aria-label="Customize your feed">
              <div className="cats-sheet-top">
                <span>Categories</span>
                <button type="button" className="cats-sheet-action" onClick={() => setCats(allCats ? [] : grouped.map((c) => c.slug))}>
                  {allCats ? "Clear all" : "Select all"}
                </button>
              </div>
              {grouped.map((c) => (
                <Toggle
                  key={c.slug}
                  on={cats.includes(c.slug)}
                  label={c.label}
                  onClick={() => setCats((cur) => (cur.includes(c.slug) ? cur.filter((x) => x !== c.slug) : [...cur, c.slug]))}
                />
              ))}
              <div className="cats-sheet-top is-section">
                <span>Formats</span>
                {projections.length || only3D || only8K ? (
                  <button
                    type="button"
                    className="cats-sheet-action"
                    onClick={() => {
                      setProjections([]);
                      setOnly3D(false);
                      setOnly8K(false);
                    }}
                  >
                    Reset
                  </button>
                ) : null}
              </div>
              {(["180°", "360°"] as const).map((p) => (
                <Toggle key={p} on={projections.includes(p)} label={p} onClick={() => setProjections((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]))} />
              ))}
              <Toggle on={only3D} label="3D" onClick={() => setOnly3D((on) => !on)} />
              <Toggle on={only8K} label="8K" onClick={() => setOnly8K((on) => !on)} />
              <div className="cats-sheet-top is-section">
                <span>Show</span>
                {onlyPremium || onlyTop ? (
                  <button
                    type="button"
                    className="cats-sheet-action"
                    onClick={() => {
                      setOnlyPremium(false);
                      setOnlyTop(false);
                    }}
                  >
                    Reset
                  </button>
                ) : null}
              </div>
              <Toggle on={onlyPremium} label="Premium" onClick={() => setOnlyPremium((on) => !on)} />
              <Toggle on={onlyTop} label="Top Picks" onClick={() => setOnlyTop((on) => !on)} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // the hero fills the first screen except for the Top Creators row, which shows in full under it:
  // --peek is the distance from the top of the feed panel to the bottom of the creators row
  useEffect(() => {
    const feed = feedRef.current;
    const panel = panelRef.current;
    const creators = panel?.querySelector<HTMLElement>(".creators");
    if (!feed || !panel || !creators || view !== "for-you") return;
    const measure = () => {
      const peek = creators.getBoundingClientRect().bottom - panel.getBoundingClientRect().top;
      if (peek > 0) feed.style.setProperty("--peek", `${Math.round(peek)}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(creators);
    return () => {
      ro.disconnect();
      feed.style.removeProperty("--peek");
    };
  }, [view]);

  // stuck section titles fade out as their section runs out (i.e. as the next title closes in),
  // so two titles never sit on top of the last row of cards
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const stickyTop = window.matchMedia("(max-width: 900px)").matches ? 16 : 74;
      document.querySelectorAll<HTMLElement>(".feed-panel .section-head").forEach((head) => {
        const section = head.parentElement;
        if (!section) return;
        const h = head.getBoundingClientRect();
        const stuck = h.top <= stickyTop;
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
      {/* the creators come first, right under the hero */}
      {view === "for-you" ? <TopCreators /> : null}
      {/* Trending: the period, at the top of the feed */}
      {view === "trending" ? (
      <div className="feed-bar">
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
      </div>
      ) : null}

      {/* Categories + filters top left; Connect VR top right (Apple-style device card) */}
      {createPortal(
        <>
          <div className="feed-float feed-float-left">{filterMenus}</div>
          <div className="feed-float feed-float-right">
            <ConnectVR open={menu === "vr"} onToggle={() => toggleMenu("vr")} onClose={() => setMenu(null)} onPaired={onPaired} />
          </div>
        </>,
        document.body,
      )}

      <section className="feed-section">
      {view === "for-you" ? (
        <div className="section-head">
          <h2>Suggested for you</h2>
        </div>
      ) : null}
      {visible.length === 0 ? <p className="empty">No videos in this view.</p> : null}
      <div className="cards">
        {(view === "for-you" ? visible.slice(0, 8) : visible).map((program) => (
          <ProgramCard key={`${view}-${program.id}`} program={program} editorialAvatar={view === "for-you"} onHide={(id) => setHidden((list) => [...list, id])} />
        ))}
      </div>
      </section>

      {/* right after the suggestions: the genres, as cards */}
      {view === "for-you" ? <CategoryCards /> : null}

      {view === "for-you" ? (
        <>
          {/* the rest of the library, already grouped by category */}
          {grouped.map(({ slug, label, items }) => {
            const shown = items.filter(keep);
            if (!shown.length) return null;
            return <Rail key={slug} title={label} href={`/categories/${slug}`} items={shown} onHide={(id) => setHidden((list) => [...list, id])} />;
          })}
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
          <ProgramCard key={`${title}-${program.id}`} program={program} editorialAvatar onHide={onHide} />
        ))}
      </div>
    </section>
  );
}

