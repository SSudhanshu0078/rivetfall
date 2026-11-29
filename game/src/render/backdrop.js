// The backdrop behind the yard: a graded sky with its sun, slow clouds, two parallax ridges of
// hills and the silhouettes of the Rivetfall works (cranes, gantries, chimneys) on the far one.
// Each layer is built once per contract from a seeded random source, then drawn every frame.

import { createRandom } from '../core/random.js';

/** Build the backdrop layers for a contract's palette and world size. */
export function createBackdrop(sky, size, seed = 7) {
  const random = createRandom(seed);
  const span = size.width * 1.6 + 800;
  const ridge = (base, rough, step) => {
    const points = [];
    let y = base;
    for (let x = -400; x <= span; x += step) {
      y += (random.next() - 0.5) * rough;
      y = base + (y - base) * 0.8;
      points.push([x, y + Math.sin(x * 0.004) * rough * 0.6]);
    }
    return points;
  };
  const structures = [];
  for (let x = 0; x < span; x += 140 + random.next() * 260) {
    structures.push({ x, kind: random.pick(['crane', 'gantry', 'chimney', 'pylon', 'tank']), scale: 0.45 + random.next() * 0.4 });
  }
  const clouds = [];
  for (let i = 0; i < 9; i += 1) clouds.push({ x: random.next() * span, y: 40 + random.next() * 220, w: 120 + random.next() * 220, h: 18 + random.next() * 22, speed: 3 + random.next() * 6 });
  return { sky, far: ridge(0, 70, 40), near: ridge(0, 46, 30), structures, clouds, size };
}

/** Paint the backdrop over the whole view; `camera` drives the parallax, `time` the clouds. */
export function drawBackdrop(ctx, backdrop, camera, time, dpr) {
  const { sky } = backdrop;
  const w = camera.width;
  const h = camera.height;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, sky.top);
  gradient.addColorStop(0.55, sky.mid);
  gradient.addColorStop(1, sky.bottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  // Sun and its glow.
  const sx = w * 0.72 - (camera.x - backdrop.size.width / 2) * 0.04;
  const sy = h * sky.sunY;
  const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, Math.max(w, h) * 0.45);
  glow.addColorStop(0, sky.sun);
  glow.addColorStop(0.08, 'rgba(255,230,180,0.55)');
  glow.addColorStop(1, 'rgba(255,220,170,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = sky.sun;
  ctx.beginPath();
  ctx.arc(sx, sy, 34, 0, Math.PI * 2);
  ctx.fill();

  // Clouds drift slowly.
  ctx.fillStyle = 'rgba(255,245,235,0.22)';
  for (const cloud of backdrop.clouds) {
    const x = ((cloud.x + time * cloud.speed - camera.x * 0.06) % (w + 400)) - 200;
    ctx.beginPath();
    ctx.ellipse(x, cloud.y, cloud.w / 2, cloud.h, 0, 0, Math.PI * 2);
    ctx.ellipse(x + cloud.w * 0.22, cloud.y - cloud.h * 0.5, cloud.w / 3, cloud.h, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const horizon = h * 0.58 - (camera.y - backdrop.size.height / 2) * camera.zoom * 0.12;
  drawRidge(ctx, backdrop.far, camera, 0.12, horizon - 40, sky.far, w, h);
  drawStructures(ctx, backdrop, camera, horizon - 40, sky.far);
  ctx.fillStyle = sky.haze;
  ctx.fillRect(0, horizon - 80, w, h);
  drawRidge(ctx, backdrop.near, camera, 0.25, horizon + 50, sky.near, w, h);
}

/** One ridge of hills, shifted by `factor` of the camera's travel. */
function drawRidge(ctx, points, camera, factor, baseY, colour, w, h) {
  const shift = (camera.x - camera.width / 2) * factor;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (const [x, y] of points) {
    const px = x - shift;
    if (px < -60 || px > w + 60) continue;
    ctx.lineTo(px, baseY + y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

/** Silhouettes of the works on the far ridge: cranes, gantries, chimneys, pylons and tanks. */
function drawStructures(ctx, backdrop, camera, baseY, colour) {
  const shift = (camera.x - camera.width / 2) * 0.12;
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2;
  for (const s of backdrop.structures) {
    const x = s.x - shift;
    if (x < -120 || x > camera.width + 120) continue;
    const k = s.scale;
    const y = baseY + 10;
    if (s.kind === 'crane') {
      ctx.fillRect(x - 3 * k, y - 120 * k, 6 * k, 120 * k);
      ctx.fillRect(x - 60 * k, y - 124 * k, 110 * k, 5 * k);
      ctx.beginPath();
      ctx.moveTo(x, y - 140 * k);
      ctx.lineTo(x - 58 * k, y - 122 * k);
      ctx.moveTo(x, y - 140 * k);
      ctx.lineTo(x + 48 * k, y - 122 * k);
      ctx.moveTo(x + 40 * k, y - 120 * k);
      ctx.lineTo(x + 40 * k, y - 70 * k);
      ctx.stroke();
    } else if (s.kind === 'gantry') {
      for (let i = 0; i < 4; i += 1) ctx.fillRect(x + i * 22 * k, y - 70 * k, 4 * k, 70 * k);
      ctx.fillRect(x - 6 * k, y - 76 * k, 84 * k, 8 * k);
    } else if (s.kind === 'chimney') {
      ctx.fillRect(x, y - 150 * k, 14 * k, 150 * k);
      ctx.fillRect(x - 3 * k, y - 154 * k, 20 * k, 6 * k);
    } else if (s.kind === 'pylon') {
      ctx.beginPath();
      ctx.moveTo(x - 18 * k, y);
      ctx.lineTo(x, y - 110 * k);
      ctx.lineTo(x + 18 * k, y);
      ctx.moveTo(x - 24 * k, y - 80 * k);
      ctx.lineTo(x + 24 * k, y - 80 * k);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(x + 30 * k, y - 26 * k, 34 * k, 26 * k, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(x - 4 * k, y - 26 * k, 68 * k, 26 * k);
    }
  }
}
