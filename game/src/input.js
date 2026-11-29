// Keyboard and mouse: the throttle keys held right now, hotkeys for tools and actions, and the
// mouse routed to the editor (left button), the camera (right or middle drag, wheel) or neither.

import { TOOLS } from './parts/catalog.js';

/** Listen on `canvas` and the window; `handlers` receive the actions. */
export function createInput(canvas, handlers) {
  const held = new Set();
  let panning = null;

  const throttle = () => ({
    drive: (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0),
    thrust: held.has('KeyW') || held.has('ArrowUp'),
    vent: held.has('KeyS') || held.has('ArrowDown'),
  });

  window.addEventListener('keydown', (event) => {
    handlers.gesture();
    if (event.target instanceof HTMLInputElement) return;
    held.add(event.code);
    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && key === 'z') {
      event.preventDefault();
      handlers.history(event.shiftKey ? 'redo' : 'undo');
      return;
    }
    if ((event.ctrlKey || event.metaKey) && key === 'y') {
      event.preventDefault();
      handlers.history('redo');
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) handlers.toggleRun();
      return;
    }
    if (event.repeat) return;
    if (key === 'escape') return handlers.escape();
    if (key === 'r') return handlers.reset();
    if (key === 'x') return handlers.detonate();
    if (key === 'h') return handlers.pistons();
    if (key === 'v') return handlers.toggle('stress');
    if (key === 'm') return handlers.toggle('slowmo');
    if (key === 'n') return handlers.toggle('sound');
    if (key === 'c') return handlers.board();
    if (event.code.startsWith('Arrow')) event.preventDefault();
    const tool = TOOLS.find((t) => (t.key === 'Del' ? key === 'delete' || key === 'backspace' : t.key.toLowerCase() === key));
    if (tool && !'wasd'.includes(key)) handlers.pickTool(tool.id);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  const local = (event) => {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointerdown', (event) => {
    handlers.gesture();
    canvas.setPointerCapture(event.pointerId);
    const p = local(event);
    if (event.button === 1 || event.button === 2) {
      panning = { x: p.x, y: p.y, moved: false, button: event.button };
      return;
    }
    handlers.pointer('down', p, event.button, event.shiftKey);
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = local(event);
    if (panning) {
      const dx = p.x - panning.x;
      const dy = p.y - panning.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) panning.moved = true;
      handlers.pan(dx, dy);
      panning.x = p.x;
      panning.y = p.y;
      return;
    }
    handlers.pointer('move', p, event.button, event.shiftKey);
  });
  canvas.addEventListener('pointerup', (event) => {
    const p = local(event);
    if (panning) {
      if (!panning.moved && panning.button === 2) handlers.pointer('down', p, 2, false);
      panning = null;
      return;
    }
    handlers.pointer('up', p, event.button, event.shiftKey);
  });
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      handlers.zoom(Math.exp(-event.deltaY * 0.0015), local(event));
    },
    { passive: false },
  );

  return { throttle };
}
