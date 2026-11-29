// The ground: solid rock polygons filled with a generated stone texture, layered strata, a dark
// rim, and a turf-and-soil lip on every upward-facing edge. Rivers get a moving water surface.

import { createRandom } from '../core/random.js';
import { pointInPolygon } from '../core/geometry.js';

/** A tileable rock texture for a palette, drawn once into an offscreen canvas. */
export function createRockTexture(sky, seed = 3) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = createRandom(seed);
  ctx.fillStyle = sky.rock;
  ctx.fillRect(0, 0, size, size);
  // Strata bands.
  for (let y = 0; y < size; y += 16 + random.next() * 18) {
    ctx.fillStyle = random.chance(0.5) ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, y, size, 4 + random.next() * 8);
  }
  // Pebbles and grit.
  for (let i = 0; i < 520; i += 1) {
    const x = random.next() * size;
    const y = random.next() * size;
    const r = 0.6 + random.next() * 2.6;
    ctx.fillStyle = random.chance(0.5) ? sky.rockDark : sky.rockLight;
    ctx.globalAlpha = 0.25 + random.next() * 0.35;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.4, r, random.next() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // A few cracks.
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = sky.rockDark;
  ctx.lineWidth = 1;
  for (let i = 0; i < 10; i += 1) {
    let x = random.next() * size;
    let y = random.next() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 4; k += 1) {
      x += (random.next() - 0.5) * 30;
      y += random.next() * 16;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return canvas;
}


/** Draw every terrain polygon (world transform already applied). */
export function drawTerrain(ctx, polygons, sky, pattern) {
  for (const poly of polygons) {
    const p = poly.points ?? poly;
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.closePath();
    ctx.fillStyle = pattern ?? sky.rock;
    ctx.fill();
    // Shade toward the bottom so cliffs read as deep.
    ctx.save();
    ctx.clip();
    const top = Math.min(...p.filter((_, i) => i % 2 === 1));
    const shade = ctx.createLinearGradient(0, top, 0, top + 380);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(10,6,4,0.55)');
    ctx.fillStyle = shade;
    ctx.fillRect(-1000, top, 6000, 1400);
    ctx.restore();
    ctx.strokeStyle = sky.rockDark;
    ctx.lineWidth = 3;
    ctx.stroke();
    drawLips(ctx, p, sky);
  }
}

/** Turf and soil along every edge whose outward side faces up. */
function drawLips(ctx, p, sky) {
  for (let i = 0; i < p.length; i += 2) {
    const ax = p[i];
    const ay = p[i + 1];
    const bx = p[(i + 2) % p.length];
    const by = p[(i + 3) % p.length];
    const ex = bx - ax;
    const ey = by - ay;
    const length = Math.hypot(ex, ey);
    if (length < 1) continue;
    // The outward normal is the one whose side of the edge is outside the rock; turf only where it points up.
    let nx = ey / length;
    let ny = -ex / length;
    if (pointInPolygon(p, (ax + bx) / 2 + nx * 3, (ay + by) / 2 + ny * 3)) {
      nx = -nx;
      ny = -ny;
    }
    if (ny > -0.55) continue;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(60,40,20,0.7)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(ax - nx * 4, ay - ny * 4);
    ctx.lineTo(bx - nx * 4, by - ny * 4);
    ctx.stroke();
    ctx.strokeStyle = sky.grass;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    // Tufts.
    ctx.strokeStyle = sky.grass;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let t = 6; t < length; t += 9) {
      const x = ax + (ex * t) / length;
      const y = ay + (ey * t) / length;
      const lean = Math.sin(t * 1.7) * 2;
      ctx.moveTo(x, y);
      ctx.lineTo(x + lean + nx * 5, y + ny * (4 + (t % 3)));
    }
    ctx.stroke();
  }
}

/** A river or pool between x0 and x1 below `y`, with a moving glint line. */
export function drawWater(ctx, water, sky, time, height) {
  if (!water) return;
  const gradient = ctx.createLinearGradient(0, water.y, 0, height + 100);
  gradient.addColorStop(0, sky.water);
  gradient.addColorStop(1, '#0c1c24');
  ctx.fillStyle = gradient;
  ctx.fillRect(water.x0, water.y, water.x1 - water.x0, height + 200 - water.y);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = water.x0; x <= water.x1; x += 8) {
    const y = water.y + Math.sin(x * 0.05 + time * 2.4) * 2;
    if (x === water.x0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}
