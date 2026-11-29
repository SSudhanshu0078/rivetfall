// A small seeded random source (mulberry32), so a scene, its debris and its sparks replay the
// same way from the same seed: screenshots and replays depend on it.

/** A random source: next() in [0, 1), range(a, b), pick(list), and its own seed. */
export function createRandom(seed = 1) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range: (low, high) => low + (high - low) * next(),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
  };
}
