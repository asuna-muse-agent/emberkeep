// shots.js — deterministic staged scenes for the four screenshots.
//
// ?shot=start | play | boss | end, with ?seed=N. Each stage builds a real
// game state through the game's own constructors (spawnWave, makeBoss,
// makeEnemy) and renders one frame with the normal renderer — so every
// screenshot is a real render of the game's own code, byte-stable for a
// given seed. The boss fight is the cover (1-boss.jpg, first by name):
// V2 packs it tighter — a full swarm ring around the Maw, two rings of
// boss shots, more bolts, coins and floating numbers — so the densest
// shot is unmistakably the cover at contact-sheet size.
import { makeRng } from './random.js';
import { VIEW_W, VIEW_H, DIFFICULTIES } from './config.js';
import { makeWorld } from './world.js';
import { makeKeeper } from './keeper.js';
import { makeEnemy, spawnWave } from './enemies.js';
import { makeBoss } from './bosses.js';

// A base playing state, shared by the staged scenes.
function baseState(seed) {
  const rng = makeRng(seed);
  const difficulty = DIFFICULTIES[1];
  const state = {
    screen: 'playing',
    rng,
    difficulty,
    difficultyIndex: 1,
    world: makeWorld(),
    keeper: makeKeeper(),
    enemies: [],
    boss: null,
    bullets: [],
    particles: [],
    floaters: [],
    pickups: [],
    score: 0,
    gold: 0,
    goldEarned: 0,
    lives: 3,
    maxLives: 3,
    wave: 1,
    waveLabel: '',
    waveModifier: '',
    beaconHp: 100,
    beaconMaxHp: 100,
    beaconUnderAttack: false,
    combo: 0,
    comboTimer: 0,
    comboWindow: 4,
    bestCombo: 0,
    kills: 0,
    shotsFired: 0,
    spawnQueue: [],
    spawnTimer: 0,
    waveTotal: 0,
    wavePendingBoss: null,
    bossSpawned: false,
    bossDefeated: false,
    upgrades: {},
    relics: [],
    relicOffer: null,
    pendingRelic: false,
    secondWind: false,
    blastBonus: 0,
    bannerTimer: 0,
    shake: 0,
    time: 0,
    aimX: VIEW_W / 2 + 160,
    aimY: VIEW_H / 2 - 130,
    shopSelection: 0,
    deathBy: '',
    deathLine: '',
    endless: false,
  };
  state.keeper.x = VIEW_W / 2 - 40;
  state.keeper.y = VIEW_H / 2 + 140;
  return state;
}

// Scatter enemies of given types at seeded positions around the arena.
function scatter(state, types, minR, maxR) {
  for (const type of types) {
    const a = state.rng.angle();
    const d = state.rng.range(minR, maxR);
    const x = VIEW_W / 2 + Math.cos(a) * d;
    const y = VIEW_H / 2 + Math.sin(a) * d * 0.72;
    const e = makeEnemy(type, Math.max(40, Math.min(VIEW_W - 40, x)), Math.max(40, Math.min(VIEW_H - 40, y)), state);
    state.enemies.push(e);
  }
}

// A few ember bolts mid-flight and impact sparks, for a combat feel.
function stageCombat(state, boltCount) {
  const k = state.keeper;
  for (let i = 0; i < boltCount; i++) {
    const a = state.rng.range(-0.9, 0.9) - Math.PI / 2 + state.rng.range(-0.4, 0.4);
    const d = state.rng.range(60, 300);
    state.bullets.push({
      x: k.x + Math.cos(a) * d,
      y: k.y + Math.sin(a) * d,
      vx: Math.cos(a) * 560, vy: Math.sin(a) * 560,
      r: 5, damage: 12, pierceLeft: 0, life: 1, friendly: true,
    });
  }
  for (let i = 0; i < 28; i++) {
    const e = state.enemies[i % state.enemies.length];
    if (!e) break;
    state.particles.push({
      x: e.x + state.rng.range(-16, 16), y: e.y + state.rng.range(-16, 16),
      vx: state.rng.range(-60, 60), vy: state.rng.range(-60, 60),
      life: 0.5, max: 0.5, size: state.rng.range(2, 5),
      color: i % 3 === 0 ? '#ffd166' : e.def.color, kind: 'spark',
    });
  }
  // Floating score numbers, as a real fight shows.
  state.floaters.push({ x: VIEW_W / 2 + 120, y: 210, text: '+150', life: 0.8, max: 0.8, color: '#fff6dd', size: 15 });
  state.floaters.push({ x: VIEW_W / 2 - 90, y: 300, text: 'GRAZE! +225', life: 0.8, max: 0.8, color: '#ffd166', size: 16 });
}

// Gold coins scattered on the floor.
function stagePickups(state, n) {
  for (let i = 0; i < n; i++) {
    state.pickups.push({
      x: state.rng.range(90, VIEW_W - 90),
      y: state.rng.range(90, VIEW_H - 90),
      spin: state.rng.range(0, Math.PI),
      life: 30,
      value: 5,
    });
  }
}

