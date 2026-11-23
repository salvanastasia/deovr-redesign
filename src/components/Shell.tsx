import { MoodOrb } from "./MoodOrb";
import { PlayerOverlay } from "./PlayerOverlay";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import { Dock } from "./Dock";
import { SearchOverlay } from "./SearchOverlay";
import { useHeadsetSupport } from "../hooks";
import { Logo } from "./Logo";

export function Shell() {
  const { pathname } = useLocation();
  const [search, setSearch] = useState(false);
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState("");
  const [scrolled, setScrolled] = useState(false);
  // in a headset browser the roomy full-screen search reads better; on desktop the bar morphs
  const vr = useHeadsetSupport() === "ready";
  const closeSearch = useCallback(() => setSearch(false), []);
  const openMenu = useCallback(() => {
    setSearch(false);
    setMenu(true);
  }, []);
  const closeMenu = useCallback(() => setMenu(false), []);
  const openSearch = useCallback(() => {
    setMenu(false);
    setSearch(true);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setSearch(false);
    setMenu(false);
  }, [pathname]);

  const overlay = search || menu;

  useEffect(() => {
    document.documentElement.dataset.overlay = overlay ? "open" : "";
    document.body.classList.toggle("is-overlay", overlay);
  }, [overlay]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.documentElement.classList.contains("is-booting")) return;
      if (event.key === "Escape") {
        setSearch(false);
        setMenu(false);
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea")) return;
      if (event.key === "/" || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k")) {
        event.preventDefault();
        setMenu(false);
        setSearch(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="app">
      <a className="skip" href="#contenuto">
        Skip to content
      </a>
      <header className={scrolled ? "topbar is-scrolled" : "topbar"}>
        <Dock
          open={menu}
          onOpen={openMenu}
          onClose={closeMenu}
          onSearch={openSearch}
          searching={search && !vr}
          query={query}
          onQuery={setQuery}
          onSearchClose={closeSearch}
        />
      </header>
      <div className="frame">
        <main id="contenuto" className="page" key={pathname}>
          <Outlet />
        </main>
        <Footer />
      </div>
      <MoodOrb />
      <PlayerOverlay />
      {search && vr ? <SearchOverlay query={query} onQuery={setQuery} onClose={closeSearch} /> : null}
    </div>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div>
        <Logo className="footer-logo" />
        <p>© 2026 DeoVR.</p>
        <Link className="footer-cta" to="/join">
          Get Premium
        </Link>
      </div>
      <div className="footer-links">
        <p className="kicker">About us</p>
        <Link to="/about">About DeoVR</Link>
        <a href="https://deovr.zendesk.com/hc/en-us" target="_blank" rel="noreferrer">
          Help Center
        </a>
        <a href="https://infomediji.com/careers" target="_blank" rel="noreferrer">
          Hiring now
        </a>
        <Link to="/blog">DeoVR Blog</Link>
        <a
          href="https://realitystream.notion.site/DeoVR-Creator-Handbook-11c196379bdc80dd8b2accefa5fc7ed4"
          target="_blank"
          rel="noreferrer"
        >
          Creator Handbook
        </a>
        <Link to="/documentation">Developer Documentation</Link>
        <Link to="/brand-assets">Brand Assets</Link>
        <Link to="/speed-test">Run Speed Test</Link>
      </div>
      <div className="footer-links">
        <p className="kicker">Legal</p>
        <Link to="/privacy-policy">Privacy Policy</Link>
        <Link to="/terms-of-service">Terms of Service</Link>
        <Link to="/acceptable-use-policy">Acceptable Use Policy</Link>
        <Link to="/contest-terms">Contest Terms</Link>
      </div>
      <div className="footer-links">
        <p className="kicker">Social Media</p>
        <a href="https://x.com/DeoVRplayer" target="_blank" rel="noreferrer">
          X.com
        </a>
        <a href="https://discord.gg/VzYZR2Tjdm" target="_blank" rel="noreferrer">
          Discord
        </a>
        <a href="https://www.reddit.com/r/DeoVR" target="_blank" rel="noreferrer">
          Reddit
        </a>
        <a href="https://forum.deovr.com/" target="_blank" rel="noreferrer">
          DEO Forum
        </a>
        <a href="https://www.facebook.com/groups/deovr/" target="_blank" rel="noreferrer">
          Facebook
        </a>
        <a href="https://instagram.com/deo.v.r" target="_blank" rel="noreferrer">
          Instagram
        </a>
        <a href="https://www.linkedin.com/groups/13092822/" target="_blank" rel="noreferrer">
          LinkedIn
        </a>
      </div>
    </footer>
  );
}
