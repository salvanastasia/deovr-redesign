import { useEffect, useState } from "react";

export function useTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} — DEOVR` : "DEOVR";
  }, [title]);
}

export function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduce(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);
  return reduce;
}

export type HeadsetSupport = "checking" | "ready" | "none";

type XRSystemLike = {
  isSessionSupported: (mode: "immersive-vr") => Promise<boolean>;
  requestSession: (
    mode: "immersive-vr",
    options?: { optionalFeatures?: string[] },
  ) => Promise<HeadsetSession>;
};

export type HeadsetSession = {
  addEventListener(type: "end", listener: () => void): void;
  removeEventListener(type: "end", listener: () => void): void;
  end(): Promise<void>;
};

export function getXR(): XRSystemLike | null {
  return (navigator as Navigator & { xr?: XRSystemLike }).xr ?? null;
}

export function useHeadsetSupport() {
  const [support, setSupport] = useState<HeadsetSupport>("checking");
  useEffect(() => {
    const xr = getXR();
    if (!xr) {
      setSupport("none");
      return;
    }
    xr.isSessionSupported("immersive-vr").then(
      (ok) => setSupport(ok ? "ready" : "none"),
      () => setSupport("none"),
    );
  }, []);
  return support;
}
