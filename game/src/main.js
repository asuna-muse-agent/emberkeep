// main.js — EMBERKEEP's game loop and state machine.
//
// Screens: title → playing ⇄ paused → shop → relic → playing … →
// gameover / victory (→ endless). The loop owns wave flow, collisions,
// pickups, the combo clock and the death reasons; the modules own their
// own behaviour. With ?shot=<name>&seed=<n> in the URL the game renders
// one staged frame instead of looping, for the screenshots.
import { VIEW_W, VIEW_H, DIFFICULTIES, WAVE_CLEAR_BONUS, BOSS_BONUS } from './config.js';
import { makeRng, clockSeed } from './random.js';
import { makeWorld, updateWorld } from './world.js';
import { makeKeeper, updateKeeper, keeperHit, grazeTick } from './keeper.js';
import { spawnWave, spawnNext, updateEnemy, damageEnemy } from './enemies.js';
import { makeBoss, updateBoss, damageBoss } from './bosses.js';
import { openShop, buyUpgrade, shopRows } from './shop.js';
import { offerRelics, takeRelic } from './relics.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { attachInput, justPressed, aim, setViewport, endFrame } from './input.js';
import { unlockAudio, setMuted, isMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
attachInput(canvas);
let viewScale = 1;

// --- canvas sizing: the 960x600 view scales to fit, letterboxed ------------
function resize() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  viewScale = scale;
  canvas.width = Math.round(VIEW_W * scale);
  canvas.height = Math.round(VIEW_H * scale);
  canvas.style.width = canvas.width + 'px';
  canvas.style.height = canvas.height + 'px';
  const ox = (window.innerWidth - canvas.width) / 2;
  const oy = (window.innerHeight - canvas.height) / 2;
  canvas.style.position = 'fixed';
  canvas.style.left = ox + 'px';
  canvas.style.top = oy + 'px';
  setViewport(scale, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// --- fresh run ----------------------------------------------------------------
export function newGame(difficultyIndex = 1, seed = clockSeed()) {
  const difficulty = DIFFICULTIES[difficultyIndex];
  const state = {
    screen: 'title',
    rng: makeRng(seed),
    difficulty,
    difficultyIndex,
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
    wave: 0,
    waveLabel: '',
    waveModifier: '',
    beaconHp: difficulty.beaconHp,
    beaconMaxHp: difficulty.beaconHp,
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
    aimX: VIEW_W / 2,
    aimY: VIEW_H / 2 - 120,
    shopSelection: 0,
    deathBy: '',
    deathLine: '',
    endless: false,
  };
  return state;
}

let state = newGame(1);

// --- wave flow -----------------------------------------------------------------
function startWave(n) {
  state.wave = n;
  state.screen = 'playing';
  spawnWave(state, n);
  state.bannerTimer = 2.4;
  state.beaconUnderAttack = false;
  if (state.wavePendingBoss) {
    // The boss arrives once its escorts thin out; the banner warns the keeper.
    state.waveModifier = state.waveModifier + ' — the boss comes when the swarm thins.';
  }
  sfx.wave();
}

function waveCleared() {
  const bonus = WAVE_CLEAR_BONUS * state.wave + (state.bossDefeated ? BOSS_BONUS : 0);
  state.score += bonus;
  state.floaters.push({ x: VIEW_W / 2, y: 240, text: 'WAVE CLEAR! +' + bonus, life: 1.6, max: 1.6, color: '#ffd166', size: 22 });
  sfx.win();
  if (state.wave >= 10 && !state.endless) {
    state.screen = 'victory';
    return;
  }
  if (state.pendingRelic) {
    offerRelics(state);
    return;
  }
  openShop(state);
}

function nextWave() {
  if (state.wave >= 10 && !state.endless) {
    state.screen = 'victory';
    return;
  }
  startWave(state.wave + 1);
}

// --- collisions ------------------------------------------------------------------
function updateBullets(dt) {
  for (const b of state.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.friendly) {
      b.hit = b.hit || new Set();
      // Friendly bolts vs enemies.
      for (const e of state.enemies) {
        if (e.dead || b.hit.has(e.id)) continue;
        if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
          b.hit.add(e.id);
          const angle = Math.atan2(b.vy, b.vx);
          damageEnemy(state, e, b.damage, angle);
          if (b.pierceLeft > 0) b.pierceLeft -= 1;
          else { b.life = 0; break; }
        }
      }
      // Friendly bolts vs the boss.
      if (b.life > 0 && state.boss && !state.boss.dead) {
        const bo = state.boss;
        if (Math.hypot(bo.x - b.x, bo.y - b.y) < bo.r + b.r) {
          damageBoss(state, bo, b.damage);
          b.life = 0;
        }
      }
    } else {
      // Enemy shots vs the keeper, with graze detection on near misses.
      const k = state.keeper;
      const d = Math.hypot(k.x - b.x, k.y - b.y);
      if (d < k.r + b.r) {
        const death = keeperHit(state, state.boss ? state.boss.def.name : 'Ember Shot', 'Its ember found you.');
        b.life = 0;
        if (death) return death;
      } else if (!b.grazed && d < k.r + 30 && d > k.r + b.r) {
        b.grazed = true;
        grazeTick(state, b.x, b.y);
      }
    }
  }
  state.bullets = state.bullets.filter((b) => b.life > 0 && b.x > -30 && b.x < VIEW_W + 30 && b.y > -30 && b.y < VIEW_H + 30);
  return null;
}

