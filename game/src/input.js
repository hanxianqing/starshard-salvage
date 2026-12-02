// Keyboard + mouse, read once a frame. Arrows or WASD steer, Space / Z / mouse
// hold fires, the mouse also steers the skiff toward the pointer, P pauses,
// Enter confirms, R restarts instantly, M mutes. Actions are edge-triggered
// (takeActions consumes them) so a held key never double-fires a menu.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

const MOVE_KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let mouseX = null;
  let mouseY = null;
  let mouseDown = false;
  let mouseUsed = false;

  function press(code) {
    if (code === 'Space' || code === 'KeyZ' || code === 'Enter' || code === 'NumpadEnter') actions |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
    if (code === 'KeyR') actions |= ACTION_RESTART;
    if (code === 'KeyM') actions |= ACTION_MUTE;
  }

  window.addEventListener('keydown', (event) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    if (!event.repeat) press(event.code);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  function pointer(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    mouseX = (event.clientX - rect.left) * scaleX;
    mouseY = (event.clientY - rect.top) * scaleY;
    mouseUsed = true;
  }
  canvas.addEventListener('pointermove', pointer);
  canvas.addEventListener('pointerdown', (event) => {
    pointer(event);
    mouseDown = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => { mouseDown = false; });

  return {
    /** Steering for this frame: mouse position wins once the mouse has moved, else keys. */
    steer(playerX, playerY) {
      if (mouseUsed && mouseX !== null && mouseY !== null) {
        const dx = mouseX - playerX;
        const dy = mouseY - playerY;
        const length = Math.hypot(dx, dy);
        if (length < 6) return { x: 0, y: 0, mouse: true };
        return { x: dx / length, y: dy / length, mouse: true };
      }
      let x = 0;
      let y = 0;
      for (const code of held) {
        const move = MOVE_KEYS[code];
        if (move) { x += move[0]; y += move[1]; }
      }
      const length = Math.hypot(x, y);
      return length === 0 ? { x: 0, y: 0, mouse: false } : { x: x / length, y: y / length, mouse: false };
    },
    firing() {
      return mouseDown || held.has('Space') || held.has('KeyZ');
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
