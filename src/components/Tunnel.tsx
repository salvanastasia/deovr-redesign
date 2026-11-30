import type { CSSProperties } from "react";
import { programs, type Program } from "../data";
import { posterMedium } from "../media";

const WALL = 14; // cards per wall

/**
 * The perspective corridor of video covers: two walls streaming toward the viewer (small near the
 * centre, large at the edges). Decorative: no click targets. Sizes come from the --H/--L/--gap/--A/--T
 * custom properties on the parent (.hero-t, .welcome).
 */
export function Tunnel({ exclude = [] }: { exclude?: Program[] }) {
  const others = programs.filter((p) => !exclude.includes(p));
  const walls: [string, Program[]][] = [
    ["l", others.filter((_, i) => i % 2 === 0).slice(0, WALL)],
    ["r", others.filter((_, i) => i % 2 === 1).slice(0, WALL)],
  ];
  return (
    <div className="hero-t-tunnel" aria-hidden="true">
      <div className="hero-t-space">
        {walls.map(([side, list]) =>
          list.map((p, i) => (
            <span key={`${side}-${p.id}`} className={`hero-t-card is-${side}`} style={{ "--i": i, "--n": list.length } as CSSProperties}>
              <img src={posterMedium(p.id)} alt="" loading="lazy" decoding="async" />
            </span>
          )),
        )}
      </div>
    </div>
  );
}
