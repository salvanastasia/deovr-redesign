import { videoUrl, type Immersive } from "./immersive";
import { previewFor, sameOrigin } from "./previews";

/*
 * Video quality in the player: Auto, or one of the renditions that really exist for what's playing —
 * a catalog clip has a high-quality rendition (hd, up to 1920 wide) and a light one; the 360° video
 * has 3840 and 2560 wide versions. Auto takes the best one, or the light one on small screens and
 * with the browser's data saver on. Labels are the real sizes (e.g. "1080p", "4K").
 */

export type Quality = "auto" | "high" | "low";

export interface QualityOption {
  id: Quality;
  label: string;
}

function lean() {
  if (typeof window === "undefined") return false;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  return saveData || Math.min(window.innerWidth, window.innerHeight) < 600;
}

const heightLabel = (h: number) => `${h}p`;
const widthLabel = (w: number) => (w >= 3800 ? "4K" : w >= 2500 ? "2.5K" : `${Math.round(w / 2)}p`);

/** a catalog clip: the options, and the URL for a choice (sameOrigin: for WebGL) */
export function clipQuality(id: string) {
  const clip = previewFor(id);
  const options: QualityOption[] = [{ id: "auto", label: "Auto" }];
  if (clip?.hd) options.push({ id: "high", label: heightLabel(clip.hd.height) });
  if (clip) options.push({ id: "low", label: heightLabel(clip.height) });
  const url = (q: Quality, webgl = false) => {
    if (!clip) return undefined;
    const pick = q === "low" || (q === "auto" && lean()) || !clip.hd ? clip.mp4 : clip.hd.mp4;
    return webgl ? sameOrigin(pick) : pick;
  };
  return { options, url };
}

/** the 360° video: the options, and the URL for a choice */
export function sphereQuality(source: Immersive) {
  const options: QualityOption[] = [{ id: "auto", label: "Auto" }];
  if (source.video) options.push({ id: "high", label: widthLabel(3840) });
  if (source.videoSmall) options.push({ id: "low", label: widthLabel(2560) });
  const url = (q: Quality) => (q === "high" ? source.video : q === "low" ? source.videoSmall ?? source.video : videoUrl(source));
  return { options, url };
}
