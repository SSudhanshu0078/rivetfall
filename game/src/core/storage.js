// Saving: the best stars per contract and the last design for each, in localStorage. Storage
// can be off (private windows); then progress lasts the visit only.

import { SAVE_KEY } from './config.js';

/** The saved progress, or a fresh one. */
export function loadSave() {
  try {
    const data = JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? 'null');
    if (data && typeof data === 'object') return { stars: data.stars ?? {}, designs: data.designs ?? {} };
  } catch {
    // Unreadable or blocked storage: start fresh.
  }
  return { stars: {}, designs: {} };
}

/** Write progress back. */
export function writeSave(save) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Storage full or blocked: keep playing without saving.
  }
}
