// Best Time Race time in seconds, kept in this browser. Storage can be blocked, so never rely on it.
const KEY = 'playtayo.bestTime';

export function loadBest() {
  try {
    const v = parseFloat(localStorage.getItem(KEY));
    return v > 0 ? v : null;
  } catch {
    return null;
  }
}

export function saveBest(seconds) {
  try {
    localStorage.setItem(KEY, String(seconds));
  } catch {
    // Playing without a saved time is fine.
  }
}
