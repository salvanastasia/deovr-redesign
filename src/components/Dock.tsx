import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type PointerEvent,
} from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { categories, getChannel, hrefFor, searchPrograms, watchState } from "../data";
import { RollingWord } from "./SearchOverlay";
import { glyphO, Logo } from "./Logo";
import { Poster } from "./Media";
import { dictate, dictationSupported } from "../dictation";
import { readSession, writeSession } from "../session";
import { AccountButton, UploadPanel } from "./Account";

interface DockItem {
  to: string;
  label: string;
  hint: string;
  external?: boolean;
  end?: boolean;
}

// the bar: getting around the site. Categories live above the feed, the library in the avatar.
// Channels and Live stay in the bar as labels; their pages were removed, so they don't navigate
const primary: { label: string }[] = [{ label: "Channels" }, { label: "Live" }];

// the Videos menu: catalogue only (home is the "o", the library is in the avatar)
const groups: { title: string; items: DockItem[] }[] = [
  {
    title: "Discover",
    items: [
      { to: "/videos/trending?period=weekly", label: "Trending", hint: "What everyone is watching" },
      { to: "/videos/new", label: "New", hint: "Fresh uploads, daily" },
      { to: "/categories/top-picks-vr", label: "Top Picks", hint: "Hand-picked by editors" },
      { to: "/videos/premium", label: "Premium", hint: "Exclusive high-bitrate releases" },
    ],
  },
  {
    title: "Formats",
    items: [
      { to: "/photos", label: "Photos", hint: "180° and 360° stills" },
      { to: "/categories/passthrough-vr", label: "Passthrough", hint: "Mixed-reality scenes" },
      { to: "/vr", label: "VR mode", hint: "Spatial layout for headsets" },
      { to: "https://ai.deovr.com/app/videos", label: "DriveAI", hint: "AI-generated journeys", external: true },
      { to: "/playlists", label: "Playlists", hint: "Curated by the community" },
    ],
  },
];

// stagger order for the panel reveal: each kicker, then its items
const staggered = (() => {
  let i = 0;
  return groups.map((group) => ({ ...group, at: i++, items: group.items.map((item) => ({ item, at: i++ })) }));
})();

function GlyphIcon() {
  return (
    <span className="dock-dots" aria-hidden="true">
      <span className="dock-dots-ring">
        <svg viewBox="117 16.5 55 57">
          <path d={glyphO} fill="currentColor" />
        </svg>
      </span>
    </span>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
      <circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10.6 10.6 14 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function PanelLink({ item, index, onNavigate }: { item: DockItem; index: number; onNavigate: () => void }) {
  const style = { "--i": index } as CSSProperties;
  const body = (
    <>
      <span className="dock-item-label">
        {item.label}
        {item.external ? <span className="dock-ext">↗</span> : null}
      </span>
      <span className="dock-item-hint">{item.hint}</span>
      <span className="dock-item-arrow" aria-hidden="true">
        →
      </span>
    </>
  );
  if (item.external) {
    return (
      <a className="dock-item" href={item.to} target="_blank" rel="noreferrer" style={style} onClick={onNavigate}>
        {body}
      </a>
    );
  }
  return (
    <NavLink className="dock-item" to={item.to} end={item.end} style={style} onClick={onNavigate}>
      {body}
    </NavLink>
  );
}

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </svg>
  );
}

const COMPACT_W = 380; // width of the compact (search) navbar

