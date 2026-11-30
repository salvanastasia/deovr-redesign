import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

/*
 * A horizontal rail you can scroll three ways (Top creators, Browse by category): the usual
 * wheel / trackpad, dragging the row itself (mouse and touch, with a short coast on release, and a
 * drag never counts as a click), and a slim custom scrollbar under it whose thumb you can drag or
 * whose track you can click. The thumb's geometry is written on the DOM, not React state, so
 * scrolling stays smooth; only "is a scrollbar needed" is state.
 */

export function useRailScroll<T extends HTMLElement>(
  /** re-measure when this changes (e.g. the number of items) */
  count: number,
  /** pointer-downs inside these elements don't start a drag (e.g. ".creator-follow") */
  ignore?: string,
) {
  const rowRef = useRef<T>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLButtonElement>(null);
  const [needed, setNeeded] = useState(false);
  const metrics = useRef({ left: 0, width: 100, needed: false });
  const drag = useRef<{ startX: number; startLeft: number } | null>(null);

  // the thumb follows the row
  useEffect(() => {
    const row = rowRef.current;
    const thumb = thumbRef.current;
    if (!row || !thumb) return;
    let frame = 0;
    const paint = (left: number, width: number) => {
      thumb.style.setProperty("--left", `${left}%`);
      thumb.style.setProperty("--width", `${width}%`);
    };
    const sync = () => {
      frame = 0;
      const max = row.scrollWidth - row.clientWidth;
      if (max <= 1) {
        metrics.current = { left: 0, width: 100, needed: false };
        paint(0, 100);
        setNeeded((n) => (n ? false : n));
        return;
      }
      const width = Math.max(18, (row.clientWidth / row.scrollWidth) * 100);
      const left = (row.scrollLeft / max) * (100 - width);
      metrics.current = { left, width, needed: true };
      paint(left, width);
      setNeeded((n) => (n ? n : true));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(sync);
    };
    sync();
    row.addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(onScroll);
    ro.observe(row);
    return () => {
      row.removeEventListener("scroll", onScroll);
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [count]);

  // drag / swipe the row itself (mouse + touch), with a short coast on release
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;

    type Swipe = { id: number; x: number; scroll: number; moved: number; lastX: number; lastT: number; vx: number };
    let swipe: Swipe | null = null;
    let coast = 0;
    let coastFrame = 0;

    const stopCoast = () => {
      cancelAnimationFrame(coastFrame);
      coastFrame = 0;
      coast = 0;
    };

    const tickCoast = () => {
      const max = row.scrollWidth - row.clientWidth;
      row.scrollLeft = Math.max(0, Math.min(max, row.scrollLeft + coast));
      coast *= 0.94;
      if (Math.abs(coast) < 0.4 || row.scrollLeft <= 0 || row.scrollLeft >= max - 0.5) {
        stopCoast();
        row.classList.remove("is-dragging");
        return;
      }
      coastFrame = requestAnimationFrame(tickCoast);
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (ignore && (e.target as HTMLElement | null)?.closest?.(ignore)) return;
      stopCoast();
      swipe = { id: e.pointerId, x: e.clientX, scroll: row.scrollLeft, moved: 0, lastX: e.clientX, lastT: performance.now(), vx: 0 };
      row.classList.add("is-dragging");
      row.setPointerCapture(e.pointerId);
    };

    const onMove = (e: PointerEvent) => {
      if (!swipe || e.pointerId !== swipe.id) return;
      const dx = e.clientX - swipe.x;
      swipe.moved = Math.max(swipe.moved, Math.abs(dx));
      const now = performance.now();
      const dt = Math.max(8, now - swipe.lastT);
      swipe.vx = ((e.clientX - swipe.lastX) / dt) * 16;
      swipe.lastX = e.clientX;
      swipe.lastT = now;
      row.scrollLeft = swipe.scroll - dx;
    };

    const onUp = (e: PointerEvent) => {
      if (!swipe || e.pointerId !== swipe.id) return;
      const moved = swipe.moved;
      const releaseVx = -swipe.vx;
      swipe = null;
      if (row.hasPointerCapture(e.pointerId)) row.releasePointerCapture(e.pointerId);
      if (moved > 6) {
        row.dataset.swiped = "1";
        coast = Math.max(-56, Math.min(56, releaseVx * 1.35));
        if (Math.abs(coast) > 0.9) {
          coastFrame = requestAnimationFrame(tickCoast);
          return;
        }
      }
      row.classList.remove("is-dragging");
    };

    // a drag ends with a click on whatever was under the pointer: swallow it
    const onClickCapture = (e: MouseEvent) => {
      if (row.dataset.swiped !== "1") return;
      e.preventDefault();
      e.stopPropagation();
      delete row.dataset.swiped;
    };

    row.addEventListener("pointerdown", onDown);
    row.addEventListener("pointermove", onMove);
    row.addEventListener("pointerup", onUp);
    row.addEventListener("pointercancel", onUp);
    row.addEventListener("click", onClickCapture, true);
    return () => {
      stopCoast();
      row.removeEventListener("pointerdown", onDown);
      row.removeEventListener("pointermove", onMove);
      row.removeEventListener("pointerup", onUp);
      row.removeEventListener("pointercancel", onUp);
      row.removeEventListener("click", onClickCapture, true);
    };
  }, [count, ignore]);

  const scrollToRatio = (ratio: number, smooth: boolean) => {
    const row = rowRef.current;
    if (!row) return;
    const max = row.scrollWidth - row.clientWidth;
    const left = Math.max(0, Math.min(max, ratio * max));
    if (smooth) row.scrollTo({ left, behavior: "smooth" });
    else row.scrollLeft = left;
  };

  const onTrackPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const track = trackRef.current;
    const row = rowRef.current;
    if (!track || !row || !metrics.current.needed) return;
    const rect = track.getBoundingClientRect();
    const thumbW = (metrics.current.width / 100) * rect.width;
    const x = e.clientX - rect.left - thumbW / 2;
    const maxTravel = rect.width - thumbW;
    scrollToRatio(maxTravel <= 0 ? 0 : x / maxTravel, true);
  };

  const onThumbDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    rowRef.current?.classList.add("is-dragging");
    drag.current = { startX: e.clientX, startLeft: metrics.current.left };
  };

  const onThumbMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag.current || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const travel = 100 - metrics.current.width;
    if (travel <= 0 || rect.width <= 0) return;
    const dx = ((e.clientX - drag.current.startX) / rect.width) * 100;
    const next = Math.max(0, Math.min(travel, drag.current.startLeft + dx));
    scrollToRatio(next / travel, false);
  };

  const onThumbUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag.current) return;
    drag.current = null;
    rowRef.current?.classList.remove("is-dragging");
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return { rowRef, bar: { trackRef, thumbRef, needed, onTrackPointer, onThumbDown, onThumbMove, onThumbUp } };
}

export type RailBar = ReturnType<typeof useRailScroll>["bar"];
