import type { Program } from "./data";

/*
 * "Play in VR" = send this video to the viewer's headset, where the DeoVR app opens it.
 * The transport is pluggable: set VITE_HEADSET_SEND_URL to the endpoint that pushes a video to
 * the signed-in user's paired headset. It receives POST { videoId, title, projection } with the
 * session cookie and should answer 2xx when the headset accepted it, 401/404/409 when no headset
 * is signed in / paired. Without an endpoint we never pretend: the result is "unpaired" and the
 * UI offers the honest alternatives (copy link, watch here in WebXR, get the app).
 */
export type SendResult = "launched" | "unpaired" | "failed";

const endpoint = import.meta.env.VITE_HEADSET_SEND_URL as string | undefined;

export async function sendToHeadset(program: Program): Promise<SendResult> {
  if (!endpoint) return "unpaired";
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoId: program.id, title: program.title, projection: program.format.projection }),
      signal: controller.signal,
    });
    if (response.ok) return "launched";
    if ([401, 404, 409].includes(response.status)) return "unpaired";
    return "failed";
  } catch {
    return "failed";
  } finally {
    window.clearTimeout(timer);
  }
}
