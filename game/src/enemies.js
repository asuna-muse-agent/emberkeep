// enemies.js — the seven named ember-eaters (plus moth shards).
//
// Each type has one readable behaviour: whelps lunge, moths drift and
// split, bats fly erratically, snuffers eat the light, bloaters explode,
// wailers summon, shellbacks are armoured in front. Enemies hunt the
// keeper when close and the beacon when far — the game is always a choice
// between chasing kills and defending the ember.
import { ENEMIES, WAVES, MAX_ALIVE, BEACON, KEEPER } from './config.js';
import { edgePoint, clampToArena, resolveBarrels, distToBeacon } from './world.js';
import { scoreKill, burstParticles, keeperHit } from './keeper.js';
import { sfx } from './audio.js';

let nextId = 1;

export function makeEnemy(type, x, y, state) {
  const def = ENEMIES[type];
  const diff = state.difficulty;
  return {
    id: nextId++,
    type,
    def,
    x, y,
    r: def.radius,
    hp: def.hp * diff.enemyHp,
    maxHp: def.hp * diff.enemyHp,
    speed: def.speed * diff.enemySpeed * state.rng.range(0.9, 1.1),
    angle: state.rng.angle(),
    // Behaviour clocks.
    lungeTimer: state.rng.range(1.2, 2.4),
    lunging: 0,
    wailTimer: state.rng.range(3, 5),
    batPhase: state.rng.range(0, Math.PI * 2),
    flash: 0,
    dead: false,
    // Shellback facing: it walks toward its target, armour in front.
    facing: 0,
    // Motes inherit a drift direction from their moth.
    driftX: 0,
    driftY: 0,
  };
}

// Split a gold payout into 1–3 coins that scatter and can be collected.
export function dropCoins(state, x, y, total) {
  if (total <= 0) return;
  const n = Math.min(3, Math.max(1, Math.round(total / 4)));
  let left = total;
  for (let i = 0; i < n; i++) {
    const value = i === n - 1 ? left : Math.max(1, Math.round(total / n));
    left -= value;
    state.pickups.push({
      x: x + state.rng.range(-16, 16),
      y: y + state.rng.range(-16, 16),
      spin: state.rng.range(0, Math.PI),
      life: 20,
      value,
    });
  }
}

