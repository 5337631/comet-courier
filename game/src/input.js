// Keyboard + pointer input. Held keys give a steering vector; one-shot presses
// (start/restart, pause, dash, mute) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost or counted twice.
// Holding the pointer steers the ship toward the cursor (logical coords come
// from the renderer's toLogical, handed in at creation).
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target, toLogical) {
  const held = { up: false, down: false, left: false, right: false };
  let actions = 0;
  let pointer = null; // {x, y} logical, or null when the pointer is not steering

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
  });
  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = false;
    pointer = null;
  });
  target.addEventListener('pointerdown', (event) => {
    pointer = toLogical(event.clientX, event.clientY);
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    if (event.buttons !== 0) pointer = toLogical(event.clientX, event.clientY);
  });
  target.addEventListener('pointerup', () => {
    pointer = null;
  });

  return {
    /** Steering vector {x, y} in [-1, 1]: keys, else toward a held pointer. */
    vector() {
      const kx = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const ky = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      if (kx !== 0 || ky !== 0) return { x: kx, y: ky };
      return null; // caller falls back to the pointer target
    },
    pointerTarget() {
      return pointer;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
