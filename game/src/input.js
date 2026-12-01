// input.js — keyboard + mouse for EMBERKEEP.
//
// WASD / arrows move, the mouse aims, click (or hold) / Space fires, Shift
// dashes, P pauses, M mutes, R restarts instantly. The game reads this
// module only through the small surface below, so the loop never touches
// raw DOM events. Mouse coordinates are converted into the game's logical
// 960x600 space using the canvas's current scale.
import { VIEW_W, VIEW_H } from './config.js';

const keys = new Set();
const pressed = new Set(); // edge-triggered: cleared once per frame
let mouseX = VIEW_W / 2;
let mouseY = VIEW_H / 2 - 120;
let mouseDown = false;
let canvas = null;
let scale = 1;
let offsetX = 0;
let offsetY = 0;

export function attachInput(canvasEl) {
  canvas = canvasEl;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    keys.clear();
    mouseDown = false;
  });
  canvasEl.addEventListener('mousemove', (e) => updateMouse(e));
  canvasEl.addEventListener('mousedown', (e) => {
    updateMouse(e);
    mouseDown = true;
    if (e.button === 0) pressed.add('Mouse0');
  });
  window.addEventListener('mouseup', () => { mouseDown = false; });
  canvasEl.addEventListener('contextmenu', (e) => e.preventDefault());
}

function updateMouse(e) {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  mouseX = (e.clientX - rect.left - offsetX) / scale;
  mouseY = (e.clientY - rect.top - offsetY) / scale;
}

// Called by the resize logic in main.js so mouse math matches the render.
export function setViewport(s, ox, oy) {
  scale = s;
  offsetX = ox;
  offsetY = oy;
}

export function isDown(code) {
  return keys.has(code);
}

// True only on the frame the key went down (or the mouse was clicked).
export function justPressed(code) {
  return pressed.has(code);
}

// Movement vector from WASD / arrows, normalised.
export function moveVector() {
  let x = 0;
  let y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = 1 / Math.hypot(x, y);
    x *= inv;
    y *= inv;
  }
  return { x, y };
}

export function firing() {
  return mouseDown || keys.has('Space');
}

export function aim() {
  return { x: mouseX, y: mouseY };
}

// Called at the end of every frame so justPressed() is edge-triggered.
export function endFrame() {
  pressed.clear();
}