export function Dock({
  open,
  onOpen,
  onClose,
  onSearch,
  searching = false,
  query = "",
  onQuery,
  onSearchClose,
}: {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSearch: () => void;
  /** desktop search: the bar itself turns into the search field */
  searching?: boolean;
  query?: string;
  onQuery?: (value: string) => void;
  onSearchClose?: () => void;
}) {
  const dockRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const uploadRef = useRef<HTMLDivElement>(null);

  // the avatar opens the upload panel inside the same glass (a third mode, like menu and search)
  const [signedIn, setSignedIn] = useState(readSession);
  const [uploading, setUploading] = useState(false);
  const closeUpload = () => setUploading(false);

  // voice dictation into search (compact bar mic, and the mic inside the open field)
  const [canDictate] = useState(dictationSupported);
  const [listening, setListening] = useState(false);
  const stopDictation = useRef<() => void>(() => {});
  const toggleDictation = () => {
    if (listening) return stopDictation.current();
    if (!searching) onSearch();
    onQuery?.("");
    setListening(true);
    stopDictation.current = dictate(
      (text) => onQuery?.(text),
      () => setListening(false),
    );
  };
  useEffect(() => () => stopDictation.current(), []);
  useEffect(() => {
    if (!searching) stopDictation.current();
  }, [searching]);

  // hover to open the menu (mouse only): short intent delay to open, grace period to close
  const hoverOpen = useRef(0);
  const hoverClose = useRef(0);
  const openedAt = useRef(0);
  const canHover = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const cancelHover = () => {
    window.clearTimeout(hoverOpen.current);
    window.clearTimeout(hoverClose.current);
  };
  const hoverMenu = () => {
    if (!canHover()) return;
    cancelHover();
    if (open) return;
    hoverOpen.current = window.setTimeout(() => {
      openedAt.current = performance.now();
      onOpen();
    }, 140);
  };
  // the upload panel opens on hover too; once you interact with it (browse, drag) it stays pinned
  const uploadPinned = useRef(false);
  const hoverUpload = () => {
    if (!canHover() || !signedIn) return;
    cancelHover();
    if (uploading && !open && !searching) return;
    hoverOpen.current = window.setTimeout(() => {
      openedAt.current = performance.now();
      uploadPinned.current = false;
      onClose();
      onSearchClose?.();
      setUploading(true);
    }, 140);
  };
  const leaveDock = () => {
    window.clearTimeout(hoverOpen.current);
    if (!canHover()) return;
    if (open) hoverClose.current = window.setTimeout(onClose, 320);
    else if (uploading && !uploadPinned.current) hoverClose.current = window.setTimeout(() => setUploading(false), 320);
  };
  useEffect(() => cancelHover, []);

  // scrolling down compacts the bar into a search bar; scrolling up restores it
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        const d = y - last;
        // follows the scroll direction: down → compact search bar, up → full bar; full at the very top
        if (y < 60) setCompact(false);
        else if (d > 4) setCompact(true);
        else if (d < -4) setCompact(false);
        if (Math.abs(d) > 4) last = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  const inputRef = useRef<HTMLInputElement>(null);
  const linksRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [active, setActive] = useState(0);
  const [size, setSize] = useState({ bar: { w: 0, h: 0 }, panel: { w: 0, h: 0 }, results: { w: 0, h: 0 }, upload: { w: 0, h: 0 } });
  const [glide, setGlide] = useState<{ x: number; w: number; on: boolean }>({ x: 0, w: 0, on: false });

  // measure the closed pill and the open panel so the glass surface can morph
  // between two concrete sizes (auto sizes can't be transitioned)
  useLayoutEffect(() => {
    const dock = dockRef.current;
    const bar = barRef.current;
    const panel = panelRef.current;
    const results = resultsRef.current;
    const upload = uploadRef.current;
    if (!dock || !bar || !panel || !results || !upload) return;
    const measure = () => {
      setSize({
        bar: { w: bar.offsetWidth, h: bar.offsetHeight },
        panel: { w: dock.clientWidth, h: bar.offsetHeight + panel.offsetHeight },
        results: { w: Math.min(dock.clientWidth, 720), h: bar.offsetHeight + results.offsetHeight },
        upload: { w: Math.max(bar.offsetWidth, Math.min(dock.clientWidth, 480)), h: bar.offsetHeight + upload.offsetHeight },
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(dock);
    ro.observe(bar);
    ro.observe(panel);
    ro.observe(results);
    ro.observe(upload);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!open && !searching && !uploading) return;
    const onDown = (event: globalThis.PointerEvent) => {
      if (dockRef.current?.contains(event.target as Node)) return;
      if (open) onClose();
      if (searching) onSearchClose?.();
      setUploading(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setUploading(false);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, searching, uploading, onClose, onSearchClose]);



  useEffect(() => {
    if (!searching) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
    return () => window.clearTimeout(timer);
  }, [searching]);

  const hits = searchPrograms(query).slice(0, 7);
  const typed = query.trim().length > 0;
  const go = (index: number) => {
    const program = hits[index];
    if (!program) return;
    onSearchClose?.();
    navigate(hrefFor(program), { state: watchState(program) });
  };

  const moveGlide = (event: PointerEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
    const host = linksRef.current;
    if (!host) return;
    const a = event.currentTarget.getBoundingClientRect();
    const b = host.getBoundingClientRect();
    setGlide({ x: a.left - b.left, w: a.width, on: true });
  };

  // only one mode at a time: the menu or search take over from the upload panel
  const uploadOpen = uploading && !open && !searching;
  const compactOn = compact && !open && !searching && !uploadOpen;
  const compactW = size.panel.w ? Math.min(COMPACT_W, size.panel.w) : COMPACT_W;
  // pages can react to the compact bar (the home feed shows its Categories + filters then)
  useEffect(() => {
    document.documentElement.classList.toggle("is-dock-compact", compactOn);
  }, [compactOn]);
  useEffect(() => () => document.documentElement.classList.remove("is-dock-compact"), []);
  const surface = open
    ? size.panel
    : searching
      ? size.results
      : uploadOpen
        ? size.upload
        : compactOn
          ? { w: compactW, h: size.bar.h }
          : size.bar;
  const ready = size.bar.w > 0;
  const mode = open ? "dock is-open" : searching ? "dock is-searching" : uploadOpen ? "dock is-uploading" : compactOn ? "dock is-compact" : "dock";

  return (
    <>
      <div className={open || searching || uploadOpen ? "dock-scrim is-open" : "dock-scrim"} aria-hidden="true" />
      <div ref={dockRef} className={mode} data-ready={ready || undefined} onPointerEnter={() => window.clearTimeout(hoverClose.current)} onPointerLeave={leaveDock}>
        <div className="dock-surface" style={{ width: surface.w || undefined, height: surface.h || undefined }} />
        {/* compact mode: a separate layer (home + search field) the glass morphs to; the full bar
            fades out in place, so neither layout jumps during the morph */}
        <div className="dock-compact" style={{ width: compactW }} inert={!compactOn} aria-hidden={!compactOn}>
          <Link
            to="/"
            className="dock-trigger"
            aria-label="DeoVR home"
            onClick={(event) => {
              if (location.pathname === "/") {
                event.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
          >
            <GlyphIcon />
          </Link>
          <button type="button" className="dock-compact-search" onClick={onSearch}>
            <SearchIcon />
            <span>Search videos and channels</span>
            <kbd>/</kbd>
          </button>
          {canDictate ? (
            <button type="button" className="dock-mic" aria-label="Search by voice" onClick={toggleDictation}>
              <MicIcon />
            </button>
          ) : null}
        </div>

        <div ref={barRef} className="dock-bar" inert={searching || compactOn}>
          {/* the "o" is home; already there, it just brings you back to the top */}
          <Link
            to="/"
            className="dock-trigger"
            aria-label="DeoVR home"
            onClick={(event) => {
              onClose();
              if (location.pathname === "/") {
                event.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
          >
            <GlyphIcon />
          </Link>
          <div
            ref={linksRef}
            className="dock-links"
            onPointerLeave={() => setGlide((g) => ({ ...g, on: false }))}
          >
            <span
              className="dock-glide"
              aria-hidden="true"
              style={{ transform: `translateX(${glide.x}px)`, width: glide.w, opacity: glide.on ? 1 : 0 }}
            />
            <button
              type="button"
              className={open ? "dock-link dock-menu-btn is-open" : "dock-link dock-menu-btn"}
              aria-expanded={open}
              aria-controls="dock-panel"
              aria-haspopup="true"
              onClick={() => {
                // a click right after hover-open shouldn't close it again
                if (!open) {
                  openedAt.current = performance.now();
                  onOpen();
                } else if (performance.now() - openedAt.current > 450) onClose();
              }}
              onPointerEnter={(e) => {
                moveGlide(e);
                hoverMenu();
              }}
              onPointerLeave={() => window.clearTimeout(hoverOpen.current)}
              onFocus={moveGlide}
              onBlur={() => setGlide((g) => ({ ...g, on: false }))}
            >
              Videos
            </button>
            {primary.map((item) => (
              <button
                key={item.label}
                type="button"
                className="dock-link"
                onPointerEnter={moveGlide}
                onFocus={moveGlide}
                onBlur={() => setGlide((g) => ({ ...g, on: false }))}
              >
                {item.label === "Live" ? <span className="dock-live" aria-hidden="true" /> : null}
                {item.label}
              </button>
            ))}
          </div>
          <button type="button" className="dock-icon" aria-label="Search" onClick={onSearch}>
            <SearchIcon />
            <kbd>/</kbd>
          </button>
          <AccountButton
            signedIn={signedIn}
            open={uploadOpen}
            onSignIn={() => {
              writeSession(true);
              setSignedIn(true);
            }}
            onHover={hoverUpload}
            onToggle={() => {
              // a click right after hover-open shouldn't close it again
              if (uploadOpen) return performance.now() - openedAt.current > 450 ? closeUpload() : undefined;
              openedAt.current = performance.now();
              uploadPinned.current = true; // opened on purpose: don't auto-close on leave
              onClose();
              onSearchClose?.();
              setUploading(true);
            }}
          />
          <Link to="/join" className="dock-pill dock-cta">
            Get Premium
          </Link>
        </div>

        <div className="dock-search" role="search" inert={!searching} style={{ width: size.results.w || undefined }}>
          <SearchIcon />
          <div className="dock-search-field">
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => {
                onQuery?.(event.target.value);
                setActive(0);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setActive((i) => Math.min(hits.length - 1, i + 1));
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setActive((i) => Math.max(0, i - 1));
                } else if (event.key === "Enter") {
                  event.preventDefault();
                  go(active);
                }
              }}
              aria-label="Search videos and channels"
              aria-controls="dock-results"
              aria-activedescendant={hits[active] ? `dock-hit-${hits[active].id}` : undefined}
              spellCheck={false}
              autoComplete="off"
            />
            {query ? null : (
              <span className="dock-search-ph" aria-hidden="true">
                <span>Search</span> <RollingWord />
              </span>
            )}
          </div>
          {canDictate ? (
            <button
              type="button"
              className={listening ? "dock-mic is-listening" : "dock-mic"}
              aria-label={listening ? "Stop listening" : "Search by voice"}
              aria-pressed={listening}
              onClick={toggleDictation}
            >
              <MicIcon />
            </button>
          ) : null}
          <button type="button" className="dock-search-esc" onClick={onSearchClose} aria-label="Close search">
            <kbd>Esc</kbd>
          </button>
        </div>

        <div
          ref={resultsRef}
          id="dock-results"
          className="dock-results"
          aria-hidden={!searching}
          inert={!searching}
          style={{ width: size.results.w || undefined }}
        >
          <p className="dock-kicker">
            {typed ? `${String(hits.length).padStart(2, "0")} ${hits.length === 1 ? "result" : "results"}` : "Trending now"}
          </p>
          {typed && hits.length === 0 ? <p className="dock-empty">Nothing matches “{query.trim()}”. Try a place, a channel or a mood.</p> : null}
          <div className="dock-hits" role="listbox" aria-label="Results">
            {hits.map((program, i) => (
              <Link
                key={program.id}
                id={`dock-hit-${program.id}`}
                role="option"
                aria-selected={i === active}
                to={hrefFor(program)}
                state={watchState(program)}
                className={i === active ? "dock-hit is-active" : "dock-hit"}
                style={{ "--i": i } as CSSProperties}
                onPointerEnter={() => setActive(i)}
                onClick={onSearchClose}
              >
                <Poster program={program} sizes="76px" />
                <span className="dock-hit-text">
                  <span className="dock-hit-title" title={program.title}>{program.title}</span>
                  <span className="dock-hit-meta">
                    {getChannel(program.channel)?.name} · {program.viewsLabel} views · {program.durationLabel}
                  </span>
                </span>
                <span className="dock-hit-key" aria-hidden="true">
                  ↵
                </span>
              </Link>
            ))}
          </div>
          {typed ? null : (
            <div className="dock-chips">
              <span className="dock-kicker">Browse</span>
              {categories.slice(0, 6).map((c, i) => (
                <Link
                  key={c.slug}
                  to={`/categories/${c.slug}`}
                  className="dock-chip"
                  style={{ "--i": 8 + i } as CSSProperties}
                  onClick={onSearchClose}
                >
                  {c.label}
                </Link>
              ))}
            </div>
          )}
        </div>

        <div ref={uploadRef} id="dock-upload" className="dock-upload" onPointerDown={() => (uploadPinned.current = true)} onDragEnter={() => (uploadPinned.current = true)} role="dialog" aria-label="Upload a video" aria-hidden={!uploadOpen} inert={!uploadOpen} style={{ width: size.upload.w || undefined }}>
          {signedIn ? (
            <UploadPanel
              onNavigate={() => setUploading(false)}
              onSignOut={() => {
                writeSession(false);
                setSignedIn(false);
                setUploading(false);
              }}
            />
          ) : null}
        </div>

        <div
          ref={panelRef}
          id="dock-panel"
          className="dock-panel"
          aria-hidden={!open}
          inert={!open}
        >
          <div className="dock-grid">
            {staggered.map((group) => (
              <section key={group.title} className="dock-group" aria-label={group.title}>
                <p className="dock-kicker" style={{ "--i": group.at } as CSSProperties}>
                  {group.title}
                </p>
                {group.items.map(({ item, at }) => (
                  <PanelLink key={item.label} item={item} index={at} onNavigate={onClose} />
                ))}
              </section>
            ))}
            <Link to="/app" className="dock-feature" style={{ "--i": 4 } as CSSProperties} onClick={onClose}>
              <span className="dock-feature-brand">
                <Logo />
              </span>
              <strong>Watch it in your headset.</strong>
              <span className="dock-item-hint">The player for 180°, 360° and 3D video, free on every major headset.</span>
              <span className="dock-feature-cta">
                Get the app <span aria-hidden="true">→</span>
              </span>
              <svg className="dock-feature-o" viewBox="117 16.5 55 57" aria-hidden="true">
                <defs>
                  <linearGradient id="dock-o-tint" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#ffffff" />
                    <stop offset="0.55" stopColor="#f2e6dc" />
                    <stop offset="1" stopColor="#9fb0d8" />
                  </linearGradient>
                </defs>
                <path d={glyphO} fill="url(#dock-o-tint)" />
              </svg>
            </Link>
          </div>
          <div className="dock-foot">
            <div className="dock-chips" aria-label="Popular categories">
              <span className="dock-kicker">Popular</span>
              {categories.slice(0, 7).map((c, i) => (
                <Link
                  key={c.slug}
                  to={`/categories/${c.slug}`}
                  className="dock-chip"
                  style={{ "--i": 18 + i } as CSSProperties}
                  onClick={onClose}
                >
                  {c.label}
                </Link>
              ))}
            </div>
            <div className="dock-utils">
              <a href="https://creator.deovr.com/" target="_blank" rel="noreferrer">
                Upload ↗
              </a>
              <a href="https://deovr.zendesk.com/hc/en-us" target="_blank" rel="noreferrer">
                Help ↗
              </a>
              <Link to="/login" className="dock-util-signin" onClick={onClose}>
                Sign In
              </Link>
              <Link to="/join" className="dock-util-premium" onClick={onClose}>
                Get Premium
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
