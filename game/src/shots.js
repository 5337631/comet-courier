// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by an autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame.
//
//   start — title screen over a cruising ship and a live field
//   play  — mid-run: parcels collected, combo building, mines closing in
//   wave  — a later wave: drones hunting, combo multiplier up
//   end   — game over: a reckless pilot that chases parcels and ignores
//           every mine, so the run ends the way a hurried player's does
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 24;
const WAVE_SECONDS = 32;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/** Nearest active parcel, or null. */
function nearestParcel(state) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.parcels) {
    if (!p.active) continue;
    const d = (p.x - state.ship.x) ** 2 + (p.y - state.ship.y) ** 2;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/**
 * Steering vector: toward the nearest parcel, pushed away from any mine or
 * drone inside 120px. With `careful` false the repulsion is skipped — the
 * pilot flies straight at parcels and straight into trouble.
 */
function autopilot(state, careful) {
  const ship = state.ship;
  const target = nearestParcel(state);
  let x = 0;
  let y = 0;
  if (target !== null) {
    const dx = target.x - ship.x;
    const dy = target.y - ship.y;
    const len = Math.hypot(dx, dy) || 1;
    x = dx / len;
    y = dy / len;
  }
  if (careful) {
    const repel = (hx, hy, radius) => {
      const dx = ship.x - hx;
      const dy = ship.y - hy;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < radius) {
        const w = (radius - d) / radius * 2.2;
        x += (dx / d) * w;
        y += (dy / d) * w;
      }
    };
    for (const m of state.mines) if (m.active) repel(m.x, m.y, 150);
    for (const d of state.drones) if (d.active) repel(d.x, d.y, 160);
  }
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len };
}

function hazardNear(state, radius) {
  for (const m of state.mines) {
    if (!m.active) continue;
    if (Math.hypot(m.x - state.ship.x, m.y - state.ship.y) < radius) return true;
  }
  for (const d of state.drones) {
    if (!d.active) continue;
    if (Math.hypot(d.x - state.ship.x, d.y - state.ship.y) < radius) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, null, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const careful = name !== 'end';
  const limit = name === 'wave' ? WAVE_SECONDS : name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  let over = false;
  for (let i = 0; i < limit / STEP; i += 1) {
    if (careful && state.ship.dashCooldown === 0 && hazardNear(state, 75)) world.dash();
    const events = world.step(STEP, autopilot(state, careful), null, false);
    if (events & EVENT_OVER) { over = true; break; }
  }
  if (name === 'end' && !over) {
    // A reckless pilot should not survive: keep flying at parcels until a
    // mine or drone catches it (still the real rules, no staged state).
    for (let i = 0; i < END_LIMIT_SECONDS / STEP && !over; i += 1) {
      const events = world.step(STEP, autopilot(state, false), null, false);
      if (events & EVENT_OVER) over = true;
    }
  }
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: over ? state.score : 0 };
}
