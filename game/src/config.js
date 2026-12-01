// Comet Courier — tuning numbers and palette in one place.
// Logical playfield is exactly 1280x480, so a 1280x480 screenshot shows the
// whole game with no letterbox. The renderer scales it to any window.
export const FIELD = { width: 1280, height: 480, hudHeight: 58, top: 58 };

/** Fixed simulation step: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 16,
  accel: 2400,
  maxSpeed: 340,
  drag: 3.2,
  dashSpeed: 880,
  dashTime: 0.18,
  dashCooldown: 1.2,
  invulnerable: 1.4,
};

export const LIVES = 3;

/** One parcel delivered every ~0.9s keeps the field busy without flooding it. */
export const PARCEL = { radius: 13, points: 10, interval: 0.9, life: 14, drift: 26 };
export const MINE = { radius: 14, interval: 1.7, drift: 34, minInterval: 0.7 };
export const DRONE = { radius: 15, interval: 8, speed: 118, speedPerWave: 11, max: 6 };
export const SHIELD = { radius: 13, interval: 26 };

/** 10 parcels delivered = next wave; speeds and spawn rates grow to wave 10. */
export const WAVE = { parcels: 10, max: 10, bonus: 50 };
/** Combo: each pickup inside 4s of the last adds one; every 4 in a row raises the multiplier. */
export const COMBO = { window: 4, perMultiplier: 4, maxMultiplier: 5 };

export const POOL = { parcels: 24, mines: 28, drones: 8, shields: 2, particles: 160, floaters: 16 };

export const PALETTE = {
  backdrop: '#070a18',
  nebulaA: '#1b2a5e',
  nebulaB: '#3d1a5e',
  nebulaC: '#0e3a3a',
  lane: '#141c38',
  ship: '#7fe7ff',
  shipCore: '#eafcff',
  trail: '#2fb7d9',
  parcel: '#ffd166',
  parcelGlow: '#ff9f1c',
  mine: '#ff5964',
  mineCore: '#ffb3b8',
  drone: '#c77dff',
  shield: '#7dffb0',
  panel: '#101736',
  panelEdge: '#2a3a6e',
  text: '#eef2ff',
  muted: '#9aa7d6',
  gold: '#ffd166',
  danger: '#ff5964',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Best score between visits (this browser only). */
export const BEST_KEY = 'comet-courier.best';
/** Default seed for staged screenshots. */
export const SEED_DEFAULT = 7;
