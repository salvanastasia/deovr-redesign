import type { RailBar } from "../useRailScroll";

/** the slim scrollbar under a rail (useRailScroll's `bar`) */
export function RailScrollbar({
  bar,
  controls,
  label,
}: {
  bar: RailBar;
  /** the id of the row it scrolls */
  controls: string;
  label: string;
}) {
  const { trackRef, thumbRef, needed, onTrackPointer, onThumbDown, onThumbMove, onThumbUp } = bar;
  return (
    <div
      ref={trackRef}
      className={needed ? "creators-scroll" : "creators-scroll is-idle"}
      role="scrollbar"
      aria-controls={controls}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      aria-orientation="horizontal"
      onPointerDown={onTrackPointer}
    >
      <button
        ref={thumbRef}
        type="button"
        className="creators-thumb"
        aria-label={`Scroll ${label.toLowerCase()}`}
        onPointerDown={onThumbDown}
        onPointerMove={onThumbMove}
        onPointerUp={onThumbUp}
        onPointerCancel={onThumbUp}
      />
    </div>
  );
}
