// config.js — every number and name that defines EMBERKEEP.
//
// The arena is bright warm amber and gold on deep teal: the opposite of a
// dark void. All seven enemy types, the three bosses, the ten waves, the
// twelve shop upgrades and the five relics are named here, so the start
// screen roster, the shop and the HUD all read from one source of truth.
export const VIEW_W = 960;
export const VIEW_H = 600;

// --- palette: bright amber / gold on deep teal ---------------------------
export const COLORS = {
  bgTop: '#0e5a52',
  bgBottom: '#083f3c',
  floorA: '#0f6a5e',
  floorB: '#0d5f55',
  floorLine: 'rgba(255, 214, 130, 0.10)',
  amber: '#ffb347',
  gold: '#ffd166',
  ember: '#ff7a1a',
  emberCore: '#fff3c4',
  tealDeep: '#062e2b',
  cream: '#fff6dd',
  ink: '#1d2b29',
  heart: '#ff5d73',
  danger: '#ff4d4d',
  heal: '#7dff9e',
  hudPanel: 'rgba(6, 46, 43, 0.72)',
  hudEdge: 'rgba(255, 209, 102, 0.85)',
};

// --- the keeper ------------------------------------------------------------
export const KEEPER = {
  radius: 15,
  speed: 250,
  lives: 3,
  fireCooldown: 0.22,
  bulletSpeed: 560,
  bulletDamage: 12,
  bulletRadius: 5,
  dashCooldown: 1.3,
  dashTime: 0.16,
  dashSpeed: 720,
  invulnTime: 1.6,
  grazeRadius: 96,
  pickupRadius: 46,
};

// --- the beacon: the last ember --------------------------------------------
export const BEACON = {
  x: VIEW_W / 2,
  y: VIEW_H / 2,
  radius: 26,
  maxHp: 100,
  lightRadius: 235,
};

// --- enemy types: name, one-line behaviour, stats --------------------------
export const ENEMIES = {
  whelp: {
    name: 'Cinder Whelp', short: 'WHELP',
    line: 'Lunges at the Keeper from the dark.',
    hp: 22, speed: 92, radius: 13, score: 50, gold: 4, color: '#ff9e3d',
    core: '#ffe1a8', touch: 1, beaconDps: 6,
  },
  moth: {
    name: 'Ash Moth', short: 'MOTH',
    line: 'Drifts to the ember — splits in two when slain.',
    hp: 16, speed: 58, radius: 12, score: 60, gold: 5, color: '#c9a7ff',
    core: '#efe6ff', touch: 1, beaconDps: 4,
  },
  mote: {
    name: 'Ash Mote', short: 'MOTE',
    line: 'A shard of a slain moth, quick and spiteful.',
    hp: 8, speed: 130, radius: 7, score: 25, gold: 1, color: '#d9bfff',
    core: '#ffffff', touch: 1, beaconDps: 3,
  },
  bat: {
    name: 'Gloom Bat', short: 'BAT',
    line: 'Fast and erratic — never flies straight.',
    hp: 18, speed: 168, radius: 11, score: 70, gold: 5, color: '#7fe3ff',
    core: '#dff8ff', touch: 1, beaconDps: 5,
  },
  snuffer: {
    name: 'Snuffer', short: 'SNUFFER',
    line: 'Eats the light — dims the arena as it feeds.',
    hp: 40, speed: 44, radius: 16, score: 90, gold: 7, color: '#8d9bb5',
    core: '#dfe6f2', touch: 1, beaconDps: 12,
  },
  bloater: {
    name: 'Bloater', short: 'BLOATER',
    line: 'Slow, swollen — explodes when it dies.',
    hp: 70, speed: 36, radius: 21, score: 120, gold: 9, color: '#a5e65a',
    core: '#f2ffd6', touch: 1, beaconDps: 9,
  },
  wailer: {
    name: 'Wailer', short: 'WAILER',
    line: 'Screams and summons whelps to the feast.',
    hp: 46, speed: 52, radius: 15, score: 150, gold: 10, color: '#ff8fb0',
    core: '#ffe3ec', touch: 1, beaconDps: 7,
  },
  shellback: {
    name: 'Shellback', short: 'SHELLBACK',
    line: 'Armoured in front — only its rear is weak.',
    hp: 110, speed: 40, radius: 19, score: 200, gold: 12, color: '#e8d27a',
    core: '#fff8d0', touch: 1, beaconDps: 10,
  },
};

