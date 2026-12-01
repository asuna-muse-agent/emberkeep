// bosses.js — the three named bosses of EMBERKEEP.
//
// Wave 4: THE SNUFFER QUEEN — slow, births snuffers, radial ember bursts.
// Wave 7: THE GLOOM HERALD — dashes across the arena, calls bats.
// Wave 10: THE CINDER MAW — the final boss: radial shots, charges, whelp
// summons, and an enrage below 30% HP. Every boss has a named HP bar in
// the HUD and a clear attack pattern the keeper can learn and dodge.
import { BOSSES, BEACON } from './config.js';
import { clampToArena, distToBeacon } from './world.js';
import { burstParticles, keeperHit } from './keeper.js';
import { makeEnemy } from './enemies.js';
import { sfx } from './audio.js';

export function makeBoss(kind, state) {
  const def = BOSSES[kind];
  const diff = state.difficulty;
  return {
    kind,
    def,
    x: state.rng.range(200, 760),
    y: 110,
    r: def.radius,
    hp: def.hp * diff.enemyHp,
    maxHp: def.hp * diff.enemyHp,
    speed: def.speed * diff.enemySpeed,
    angle: Math.PI / 2,
    // Pattern clocks.
    attackTimer: 2.2,
    summonTimer: 6,
    dashTimer: 5,
    dashing: 0,
    dashX: 0,
    dashY: 0,
    enraged: false,
    flash: 0,
    dead: false,
  };
}

// One frame of boss behaviour. Returns a death reason when the boss's
// touch or shots end the keeper's run.
export function updateBoss(state, b, dt) {
  const k = state.keeper;
  b.flash = Math.max(0, b.flash - dt * 4);
  if (!b.enraged && b.hp < b.maxHp * 0.3) {
    b.enraged = true;
    b.speed *= 1.35;
    state.floaters.push({ x: b.x, y: b.y - b.r - 16, text: b.def.name + ' IS ENRAGED!', life: 1.4, max: 1.4, color: '#ff4d4d', size: 18 });
    sfx.boss();
  }

  b.attackTimer -= dt;
  b.summonTimer -= dt;
  b.dashTimer -= dt;

  if (b.dashing > 0) {
    b.dashing -= dt;
    b.x += b.dashX * b.speed * 4.4 * dt;
    b.y += b.dashY * b.speed * 4.4 * dt;
    spawnBossTrail(state, b);
  } else if (b.kind === 'herald' && b.dashTimer <= 0) {
    // The Herald dashes across the arena at the keeper.
    b.dashTimer = b.enraged ? 3.2 : 4.6;
    const a = Math.atan2(k.y - b.y, k.x - b.x);
    b.dashX = Math.cos(a);
    b.dashY = Math.sin(a);
    b.dashing = 0.45;
    sfx.dash();
  } else {
    // Drift toward a point above the keeper, never sitting on the beacon.
    const tx = k.x;
    const ty = Math.min(k.y, 300);
    const a = Math.atan2(ty - b.y, tx - b.x);
    const sp = b.kind === 'queen' ? b.speed * 0.7 : b.speed;
    b.x += Math.cos(a) * sp * dt;
    b.y += Math.sin(a) * sp * dt;
  }

  const clamped = clampToArena(b.x, b.y, b.r);
  b.x = clamped.x;
  b.y = clamped.y;

  if (b.attackTimer <= 0) {
    b.attackTimer = b.kind === 'maw' ? (b.enraged ? 1.5 : 2.1) : 2.6;
    bossAttack(state, b);
  }
  if (b.summonTimer <= 0) {
    b.summonTimer = b.kind === 'queen' ? 7 : b.kind === 'maw' ? 8 : 6;
    bossSummon(state, b);
  }

  // Touching the boss hurts; boss shots are handled in main.js's bullet pass.
  const dKeeper = Math.hypot(k.x - b.x, k.y - b.y);
  if (dKeeper < b.r + k.r) {
    return keeperHit(state, b.def.name, b.def.line);
  }
  // A boss leaning on the beacon drains it hard.
  if (distToBeacon(b.x, b.y) < BEACON.radius + b.r) {
    state.beaconHp -= 8 * dt;
    state.beaconUnderAttack = true;
  }
  return null;
}

