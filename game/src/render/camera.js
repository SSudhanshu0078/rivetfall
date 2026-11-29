// The camera: where the world is seen from and how big it is drawn. It fits a contract's world
// into the space the panels leave free, follows a vehicle while it runs, and turns screen points
// into world points for the editor.

/** A camera over a view of `width` x `height` CSS pixels. */
export function createCamera() {
  return { x: 800, y: 450, zoom: 1, width: 1280, height: 720, shakeX: 0, shakeY: 0, shake: 0, insets: { top: 58, bottom: 126, left: 0, right: 0 } };
}

/** Resize the view. */
export function setViewport(camera, width, height) {
  camera.width = width;
  camera.height = height;
}

/** Fit a world-space box into the free part of the view. */
export function fitBox(camera, x0, y0, x1, y1) {
  const free = freeArea(camera);
  camera.zoom = Math.min(free.width / (x1 - x0), free.height / (y1 - y0));
  camera.x = (x0 + x1) / 2 - (free.cx - camera.width / 2) / camera.zoom;
  camera.y = (y0 + y1) / 2 - (free.cy - camera.height / 2) / camera.zoom;
}

/** The part of the screen the panels leave free. */
function freeArea(camera) {
  const { top, bottom, left, right } = camera.insets;
  const width = camera.width - left - right;
  const height = camera.height - top - bottom;
  return { width, height, cx: left + width / 2, cy: top + height / 2 };
}

/** Ease the camera toward a point (a followed vehicle), keeping it inside the world. */
export function follow(camera, point, world, rate = 0.08) {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
  camera.x += (point.x - camera.x) * rate;
  camera.y += (point.y - 40 - camera.y) * rate * 0.6;
  clampToWorld(camera, world);
}

/** Keep the view over the world's area. */
export function clampToWorld(camera, world) {
  const halfW = camera.width / 2 / camera.zoom;
  const halfH = camera.height / 2 / camera.zoom;
  camera.x = world.width < halfW * 2 ? world.width / 2 : Math.min(Math.max(camera.x, halfW), world.width - halfW);
  camera.y = Math.min(Math.max(camera.y, Math.min(halfH, world.height / 2)), Math.max(world.height - halfH, world.height / 2));
}

/** Zoom by `factor` around a screen point, so the world point under the cursor stays put. */
export function zoomAt(camera, factor, sx, sy) {
  const before = screenToWorld(camera, sx, sy);
  camera.zoom = Math.min(3, Math.max(0.35, camera.zoom * factor));
  const after = screenToWorld(camera, sx, sy);
  camera.x += before.x - after.x;
  camera.y += before.y - after.y;
}

/** Pan by a screen-space drag. */
export function panBy(camera, dx, dy) {
  camera.x -= dx / camera.zoom;
  camera.y -= dy / camera.zoom;
}

/** A shake that decays: explosions call this with their strength. */
export function addShake(camera, amount) {
  camera.shake = Math.min(24, camera.shake + amount);
}

/** Advance the shake one frame from a seeded random source. */
export function updateShake(camera, random) {
  camera.shake *= 0.86;
  if (camera.shake < 0.2) camera.shake = 0;
  camera.shakeX = (random.next() - 0.5) * camera.shake;
  camera.shakeY = (random.next() - 0.5) * camera.shake;
}

/** Screen point (CSS px) to world point. */
export function screenToWorld(camera, sx, sy) {
  return { x: (sx - camera.width / 2) / camera.zoom + camera.x, y: (sy - camera.height / 2) / camera.zoom + camera.y };
}

/** World point to screen point (CSS px). */
export function worldToScreen(camera, wx, wy) {
  return { x: (wx - camera.x) * camera.zoom + camera.width / 2, y: (wy - camera.y) * camera.zoom + camera.height / 2 };
}

/** Put the world transform on a 2D context drawn at `dpr` device pixels per CSS pixel. */
export function applyCamera(ctx, camera, dpr) {
  const z = camera.zoom * dpr;
  ctx.setTransform(z, 0, 0, z, (camera.width / 2 + camera.shakeX) * dpr - camera.x * z, (camera.height / 2 + camera.shakeY) * dpr - camera.y * z);
}