// Build a wave's spawn queue from the wave table: a shuffled list of
// types, trickled into the arena so the pressure ramps up. Endless waves
// (11+) reuse wave 9's table with more bodies and no boss.
export function spawnWave(state, waveNum) {
  const wave = WAVES[Math.min(waveNum, WAVES.length) - 1];
  const endlessScale = waveNum > 10 ? 1 + 0.15 * (waveNum - 10) : 1;
  const queue = [];
  for (const [type, count] of Object.entries(wave.spawn)) {
    const scaled = Math.round(count * endlessScale);
    for (let i = 0; i < scaled; i++) queue.push(type);
  }
  // Shuffle with the run's RNG: the same seed builds the same wave.
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(state.rng.next() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  state.spawnQueue = queue;
  state.spawnTimer = 0.4;
  state.waveTotal = queue.length + (wave.boss && waveNum <= 10 ? 1 : 0);
  state.waveLabel = wave.label;
  state.waveModifier = wave.modifier;
  state.bossSpawned = false;
  state.bossDefeated = false;
  state.wavePendingBoss = waveNum <= 10 ? wave.boss || null : null;
}

export function spawnNext(state) {
  if (state.spawnQueue.length === 0) return;
  const alive = state.enemies.filter((e) => !e.dead).length;
  if (alive >= MAX_ALIVE) return;
  const type = state.spawnQueue.shift();
  const p = edgePoint(state.rng);
  state.enemies.push(makeEnemy(type, p.x, p.y, state));
}

// One frame of enemy behaviour. Enemies pick a target — the keeper when
// near, the beacon otherwise — and act out their type's trick.
export function updateEnemy(state, e, dt) {
  const k = state.keeper;
  const dKeeper = Math.hypot(k.x - e.x, k.y - e.y);
  const dBeacon = distToBeacon(e.x, e.y);
  const huntsKeeper = dKeeper < 190;
  const tx = huntsKeeper ? k.x : BEACON.x;
  const ty = huntsKeeper ? k.y : BEACON.y;
  const toTarget = Math.atan2(ty - e.y, tx - e.x);
  e.flash = Math.max(0, e.flash - dt * 4);

  switch (e.type) {
    case 'whelp': {
      e.lungeTimer -= dt;
      if (e.lunging > 0) {
        e.lunging -= dt;
        e.x += Math.cos(e.angle) * e.speed * 3.1 * dt;
        e.y += Math.sin(e.angle) * e.speed * 3.1 * dt;
      } else if (e.lungeTimer <= 0 && dKeeper < 150) {
        e.angle = toTarget;
        e.lunging = 0.32;
        e.lungeTimer = state.rng.range(1.4, 2.4);
      } else {
        e.angle = toTarget;
        e.x += Math.cos(e.angle) * e.speed * dt;
        e.y += Math.sin(e.angle) * e.speed * dt;
      }
      break;
    }
    case 'moth':
    case 'mote': {
      // Slow drift with a gentle sine wobble, always toward the beacon.
      e.batPhase += dt * 2;
      const wobble = Math.sin(e.batPhase) * 0.6;
      const a = toTarget + wobble;
      e.x += Math.cos(a) * e.speed * dt;
      e.y += Math.sin(a) * e.speed * dt;
      break;
    }
    case 'bat': {
      // Fast and erratic: a hard sine weave at full speed.
      e.batPhase += dt * 6;
      const a = toTarget + Math.sin(e.batPhase) * 1.1;
      e.x += Math.cos(a) * e.speed * dt;
      e.y += Math.sin(a) * e.speed * dt;
      break;
    }
    case 'snuffer': {
      // Plods to the beacon and feeds: it is the light-eater.
      e.angle = toTarget;
      e.x += Math.cos(e.angle) * e.speed * dt;
      e.y += Math.sin(e.angle) * e.speed * dt;
      if (dBeacon < BEACON.radius + e.r + 4) {
        state.beaconHp -= e.def.beaconDps * dt;
        state.beaconUnderAttack = true;
      }
      break;
    }
    case 'bloater': {
      e.angle = toTarget;
      e.x += Math.cos(e.angle) * e.speed * dt;
      e.y += Math.sin(e.angle) * e.speed * dt;
      break;
    }
    case 'wailer': {
      // Keeps its distance and screams: every few seconds two whelps join.
      e.wailTimer -= dt;
      const standOff = 220;
      if (dKeeper < standOff) {
        e.x -= Math.cos(toTarget) * e.speed * 0.6 * dt;
        e.y -= Math.sin(toTarget) * e.speed * 0.6 * dt;
      } else {
        e.x += Math.cos(toTarget) * e.speed * dt;
        e.y += Math.sin(toTarget) * e.speed * dt;
      }
      if (e.wailTimer <= 0) {
        e.wailTimer = state.rng.range(4.5, 6.5);
        summonWhelps(state, e);
      }
      break;
    }
    case 'shellback': {
      // Marches at the beacon, armour facing its direction of travel.
      e.facing = toTarget;
      e.x += Math.cos(toTarget) * e.speed * dt;
      e.y += Math.sin(toTarget) * e.speed * dt;
      break;
    }
    default: {
      e.x += Math.cos(toTarget) * e.speed * dt;
      e.y += Math.sin(toTarget) * e.speed * dt;
    }
  }

  const clamped = clampToArena(e.x, e.y, e.r);
  e.x = clamped.x;
  e.y = clamped.y;
  resolveBarrels(state.world, e);

  // Touching the keeper hurts the keeper; reaching the beacon hurts it.
  if (dKeeper < e.r + k.r + 2) {
    const death = tryTouchKeeper(state, e);
    if (death) return death;
    knockback(e, k, 60);
  }
  if (dBeacon < BEACON.radius + e.r + 2 && e.type !== 'snuffer') {
    state.beaconHp -= e.def.beaconDps * dt;
    state.beaconUnderAttack = true;
    // Nibble and step back so the beacon is not eaten in one frame.
    const a = Math.atan2(e.y - BEACON.y, e.x - BEACON.x);
    e.x = BEACON.x + Math.cos(a) * (BEACON.radius + e.r + 3);
    e.y = BEACON.y + Math.sin(a) * (BEACON.radius + e.r + 3);
  }
  return null;
}

function knockback(e, k, amount) {
  const a = Math.atan2(e.y - k.y, e.x - k.x);
  e.x += Math.cos(a) * amount * 0.016;
  e.y += Math.sin(a) * amount * 0.016;
}

// An enemy touching the keeper: the keeper takes the hit and the enemy is
// shoved back (whelps and motes die on impact — they throw themselves).
function tryTouchKeeper(state, e) {
  const death = keeperHit(state, e.def.name, e.def.line);
  if (e.type === 'whelp' || e.type === 'mote') {
    killEnemy(state, e, false);
  }
  return death;
}

function summonWhelps(state, wailer) {
  if (state.enemies.filter((e) => !e.dead).length > MAX_ALIVE - 2) return;
  for (let i = 0; i < 2; i++) {
    const a = state.rng.angle();
    const w = makeEnemy('whelp', wailer.x + Math.cos(a) * 30, wailer.y + Math.sin(a) * 30, state);
    state.enemies.push(w);
  }
  state.floaters.push({ x: wailer.x, y: wailer.y - 24, text: 'WAIL!', life: 0.8, max: 0.8, color: '#ff8fb0', size: 14 });
  sfx.wailer();
}

// Damage an enemy from a bullet. Shellbacks halve frontal damage unless
// the keeper holds the Shellcracker relic. Returns true when it died.
export function damageEnemy(state, e, dmg, bulletAngle) {
  let dealt = dmg;
  if (e.type === 'shellback' && !state.relics.includes('shellcrack')) {
    // Frontal = the bullet comes from where the shellback is facing.
    const facingDiff = Math.abs(angleDiff(bulletAngle, e.facing));
    if (facingDiff < Math.PI / 2) dealt = Math.ceil(dmg * 0.4);
  }
  if (e.type === 'wailer' && state.relics.includes('banebane')) dealt = Math.round(dealt * 1.5);
  e.hp -= dealt;
  e.flash = 1;
  state.floaters.push({ x: e.x + state.rng.range(-8, 8), y: e.y - e.r - 4, text: String(dealt), life: 0.5, max: 0.5, color: '#fff6dd', size: 12 });
  if (e.hp <= 0) {
    killEnemy(state, e, true);
    return true;
  }
  sfx.hit();
  return false;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Kill an enemy: score it (graze when close to the keeper), scatter its
// gold as coins the keeper collects, run its death trick (moths split,
// bloaters explode), clean it up.
export function killEnemy(state, e, scored) {
  if (e.dead) return;
  e.dead = true;
  const dKeeper = Math.hypot(state.keeper.x - e.x, state.keeper.y - e.y);
  const wasGraze = dKeeper < KEEPER.grazeRadius;
  burstParticles(state, e.x, e.y, e.def.color, e.type === 'bloater' ? 26 : 12);
  if (scored) scoreKill(state, e, wasGraze);
  dropCoins(state, e.x, e.y, e.def.gold);
  sfx.kill();
  if (e.type === 'moth') {
    for (let i = 0; i < 2; i++) {
      const m = makeEnemy('mote', e.x + state.rng.range(-14, 14), e.y + state.rng.range(-14, 14), state);
      m.speed *= 1.15;
      state.enemies.push(m);
    }
  }
  if (e.type === 'bloater') {
    explodeBloater(state, e);
  }
}

// A bloater's death blast: hurts nearby enemies and the keeper if close.
export function explodeBloater(state, e) {
  const radius = 95 + state.blastBonus;
  burstParticles(state, e.x, e.y, '#a5e65a', 22);
  state.shake = Math.max(state.shake, 6);
  sfx.explode();
  for (const other of state.enemies) {
    if (other.dead || other === e) continue;
    if (Math.hypot(other.x - e.x, other.y - e.y) < radius) {
      other.hp -= 30 + state.blastBonus * 0.4;
      other.flash = 1;
      if (other.hp <= 0) killEnemy(state, other, true);
    }
  }
  const k = state.keeper;
  if (Math.hypot(k.x - e.x, k.y - e.y) < radius * 0.7) {
    keeperHit(state, 'Bloater', 'It burst beside you.');
  }
}
