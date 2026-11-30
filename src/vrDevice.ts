/*
 * Headsets for the Connect VR chip. Until real discovery / pairing APIs exist, the scan "finds" the
 * local demo headsets below, and the paired one is persisted so reconnecting feels continuous across
 * reloads. `kind` picks the product image (public/vr: quest-*, vision-*).
 */

const KEY = "deovr.vr-device";
/** fired on window when a headset is paired or unpaired (anywhere on the page) */
export const VR_DEVICE_EVENT = "deovr:vr-device";
const announce = () => window.dispatchEvent(new Event(VR_DEVICE_EVENT));

export type VrKind = "quest" | "vision";

export type VrDevice = {
  id: string;
  kind: VrKind;
  name: string;
  model: string;
  battery: number; // 0..100
  charging: boolean;
  connectedAt: number;
};

/** the headsets the scan finds (demos until a real discovery API exists) */
export const nearby: Omit<VrDevice, "connectedAt">[] = [
  { id: "quest-3-salvatore", kind: "quest", name: "Salvatore’s Quest 3", model: "Meta Quest 3", battery: 74, charging: false },
  { id: "vision-pro-salvatore", kind: "vision", name: "Salvatore’s Vision Pro", model: "Apple Vision Pro", battery: 58, charging: false },
];

/** the product image of a headset kind, at a given width (96, 192 or 384) */
export function deviceImage(kind: VrKind, w: 96 | 192 | 384) {
  return `/vr/${kind}-${w}.webp`;
}

export function readVrDevice(): VrDevice | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as VrDevice;
    if (!d || typeof d.name !== "string") return null;
    // saved before headsets had a kind: tell it from the model
    return { ...d, kind: d.kind ?? (/vision|apple/i.test(d.model ?? "") ? "vision" : "quest") };
  } catch {
    return null;
  }
}

export function connectVrDevice(id: string): VrDevice {
  const found = nearby.find((d) => d.id === id) ?? nearby[0];
  // battery drifts a little each connect so the card feels alive
  const battery = Math.min(100, Math.max(12, found.battery + Math.round((Math.random() - 0.4) * 10)));
  const device: VrDevice = { ...found, battery, charging: battery < 30 && Math.random() > 0.6, connectedAt: Date.now() };
  try {
    localStorage.setItem(KEY, JSON.stringify(device));
  } catch {
    /* private mode */
  }
  announce();
  return device;
}

export function disconnectVrDevice() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* private mode */
  }
  announce();
}
