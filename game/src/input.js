// Ridgewind — keyboard and mouse. The keyboard flies the plane; the
// mouse drags the view a little and clicks the menus. Every key the
// game uses is listed here, and the help panel reads from this file.

export const KEY_HELP = [
  ['↑ / ↓', 'Elevator — pitch down / up'],
  ['← / →', 'Ailerons — bank left / right'],
  ['A / D', 'Rudder — yaw left / right'],
  ['W / S', 'Throttle up / down'],
  ['Space', 'Wheel brake (on the ground)'],
  ['P', 'Pause'],
  ['M', 'Mute sound'],
  ['R', 'Restart the sortie'],
  ['Mouse drag', 'Look around (view only)'],
];

export function createInput(onAction) {
  const keys = new Set();
  let dragX = 0;
  let dragY = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const GAME_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyP', 'KeyM', 'KeyR',
  ]);

  function keyDown(e) {
    if (!GAME_KEYS.has(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyP') onAction('pause');
    if (e.code === 'KeyM') onAction('mute');
    if (e.code === 'KeyR') onAction('restart');
    if (e.code === 'Enter' || e.code === ' ') onAction('confirm');
  }

  function keyUp(e) {
    keys.delete(e.code);
  }

  function pointerDown(e) {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  }

  function pointerMove(e) {
    if (!dragging) return;
    dragX += e.clientX - lastX;
    dragY += e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
  }

  function pointerUp() {
    dragging = false;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('pointerdown', pointerDown);
  window.addEventListener('pointermove', pointerMove);
  window.addEventListener('pointerup', pointerUp);
  window.addEventListener('blur', () => keys.clear());

  /** The flight control vector for this frame, from the held keys. */
  function read() {
    const pitch = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
    const roll = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    const rudder = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    const throttle = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    return {
      pitch,
      roll,
      rudder,
      throttle,
      brake: keys.has(' '),
    };
  }

  /** Mouse-look offset, eased back to zero by the caller. */
  function look() {
    const out = { x: dragX, y: dragY };
    dragX *= 0.86;
    dragY *= 0.86;
    return out;
  }

  return { read, look };
}
