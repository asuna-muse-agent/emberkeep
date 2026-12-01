// world.js — the arena EMBERKEEP is fought in.
//
// A bright teal courtyard around the ember beacon: tiled floor, a fence
// ring, four braziers in the corners, a few barrels for cover. The beacon
// sits in the middle and everything in the game orbits it. Snuffers dim
// the arena's light radius while they feed; the world module owns that
// number so the renderer can draw the dark creeping in.
import { VIEW_W, VIEW_H, BEACON, COLORS } from './config.js';

// Fixed decor, placed once per run (never random, so screenshots are stable).
export function makeWorld() {
  return {
    // Corner braziers (x, y, flicker phase).
    braziers: [
      { x: 74, y: 74, phase: 0.0 },
      { x: VIEW_W - 74, y: 74, phase: 1.7 },
      { x: 74, y: VIEW_H - 74, phase: 3.1 },
      { x: VIEW_W - 74, y: VIEW_H - 74, phase: 4.4 },
    ],
    // Barrels: soft cover circles the keeper can hide behind.
    barrels: [
      { x: 210, y: 150, r: 20 },
      { x: VIEW_W - 210, y: 150, r: 20 },
      { x: 210, y: VIEW_H - 150, r: 20 },
      { x: VIEW_W - 210, y: VIEW_H - 150, r: 20 },
      { x: 120, y: VIEW_H / 2, r: 18 },
      { x: VIEW_W - 120, y: VIEW_H / 2, r: 18 },
    ],
    // Fence posts ringing the arena (drawn, not colliders — the walls are
    // the arena edge itself).
    fenceGap: 46,
    // How much light the snuffers have eaten: 0 = full glow, 1 = choked.
    dim: 0,
    time: 0,
  };
}

// A point on the arena edge, for spawning enemies just outside the walls.
export function edgePoint(rng) {
  const side = rng.int(0, 3);
  const m = 24;
  if (side === 0) return { x: rng.range(m, VIEW_W - m), y: -m };
  if (side === 1) return { x: rng.range(m, VIEW_W - m), y: VIEW_H + m };
  if (side === 2) return { x: -m, y: rng.range(m, VIEW_H - m) };
  return { x: VIEW_W + m, y: rng.range(m, VIEW_H - m) };
}

// Keep a circle inside the arena walls.
export function clampToArena(x, y, r) {
  return {
    x: Math.max(18 + r, Math.min(VIEW_W - 18 - r, x)),
    y: Math.max(18 + r, Math.min(VIEW_H - 18 - r, y)),
  };
}

// Push a moving circle out of the barrels (soft cover, no snagging).
export function resolveBarrels(world, body) {
  for (const b of world.barrels) {
    const dx = body.x - b.x;
    const dy = body.y - b.y;
    const d = Math.hypot(dx, dy);
    const min = b.r + body.r;
    if (d > 0 && d < min) {
      body.x = b.x + (dx / d) * min;
      body.y = b.y + (dy / d) * min;
    }
  }
}

// The beacon's light radius shrinks as snuffers feed; the Gloom Ward
// relic halves the effect. Called once per frame.
export function updateWorld(world, state, dt) {
  world.time += dt;
  const snuffers = state.enemies.filter((e) => e.type === 'snuffer' && !e.dead).length;
  const ward = state.relics.includes('gloomward') ? 0.5 : 1;
  const target = Math.min(0.55, snuffers * 0.09 * ward);
  world.dim += (target - world.dim) * Math.min(1, dt * 1.5);
}

// Distance from a point to the beacon, for "defend the ember" logic.
export function distToBeacon(x, y) {
  return Math.hypot(x - BEACON.x, y - BEACON.y);
}

// Current light radius, for the renderer and for graze checks.
export function lightRadius(world) {
  return BEACON.lightRadius * (1 - world.dim);
}

export { COLORS };
