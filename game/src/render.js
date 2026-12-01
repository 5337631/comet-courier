// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x480 playfield is scaled to fit the window and centred. All art is code:
// neon gradients, seeded starfield, geometric ships and pickups — no images.
import { FIELD, FONT, LIVES, PALETTE } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 800, top: 118, line: 32, bottom: 66 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const waveLabel = cachedLabel('WAVE ');
  const deliveredLabel = cachedLabel('PARCELS ');
  const finalLabel = cachedLabel('FINAL SCORE  ');
  const bestOverLabel = cachedLabel('BEST  ');

  // Seeded background: the same stars and nebulae every load.
  const bgRandom = createRandom(99);
  const stars = [];
  for (let i = 0; i < 140; i += 1) {
    stars.push({
      x: bgRandom() * FIELD.width,
      y: FIELD.top + bgRandom() * (FIELD.height - FIELD.top),
      r: 0.6 + bgRandom() * 1.6,
      tw: bgRandom() * Math.PI * 2,
      sp: 0.5 + bgRandom() * 1.5,
    });
  }
  const nebulae = [
    { x: 240, y: 180, r: 260, color: PALETTE.nebulaA },
    { x: 980, y: 380, r: 300, color: PALETTE.nebulaB },
    { x: 700, y: 120, r: 200, color: PALETTE.nebulaC },
  ];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const px = (clientX - rect.left) * ratio;
    const py = (clientY - rect.top) * ratio;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.fillText(value, x, y);
  }

  function heart(x, y, size, color) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x, y + size * 0.35);
    context.bezierCurveTo(x - size, y - size * 0.45, x - size * 0.35, y - size, x, y - size * 0.35);
    context.bezierCurveTo(x + size * 0.35, y - size, x + size, y - size * 0.45, x, y + size * 0.35);
    context.closePath();
    context.fill();
  }

  function drawBackground(state) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const n of nebulae) {
      const g = context.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(7,10,24,0)');
      context.fillStyle = g;
      context.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    // Faint delivery lanes scrolling slowly left, for speed.
    context.strokeStyle = PALETTE.lane;
    context.lineWidth = 1;
    const offset = (state.elapsed * 24) % 80;
    for (let y = FIELD.top + 52; y < FIELD.height; y += 80) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
      context.stroke();
    }
    for (let x = -offset; x < FIELD.width; x += 80) {
      context.beginPath();
      context.moveTo(x, FIELD.top);
      context.lineTo(x, FIELD.height);
      context.stroke();
    }
    for (const s of stars) {
      const a = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(state.elapsed * s.sp + s.tw));
      context.globalAlpha = a;
      context.fillStyle = '#cdd8ff';
      context.beginPath();
      context.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawParcel(p) {
    const blink = p.life < 3 ? (Math.floor(p.life * 4) % 2 === 0 ? 0.35 : 1) : 1;
    context.globalAlpha = blink;
    const bob = Math.sin(p.phase) * 2;
    const x = p.x;
    const y = p.y + bob;
    const glow = context.createRadialGradient(x, y, 2, x, y, 30);
    glow.addColorStop(0, 'rgba(255,209,102,0.55)');
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    context.fillStyle = glow;
    context.fillRect(x - 30, y - 30, 60, 60);
    // Hexagonal crate with a ribbon cross.
    context.fillStyle = PALETTE.parcel;
    context.strokeStyle = PALETTE.parcelGlow;
    context.lineWidth = 2;
    context.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = x + Math.cos(a) * 13;
      const py = y + Math.sin(a) * 13;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.stroke();
    context.strokeStyle = '#7a4d00';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(x - 13, y);
    context.lineTo(x + 13, y);
    context.moveTo(x, y - 13);
    context.lineTo(x, y + 13);
    context.stroke();
    context.globalAlpha = 1;
  }

  function drawMine(m) {
    const pulse = 1 + 0.12 * Math.sin(m.phase * 2);
    const x = m.x;
    const y = m.y;
    const glow = context.createRadialGradient(x, y, 2, x, y, 34);
    glow.addColorStop(0, 'rgba(255,89,100,0.5)');
    glow.addColorStop(1, 'rgba(255,89,100,0)');
    context.fillStyle = glow;
    context.fillRect(x - 34, y - 34, 68, 68);
    context.fillStyle = PALETTE.mine;
    context.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (Math.PI / 4) * i + m.phase * 0.2;
      const ox = Math.cos(a) * 19 * pulse;
      const oy = Math.sin(a) * 19 * pulse;
      const ix = Math.cos(a + Math.PI / 8) * 11;
      const iy = Math.sin(a + Math.PI / 8) * 11;
      context.lineTo(x + ox, y + oy);
      context.lineTo(x + ix, y + iy);
    }
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.mineCore;
    context.beginPath();
    context.arc(x, y, 6 * pulse, 0, Math.PI * 2);
    context.fill();
  }

  function drawDrone(d, state) {
    const a = Math.atan2(state.ship.y - d.y, state.ship.x - d.x);
    context.save();
    context.translate(d.x, d.y);
    context.rotate(a);
    const glow = context.createRadialGradient(0, 0, 2, 0, 0, 32);
    glow.addColorStop(0, 'rgba(199,125,255,0.5)');
    glow.addColorStop(1, 'rgba(199,125,255,0)');
    context.fillStyle = glow;
    context.fillRect(-32, -32, 64, 64);
    context.fillStyle = PALETTE.drone;
    context.beginPath();
    context.moveTo(18, 0);
    context.lineTo(-12, -13);
    context.lineTo(-6, 0);
    context.lineTo(-12, 13);
    context.closePath();
    context.fill();
    context.fillStyle = '#2a0a44';
    context.beginPath();
    context.arc(4, 0, 5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ff5d8f';
    context.beginPath();
    context.arc(5, 0, 2.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawShieldPickup(s) {
    const x = s.x;
    const y = s.y + Math.sin(s.phase) * 2;
    context.strokeStyle = PALETTE.shield;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x, y, 13, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.shield;
    context.fillRect(x - 2, y - 7, 4, 14);
    context.fillRect(x - 7, y - 2, 14, 4);
  }

  function drawShip(state) {
    const ship = state.ship;
    const blink = ship.invulnerable > 0 && ship.dashTime <= 0 && Math.floor(ship.invulnerable * 10) % 2 === 0;
    if (blink) return;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    // Engine flame, flickering with speed.
    const speed = Math.hypot(ship.vx, ship.vy);
    const flame = 10 + Math.min(14, speed / 28) + Math.sin(state.elapsed * 40) * 3;
    const fg = context.createLinearGradient(-14, 0, -14 - flame, 0);
    fg.addColorStop(0, 'rgba(255,209,102,0.95)');
    fg.addColorStop(1, 'rgba(255,89,100,0)');
    context.fillStyle = fg;
    context.beginPath();
    context.moveTo(-13, -5);
    context.lineTo(-14 - flame, 0);
    context.lineTo(-13, 5);
    context.closePath();
    context.fill();
    // Dart hull.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(20, 0);
    context.lineTo(-12, -11);
    context.lineTo(-6, 0);
    context.lineTo(-12, 11);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipCore;
    context.beginPath();
    context.arc(4, 0, 4.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    if (ship.shield) {
      context.strokeStyle = 'rgba(125,255,176,0.9)';
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(ship.x, ship.y, 26 + Math.sin(state.elapsed * 5) * 2, 0, Math.PI * 2);
      context.stroke();
    }
    if (ship.dashTime > 0) {
      context.strokeStyle = 'rgba(127,231,255,0.7)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(ship.x, ship.y, 30, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawHud(state, best) {
    // Top bar.
    context.fillStyle = 'rgba(7,10,24,0.82)';
    context.fillRect(0, 0, FIELD.width, FIELD.top);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, FIELD.top - 2, FIELD.width, 2);
    context.textBaseline = 'alphabetic';
    // Lives, top left: hearts + shield pip.
    text('LIVES', 24, 36, 15, PALETTE.muted, 'left', '700 ');
    for (let i = 0; i < LIVES; i += 1) {
      heart(92 + i * 30, 30, 11, i < state.lives ? '#ff5d7a' : '#2a3040');
    }
    if (state.ship.shield) {
      context.strokeStyle = PALETTE.shield;
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(196, 30, 9, 0, Math.PI * 2);
      context.stroke();
      text('+', 196, 35, 15, PALETTE.shield, 'center', '700 ');
    }
    // Score, top centre.
    text(scoreLabel(state.score), FIELD.width / 2, 38, 30, PALETTE.text, 'center', '800 ');
    if (best > 0) text(bestLabel(best), FIELD.width / 2, 52, 12, PALETTE.muted, 'center');
    // Wave + parcels, top right. Combo badge under the wave.
    text(waveLabel(state.wave), FIELD.width - 24, 34, 22, PALETTE.text, 'right', '800 ');
    text(deliveredLabel(state.delivered), FIELD.width - 150, 34, 15, PALETTE.muted, 'right');
    if (state.multiplier > 1) {
      const label = `COMBO x${state.multiplier}`;
      context.font = `700 15px ${FONT}`;
      const w = context.measureText(label).width + 18;
      const x = FIELD.width - 24 - w;
      const y = 40;
      context.fillStyle = '#3a2a00';
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 1.5;
      context.beginPath();
      context.roundRect(x, y, w, 22, 11);
      context.fill();
      context.stroke();
      text(label, x + w / 2, y + 16, 15, PALETTE.gold, 'center', '700 ');
    }
    // Dash meter, bottom left of the play area.
    const dw = 120;
    const dx = 24;
    const dy = FIELD.height - 18;
    const frac = state.ship.dashCooldown > 0 ? 1 - state.ship.dashCooldown / 1.2 : 1;
    context.fillStyle = '#1a2342';
    context.fillRect(dx, dy, dw, 7);
    context.fillStyle = frac >= 1 ? PALETTE.ship : '#3a6a8a';
    context.fillRect(dx, dy, dw * frac, 7);
    text(frac >= 1 ? 'DASH READY  [SPACE]' : 'DASH…', dx + dw + 10, dy + 7, 12, PALETTE.muted, 'left');
    text('WASD / arrows move · hold mouse to steer · SPACE dash · P pause · M mute', FIELD.width - 24, dy + 7, 12, PALETTE.muted, 'right');
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    for (const f of state.floaters) {
      if (!f.active) continue;
      context.globalAlpha = Math.max(0, Math.min(1, f.life));
      text(f.text, f.x, f.y, 17, f.color, 'center', '800 ');
    }
    context.globalAlpha = 1;
  }

  function drawField(state) {
    drawBackground(state);
    for (const s of state.shields) if (s.active) drawShieldPickup(s);
    for (const p of state.parcels) if (p.active) drawParcel(p);
    for (const m of state.mines) if (m.active) drawMine(m);
    for (const d of state.drones) if (d.active) drawDrone(d, state);
    drawShip(state);
    drawParticles(state);
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(7,10,24,0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = accent ?? PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 66, 44, PALETTE.text, 'center', '800 ');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 32, 22, PALETTE.gold, 'center', '700 ');
  }

  const TITLE_LINES = [
    'Deliver glowing parcels across the neon lanes.',
    'Dodge the mines. Out-turn the sweeper drones.',
    'Chain pickups for a combo multiplier — every 10 parcels is a new wave.',
    'WASD / arrows or hold the mouse to steer · SPACE dash · P pause · M mute',
    '',
  ];
  const PAUSED_LINES = ['The lanes will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: field, HUD, then a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = best > 0 ? bestLabel(best) : 'A 3-life arcade run — how many parcels can you deliver?';
      drawPanel('COMET COURIER', TITLE_LINES, 'Press Space or click to start', PALETTE.ship);
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) drawPanel('PAUSED', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = `${bestOverLabel(best)}   ·   ${deliveredLabel(state.delivered)}   ·   ${waveLabel(state.wave)}`;
      OVER_LINES[2] = state.score >= best && state.score > 0 ? 'NEW BEST!' : 'The lanes miss you already.';
      drawPanel('GAME OVER', OVER_LINES, 'Press Space or click to fly again', PALETTE.danger);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
