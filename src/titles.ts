/*
 * Display titles. Catalog titles are written for YouTube-style search: emoji, ALL CAPS, and format
 * tags ("VR180 3D 8K", "[8K VR180]") that the cards already show as badges. displayTitle() keeps
 * the words and drops the noise; the raw title stays on the program for search and matching.
 */

// a run of format tags, e.g. "8K VR180 3D", "in VR180°", "8K 360° VR"
const TAG = String.raw`(?:VR\s?180°?|VR\s?360°?|180°|360°?|3D|\d{1,2}\s?K|\d{2,3}\s?fps|VR)`;
const TAG_RUN = new RegExp(String.raw`(?:\bin\s+)?(?<![\w-])${TAG}(?:[\s,/]+${TAG})*(?![\w-])`, "gi");
const ONLY_VR = /^(?:in\s+)?VR$/i;
// emoji, flags, and the joiners / variation selectors that hold them together
const EMOJI = /[\p{Extended_Pictographic}\p{Regional_Indicator}‍️⃣]/gu;
// Chinese / Japanese / Korean scripts and CJK punctuation (the fullwidth "｜" separator is kept for splitting)
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}　-〿]+/gu;
// short words kept in capitals even inside an all-caps line
const ACRONYMS = new Set(["AI", "DJ", "EN", "FF7", "MX-5", "POV", "UK", "USA", "VR", "II", "III"]);
const SMALL = new Set(["a", "an", "and", "at", "by", "for", "in", "of", "on", "or", "the", "to", "vs"]);

function stripTags(text: string) {
  return text.replace(TAG_RUN, (run) => (ONLY_VR.test(run.trim()) ? run : " "));
}

/** ALL-CAPS words → Title Case; a line written entirely in caps gets title case throughout */
function calm(segment: string) {
  const letters = segment.replace(/[^\p{L}]/gu, "");
  const shouting = letters.length > 3 && letters === letters.toUpperCase() && /\p{Lu}/u.test(letters);
  let first = true;
  return segment.replace(/[\p{L}\p{N}'’-]+/gu, (word) => {
    const isFirst = first;
    first = false;
    if (ACRONYMS.has(word) || /\d/.test(word)) return word;
    const upper = word === word.toUpperCase() && /\p{Lu}/u.test(word);
    if (!upper || (!shouting && word.length < 4)) return word;
    const lower = word.toLowerCase();
    if (!isFirst && SMALL.has(lower)) return lower;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  });
}

function tidy(text: string) {
  return text
    .replace(/\s+([,.!?;)\]])/g, "$1")
    .replace(/([([])\s+/g, "$1")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s–—\-:,.]+|[\s–—\-:,]+$/g, "")
    .trim();
}

export function displayTitle(raw: string) {
  // English only: drop emoji and Chinese / Japanese / Korean text (and its punctuation); Latin
  // accents stay ("Hội An", "Barış"). The raw title keeps everything for search.
  let text = raw.replace(EMOJI, " ").replace(CJK, " ");
  // bracketed groups that are only tags or a language code: "[8K VR180]", "(VR180)", "[EN]"
  text = text.replace(/[[(]([^\])]*)[\])]/g, (group, inner: string) =>
    tidy(stripTags(inner).replace(/\b(?:EN|ENG)\b/gi, "")) ? group : " ",
  );
  // segments: "A | B", "A ｜B" (a bare ":|" is an emoticon, not a separator)
  const parts = text
    .split(/\s+\|\s*|\s*｜\s*/)
    .map((part) => tidy(calm(stripTags(part))))
    .filter(Boolean);
  return parts.join(" · ") || raw.trim();
}
