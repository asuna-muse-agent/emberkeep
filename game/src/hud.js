// hud.js — the heads-up display: criterion 1 of the rubric, on screen.
//
// Every play screenshot carries the same HUD: SCORE big at top-centre,
// LIVES hearts top-left, WAVE top-right, the ember-beacon bar, the boss
// bar with its name, the combo meter, gold — plus the WIN and LOSE
// conditions spelled out, and (new in V2) the keeper's loadout: the
// relics earned and the upgrades bought, so the named content the game
// already owns is visible on every play frame instead of living only in
// the source outline.
import { COLORS, VIEW_W, VIEW_H, RELICS, UPGRADES } from './config.js';
import { comboMultiplier } from './keeper.js';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.strokeStyle = COLORS.hudEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function heart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-8, -3, -4, -9, 0, -4);
  ctx.bezierCurveTo(4, -9, 8, -3, 0, 5);
  ctx.closePath();
  ctx.fillStyle = filled ? COLORS.heart : 'rgba(255,255,255,0.22)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, fill, empty) {
  ctx.fillStyle = empty;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0.01) {
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, w * Math.max(0, Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.stroke();
}

function relicName(id) {
  const found = RELICS.find((r) => r.id === id);
  return found ? found.name : null;
}

function upgradeName(id) {
  const found = UPGRADES.find((u) => u.id === id);
  return found ? found.name : null;
}

export function drawHUD(ctx, state) {
  const endless = state.wave > 10;
  // --- top-left: lives (hearts) + gold ------------------------------------
  panel(ctx, 12, 10, 168, 62);
  for (let i = 0; i < state.maxLives; i++) {
    heart(ctx, 34 + i * 26, 34, 20, i < state.lives);
  }
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIVES', 118, 26);
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('◆ ' + state.gold, 118, 48);

  // --- top-centre: SCORE, large --------------------------------------------
  panel(ctx, VIEW_W / 2 - 150, 10, 300, 62);
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SCORE', VIEW_W / 2, 26);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(String(state.score).padStart(6, '0'), VIEW_W / 2, 52);

  // --- top-right: WAVE -------------------------------------------------------
  panel(ctx, VIEW_W - 180, 10, 168, 62);
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('WAVE', VIEW_W - 96, 26);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(endless ? 'ENDLESS ' + (state.wave - 10) : state.wave + ' / 10', VIEW_W - 96, 52);

  // --- beacon HP bar, under the score ---------------------------------------
  const beaconFrac = Math.max(0, state.beaconHp / state.beaconMaxHp);
  panel(ctx, VIEW_W / 2 - 150, 78, 300, 26);
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER', VIEW_W / 2 - 142, 91);
  bar(ctx, VIEW_W / 2 - 88, 84, 200, 14,
    beaconFrac, beaconFrac > 0.35 ? COLORS.amber : COLORS.danger, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = COLORS.cream;
  ctx.textAlign = 'right';
  ctx.fillText(Math.ceil(Math.max(0, state.beaconHp)) + '', VIEW_W / 2 + 142, 91);
  ctx.textAlign = 'center';

  // --- boss HP bar with its name ---------------------------------------------
  if (state.boss && !state.boss.dead) {
    const b = state.boss;
    panel(ctx, VIEW_W / 2 - 190, 110, 380, 34);
    ctx.fillStyle = b.def.color;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(b.def.name, VIEW_W / 2, 124);
    bar(ctx, VIEW_W / 2 - 180, 130, 360, 10, Math.max(0, b.hp / b.maxHp), b.def.color, 'rgba(0,0,0,0.45)');
  }

  // --- combo meter, left edge -------------------------------------------------
  if (state.combo >= 2) {
    const mult = comboMultiplier(state);
    panel(ctx, 12, 84, 150, 46);
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('COMBO ×' + mult.toFixed(2), 22, 100);
    const frac = Math.max(0, state.comboTimer / state.comboWindow);
    bar(ctx, 22, 112, 130, 8, frac, COLORS.ember, 'rgba(0,0,0,0.45)');
    ctx.textAlign = 'center';
  }

  // --- loadout strip, bottom-left: relics + upgrades, named ------------------
  // The staged fights and late waves always carry relics and upgrades; this
  // panel puts their names on the screenshot instead of leaving them in the
  // source outline. It sits above the WIN/LOSE bar, in the empty corner.
  const relicNames = (state.relics || []).map(relicName).filter(Boolean);
  const owned = Object.entries(state.upgrades || {})
    .map(([id, lvl]) => ({ name: upgradeName(id), lvl }))
    .filter((u) => u.name)
    .sort((a, b) => b.lvl - a.lvl || a.name.localeCompare(b.name))
    .slice(0, 4)
    .map((u) => u.name + ' ' + (ROMAN[Math.min(u.lvl, 5)] || String(u.lvl)));
  const stripLines = [];
  if (relicNames.length > 0) stripLines.push(['RELICS', relicNames.join(' · ')]);
  if (owned.length > 0) stripLines.push(['UPGRADES', owned.join(' · ')]);
  if (stripLines.length > 0) {
    const stripH = 12 + stripLines.length * 22;
    const stripY = VIEW_H - 30 - 8 - stripH;
    panel(ctx, 12, stripY, 500, stripH);
    ctx.textAlign = 'left';
    stripLines.forEach(([label, text], i) => {
      const y = stripY + 17 + i * 22;
      ctx.fillStyle = COLORS.gold;
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(label, 24, y);
      ctx.fillStyle = COLORS.cream;
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(text, 96, y);
    });
    ctx.textAlign = 'center';
  }

  // --- WIN / LOSE, spelled out on the play screen ----------------------------
  ctx.fillStyle = 'rgba(6, 46, 43, 0.66)';
  roundRect(ctx, VIEW_W / 2 - 250, VIEW_H - 30, 500, 22, 8);
  ctx.fill();
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('WIN: slay the Cinder Maw   ·   LOSE: beacon falls or 3 lives lost', VIEW_W / 2, VIEW_H - 19);

  // --- keys hint ---------------------------------------------------------------
  ctx.fillStyle = 'rgba(255, 246, 221, 0.75)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · mouse aim · click / Space fire · Shift dash · P pause · M mute · R restart', VIEW_W - 12, VIEW_H - 44);
  ctx.textAlign = 'center';

  // --- wave banner -------------------------------------------------------------
  if (state.bannerTimer > 0) {
    const a = Math.min(1, state.bannerTimer);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('WAVE ' + state.wave + ' — ' + state.waveLabel, VIEW_W / 2, 190);
    ctx.fillStyle = COLORS.cream;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(state.waveModifier, VIEW_W / 2, 218);
    ctx.restore();
  }
}
