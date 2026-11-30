import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { categoryOf, getChannel, hrefFor, programs, searchPrograms, watchState, type Program } from "../data";
import { Poster } from "./Media";
import { glyphO } from "./Logo";

/*
 * Mood assistant: the Siri-style orb sits bottom right. Tap it and tell it how you feel (a chip or a
 * few words); it suggests four videos. Matching runs locally on the catalogue (moods map to
 * categories, title words and length); there is no AI service behind it and nothing leaves the page.
 */

type Mood = { id: string; label: string; categories: string[]; words?: RegExp; minSec?: number; maxSec?: number; synonyms: RegExp };

const moods: Mood[] = [
  { id: "calm", label: "Calm", categories: ["nature-vr"], words: /\b(mist|misty|clouds?|glacier|lagoon|moon|sea|lights)\b/i, synonyms: /calm|relax|chill|quiet|peace|slow|sleep|tired|rilass|tranquill|calma/i },
  { id: "adventure", label: "Adventure", categories: ["travel-vr", "guided-tour-vr"], words: /\b(hike[ds]?|kayak|fly|driving|explor\w*|cliffs?|ride)\b/i, synonyms: /adventur|explor|travel|trip|wander|avventur|viaggi/i },
  { id: "energy", label: "Energy", categories: ["music-vr", "gameplay-vr"], words: /\b(rave|live|fight|goals|kickboxing|combat)\b/i, synonyms: /energ|hype|pump|party|dance|action|adrenal|carico|festa/i },
  { id: "nature", label: "Wild nature", categories: ["nature-vr"], words: /\b(falls|waterfalls?|puffins?|wildlife|volcano(e?s)?|mountains?)\b/i, synonyms: /nature|wild|animal|forest|mountain|water|natura|animali/i },
  { id: "city", label: "City nights", categories: ["city-vr"], words: /\b(night|street|market|festival|vegas|train)\b/i, synonyms: /city|urban|night|street|people|città|notte/i },
  { id: "dreamy", label: "Dreamy", categories: ["art-vr"], words: /\b(moon|whisper|dreams?|glamourexia|sprite|watches)\b/i, synonyms: /dream|art|weird|strange|film|story|cinema|sogn|arte/i },
  { id: "quick", label: "Quick watch", categories: [], maxSec: 6 * 60, synonyms: /quick|short|break|minute|veloce|breve/i },
  { id: "long", label: "Long journey", categories: [], minSec: 15 * 60, synonyms: /long|deep|immers|evening|lungo|serata/i },
];

const uniq = (list: Program[]) => {
  const seen = new Set<string>();
  return list.filter((p) => !seen.has(p.title) && seen.add(p.title));
};

function score(p: Program, m: Mood) {
  // games stay out of the real-world moods ("Street Fighter" isn't a city night)
  if (m.id !== "energy" && categoryOf(p) === "gameplay-vr") return 0;
  let s = 0;
  if (m.categories.includes(categoryOf(p) ?? "")) s += 2;
  if (m.words?.test(p.rawTitle)) s += 2;
  if (m.minSec && p.durationSec >= m.minSec) s += 2;
  if (m.maxSec && p.durationSec <= m.maxSec) s += 2;
  return s;
}

/** picks for a mood (chip) or free text; a seed varies the order so "More" shows something new */
function suggest(input: { mood?: Mood; text?: string }, seed: number): { items: Program[]; reason: string } {
  const text = input.text?.trim() ?? "";
  const mood = input.mood ?? moods.find((m) => m.synonyms.test(text));
  let pool: Program[];
  let reason: string;
  if (mood) {
    pool = uniq(programs)
      .map((p) => ({ p, s: score(p, mood) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.p);
    reason = input.mood ? `For a ${mood.label.toLowerCase()} mood` : `Sounds like “${mood.label.toLowerCase()}”`;
  } else {
    pool = uniq(searchPrograms(text));
    reason = pool.length ? `Matching “${text}”` : "";
  }
  if (!pool.length) {
    pool = uniq(programs);
    reason = "Nothing matched, so here are a few favourites";
  }
  // rotate by the seed so repeated asks surface different videos
  const k = pool.length ? (seed * 4) % pool.length : 0;
  return { items: [...pool.slice(k), ...pool.slice(0, k)].slice(0, 4), reason };
}

export function MoodOrb() {
  const [open, setOpen] = useState(false);
  const [mood, setMood] = useState<Mood | undefined>();
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const [seed, setSeed] = useState(0);
  const [thinking, setThinking] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 200);
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // a short "thinking" beat: the orb swells, then the picks appear
  const ask = (next: { mood?: Mood; text?: string }) => {
    setMood(next.mood);
    setAsked(next.text ?? "");
    setSeed((s) => s + 1);
    setThinking(true);
    window.setTimeout(() => setThinking(false), 650);
  };
  const result = useMemo(() => (mood || asked ? suggest({ mood, text: asked }, seed) : null), [mood, asked, seed]);

  return (
    <div className={open ? "mood is-open" : "mood"} ref={root}>
      {open ? (
        <div className="mood-panel" role="dialog" aria-label="Suggest videos by mood">
          <p className="dock-kicker mood-kicker">Mood</p>
          <p className="mood-title">What are you in the mood for?</p>
          <form
            className="mood-field"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) ask({ text });
            }}
          >
            <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} placeholder="Something calm, a city at night…" aria-label="Describe your mood" />
            <button type="submit" aria-label="Suggest" disabled={!text.trim()}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </button>
          </form>
          <div className="mood-chips" role="group" aria-label="Moods">
            {moods.map((m) => (
              <button
                key={m.id}
                type="button"
                className={mood?.id === m.id ? "dock-chip mood-chip is-on" : "dock-chip mood-chip"}
                aria-pressed={mood?.id === m.id}
                onClick={() => {
                  setText("");
                  ask({ mood: m });
                }}
              >
                {m.label}
              </button>
            ))}
          </div>

          {thinking ? (
            <p className="mood-reason is-thinking" aria-live="polite">
              Finding something for you…
            </p>
          ) : result ? (
            <div className="mood-results" aria-live="polite">
              <p className="dock-kicker mood-reason">{result.reason}</p>
              <ul>
                {result.items.map((p, i) => (
                  <li key={p.id} style={{ animationDelay: `${i * 60}ms` }}>
                    <Link to={hrefFor(p)} state={watchState(p)} className="dock-hit mood-item" onClick={() => setOpen(false)}>
                      <Poster program={p} sizes="76px" />
                      <span className="dock-hit-text">
                        <span className="dock-hit-title" title={p.title}>{p.title}</span>
                        <span className="dock-hit-meta">
                          {getChannel(p.channel)?.name} · {p.durationLabel}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <button type="button" className="mood-more" onClick={() => ask({ mood, text: asked })}>
                Show me others
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <button type="button" className="mood-orb" aria-label={open ? "Close mood suggestions" : "Suggest videos by mood"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {/* glass disc: soft colour blobs (the preloader's red, blue, orange) drifting behind a debossed "o" */}
        <span className={thinking ? "mood-blobs is-thinking" : "mood-blobs"} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <svg className="mood-o" viewBox="117 16.5 55 57" aria-hidden="true">
          <defs>
            <linearGradient id="mood-o-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0.62" />
              <stop offset="0.55" stopColor="#fff" stopOpacity="0.95" />
              <stop offset="1" stopColor="#fff" stopOpacity="0.75" />
            </linearGradient>
          </defs>
          <path d={glyphO} />
        </svg>
      </button>
    </div>
  );
}
