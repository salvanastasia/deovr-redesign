import { useState, type ChangeEvent, type DragEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";

const ACCEPT = ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska"];
const MAX_BYTES = 50 * 1024 ** 3; // 50 GB, generous for 8K VR masters

/*
 * Navbar account. "Sign In" turns into the user's avatar (demo session kept in this browser);
 * the avatar opens a panel inside the navbar glass (library + upload), the same way "Videos" opens the menu.
 * There is no upload backend here: files are checked and listed, then handed to DeoVR Creator.
 */


const size = (b: number) =>
  b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(1)} GB` : b >= 1024 ** 2 ? `${(b / 1024 ** 2).toFixed(0)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

type Item = { name: string; bytes: number; ok: boolean; note: string };

/** "Sign In" pill, or the avatar that toggles the upload panel */
export function AccountButton({
  signedIn,
  open,
  onSignIn,
  onToggle,
  onHover,
}: {
  signedIn: boolean;
  open: boolean;
  onSignIn: () => void;
  onToggle: () => void;
  onHover?: () => void;
}) {
  if (!signedIn) {
    return (
      <button type="button" className="dock-pill dock-signin" onClick={onSignIn}>
        Sign In
      </button>
    );
  }
  return (
    <button
      type="button"
      className={open ? "acct-avatar is-open" : "acct-avatar"}
      aria-expanded={open}
      aria-controls="dock-upload"
      aria-label="Your account and uploads"
      onClick={onToggle}
      onPointerEnter={onHover}
    >
      <img src="/me/avatar.webp" alt="" width={36} height={36} />
    </button>
  );
}

// everything personal lives here (one place, one name per page)
const library: { to: string; label: string; icon: ReactNode }[] = [
  {
    to: "/subscriptions",
    label: "Subscriptions",
    icon: (
      <>
        <rect x="3.5" y="7" width="17" height="13" rx="2" />
        <path d="M6 4h12M8.5 13.5l2.5 2.5 4.5-4.5" />
      </>
    ),
  },
  { to: "/user/favorites", label: "Favourites", icon: <path d="M6.5 3.5h11v17L12 16l-5.5 4.5z" /> },
  {
    to: "/user-playlists",
    label: "Watch later",
    icon: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>
    ),
  },
  { to: "/watch-history", label: "History", icon: <path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4M12 8v4.5l2.5 1.5" /> },
];

/** the panel the navbar glass opens into: channel header, library, dot-grid dropzone, file list */
export function UploadPanel({ onSignOut, onNavigate }: { onSignOut: () => void; onNavigate?: () => void }) {
  const [over, setOver] = useState(false);
  const [items, setItems] = useState<Item[]>([]);

  const add = (files: FileList | null) => {
    if (!files?.length) return;
    const next = [...files].map((f) => {
      const typeOk = ACCEPT.includes(f.type) || /\.(mp4|mov|webm|mkv)$/i.test(f.name);
      const sizeOk = f.size <= MAX_BYTES;
      return {
        name: f.name,
        bytes: f.size,
        ok: typeOk && sizeOk,
        note: !typeOk ? "Not a supported video (MP4, MOV, WebM, MKV)" : !sizeOk ? "Larger than 50 GB" : "Ready",
      };
    });
    setItems((cur) => [...next, ...cur].slice(0, 6));
  };
  const ready = items.filter((i) => i.ok).length;

  return (
    <>
      <div className="acct-head">
        <img src="/me/avatar.webp" alt="" width={40} height={40} />
        <span>
          <strong>Your channel</strong>
          <small>Signed in</small>
        </span>
        <button type="button" className="acct-out" onClick={onSignOut}>
          Sign out
        </button>
      </div>

      <nav className="acct-lib" aria-label="Your library">
        {library.map((l) => (
          <Link key={l.to} to={l.to} className="acct-lib-item" onClick={onNavigate}>
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {l.icon}
            </svg>
            {l.label}
          </Link>
        ))}
      </nav>

      <label
        className={over ? "acct-drop is-over" : "acct-drop"}
        onDragOver={(e: DragEvent) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e: DragEvent) => {
          e.preventDefault();
          setOver(false);
          add(e.dataTransfer.files);
        }}
      >
        <input
          type="file"
          accept="video/*,.mkv"
          multiple
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
        <span className="acct-drop-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V4m0 0-4.5 4.5M12 4l4.5 4.5M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3" />
          </svg>
        </span>
        <strong>Drop a VR video to upload</strong>
        <small>or click to browse · MP4, MOV, WebM, MKV · 180° / 360°, up to 8K</small>
      </label>

      {items.length ? (
        <ul className="acct-files">
          {items.map((f, i) => (
            <li key={`${f.name}-${i}`} className={f.ok ? undefined : "is-bad"}>
              <span className="acct-file-name">{f.name}</span>
              <span className="acct-file-meta">
                {size(f.bytes)} · {f.note}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <a
        className={ready ? "acct-go" : "acct-go is-off"}
        href="https://creator.deovr.com/"
        target="_blank"
        rel="noreferrer"
        aria-disabled={!ready}
        onClick={(e) => {
          if (!ready) e.preventDefault();
        }}
      >
        {ready ? `Continue in DeoVR Creator (${ready})` : "Continue in DeoVR Creator"}
      </a>
    </>
  );
}