// The seven named types on the start-screen roster (motes are moth shards).
export const ROSTER = ['whelp', 'moth', 'bat', 'snuffer', 'bloater', 'wailer', 'shellback'];

// --- bosses ------------------------------------------------------------------
export const BOSSES = {
  queen: {
    name: 'THE SNUFFER QUEEN', short: 'QUEEN',
    line: 'She drinks the light and births snuffers.',
    hp: 900, speed: 42, radius: 34, score: 1000, color: '#b9c4de',
    core: '#ffffff', wave: 4,
  },
  herald: {
    name: 'THE GLOOM HERALD', short: 'HERALD',
    line: 'A storm of bats, heralding the dark.',
    hp: 1500, speed: 66, radius: 36, score: 1500, color: '#6fd8ff',
    core: '#eafaff', wave: 7,
  },
  maw: {
    name: 'THE CINDER MAW', short: 'MAW',
    line: 'The mouth of the dark itself. Slay it and relight the dawn.',
    hp: 2600, speed: 54, radius: 46, score: 3000, color: '#ff5d3d',
    core: '#ffd166', wave: 10,
  },
};

// --- waves: composition + readable modifier ------------------------------------
export const WAVES = [
  { n: 1,  label: 'First Embers',   spawn: { whelp: 7 }, modifier: 'The swarm wakes.' },
  { n: 2,  label: 'Moth Drift',     spawn: { whelp: 7, moth: 5 }, modifier: 'Ash moths ride the wind.' },
  { n: 3,  label: 'Bat Swarm',      spawn: { whelp: 8, moth: 5, bat: 6 }, modifier: 'Bats hunt in the dark.' },
  { n: 4,  label: 'The Queen Feeds',spawn: { whelp: 8, moth: 5, bat: 5, snuffer: 4 }, boss: 'queen', modifier: 'BOSS: THE SNUFFER QUEEN' },
  { n: 5,  label: 'Swollen Ranks',  spawn: { whelp: 9, moth: 6, bat: 6, snuffer: 4, bloater: 3 }, modifier: 'Bloaters swell the ranks.' },
  { n: 6,  label: 'Wailing Dark',   spawn: { whelp: 10, moth: 6, bat: 7, snuffer: 5, bloater: 3, wailer: 3 }, modifier: 'Wailers call the swarm.' },
  { n: 7,  label: 'Herald Storm',   spawn: { whelp: 10, moth: 7, bat: 9, snuffer: 5, bloater: 4, wailer: 3 }, boss: 'herald', modifier: 'BOSS: THE GLOOM HERALD' },
  { n: 8,  label: 'Shell Wall',     spawn: { whelp: 11, moth: 7, bat: 8, snuffer: 6, bloater: 4, wailer: 4, shellback: 4 }, modifier: 'Shellbacks march in.' },
  { n: 9,  label: 'The Long Night', spawn: { whelp: 12, moth: 8, bat: 9, snuffer: 6, bloater: 5, wailer: 4, shellback: 5 }, modifier: 'Everything hungers.' },
  { n: 10, label: 'The Cinder Maw', spawn: { whelp: 10, moth: 6, bat: 8, snuffer: 5, bloater: 4, wailer: 4, shellback: 4 }, boss: 'maw', modifier: 'FINAL BOSS: THE CINDER MAW' },
];

