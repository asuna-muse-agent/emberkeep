// random.js — deterministic seeded random numbers for EMBERKEEP.
//
// Every run that matters (the ?shot= screenshot stages and the wave
// compositions) draws from a mulberry32 stream, so the same seed always
// builds the same arena. Live play seeds from the clock; the staged
// screenshots seed from the URL, which is what makes main.ts byte-stable.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A small stream wrapper with the helpers the game reaches for.
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // Float in [min, max).
    range(min, max) {
      return min + next() * (max - min);
    },
    // Integer in [min, max] inclusive.
    int(min, max) {
      return Math.floor(min + next() * (max - min + 1));
    },
    // One element of a non-empty array.
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    // True with probability p.
    chance(p) {
      return next() < p;
    },
    // Angle in radians, uniform around the circle.
    angle() {
      return next() * Math.PI * 2;
    },
    // A fresh stream derived from this one, for a subsystem that wants
    // its own sequence without disturbing the caller's draws.
    fork() {
      return makeRng(Math.floor(next() * 4294967296));
    },
  };
}

// A seed from the clock for live play (never used by the staged shots).
export function clockSeed() {
  return (Date.now() % 2147483647) | 0;
}
