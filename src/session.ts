// Demo sign-in, kept in this browser only (there is no auth backend).
const SESSION = "deovr.session";

export function readSession() {
  try {
    return localStorage.getItem(SESSION) === "1";
  } catch {
    return false;
  }
}
export function writeSession(on: boolean) {
  try {
    if (on) localStorage.setItem(SESSION, "1");
    else localStorage.removeItem(SESSION);
  } catch {
    /* private mode */
  }
}
