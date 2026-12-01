// render.js — everything EMBERKEEP draws.
//
// Bright warm amber on deep teal, always: a tiled courtyard, the glowing
// beacon at its heart, braziers in the corners, distinct glowing enemy
// shapes (a whelp is never mistaken for a bat), floating damage numbers
// and a light radius that visibly shrinks when snuffers feed. Title,
// shop, relic, pause, game-over and victory screens live here too, so the
// screenshots and the live game share one renderer.
import { COLORS, VIEW_W, VIEW_H, BEACON, ROSTER, ENEMIES } from './config.js';
import { lightRadius } from './world.js';
import { drawHUD, roundRect } from './hud.js';
import { shopRows } from './shop.js';

export function render(ctx, state) {
  ctx.save();
  // Screen shake: a small random offset that decays every frame.
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawArena(ctx, state);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
  } else if (state.screen === 'shop') {
    drawEntities(ctx, state);
    drawHUD(ctx, state);
    drawShop(ctx, state);
  } else if (state.screen === 'relic') {
    drawEntities(ctx, state);
    drawHUD(ctx, state);
    drawRelicChoice(ctx, state);
  } else {
    drawEntities(ctx, state);
    drawHUD(ctx, state);
    if (state.screen === 'paused') drawPaused(ctx, state);
    if (state.screen === 'gameover') drawGameOver(ctx, state);
    if (state.screen === 'victory') drawVictory(ctx, state);
  }
  ctx.restore();
}

