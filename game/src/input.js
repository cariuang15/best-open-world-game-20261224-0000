// Keyboard, mouse and touch input, unified into one small state object.
// Click-to-sail sets a waypoint; the touch stick steers the same way keys do.

export const input = {
  keys: new Set(),
  pressed: new Set(),
  waypoint: null,
  stick: { active: false, dx: 0, dy: 0, id: null, ox: 0, oy: 0 },
  touchButtons: [],
};

export function initInput(canvas, onFirstGesture) {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!input.keys.has(k)) input.pressed.add(k);
    input.keys.add(k);
    onFirstGesture();
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    onFirstGesture();
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    if (e.pointerType === 'touch' && x < canvas.width * 0.45 && y > canvas.height * 0.45) {
      input.stick = { active: true, dx: 0, dy: 0, id: e.pointerId, ox: x, oy: y };
      return;
    }
    for (const b of input.touchButtons) {
      if (Math.hypot(x - b.x, y - b.y) < b.r + 8) { input.pressed.add(b.key); return; }
    }
    input.waypoint = { sx: x, sy: y, fresh: true };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!input.stick.active || e.pointerId !== input.stick.id) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    let dx = (x - input.stick.ox) / 55;
    let dy = (y - input.stick.oy) / 55;
    const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    input.stick.dx = dx;
    input.stick.dy = dy;
  });
  const endTouch = (e) => {
    if (input.stick.id === e.pointerId) input.stick = { active: false, dx: 0, dy: 0, id: null, ox: 0, oy: 0 };
  };
  canvas.addEventListener('pointerup', endTouch);
  canvas.addEventListener('pointercancel', endTouch);
}

// Movement vector from keys or the touch stick, normalised.
export function moveVector() {
  let dx = 0;
  let dy = 0;
  if (input.keys.has('a') || input.keys.has('arrowleft')) dx -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) dx += 1;
  if (input.keys.has('w') || input.keys.has('arrowup')) dy -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) dy += 1;
  if (input.stick.active) { dx += input.stick.dx; dy += input.stick.dy; }
  const m = Math.hypot(dx, dy);
  if (m > 1) { dx /= m; dy /= m; }
  return { dx, dy, moving: m > 0.12 };
}

export function wasPressed(key) {
  return input.pressed.has(key);
}

export function endFrame() {
  input.pressed.clear();
}
