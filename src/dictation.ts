/*
 * Voice dictation for search, via the browser's built-in speech recognition (Web Speech API).
 * Chrome and Safari support it; elsewhere `dictationSupported()` is false and the mic is hidden.
 * Note: in Chrome the audio is sent to Google's speech service to be transcribed.
 */
type Result = { 0: { transcript: string }; isFinal: boolean };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<Result> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type Ctor = new () => Recognition;

function ctor(): Ctor | undefined {
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export const dictationSupported = () => typeof window !== "undefined" && !!ctor();

/** starts listening; calls onText with the running transcript; returns a stop function */
export function dictate(onText: (text: string) => void, onEnd: () => void): () => void {
  const C = ctor();
  if (!C) {
    onEnd();
    return () => {};
  }
  const rec = new C();
  rec.lang = navigator.language || "en-US";
  rec.interimResults = true;
  rec.continuous = false;
  rec.onresult = (e) => onText(Array.from(e.results, (r) => r[0].transcript).join(""));
  rec.onend = onEnd;
  rec.onerror = onEnd;
  rec.start();
  return () => rec.stop();
}