function updatePickups(dt) {
  const k = state.keeper;
  // Coins fly to the keeper from a generous radius (the Gold Magnet
  // upgrade widens it further); the keeper only has to be near the fight.
  const pullRadius = k.pickupRadius + 180;
  for (const p of state.pickups) {
    p.spin += dt * 4;
    p.life -= dt;
    const dx = k.x - p.x;
    const dy = k.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < pullRadius && d > 1) {
      const pull = 460 * dt;
      p.x += (dx / d) * pull;
      p.y += (dy / d) * pull;
    }
    if (d < k.r + 12) {
      p.life = 0;
      state.gold += p.value;
      state.goldEarned += p.value;
      sfx.pickup();
    }
  }
  state.pickups = state.pickups.filter((p) => p.life > 0);
}

function updateFx(dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) {
    f.y -= 26 * dt;
    f.life -= dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
}

// --- per-frame update -------------------------------------------------------------
function update(dt) {
  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 26);
  state.bannerTimer = Math.max(0, state.bannerTimer - dt);
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  updateWorld(state.world, state, dt);
  updateFx(dt);

  if (state.screen !== 'playing') return;

  const a = aim();
  state.aimX = a.x;
  state.aimY = a.y;

  updateKeeper(state, dt);

  // Trickle the spawn queue into the arena.
  if (state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      state.spawnTimer = 0.55;
      spawnNext(state);
    }
  }

  // The boss arrives once the escorts thin out.
  if (state.wavePendingBoss && !state.bossSpawned && state.spawnQueue.length === 0) {
    const alive = state.enemies.filter((e) => !e.dead).length;
    if (alive <= 2) {
      state.bossSpawned = true;
      const kind = state.wavePendingBoss;
      state.wavePendingBoss = null; // no longer owed — the wave can clear when it dies
      state.boss = makeBoss(kind, state);
      state.floaters.push({ x: VIEW_W / 2, y: 250, text: state.boss.def.name + ' AWAKENS!', life: 1.6, max: 1.6, color: state.boss.def.color, size: 22 });
      sfx.boss();
      state.shake = Math.max(state.shake, 8);
    }
  }

  // Enemies act; a touch can end the run.
  for (const e of state.enemies) {
    if (e.dead) continue;
    const death = updateEnemy(state, e, dt);
    if (death) return endRun(death.by, death.line);
  }
  state.enemies = state.enemies.filter((e) => !e.dead);
  if (state.screen !== 'playing') return; // keeperHit may have ended the run

  if (state.boss && !state.boss.dead) {
    const death = updateBoss(state, state.boss, dt);
    if (death) return endRun(death.by, death.line);
    if (state.boss.dead) state.boss = null;
  }
  if (state.screen !== 'playing') return;

  const bulletDeath = updateBullets(dt);
  if (bulletDeath) return endRun(bulletDeath.by, bulletDeath.line);
  if (state.screen !== 'playing') return;
  updatePickups(dt);

  // The beacon falls: the light dies with it.
  if (state.beaconHp <= 0) {
    state.beaconHp = 0;
    return endRun('The Beacon', 'The last ember went out — the dark took the courtyard.');
  }

  // Wave clear: queue empty, no living enemies, no living boss, no boss owed.
  const alive = state.enemies.filter((e) => !e.dead).length;
  const bossAlive = state.boss && !state.boss.dead;
  if (state.spawnQueue.length === 0 && alive === 0 && !bossAlive && !state.wavePendingBoss) {
    waveCleared();
  }
}

function endRun(by, line) {
  if (state.screen === 'gameover') return; // keeperHit may have ended it already
  state.deathBy = by;
  state.deathLine = line;
  state.screen = 'gameover';
  sfx.lose();
}

// --- input per screen --------------------------------------------------------------
function handleTitleInput() {
  if (justPressed('Digit1')) state.difficultyIndex = 0;
  if (justPressed('Digit2')) state.difficultyIndex = 1;
  if (justPressed('Digit3')) state.difficultyIndex = 2;
  if (justPressed('Enter') || justPressed('Space') || justPressed('Mouse0')) {
    const a = aim();
    // Clicking a difficulty row picks it; clicking anywhere else starts.
    for (let i = 0; i < 3; i++) {
      if (Math.abs(a.y - (466 + i * 24)) < 12 && a.x > 240 && a.x < 720) state.difficultyIndex = i;
    }
    const diff = state.difficultyIndex;
    state = newGame(diff, clockSeed());
    startWave(1);
  }
}

