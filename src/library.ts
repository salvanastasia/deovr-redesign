const LIKED = "deovr.liked";
const PLAYLISTS = "deovr.playlists";

function read(key: string) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

function write(key: string, ids: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    /* private mode */
  }
}

export function likedIds() {
  return read(LIKED);
}

export function playlistIds() {
  return read(PLAYLISTS);
}

export function toggleLiked(id: string) {
  const current = read(LIKED);
  const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
  write(LIKED, next);
  return next;
}

export function addToPlaylist(id: string) {
  const current = read(PLAYLISTS);
  if (current.includes(id)) return current;
  const next = [...current, id];
  write(PLAYLISTS, next);
  return next;
}

const FOLLOWING = "deovr.following";

export function followingIds() {
  return read(FOLLOWING);
}

export function toggleFollow(slug: string) {
  const ids = read(FOLLOWING);
  const next = ids.includes(slug) ? ids.filter((x) => x !== slug) : [...ids, slug];
  write(FOLLOWING, next);
  return next;
}
