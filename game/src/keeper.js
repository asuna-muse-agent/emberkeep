// keeper.js — the Keeper of the last ember (the player).
//
// Moves with WASD / arrows, aims with the mouse, fires ember bolts with
// click or Space, dashes with Shift (brief invulnerability). Taking a hit
// costs a life, clears the combo and grants a short invulnerability
// window; the dash is the skill move that saves a run. Graze bonuses are
// earned here: a kill at close range, or an enemy bullet that passes
// within a hair without touching, pays extra.
import { KEEPER, VIEW_W, VIEW_H, GRAZE_BONUS } from './config.js';
import { clampToArena, resolveBarrels } from './world.js';
import { moveVector, aim, firing, justPressed } from './input.js';
import { sfx } from './audio.js';

export function makeKeeper() {
  return {
    x: VIEW_W / 2,
    y: VIEW_H / 2 + 150,
    r: KEEPER.radius,
    angle: -Math.PI / 2,
    speed: KEEPER.speed,
    damage: KEEPER.bulletDamage,
    fireCooldown: KEEPER.fireCooldown,
    bulletSpeed: KEEPER.bulletSpeed,
    shots: 1,
    pierce: 0,
    pickupRadius: KEEPER.pickupRadius,
    dashCooldown: KEEPER.dashCooldown,
    fireTimer: 0,
    dashTimer: 0,
    dashTimeLeft: 0,
    dashX: 0,
    dashY: 0,
    invuln: 0,
  };
}

// Move, aim, fire, dash. Returns nothing; mutates keeper + state bullets.
export function updateKeeper(state, dt) {
  const k = state.keeper;
  const mv = moveVector();

  if (k.dashTimeLeft > 0) {
    // Dashing: locked direction, full speed, invulnerable.
    k.dashTimeLeft -= dt;
    k.x += k.dashX * KEEPER.dashSpeed * dt;
    k.y += k.dashY * KEEPER.dashSpeed * dt;
    spawnDashTrail(state);
  } else {
    k.x += mv.x * k.speed * dt;
    k.y += mv.y * k.speed * dt;
    if (justPressed('ShiftLeft') || justPressed('ShiftRight')) tryDash(state, mv);
  }

  const clamped = clampToArena(k.x, k.y, k.r);
  k.x = clamped.x;
  k.y = clamped.y;
  resolveBarrels(state.world, k);

  const a = aim();
  k.angle = Math.atan2(a.y - k.y, a.x - k.x);

  k.fireTimer -= dt;
  k.dashTimer -= dt;
  k.invuln = Math.max(0, k.invuln - dt);
  if (firing() && k.fireTimer <= 0) fireBullets(state);
}

function tryDash(state, mv) {
  const k = state.keeper;
  if (k.dashTimer > 0) return;
  let dx = mv.x;
  let dy = mv.y;
  if (dx === 0 && dy === 0) {
    // No movement key: dash where the keeper is facing.
    dx = Math.cos(k.angle);
    dy = Math.sin(k.angle);
  }
  const len = Math.hypot(dx, dy) || 1;
  k.dashX = dx / len;
  k.dashY = dy / len;
  k.dashTimeLeft = KEEPER.dashTime;
  k.dashTimer = k.dashCooldown;
  k.invuln = Math.max(k.invuln, KEEPER.dashTime + 0.1);
  sfx.dash();
}

function spawnDashTrail(state) {
  const k = state.keeper;
  state.particles.push({
    x: k.x, y: k.y, vx: 0, vy: 0, life: 0.25, max: 0.25,
    size: k.r * 0.9, color: '#ffd166', kind: 'glow',
  });
}

