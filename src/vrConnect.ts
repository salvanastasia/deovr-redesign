/*
 * "Play in VR" and the Connect VR card live in different places (cards, hero, player vs the home's
 * top-right float). PlayInVR asks with CONNECT_EVENT; the home page, when it's mounted, marks
 * <html data-connect-vr="on"> and opens the card (and remembers which video asked).
 */
export const CONNECT_EVENT = "deovr:connect-vr";

/** whether a Connect VR card is on the page to answer */
export function canConnectHere() {
  return document.documentElement.dataset.connectVr === "on";
}

export function askToConnect(id: string) {
  window.dispatchEvent(new CustomEvent(CONNECT_EVENT, { detail: { id } }));
}
