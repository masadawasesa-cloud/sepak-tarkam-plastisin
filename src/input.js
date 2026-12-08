// input.js — keyboard and mouse, one job. Space is two verbs: a tap passes,
// a hold-and-release shoots (hold it full with a full meter for the Tiger Curve).
export function createInput() {
  return {
    up: false, down: false, left: false, right: false, sprint: false,
    spaceDown: false, spaceT: 0, mouseX: 640, mouseY: 360, mouseDown: false,
    pressed: {}, // edge-triggered keys, consumed by main.js each frame
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
};

export function attachInput(input, canvas, onKey) {
  window.addEventListener('keydown', (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) { input[mapped] = true; e.preventDefault(); }
    if (e.code === 'Space') {
      if (!input.spaceDown) { input.spaceDown = true; input.spaceT = 0; }
      e.preventDefault();
    }
    if (!e.repeat) {
      input.pressed[e.code] = true;
      if (onKey) onKey(e.code);
    }
  });
  window.addEventListener('keyup', (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) input[mapped] = false;
    if (e.code === 'Space') input.spaceDown = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 1280;
    input.mouseY = ((e.clientY - r.top) / r.height) * 720;
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouseDown = true;
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 1280;
    input.mouseY = ((e.clientY - r.top) / r.height) * 720;
    if (onKey) onKey('MouseClick');
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.sprint = false;
    input.spaceDown = false;
  });
}
