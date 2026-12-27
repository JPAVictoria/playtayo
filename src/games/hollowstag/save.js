// Best time and attempts, kept in this browser. Storage can be blocked, so never rely on it.
const KEY = 'playtayo.hollowstag';

export function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)) || {};
    return { best: s.best > 0 ? s.best : null, tries: s.tries > 0 ? s.tries : 0 };
  } catch {
    return { best: null, tries: 0 };
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Playing without a saved time is fine.
  }
}
