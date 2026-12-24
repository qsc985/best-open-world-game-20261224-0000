// Keyboard and mouse input. Movement is WASD/arrows; the mouse aims the
// "look" marker and clicking sets a personal waypoint pin on the map.

export function createKeys() {
  return {
    up: false, down: false, left: false, right: false, run: false,
    pressed: new Set(), // edge-triggered keys, cleared each frame
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'run', ShiftRight: 'run',
};

export function attachInput(state, canvas) {
  const keys = state.keys;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    const mapped = KEYMAP[e.code];
    if (mapped) keys[mapped] = true;
    if (!e.repeat) keys.pressed.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) keys[mapped] = false;
  });
  window.addEventListener('blur', () => {
    keys.up = keys.down = keys.left = keys.right = keys.run = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    state.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const my = ((e.clientY - rect.top) / rect.height) * canvas.height;
    state.mouse.x = mx;
    state.mouse.y = my;
    state.mouse.clicked = true;
  });
}

// Screen point -> world point, through the camera.
export function screenToWorld(state, sx, sy) {
  return {
    x: sx + state.camera.x - state.view.w / 2,
    y: sy + state.camera.y - state.view.h / 2,
  };
}