function spawnBossTrail(state, b) {
  state.particles.push({
    x: b.x, y: b.y, vx: 0, vy: 0, life: 0.3, max: 0.3,
    size: b.r * 0.7, color: b.def.color, kind: 'glow',
  });
}

// The boss's attack: a radial burst of ember shots (the Maw fires more,
// and fires twice when enraged). Shots are slow enough to dodge.
function bossAttack(state, b) {
  const count = b.kind === 'maw' ? 12 : b.kind === 'herald' ? 9 : 8;
  const speed = b.kind === 'maw' ? 150 : 130;
  const base = state.rng.angle();
  for (let i = 0; i < count; i++) {
    const a = base + (i / count) * Math.PI * 2;
    state.bullets.push({
      x: b.x + Math.cos(a) * (b.r + 4),
      y: b.y + Math.sin(a) * (b.r + 4),
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      r: 7,
      damage: 0,
      pierceLeft: 0,
      life: 4,
      friendly: false,
      grazed: false,
    });
  }
  if (b.kind === 'maw' && b.enraged) {
    // Enraged Maw: a second, offset burst right after the first.
    for (let i = 0; i < count; i++) {
      const a = base + 0.26 + (i / count) * Math.PI * 2;
      state.bullets.push({
        x: b.x + Math.cos(a) * (b.r + 4),
        y: b.y + Math.sin(a) * (b.r + 4),
        vx: Math.cos(a) * speed * 1.15,
        vy: Math.sin(a) * speed * 1.15,
        r: 7, damage: 0, pierceLeft: 0, life: 4, friendly: false, grazed: false,
      });
    }
  }
  sfx.boss();
}

// The boss's summon: the Queen births snuffers, the Herald calls bats,
// the Maw calls whelps.
function bossSummon(state, b) {
  const type = b.kind === 'queen' ? 'snuffer' : b.kind === 'herald' ? 'bat' : 'whelp';
  const n = b.kind === 'maw' ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const a = state.rng.angle();
    const e = makeEnemy(type, b.x + Math.cos(a) * (b.r + 20), b.y + Math.sin(a) * (b.r + 20), state);
    state.enemies.push(e);
  }
  state.floaters.push({ x: b.x, y: b.y - b.r - 10, text: b.def.name + ' SUMMONS!', life: 0.9, max: 0.9, color: b.def.color, size: 14 });
}

// Damage a boss from a bullet. The Wailer's Bane relic also bites bosses.
export function damageBoss(state, b, dmg) {
  let dealt = dmg;
  if (state.relics.includes('banebane')) dealt = Math.round(dealt * 1.5);
  b.hp -= dealt;
  b.flash = 1;
  state.floaters.push({ x: b.x + state.rng.range(-14, 14), y: b.y - b.r - 6, text: String(dealt), life: 0.5, max: 0.5, color: '#fff6dd', size: 13 });
  if (b.hp <= 0) {
    killBoss(state, b);
    return true;
  }
  sfx.hit();
  return false;
}

function killBoss(state, b) {
  b.dead = true;
  state.boss = null; // the HUD and the wave-clear check read this, not the corpse
  burstParticles(state, b.x, b.y, b.def.color, 40);
  burstParticles(state, b.x, b.y, '#ffd166', 30);
  state.shake = Math.max(state.shake, 14);
  state.score += Math.round(b.def.score * (1 + Math.min(state.combo, 40) * 0.05));
  state.kills += 1;
  state.bossDefeated = true;
  // The boss bursts into a shower of coins.
  for (let i = 0; i < 6; i++) {
    state.pickups.push({
      x: b.x + state.rng.range(-40, 40),
      y: b.y + state.rng.range(-40, 40),
      spin: state.rng.range(0, Math.PI),
      life: 25,
      value: 10,
    });
  }
  state.floaters.push({ x: b.x, y: b.y - 50, text: b.def.name + ' SLAIN! +' + b.def.score, life: 1.6, max: 1.6, color: '#ffd166', size: 20 });
  sfx.explode();
  sfx.win();
  // A boss falls: offer a relic, then the shop.
  state.pendingRelic = true;
}