function handleShopInput() {
  const rows = shopRows(state);
  const keyMap = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
  keyMap.forEach((code, i) => {
    if (justPressed(code) && rows[i]) buyUpgrade(state, rows[i].id);
  });
  if (justPressed('ArrowUp')) state.shopSelection = (state.shopSelection + rows.length - 1) % rows.length;
  if (justPressed('ArrowDown')) state.shopSelection = (state.shopSelection + 1) % rows.length;
  if (justPressed('Enter') && state.shopSelection >= 0) {
    // Enter on a selected row buys it; Enter with no selection advances.
    buyUpgrade(state, rows[state.shopSelection].id);
  }
  if (justPressed('KeyN')) nextWave();
  if (justPressed('Mouse0')) {
    const a = aim();
    // Click a shop row to buy it.
    const y0 = 168;
    const rowH = 30;
    const idx = Math.floor((a.y - (y0 - 19)) / rowH);
    if (idx >= 0 && idx < rows.length && a.x > 142 && a.x < 818) {
      buyUpgrade(state, rows[idx].id);
    }
    // Click the NEXT WAVE line to advance.
    if (a.y > 545 && a.y < 570 && a.x > 260 && a.x < 700) nextWave();
  }
  // Enter advances when the keeper presses it twice quickly is confusing;
  // N and the click are the advance. Enter buys the selected row only.
}

function handleRelicInput() {
  if (justPressed('Digit1') && state.relicOffer && state.relicOffer[0]) {
    if (takeRelic(state, state.relicOffer[0].id)) openShop(state);
  }
  if (justPressed('Digit2') && state.relicOffer && state.relicOffer[1]) {
    if (takeRelic(state, state.relicOffer[1].id)) openShop(state);
  }
  if (justPressed('Mouse0')) {
    const a = aim();
    if (a.y > 230 && a.y < 380) {
      if (a.x > VIEW_W / 2 - 210 && a.x < VIEW_W / 2 + 50 && state.relicOffer && state.relicOffer[0]) {
        if (takeRelic(state, state.relicOffer[0].id)) openShop(state);
      } else if (a.x > VIEW_W / 2 + 90 && a.x < VIEW_W / 2 + 350 && state.relicOffer && state.relicOffer[1]) {
        if (takeRelic(state, state.relicOffer[1].id)) openShop(state);
      }
    }
  }
}

function handleGlobalInput() {
  if (justPressed('KeyM')) setMuted(!isMuted());
  if (justPressed('KeyR') && state.screen !== 'title') {
    const diff = state.difficultyIndex;
    state = newGame(diff, clockSeed());
    startWave(1);
    return;
  }
  if (justPressed('KeyP')) {
    if (state.screen === 'playing') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'playing';
  }
  if (justPressed('KeyE') && state.screen === 'victory') {
    // Endless mode: the dawn holds, but the swarm never ends.
    state.endless = true;
    startWave(11);
  }
}

// --- the loop ------------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  unlockAudio();
  if (state.screen === 'title') handleTitleInput();
  else if (state.screen === 'shop') handleShopInput();
  else if (state.screen === 'relic') handleRelicInput();
  handleGlobalInput();
  update(dt);
  // Draw in the 960x600 logical view, scaled to the canvas's real pixels.
  ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
  render(ctx, state);
  endFrame();
  requestAnimationFrame(frame);
}

// --- boot: staged screenshot, or the live game -----------------------------------------
// Test hook: lets an automated playtest read the live state and jump to a
// wave. Harmless in the shipped game — it only exposes what the page
// already renders.
window.__emberkeep = {
  getState: () => state,
  startWave: (n) => startWave(n),
};

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || 7);
  const staged = stageShot(shot, seed);
  if (staged) {
    state = staged;
    state.time = 1.2;
    state.world.time = 1.2;
    // Fixed 1280x800 frame for the screenshot: the game fills the whole
    // image, with no letterbox from the browser window's chrome.
    viewScale = 1280 / VIEW_W;
    canvas.width = 1280;
    canvas.height = 800;
    canvas.style.width = '1280px';
    canvas.style.height = '800px';
    canvas.style.left = '0px';
    canvas.style.top = '0px';
    setViewport(viewScale, 0, 0);
    ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
    render(ctx, state);
    document.title = 'EMBERKEEP — shot:' + shot;
  }
} else {
  document.title = 'EMBERKEEP — defend the last ember';
  requestAnimationFrame(frame);
}
