// "Remember Me": when unchecked, the saved sign-in only lasts for this browser session.
// A flag is stored with the token; on the next app start without a live session marker the token is dropped.
const FLAG = 'collabspace.session_only';
const ALIVE = 'collabspace.alive';
export function setRememberPref(remember) {
  try {
    if (remember) localStorage.removeItem(FLAG); else localStorage.setItem(FLAG, '1');
    sessionStorage.setItem(ALIVE, '1');
  } catch { /* storage blocked */ }
}
export function applySessionPolicy() {
  try {
    if (localStorage.getItem(FLAG) === '1' && !sessionStorage.getItem(ALIVE)) {
      localStorage.removeItem('collabspace.token');
      localStorage.removeItem(FLAG);
    }
  } catch { /* storage blocked */ }
}
