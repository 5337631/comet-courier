// The game's rules and state, with no drawing and no browser in it: the courier
// ship, parcels, mines, drones and shields, spawning, collisions, combo,
// waves, score and lives. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
import { COMBO, DRONE, FIELD, LIVES, MINE, PARCEL, POOL, SHIELD, SHIP, WAVE } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_PARCEL = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_SHIELD = 16;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const ship = {
    x: 0, y: 0, vx: 0, vy: 0, angle: 0,
    invulnerable: 0, dashTime: 0, dashCooldown: 0, shield: false,
  };
  const parcels = [];
  const mines = [];
  const drones = [];
  const shields = [];
  const particles = [];
  const floaters = [];
  for (let i = 0; i < POOL.parcels; i += 1) parcels.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, phase: 0 });
  for (let i = 0; i < POOL.mines; i += 1) mines.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, phase: 0 });
  for (let i = 0; i < POOL.drones; i += 1) drones.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, wobble: 0 });
  for (let i = 0; i < POOL.shields; i += 1) shields.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, phase: 0 });
  for (let i = 0; i < POOL.particles; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, color: '#fff', size: 2 });
  for (let i = 0; i < POOL.floaters; i += 1) floaters.push({ active: false, x: 0, y: 0, text: '', life: 0, color: '#fff' });

  const state = {
    ship, parcels, mines, drones, shields, particles, floaters,
    score: 0, lives: LIVES, wave: 1, delivered: 0,
    combo: 0, comboTimer: 0, multiplier: 1,
    elapsed: 0, parcelTimer: 0, mineTimer: 0, droneTimer: 0, shieldTimer: 0,
    dashReady: true,
  };

  function free(pool) {
    for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
    return null;
  }

  function burst(x, y, color, count, speed) {
    let made = 0;
    for (let i = 0; i < particles.length && made < count; i += 1) {
      const p = particles[i];
      if (p.active) continue;
      const a = random() * Math.PI * 2;
      const s = speed * (0.4 + random() * 0.8);
      p.active = true; p.x = x; p.y = y;
      p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s;
      p.maxLife = 0.4 + random() * 0.4; p.life = p.maxLife;
      p.color = color; p.size = 2 + random() * 3;
      made += 1;
    }
  }

  function floater(x, y, text, color) {
    for (let i = 0; i < floaters.length; i += 1) {
      const f = floaters[i];
      if (f.active) continue;
      f.active = true; f.x = x; f.y = y; f.text = text; f.life = 1; f.color = color;
      return;
    }
  }

  function spawnParcel() {
    const p = free(parcels);
    if (p === null) return;
    p.active = true;
    p.x = 70 + random() * (FIELD.width - 140);
    p.y = FIELD.top + 40 + random() * (FIELD.height - FIELD.top - 80);
    const a = random() * Math.PI * 2;
    p.vx = Math.cos(a) * PARCEL.drift;
    p.vy = Math.sin(a) * PARCEL.drift;
    p.life = PARCEL.life;
    p.phase = random() * Math.PI * 2;
  }

  function spawnMine() {
    const m = free(mines);
    if (m === null) return;
    // Mines drift in from a random edge so the player sees them coming.
    const edge = Math.floor(random() * 4);
    if (edge === 0) { m.x = -20; m.y = FIELD.top + random() * (FIELD.height - FIELD.top); }
    else if (edge === 1) { m.x = FIELD.width + 20; m.y = FIELD.top + random() * (FIELD.height - FIELD.top); }
    else if (edge === 2) { m.y = FIELD.top - 20; m.x = random() * FIELD.width; }
    else { m.y = FIELD.height + 20; m.x = random() * FIELD.width; }
    const a = Math.atan2(FIELD.height / 2 - m.y, FIELD.width / 2 - m.x) + (random() - 0.5) * 1.2;
    const s = MINE.drift * (0.7 + random() * 0.7);
    m.vx = Math.cos(a) * s;
    m.vy = Math.sin(a) * s;
    m.active = true;
    m.phase = random() * Math.PI * 2;
  }

  function spawnDrone() {
    const d = free(drones);
    if (d === null) return;
    const corner = Math.floor(random() * 4);
    d.x = corner % 2 === 0 ? 30 : FIELD.width - 30;
    d.y = corner < 2 ? FIELD.top + 30 : FIELD.height - 30;
    d.vx = 0; d.vy = 0; d.wobble = random() * Math.PI * 2;
    d.active = true;
  }

  function spawnShield() {
    const s = free(shields);
    if (s === null) return;
    s.active = true;
    s.x = 70 + random() * (FIELD.width - 140);
    s.y = FIELD.top + 40 + random() * (FIELD.height - FIELD.top - 80);
    s.vx = (random() - 0.5) * 20;
    s.vy = (random() - 0.5) * 20;
    s.phase = 0;
  }

  function multiplierFor(combo) {
    return Math.min(COMBO.maxMultiplier, 1 + Math.floor(combo / COMBO.perMultiplier));
  }

  function reset() {
    ship.x = FIELD.width / 2;
    ship.y = FIELD.top + (FIELD.height - FIELD.top) / 2 + 40;
    ship.vx = 0; ship.vy = 0; ship.angle = -Math.PI / 2;
    ship.invulnerable = 0; ship.dashTime = 0; ship.dashCooldown = 0; ship.shield = false;
    for (const p of parcels) p.active = false;
    for (const m of mines) m.active = false;
    for (const d of drones) d.active = false;
    for (const s of shields) s.active = false;
    for (const p of particles) p.active = false;
    for (const f of floaters) f.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.delivered = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.elapsed = 0;
    state.parcelTimer = 0.4;
    state.mineTimer = 1.6;
    state.droneTimer = 7;
    state.shieldTimer = SHIELD.interval;
    state.dashReady = true;
    // Opening field: parcels to chase, mines to respect.
    for (let i = 0; i < 4; i += 1) spawnParcel();
    for (let i = 0; i < 2; i += 1) spawnMine();
  }

  function dash() {
    if (ship.dashCooldown > 0 || ship.dashTime > 0) return false;
    ship.dashTime = SHIP.dashTime;
    ship.dashCooldown = SHIP.dashCooldown;
    state.dashReady = false;
    return true;
  }

  /**
   * One fixed step. `steer` is a {x, y} vector (keys) or null; `pointer` is a
   * logical {x, y} target or null. With `harmless` set (the title screen's
   * backdrop) the ship cruises on its own and nothing collides or scores.
   */
  function step(dt, steer, pointer, harmless) {
    let events = 0;
    state.elapsed += dt;
    const wave = Math.min(WAVE.max, 1 + Math.floor(state.delivered / WAVE.parcels));
    if (wave !== state.wave) {
      state.wave = wave;
      state.score += WAVE.bonus * wave;
      events |= EVENT_WAVE;
      floater(ship.x, ship.y - 34, `WAVE ${wave}  +${WAVE.bonus * wave}`, '#ffd166');
    }

    // --- ship ---
    if (harmless) {
      ship.x = FIELD.width / 2 + Math.cos(state.elapsed * 0.45) * 320;
      ship.y = FIELD.top + (FIELD.height - FIELD.top) / 2 + Math.sin(state.elapsed * 0.8) * 90;
      ship.angle = Math.atan2(Math.cos(state.elapsed * 0.8) * 0.8, -Math.sin(state.elapsed * 0.45) * 0.45);
    } else {
      let ax = 0;
      let ay = 0;
      if (steer !== null && (steer.x !== 0 || steer.y !== 0)) {
        const len = Math.hypot(steer.x, steer.y) || 1;
        ax = (steer.x / len) * SHIP.accel;
        ay = (steer.y / len) * SHIP.accel;
      } else if (pointer !== null) {
        const dx = pointer.x - ship.x;
        const dy = pointer.y - ship.y;
        const d = Math.hypot(dx, dy);
        if (d > 12) {
          ax = (dx / d) * SHIP.accel;
          ay = (dy / d) * SHIP.accel;
        }
      }
      if (ship.dashTime > 0) {
        ship.dashTime = Math.max(0, ship.dashTime - dt);
        ship.vx = Math.cos(ship.angle) * SHIP.dashSpeed;
        ship.vy = Math.sin(ship.angle) * SHIP.dashSpeed;
      } else {
        ship.vx += ax * dt;
        ship.vy += ay * dt;
        const drag = Math.max(0, 1 - SHIP.drag * dt);
        ship.vx *= drag;
        ship.vy *= drag;
        const sp = Math.hypot(ship.vx, ship.vy);
        if (sp > SHIP.maxSpeed) {
          ship.vx = (ship.vx / sp) * SHIP.maxSpeed;
          ship.vy = (ship.vy / sp) * SHIP.maxSpeed;
        }
      }
      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;
      if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.max(0, ship.vx); }
      if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = Math.min(0, ship.vx); }
      if (ship.y < FIELD.top + SHIP.radius) { ship.y = FIELD.top + SHIP.radius; ship.vy = Math.max(0, ship.vy); }
      if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = Math.min(0, ship.vy); }
      if (Math.hypot(ship.vx, ship.vy) > 30) ship.angle = Math.atan2(ship.vy, ship.vx);
      if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);
      if (ship.dashCooldown > 0) {
        ship.dashCooldown = Math.max(0, ship.dashCooldown - dt);
        if (ship.dashCooldown === 0) state.dashReady = true;
      }
      // Engine trail.
      if (Math.hypot(ship.vx, ship.vy) > 120 && random() < 0.6) {
        burst(ship.x - Math.cos(ship.angle) * 18, ship.y - Math.sin(ship.angle) * 18, '#2fb7d9', 1, 30);
      }
    }

    // --- combo clock ---
    if (state.comboTimer > 0) {
      state.comboTimer = Math.max(0, state.comboTimer - dt);
      if (state.comboTimer === 0) {
        state.combo = 0;
        state.multiplier = 1;
      }
    }

    // --- spawning (slower on the title backdrop) ---
    const pace = harmless ? 1.6 : 1;
    state.parcelTimer -= dt;
    if (state.parcelTimer <= 0) {
      spawnParcel();
      state.parcelTimer += Math.max(0.45, PARCEL.interval - 0.04 * (state.wave - 1)) * pace;
    }
    state.mineTimer -= dt;
    if (state.mineTimer <= 0) {
      spawnMine();
      state.mineTimer += Math.max(MINE.minInterval, MINE.interval - 0.12 * (state.wave - 1)) * pace;
    }
    if (!harmless && state.wave >= 2) {
      state.droneTimer -= dt;
      if (state.droneTimer <= 0) {
        spawnDrone();
        state.droneTimer += Math.max(3.5, DRONE.interval - state.wave);
      }
    }
    if (!harmless) {
      state.shieldTimer -= dt;
      if (state.shieldTimer <= 0) {
        spawnShield();
        state.shieldTimer += SHIELD.interval;
      }
    }

    // --- parcels ---
    for (let i = 0; i < parcels.length; i += 1) {
      const p = parcels[i];
      if (!p.active) continue;
      p.phase += dt * 3;
      p.x += p.vx * dt;
      p.y += p.vy * dt + Math.sin(p.phase) * 12 * dt;
      if (p.x < 20 || p.x > FIELD.width - 20) p.vx = -p.vx;
      if (p.y < FIELD.top + 20 || p.y > FIELD.height - 20) p.vy = -p.vy;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      if (harmless) continue;
      const rr = PARCEL.radius + SHIP.radius;
      if (dist2(p.x, p.y, ship.x, ship.y) < rr * rr) {
        p.active = false;
        state.combo += 1;
        state.comboTimer = COMBO.window;
        state.multiplier = multiplierFor(state.combo);
        const gained = PARCEL.points * state.multiplier;
        state.score += gained;
        state.delivered += 1;
        burst(p.x, p.y, '#ffd166', 10, 160);
        floater(p.x, p.y - 18, `+${gained}${state.multiplier > 1 ? ` x${state.multiplier}` : ''}`, '#ffd166');
        events |= EVENT_PARCEL;
      }
    }

    // --- shields ---
    for (let i = 0; i < shields.length; i += 1) {
      const s = shields[i];
      if (!s.active) continue;
      s.phase += dt * 3;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < 20 || s.x > FIELD.width - 20) s.vx = -s.vx;
      if (s.y < FIELD.top + 20 || s.y > FIELD.height - 20) s.vy = -s.vy;
      if (harmless) continue;
      const rr = SHIELD.radius + SHIP.radius;
      if (dist2(s.x, s.y, ship.x, ship.y) < rr * rr) {
        s.active = false;
        ship.shield = true;
        burst(s.x, s.y, '#7dffb0', 10, 160);
        floater(s.x, s.y - 18, 'SHIELD UP', '#7dffb0');
        events |= EVENT_SHIELD;
      }
    }

    // --- mines ---
    for (let i = 0; i < mines.length; i += 1) {
      const m = mines[i];
      if (!m.active) continue;
      m.phase += dt * 2;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < -30 || m.x > FIELD.width + 30 || m.y < FIELD.top - 30 || m.y > FIELD.height + 30) { m.active = false; continue; }
      if (harmless) continue;
      const rr = MINE.radius + SHIP.radius - 4;
      if (dist2(m.x, m.y, ship.x, ship.y) >= rr * rr) continue;
      if (ship.invulnerable > 0 || ship.dashTime > 0) continue;
      m.active = false;
      burst(m.x, m.y, '#ff5964', 16, 260);
      if (ship.shield) {
        ship.shield = false;
        ship.invulnerable = 0.8;
        floater(ship.x, ship.y - 30, 'SHIELD DOWN', '#7dffb0');
        events |= EVENT_HIT;
      } else {
        state.lives -= 1;
        ship.invulnerable = SHIP.invulnerable;
        state.combo = 0;
        state.multiplier = 1;
        state.comboTimer = 0;
        events |= EVENT_HIT;
        if (state.lives <= 0) {
          events |= EVENT_OVER;
          burst(ship.x, ship.y, '#7fe7ff', 30, 320);
        }
      }
    }

    // --- drones (chase the ship, wobbling so they can be out-turned) ---
    for (let i = 0; i < drones.length; i += 1) {
      const d = drones[i];
      if (!d.active) continue;
      d.wobble += dt * 3;
      const speed = DRONE.speed + DRONE.speedPerWave * (state.wave - 1);
      const dx = ship.x - d.x;
      const dy = ship.y - d.y;
      const len = Math.hypot(dx, dy) || 1;
      const px = -dy / len;
      const py = dx / len;
      const wob = Math.sin(d.wobble) * 0.5;
      d.vx = (dx / len + px * wob) * speed;
      d.vy = (dy / len + py * wob) * speed;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (harmless) continue;
      const rr = DRONE.radius + SHIP.radius - 4;
      if (dist2(d.x, d.y, ship.x, ship.y) >= rr * rr) continue;
      if (ship.invulnerable > 0 || ship.dashTime > 0) continue;
      d.active = false;
      burst(d.x, d.y, '#c77dff', 16, 260);
      if (ship.shield) {
        ship.shield = false;
        ship.invulnerable = 0.8;
        floater(ship.x, ship.y - 30, 'SHIELD DOWN', '#7dffb0');
        events |= EVENT_HIT;
      } else {
        state.lives -= 1;
        ship.invulnerable = SHIP.invulnerable;
        state.combo = 0;
        state.multiplier = 1;
        state.comboTimer = 0;
        events |= EVENT_HIT;
        if (state.lives <= 0) {
          events |= EVENT_OVER;
          burst(ship.x, ship.y, '#7fe7ff', 30, 320);
        }
      }
    }

    // --- particles & floaters ---
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
    }
    for (let i = 0; i < floaters.length; i += 1) {
      const f = floaters[i];
      if (!f.active) continue;
      f.life -= dt * 0.7;
      if (f.life <= 0) { f.active = false; continue; }
      f.y -= 28 * dt;
    }
    return events;
  }

  reset();
  return { state, reset, step, dash };
}