// Fire a spread of ember bolts toward the mouse.
export function fireBullets(state) {
  const k = state.keeper;
  k.fireTimer = k.fireCooldown;
  const n = k.shots;
  const spread = 0.14;
  for (let i = 0; i < n; i++) {
    const offset = n === 1 ? 0 : (i - (n - 1) / 2) * spread;
    const a = k.angle + offset;
    state.bullets.push({
      x: k.x + Math.cos(a) * (k.r + 6),
      y: k.y + Math.sin(a) * (k.r + 6),
      vx: Math.cos(a) * k.bulletSpeed,
      vy: Math.sin(a) * k.bulletSpeed,
      r: KEEPER.bulletRadius,
      damage: k.damage,
      pierceLeft: k.pierce,
      life: 1.1,
      friendly: true,
    });
  }
  state.shotsFired += n;
  sfx.shoot();
}

// A hit on the keeper: lose a life, lose the combo, brief invulnerability.
// Returns the death reason when this hit ends the run.
export function keeperHit(state, sourceName, sourceLine) {
  const k = state.keeper;
  if (k.invuln > 0 || k.dashTimeLeft > 0) return null;
  state.lives -= 1;
  state.combo = 0;
  state.comboTimer = 0;
  k.invuln = KEEPER.invulnTime;
  state.shake = Math.max(state.shake, 10);
  sfx.hurt();
  burstParticles(state, k.x, k.y, '#ff5d73', 18);
  if (state.lives <= 0) {
    if (state.secondWind) {
      state.secondWind = false;
      state.lives = 1;
      state.floaters.push({ x: k.x, y: k.y - 30, text: 'SECOND WIND!', life: 1.4, max: 1.4, color: '#7dff9e', size: 20 });
      sfx.win();
      return null;
    }
    if (state.relics.includes('phoenix')) {
      state.relics = state.relics.filter((r) => r !== 'phoenix');
      state.lives = state.maxLives;
      state.floaters.push({ x: k.x, y: k.y - 30, text: 'THE PHOENIX RISES!', life: 1.6, max: 1.6, color: '#ffd166', size: 20 });
      burstParticles(state, k.x, k.y, '#ffd166', 30);
      sfx.win();
      return null;
    }
    // Fatal: end the run here so every caller (touch, bullet, explosion)
    // ends it the same way, even one that ignores the return value.
    const death = { by: sourceName, line: sourceLine };
    state.deathBy = death.by;
    state.deathLine = death.line;
    state.screen = 'gameover';
    sfx.lose();
    return death;
  }
  return null;
}

// Score for a kill: base points times the combo multiplier, plus a graze
// bonus when the kill happened at close range. Returns the points earned.
export function scoreKill(state, enemy, wasGraze) {
  const mult = comboMultiplier(state);
  let pts = Math.round(enemy.def.score * mult);
  if (wasGraze) {
    pts = Math.round(pts * (1 + GRAZE_BONUS));
    state.floaters.push({ x: enemy.x, y: enemy.y - 18, text: 'GRAZE! +' + pts, life: 0.9, max: 0.9, color: '#ffd166', size: 15 });
    sfx.graze();
  }
  state.score += pts;
  state.kills += 1;
  state.combo += 1;
  state.comboTimer = state.comboWindow;
  state.floaters.push({ x: enemy.x, y: enemy.y, text: '+' + pts, life: 0.8, max: 0.8, color: '#fff6dd', size: 14 });
  if (state.kills % 10 === 0 && state.relics.includes('emberheart')) {
    state.beaconHp = Math.min(state.beaconMaxHp, state.beaconHp + 2);
  }
  return pts;
}

export function comboMultiplier(state) {
  return 1 + Math.min(state.combo, 40) * 0.05;
}

// A bullet that missed by a hair: +10 points and a combo tick. The
// risk-reward heart of the scoring system.
export function grazeTick(state, x, y) {
  state.score += 10;
  state.combo += 1;
  state.comboTimer = state.comboWindow;
  state.floaters.push({ x, y, text: 'GRAZE +10', life: 0.6, max: 0.6, color: '#7fe3ff', size: 12 });
}

export function burstParticles(state, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = state.rng.angle();
    const sp = state.rng.range(40, 240);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: state.rng.range(0.3, 0.7), max: 0.7,
      size: state.rng.range(2, 5), color, kind: 'spark',
    });
  }
}
