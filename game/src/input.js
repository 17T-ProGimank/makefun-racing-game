// Input: keyboard (arrows / WASD, Space handbrake, R restart, Esc menu) and
// mouse clicks on the canvas buttons. The game polls `keys` each frame and
// reads click positions through `consumeClick()`.

export const keys = {
  up: false,
  down: false,
  left: false,
  right: false,
  handbrake: false,
};

let clickQueue = [];
let anyKeyHandler = null;

const KEY_MAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'handbrake',
};

export function initInput(canvas, onAnyKey) {
  anyKeyHandler = onAnyKey || null;
  window.addEventListener('keydown', (event) => {
    const mapped = KEY_MAP[event.code];
    if (mapped) {
      keys[mapped] = true;
      event.preventDefault();
    }
    if (anyKeyHandler) anyKeyHandler(event);
  });
  window.addEventListener('keyup', (event) => {
    const mapped = KEY_MAP[event.code];
    if (mapped) {
      keys[mapped] = false;
      event.preventDefault();
    }
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    clickQueue.push({
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    });
  });
  window.addEventListener('blur', () => {
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;
    keys.handbrake = false;
  });
}

/** The physics input for the player car this frame. */
export function playerInput() {
  return {
    throttle: keys.up ? 1 : 0,
    brake: keys.down,
    steer: (keys.left ? -1 : 0) + (keys.right ? 1 : 0),
    handbrake: keys.handbrake,
  };
}

/** Take and clear all clicks since the last frame. */
export function consumeClicks() {
  const clicks = clickQueue;
  clickQueue = [];
  return clicks;
}

/** True while any driving key is held (used to skip the menu prompt). */
export function anyDriveKey() {
  return keys.up || keys.down || keys.left || keys.right;
}