// A ring of boss shots, mid-burst, around the Maw.
function stageBossRing(state, boss, count, radius, speed) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.2;
    state.bullets.push({
      x: boss.x + Math.cos(a) * radius,
      y: boss.y + Math.sin(a) * radius,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      r: 7, damage: 0, pierceLeft: 0, life: 4, friendly: false, grazed: false,
    });
  }
}

// Build the staged state for one screenshot. Returns null for an unknown shot.
export function stageShot(shot, seed) {
  const s = seed >>> 0 || 7;
  if (shot === 'start') {
    const state = baseState(s);
    state.screen = 'title';
    state.difficultyIndex = 1;
    return state;
  }
  if (shot === 'play') {
    const state = baseState(s);
    state.screen = 'playing';
    state.wave = 7;
    state.waveLabel = 'Herald Storm';
    state.waveModifier = 'BOSS: THE GLOOM HERALD — bats hunt in the dark.';
    state.score = 12450;
    state.gold = 340;
    state.goldEarned = 412;
    state.combo = 14;
    state.comboTimer = 3.1;
    state.bestCombo = 18;
    state.kills = 96;
    state.beaconHp = 78;
    state.bannerTimer = 0;
    state.upgrades = { damage: 2, rapid: 2, twin: 1, boots: 1, magnet: 1 };
    state.relics = ['emberheart'];
    state.keeper.damage = 20;
    state.keeper.fireCooldown = 0.17;
    state.keeper.shots = 2;
    scatter(state, ['whelp', 'whelp', 'whelp', 'whelp', 'moth', 'moth', 'moth', 'bat', 'bat', 'bat', 'bat', 'snuffer', 'snuffer', 'bloater', 'bloater', 'wailer', 'wailer', 'shellback', 'whelp', 'bat'], 90, 260);
    stageCombat(state, 10);
    stagePickups(state, 8);
    state.floaters.push({ x: VIEW_W / 2 + 150, y: 250, text: '+200', life: 0.8, max: 0.8, color: '#fff6dd', size: 15 });
    return state;
  }
  if (shot === 'boss') {
    const state = baseState(s);
    state.screen = 'playing';
    state.wave = 10;
    state.waveLabel = 'The Cinder Maw';
    state.waveModifier = 'FINAL BOSS: THE CINDER MAW';
    state.score = 28300;
    state.gold = 520;
    state.goldEarned = 940;
    state.combo = 22;
    state.comboTimer = 3.6;
    state.bestCombo = 26;
    state.kills = 214;
    state.beaconHp = 64;
    state.bannerTimer = 0;
    state.upgrades = { damage: 4, rapid: 3, twin: 2, pierce: 2, boots: 2, dash: 1, magnet: 2, combo: 1 };
    state.relics = ['emberheart', 'gloomward', 'banebane'];
    state.keeper.damage = 28;
    state.keeper.fireCooldown = 0.14;
    state.keeper.shots = 3;
    state.keeper.pierce = 2;
    const boss = makeBoss('maw', state);
    boss.x = VIEW_W / 2 + 40;
    boss.y = 195;
    boss.hp = boss.maxHp * 0.62;
    state.boss = boss;
    // Two rings of boss shots around the Maw, mid-burst.
    stageBossRing(state, boss, 20, 120, 150);
    stageBossRing(state, boss, 12, 175, 120);
    // A full swarm ring crowding the boss — 24 enemies, inside the game's
    // own alive cap, clustered close so the cover reads dense, not sparse.
    scatter(state, ['whelp', 'whelp', 'whelp', 'whelp', 'whelp', 'moth', 'moth', 'moth', 'bat', 'bat', 'bat', 'bat', 'snuffer', 'snuffer', 'snuffer', 'bloater', 'bloater', 'wailer', 'wailer', 'shellback', 'shellback', 'whelp', 'bat', 'moth'], 90, 260);
    stageCombat(state, 12);
    stagePickups(state, 8);
    state.floaters.push({ x: VIEW_W / 2 - 200, y: 260, text: '+300', life: 0.8, max: 0.8, color: '#fff6dd', size: 15 });
    state.floaters.push({ x: VIEW_W / 2 + 260, y: 340, text: 'BOSS BONUS +500', life: 0.8, max: 0.8, color: '#ffd166', size: 16 });
    return state;
  }
  if (shot === 'end') {
    const state = baseState(s);
    state.screen = 'gameover';
    state.wave = 8;
    state.score = 28340;
    state.gold = 610;
    state.goldEarned = 988;
    state.kills = 231;
    state.bestCombo = 26;
    state.beaconHp = 0;
    state.deathBy = 'Cinder Whelp';
    state.deathLine = 'It lunged from the dark — and the beacon fell with you.';
    state.lives = 0;
    return state;
  }
  return null;
}