// --- shop: 12 named upgrades ---------------------------------------------------
export const UPGRADES = [
  { id: 'damage',  name: 'Ember Rounds',   desc: '+4 bullet damage', base: 40, max: 5, apply: (s) => { s.keeper.damage += 4; } },
  { id: 'rapid',   name: 'Rapid Wick',     desc: 'Fire 12% faster', base: 45, max: 5, apply: (s) => { s.keeper.fireCooldown *= 0.88; } },
  { id: 'twin',    name: 'Twin Lanterns',  desc: '+1 bullet per shot', base: 120, max: 3, apply: (s) => { s.keeper.shots += 1; } },
  { id: 'pierce',  name: 'Piercing Flame', desc: 'Bullets pierce +1 enemy', base: 90, max: 3, apply: (s) => { s.keeper.pierce += 1; } },
  { id: 'boots',   name: 'Swift Boots',    desc: '+10% move speed', base: 35, max: 4, apply: (s) => { s.keeper.speed *= 1.10; } },
  { id: 'dash',    name: 'Dash Charm',     desc: 'Dash recharges 25% faster', base: 50, max: 3, apply: (s) => { s.keeper.dashCooldown *= 0.75; } },
  { id: 'mend',    name: 'Beacon Mend',    desc: 'Repair the beacon +30 HP', base: 30, max: 99, apply: (s) => { s.beaconHp = Math.min(BEACON.maxHp, s.beaconHp + 30); } },
  { id: 'heart',   name: 'Heart Ember',    desc: '+1 max life, heal 1', base: 110, max: 3, apply: (s) => { s.maxLives += 1; s.lives = Math.min(s.maxLives, s.lives + 1); } },
  { id: 'magnet',  name: 'Gold Magnet',    desc: 'Gold flies to you from farther', base: 30, max: 3, apply: (s) => { s.keeper.pickupRadius += 45; } },
  { id: 'combo',   name: 'Combo Ember',    desc: 'Combo lasts twice as long', base: 55, max: 2, apply: (s) => { s.comboWindow *= 2; } },
  { id: 'blast',   name: 'Blast Barrels',  desc: 'Bloaters explode bigger', base: 45, max: 3, apply: (s) => { s.blastBonus += 45; } },
  { id: 'wind',    name: 'Second Wind',    desc: 'Revive once at 1 life', base: 150, max: 1, apply: (s) => { s.secondWind = true; } },
];

// --- relics: 5 slots, earned after boss waves ------------------------------------
export const RELICS = [
  { id: 'emberheart', name: 'Ember Heart',  desc: 'Every 10 kills mend the beacon +2 HP.' },
  { id: 'gloomward',  name: 'Gloom Ward',   desc: 'Snuffers dim the arena half as much.' },
  { id: 'banebane',   name: "Wailer's Bane", desc: '+50% damage to Wailers and bosses.' },
  { id: 'shellcrack', name: 'Shellcracker', desc: 'Shellbacks take full damage from the front.' },
  { id: 'phoenix',    name: 'Phoenix Feather', desc: 'Once per run, rise again with full lives.' },
];

// --- difficulties ------------------------------------------------------------
export const DIFFICULTIES = [
  { id: 'kindled', name: 'KINDLED', desc: 'A gentle first night', enemyHp: 0.8, enemySpeed: 0.9, beaconHp: 120 },
  { id: 'burning', name: 'BURNING', desc: 'The intended night', enemyHp: 1.0, enemySpeed: 1.0, beaconHp: 100 },
  { id: 'inferno', name: 'INFERNO', desc: 'For keepers who fear nothing', enemyHp: 1.35, enemySpeed: 1.12, beaconHp: 80 },
];

export const GRAZE_BONUS = 0.5; // +50% score for a kill at close range
export const WAVE_CLEAR_BONUS = 100;
export const BOSS_BONUS = 500;
export const MAX_ALIVE = 26;
