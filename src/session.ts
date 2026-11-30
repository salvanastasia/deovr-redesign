// Demo sign-in, kept in this browser only (there is no auth backend). Signed in by default; signing
// out is remembered ("0") until signing in again.
const SESSION = "deovr.session";

export function readSession() {
  try {
    return localStorage.getItem(SESSION) !== "0";
  } catch {
    return true;
  }
}
export function writeSession(on: boolean) {
  try {
    localStorage.setItem(SESSION, on ? "1" : "0");
  } catch {
    /* private mode */
  }
}