function drawArena(ctx, state) {
  // Bright teal gradient + checker floor tiles.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, COLORS.bgTop);
  g.addColorStop(1, COLORS.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const tile = 48;
  for (let y = 0; y < VIEW_H / tile; y++) {
    for (let x = 0; x < VIEW_W / tile; x++) {
      if ((x + y) % 2 === 0) {
        // A whisper of a tile, not a checkerboard: the floor stays bright.
        ctx.fillStyle = 'rgba(255, 246, 221, 0.045)';
        ctx.fillRect(x * tile, y * tile, tile, tile);
      }
    }
  }
  ctx.strokeStyle = COLORS.floorLine;
  ctx.lineWidth = 1;
  for (let x = 0; x <= VIEW_W; x += tile) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VIEW_H); ctx.stroke();
  }
  for (let y = 0; y <= VIEW_H; y += tile) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIEW_W, y); ctx.stroke();
  }

  // Fence ring: warm wooden posts and rails around the walls.
  ctx.strokeStyle = '#c98f3d';
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, VIEW_W - 28, VIEW_H - 28);
  ctx.fillStyle = '#e8b45a';
  const gap = state.world.fenceGap;
  for (let x = 14; x <= VIEW_W - 14; x += gap) {
    ctx.beginPath(); ctx.arc(x, 14, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, VIEW_H - 14, 5, 0, Math.PI * 2); ctx.fill();
  }
  for (let y = 14; y <= VIEW_H - 14; y += gap) {
    ctx.beginPath(); ctx.arc(14, y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(VIEW_W - 14, y, 5, 0, Math.PI * 2); ctx.fill();
  }

  // Barrels: wooden cover circles with a bright rim and staves.
  for (const b of state.world.barrels) {
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c98f3d';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8b45a';
    ctx.beginPath(); ctx.arc(b.x, b.y - 4, b.r - 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5e3c17';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(b.x - b.r + 4, b.y); ctx.lineTo(b.x + b.r - 4, b.y); ctx.stroke();
  }

  // Corner braziers with flickering flames.
  const t = state.world.time;
  for (const bz of state.world.braziers) {
    ctx.fillStyle = '#5e3c17';
    ctx.fillRect(bz.x - 12, bz.y - 4, 24, 16);
    const flick = Math.sin(t * 7 + bz.phase) * 3;
    const fg = ctx.createRadialGradient(bz.x, bz.y - 8, 2, bz.x, bz.y - 8, 26 + flick);
    fg.addColorStop(0, COLORS.emberCore);
    fg.addColorStop(0.45, COLORS.amber);
    fg.addColorStop(1, 'rgba(255, 122, 26, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(bz.x, bz.y - 8, 26 + flick, 0, Math.PI * 2); ctx.fill();
  }

  // The beacon: the last ember, a bright glowing heart at the centre.
  const pulse = 1 + Math.sin(t * 3) * 0.06;
  const bg = ctx.createRadialGradient(BEACON.x, BEACON.y, 4, BEACON.x, BEACON.y, BEACON.radius * 3.2 * pulse);
  bg.addColorStop(0, 'rgba(255, 243, 196, 0.95)');
  bg.addColorStop(0.35, 'rgba(255, 179, 71, 0.55)');
  bg.addColorStop(1, 'rgba(255, 122, 26, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(BEACON.x, BEACON.y, BEACON.radius * 3.2 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a4a12';
  ctx.beginPath(); ctx.arc(BEACON.x, BEACON.y, BEACON.radius + 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.emberCore;
  ctx.beginPath(); ctx.arc(BEACON.x, BEACON.y, BEACON.radius * 0.62 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.amber;
  ctx.beginPath(); ctx.arc(BEACON.x, BEACON.y, BEACON.radius * 0.85, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.emberCore;
  ctx.beginPath(); ctx.arc(BEACON.x, BEACON.y, BEACON.radius * 0.55 * pulse, 0, Math.PI * 2); ctx.fill();

  // The light radius: darkness creeps in from the edges as snuffers feed.
  const lr = lightRadius(state.world);
  const dark = ctx.createRadialGradient(BEACON.x, BEACON.y, lr * 0.55, BEACON.x, BEACON.y, Math.max(lr, 320));
  dark.addColorStop(0, 'rgba(4, 30, 28, 0)');
  dark.addColorStop(1, 'rgba(4, 30, 28, 0.32)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawEntities(ctx, state) {
  // Gold pickups (small spinning coins) — drawn under everything else.
  for (const p of state.pickups) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin);
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath(); ctx.ellipse(0, 0, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  for (const e of state.enemies) {
    if (e.dead) continue;
    drawEnemy(ctx, e);
  }
  if (state.boss && !state.boss.dead) drawBoss(ctx, state.boss);

  // Bullets: friendly ember bolts (gold) and boss shots (red orbs).
  for (const b of state.bullets) {
    if (b.friendly) {
      ctx.fillStyle = COLORS.emberCore;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COLORS.ember;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    } else {
      const g = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, b.r + 4);
      g.addColorStop(0, '#ffd166');
      g.addColorStop(0.5, '#ff4d4d');
      g.addColorStop(1, 'rgba(255, 77, 77, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawKeeper(ctx, state);

  // Particles and floating numbers on top.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.fillStyle = f.color;
    ctx.font = 'bold ' + (f.size || 14) + 'px system-ui, sans-serif';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function glowCircle(ctx, x, y, r, color, core) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, r * 1.8);
  g.addColorStop(0, core);
  g.addColorStop(0.4, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 1.8, 0, Math.PI * 2); ctx.fill();
}

function drawEnemy(ctx, e) {
  const def = e.def;
  glowCircle(ctx, e.x, e.y, e.r, def.color, def.core);
  ctx.save();
  ctx.translate(e.x, e.y);
  // Hit flash: white for a frame after damage.
  const body = e.flash > 0.5 ? '#ffffff' : def.color;
  ctx.fillStyle = body;
  ctx.strokeStyle = 'rgba(20, 20, 20, 0.55)';
  ctx.lineWidth = 2;
  switch (e.type) {
    case 'whelp': {
      // A lunging ember pup: triangle head + ears.
      ctx.rotate(e.angle);
      ctx.beginPath();
      ctx.moveTo(e.r + 6, 0);
      ctx.lineTo(-e.r, -e.r * 0.8);
      ctx.lineTo(-e.r * 0.5, 0);
      ctx.lineTo(-e.r, e.r * 0.8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    }
    case 'moth':
    case 'mote': {
      // Flapping wings: two ellipses.
      const flap = Math.sin(e.batPhase * 3) * 0.35;
      ctx.rotate(flap);
      ctx.beginPath(); ctx.ellipse(-e.r * 0.5, -e.r * 0.4, e.r * 0.9, e.r * 0.45, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-e.r * 0.5, e.r * 0.4, e.r * 0.9, e.r * 0.45, 0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(e.r * 0.3, 0, e.r * 0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    }
    case 'bat': {
      ctx.rotate(e.angle);
      ctx.beginPath();
      ctx.moveTo(e.r, 0);
      ctx.lineTo(-e.r * 0.4, -e.r);
      ctx.lineTo(-e.r, -e.r * 0.3);
      ctx.lineTo(-e.r, e.r * 0.3);
      ctx.lineTo(-e.r * 0.4, e.r);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    }
    case 'snuffer': {
      // A dark hood with a pale, light-eating mouth.
      ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1d2b29';
      ctx.beginPath(); ctx.arc(0, 2, e.r * 0.55, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'bloater': {
      // A swollen sack, pulsing.
      const pulse = 1 + Math.sin(e.batPhase * 2) * 0.08;
      ctx.scale(pulse, pulse);
      ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(-e.r * 0.3, -e.r * 0.3, e.r * 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'wailer': {
      // A screaming face: open mouth.
      ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1d2b29';
      ctx.beginPath(); ctx.ellipse(0, e.r * 0.3, e.r * 0.3, e.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-e.r * 0.35, -e.r * 0.35, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(e.r * 0.35, -e.r * 0.35, 2.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'shellback': {
      // Armoured dome with a shell seam; the rear is the weak spot.
      ctx.rotate(e.facing);
      ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(20,20,20,0.7)';
      ctx.beginPath(); ctx.arc(0, 0, e.r * 0.6, -1.2, 1.2); ctx.stroke();
      ctx.fillStyle = '#fff8d0';
      ctx.beginPath(); ctx.arc(-e.r * 0.75, 0, e.r * 0.28, 0, Math.PI * 2); ctx.fill();
      break;
    }
    default: {
      ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
  // Eyes, always facing the keeper: the eye follows the threat.
  const ex = e.x + Math.cos(e.angle) * e.r * 0.3;
  const ey = e.y + Math.sin(e.angle) * e.r * 0.3;
  ctx.fillStyle = '#1d2b29';
  ctx.beginPath(); ctx.arc(ex - 4, ey - 3, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ex + 4, ey - 3, 2.2, 0, Math.PI * 2); ctx.fill();
  // HP bar for hurt tougher enemies.
  if (e.hp < e.maxHp && e.maxHp > 30) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(e.x - 16, e.y - e.r - 12, 32, 5);
    ctx.fillStyle = '#ff5d73';
    ctx.fillRect(e.x - 16, e.y - e.r - 12, 32 * Math.max(0, e.hp / e.maxHp), 5);
  }
}

function drawBoss(ctx, b) {
  glowCircle(ctx, b.x, b.y, b.r, b.def.color, b.def.core);
  ctx.save();
  ctx.translate(b.x, b.y);
  const body = b.flash > 0.5 ? '#ffffff' : b.def.color;
  ctx.fillStyle = body;
  ctx.strokeStyle = 'rgba(20, 20, 20, 0.6)';
  ctx.lineWidth = 3;
  if (b.kind === 'queen') {
    // A crowned hood: big circle + crown spikes.
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.5;
      ctx.lineTo(Math.cos(a) * b.r * 1.25, Math.sin(a) * b.r * 1.25);
      const a2 = a + 0.25;
      ctx.lineTo(Math.cos(a2) * b.r * 0.8, Math.sin(a2) * b.r * 0.8);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (b.kind === 'herald') {
    // A storm bat: wide wings.
    ctx.beginPath(); ctx.ellipse(-b.r * 0.9, 0, b.r * 0.9, b.r * 0.5, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(b.r * 0.9, 0, b.r * 0.9, b.r * 0.5, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    // THE CINDER MAW: a huge burning mouth with teeth.
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1d2b29';
    ctx.beginPath(); ctx.ellipse(0, b.r * 0.15, b.r * 0.62, b.r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6dd';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * b.r * 0.22 - 5, b.r * 0.15 - b.r * 0.38);
      ctx.lineTo(i * b.r * 0.22 + 5, b.r * 0.15 - b.r * 0.38);
      ctx.lineTo(i * b.r * 0.22, b.r * 0.15 - b.r * 0.12);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  // Boss eyes, glowing.
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath(); ctx.arc(b.x - 12, b.y - 10, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 12, b.y - 10, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath(); ctx.arc(b.x - 12, b.y - 10, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 12, b.y - 10, 2, 0, Math.PI * 2); ctx.fill();
}

function drawKeeper(ctx, state) {
  const k = state.keeper;
  // Dash ghost: a fading trail while dashing.
  if (k.dashTimeLeft > 0) {
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath(); ctx.arc(k.x - k.dashX * 26, k.y - k.dashY * 26, k.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Invulnerability blink.
  if (k.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) return;
  glowCircle(ctx, k.x, k.y, k.r, COLORS.amber, COLORS.emberCore);
  ctx.save();
  ctx.translate(k.x, k.y);
  ctx.rotate(k.angle);
  // The lantern gun: a brass barrel pointing at the mouse.
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(0, -4, 26, 8);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(20, -5, 8, 10);
  // The keeper: a warm amber cloak circle with a hood.
  ctx.fillStyle = '#ffcf5e';
  ctx.beginPath(); ctx.arc(0, 0, k.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a4a12';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#7a4a12';
  ctx.beginPath(); ctx.arc(4, 0, k.r * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Aim reticle at the mouse.
  ctx.strokeStyle = 'rgba(255, 246, 221, 0.9)';
  ctx.lineWidth = 1.5;
  const a = { x: state.aimX, y: state.aimY };
  ctx.beginPath(); ctx.arc(a.x, a.y, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(a.x - 13, a.y); ctx.lineTo(a.x - 5, a.y);
  ctx.moveTo(a.x + 5, a.y); ctx.lineTo(a.x + 13, a.y);
  ctx.moveTo(a.x, a.y - 13); ctx.lineTo(a.x, a.y - 5);
  ctx.moveTo(a.x, a.y + 5); ctx.lineTo(a.x, a.y + 13);
  ctx.stroke();
}

function dimScreen(ctx) {
  ctx.fillStyle = 'rgba(6, 46, 43, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function title(ctx, text, y, size, color) {
  ctx.fillStyle = color;
  ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW_W / 2, y);
}

function drawTitle(ctx, state) {
  dimScreen(ctx);
  // Title block.
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERKEEP', VIEW_W / 2, 108);
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('defend the last ember', VIEW_W / 2, 138);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('You are the Keeper of the last ember-light. Ten waves of ember-eaters swarm', VIEW_W / 2, 166);
  ctx.fillText('the beacon. Survive them all, slay the Cinder Maw, and relight the dawn.', VIEW_W / 2, 186);

  // WIN / LOSE, spelled out on the title screen.
  ctx.fillStyle = COLORS.amber;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('WIN: slay the Cinder Maw on wave 10    ·    LOSE: the beacon falls, or 3 lives lost', VIEW_W / 2, 214);

  // Enemy roster: seven named types with one-line behaviours.
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THE EMBER-EATERS', 92, 246);
  ctx.font = '13px system-ui, sans-serif';
  let y = 266;
  for (const type of ROSTER) {
    const def = ENEMIES[type];
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.arc(104, y - 4, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLORS.cream;
    ctx.fillText(def.name + ' — ' + def.line, 120, y);
    y += 20;
  }
  // Bosses, named.
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('BOSSES', 560, 246);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Wave 4 — THE SNUFFER QUEEN', 560, 266);
  ctx.fillText('Wave 7 — THE GLOOM HERALD', 560, 286);
  ctx.fillText('Wave 10 — THE CINDER MAW', 560, 306);
  ctx.fillText('Shop between waves: 12 upgrades, 5 relics.', 560, 336);
  ctx.fillText('Graze kills pay +50%. Combo pays for every kill', 560, 356);
  ctx.fillText('without taking a hit. Near-misses pay too.', 560, 376);

  // Difficulty select: 1 / 2 / 3 or click.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('CHOOSE YOUR NIGHT — press 1, 2 or 3', VIEW_W / 2, 440);
  const names = ['1 · KINDLED — a gentle first night', '2 · BURNING — the intended night', '3 · INFERNO — for keepers who fear nothing'];
  ctx.font = 'bold 15px system-ui, sans-serif';
  names.forEach((n, i) => {
    const sel = state.difficultyIndex === i;
    ctx.fillStyle = sel ? COLORS.gold : COLORS.cream;
    ctx.fillText((sel ? '▶ ' : '   ') + n, VIEW_W / 2, 466 + i * 24);
  });
  ctx.fillStyle = 'rgba(255, 246, 221, 0.8)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · mouse aims · click or Space fires · Shift dashes · P pauses · M mutes · R restarts', VIEW_W / 2, 556);
}

function drawShop(ctx, state) {
  dimScreen(ctx);
  const rows = shopRows(state);
  const x0 = 150;
  const w = VIEW_W - 300;
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE EMBER SHOP', VIEW_W / 2, 96);
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('Wave ' + state.wave + ' cleared!  Spend your gold — press 1–9, 0, -, = or click.', VIEW_W / 2, 122);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('◆ GOLD: ' + state.gold, VIEW_W / 2, 148);

  const rowH = 30;
  const y0 = 168;
  rows.forEach((row, i) => {
    const y = y0 + i * rowH;
    const sel = state.shopSelection === i;
    if (sel) {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.22)';
      roundRect(ctx, x0 - 8, y - 19, w + 16, rowH - 4, 6);
      ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = row.maxed ? 'rgba(255,246,221,0.45)' : COLORS.cream;
    ctx.font = 'bold 14px system-ui, sans-serif';
    const key = i < 9 ? String(i + 1) : i === 9 ? '0' : i === 10 ? '-' : '=';
    ctx.fillText(key + ' · ' + row.name, x0, y);
    ctx.fillStyle = 'rgba(255,246,221,0.75)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(row.desc, x0 + 210, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = row.maxed ? COLORS.heal : row.afford ? COLORS.gold : COLORS.danger;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(row.maxed ? 'MAX ★'.padStart(8, ' ') + '  Lv ' + row.level + '/' + row.max : '◆ ' + row.price + '   Lv ' + row.level + '/' + row.max, x0 + w, y);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('ENTER or click NEXT WAVE when you are ready — the swarm will not wait long.', VIEW_W / 2, y0 + rows.length * rowH + 22);
  if (state.relics.length > 0) {
    ctx.fillStyle = 'rgba(255, 246, 221, 0.8)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Relics: ' + state.relics.map((id) => {
      const r = { emberheart: 'Ember Heart', gloomward: 'Gloom Ward', banebane: "Wailer's Bane", shellcrack: 'Shellcracker', phoenix: 'Phoenix Feather' }[id];
      return r || id;
    }).join(' · '), VIEW_W / 2, y0 + rows.length * rowH + 44);
  }
}

function drawRelicChoice(ctx, state) {
  dimScreen(ctx);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A RELIC KINDLES', VIEW_W / 2, 150);
  ctx.fillStyle = COLORS.cream;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('The boss is slain. Choose one relic — press 1 or 2, or click.', VIEW_W / 2, 182);
  const offered = state.relicOffer || [];
  offered.forEach((r, i) => {
    const x = VIEW_W / 2 - 210 + i * 300;
    const y = 230;
    ctx.fillStyle = 'rgba(255, 209, 102, 0.14)';
    ctx.strokeStyle = COLORS.hudEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, 260, 150, 12);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText((i + 1) + ' · ' + r.name, x + 130, y + 52);
    ctx.fillStyle = COLORS.cream;
    ctx.font = '14px system-ui, sans-serif';
    const words = r.desc.split(' ');
    let line = '';
    let ly = y + 88;
    for (const w of words) {
      if ((line + ' ' + w).trim().length > 26) { ctx.fillText(line.trim(), x + 130, ly); ly += 20; line = w; }
      else line += ' ' + w;
    }
    if (line.trim()) ctx.fillText(line.trim(), x + 130, ly);
  });
}

function drawPaused(ctx, state) {
  dimScreen(ctx);
  title(ctx, 'PAUSED', 260, 44, COLORS.gold);
  title(ctx, 'The ember waits. Press P to keep fighting.', 300, 16, COLORS.cream);
  title(ctx, 'Score ' + state.score + '  ·  Wave ' + state.wave + ' / 10', 330, 15, 'rgba(255,246,221,0.8)');
}

function drawGameOver(ctx, state) {
  dimScreen(ctx);
  title(ctx, 'THE LIGHT GOES OUT', 180, 40, COLORS.danger);
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SLAIN BY: ' + state.deathBy, VIEW_W / 2, 226);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(state.deathLine, VIEW_W / 2, 252);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE  ' + String(state.score).padStart(6, '0'), VIEW_W / 2, 306);
  ctx.fillStyle = COLORS.cream;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Wave reached: ' + state.wave + ' / 10    ·    Kills: ' + state.kills + '    ·    Best combo: ×' + state.bestCombo, VIEW_W / 2, 340);
  ctx.fillText('Gold earned: ◆ ' + state.goldEarned, VIEW_W / 2, 364);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press R to restart instantly — one more try, Keeper.', VIEW_W / 2, 420);
  ctx.fillStyle = 'rgba(255,246,221,0.8)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('WIN: slay the Cinder Maw   ·   LOSE: beacon falls or 3 lives lost', VIEW_W / 2, 452);
}

function drawVictory(ctx, state) {
  dimScreen(ctx);
  title(ctx, 'THE DAWN IS RELIT', 180, 44, COLORS.gold);
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('The Cinder Maw is slain. The ember burns bright again.', VIEW_W / 2, 226);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE  ' + String(state.score).padStart(6, '0'), VIEW_W / 2, 286);
  ctx.fillStyle = COLORS.cream;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Waves cleared: 10 / 10    ·    Kills: ' + state.kills + '    ·    Best combo: ×' + state.bestCombo, VIEW_W / 2, 320);
  ctx.fillText('Gold earned: ◆ ' + state.goldEarned, VIEW_W / 2, 344);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press R to play again — or keep going in ENDLESS mode (press E).', VIEW_W / 2, 400);
}
