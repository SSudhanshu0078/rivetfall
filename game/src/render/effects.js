// Particles that show force: sparks off snapping steel, timber splinters, dust where heavy things
// land, smoke, stone chips from shattered blocks, the flash and shock ring of a blast, thruster
// exhaust and fuse sparks. Effects react to the world's events and never touch the physics.

import { createRandom } from '../core/random.js';
import { insideRock } from '../core/geometry.js';

const MAX_PARTICLES = 1600;

/** An empty effects layer with its own seeded random source. */
export function createEffects(seed = 11) {
  return { particles: [], flashes: [], rings: [], random: createRandom(seed), shake: 0 };
}

function emit(fx, p) {
  if (fx.particles.length >= MAX_PARTICLES) fx.particles.shift();
  fx.particles.push(p);
}

/** Spawn the effects for a frame's world events; returns how hard the camera should shake. */
export function reactToEvents(fx, events) {
  const r = fx.random;
  let shake = 0;
  for (const e of events) {
    if (e.type === 'snap') {
      const mat = e.material;
      if (e.link.kind === 'mortar') {
        if (r.chance(0.5)) dust(fx, e.x, e.y, 1, 6, '#b9ab94');
        continue;
      }
      if (mat === 'steel' || mat === 'spring') sparks(fx, e.x, e.y, 16, 320);
      else if (mat === 'rope') fibres(fx, e.x, e.y);
      else splinters(fx, e.x, e.y, mat === 'road' ? '#3d3b3d' : '#c08a50', 10);
      dust(fx, e.x, e.y, 4, 10, '#d8c8aa');
      shake += 1.5;
    } else if (e.type === 'boom') {
      blast(fx, e.x, e.y, e.radius);
      shake += 16;
    } else if (e.type === 'shatter') {
      chips(fx, e, e.kind === 'stone' ? null : '#b07a45');
    } else if (e.type === 'impact') {
      const heavy = e.mass > 1.5 || e.kind === 'boulder';
      const count = Math.min(8, Math.round((e.speed / 200) * (heavy ? 3 : 1.5)));
      dust(fx, e.x, e.y, count, heavy ? 14 : 8, '#cdbb9c');
      if (heavy && e.speed > 520) shake += 2.5;
    } else if (e.type === 'pop') {
      for (let i = 0; i < 9; i += 1) {
        const a = r.range(0, Math.PI * 2);
        const v = r.range(60, 220);
        emit(fx, { kind: 'shard', x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.8, max: 0.8, size: r.range(3, 6), colour: e.tint, rot: a, vr: r.range(-10, 10), gravity: 500 });
      }
    }
  }
  return shake;
}

function sparks(fx, x, y, count, speed) {
  const r = fx.random;
  for (let i = 0; i < count; i += 1) {
    const a = r.range(0, Math.PI * 2);
    const v = r.range(speed * 0.3, speed);
    emit(fx, { kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: r.range(0.25, 0.6), max: 0.6, size: r.range(1, 2.2), colour: r.chance(0.5) ? '#ffe39a' : '#ffb347', gravity: 700 });
  }
}

function splinters(fx, x, y, colour, count) {
  const r = fx.random;
  for (let i = 0; i < count; i += 1) {
    const a = r.range(0, Math.PI * 2);
    const v = r.range(60, 260);
    emit(fx, { kind: 'shard', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: r.range(0.7, 1.4), max: 1.4, size: r.range(3, 7), colour, rot: a, vr: r.range(-14, 14), gravity: 900 });
  }
}

function fibres(fx, x, y) {
  const r = fx.random;
  for (let i = 0; i < 8; i += 1) {
    const a = r.range(0, Math.PI * 2);
    emit(fx, { kind: 'shard', x, y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life: 0.6, max: 0.6, size: 4, colour: '#d7bf90', rot: a, vr: 6, gravity: 200 });
  }
}

/** Soft dust puffs that grow and fade. */
export function dust(fx, x, y, count, size, colour) {
  const r = fx.random;
  for (let i = 0; i < count; i += 1) {
    emit(fx, { kind: 'puff', x: x + r.range(-6, 6), y: y + r.range(-3, 3), vx: r.range(-50, 50), vy: r.range(-45, -5), life: r.range(0.5, 1.1), max: 1.1, size: r.range(size * 0.6, size), colour, gravity: -20 });
  }
}

function blast(fx, x, y, radius) {
  const r = fx.random;
  fx.flashes.push({ x, y, radius: radius * 0.9, life: 0.18, max: 0.18 });
  // The fireball: a slower, rising glow that outlives the flash.
  fx.flashes.push({ x, y: y - 10, radius: radius * 0.55, life: 0.6, max: 0.6, rise: 70 });
  fx.rings.push({ x, y, radius: 10, grow: radius * 4, life: 0.35, max: 0.35 });
  fx.rings.push({ x, y, radius: 6, grow: radius * 2.2, life: 0.6, max: 0.6, dust: true });
  sparks(fx, x, y, 46, 620);
  for (let i = 0; i < 18; i += 1) {
    const a = r.range(-Math.PI, 0);
    const v = r.range(200, 520);
    emit(fx, { kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: r.range(0.7, 1.3), max: 1.3, size: r.range(1.6, 2.8), colour: '#ffd27a', gravity: 420 });
  }
  for (let i = 0; i < 26; i += 1) {
    const a = r.range(0, Math.PI * 2);
    const v = r.range(30, 200);
    emit(fx, { kind: 'smoke', x: x + r.range(-10, 10), y: y + r.range(-10, 10), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: r.range(1.1, 2.2), max: 2.2, size: r.range(12, 24), colour: r.chance(0.5) ? '#7a6f63' : '#a49582', gravity: -40 });
  }
  for (let i = 0; i < 22; i += 1) {
    const a = r.range(0, Math.PI * 2);
    emit(fx, { kind: 'fire', x, y, vx: Math.cos(a) * r.range(60, 200), vy: Math.sin(a) * r.range(60, 200) - 60, life: r.range(0.35, 0.85), max: 0.85, size: r.range(14, 30), colour: '#ff9a3a', gravity: -90 });
  }
}

function chips(fx, e, colour) {
  const r = fx.random;
  for (let i = 0; i < 12; i += 1) {
    const dx = e.x - e.fromX;
    const dy = e.y - e.fromY;
    const d = Math.hypot(dx, dy) || 1;
    const v = r.range(150, 520);
    emit(fx, {
      kind: 'chip',
      x: e.x + r.range(-e.width / 3, e.width / 3),
      y: e.y + r.range(-e.height / 3, e.height / 3),
      vx: (dx / d) * v + r.range(-160, 160),
      vy: (dy / d) * v - r.range(120, 380),
      life: r.range(1.2, 2.2),
      max: 2.2,
      size: r.range(4, 9),
      colour: colour ?? e.tint ?? '#a39b8c',
      rot: r.range(0, 6),
      vr: r.range(-12, 12),
      gravity: 980,
    });
  }
  dust(fx, e.x, e.y, 6, 18, '#bdb09a');
}

/** Exhaust from every firing thruster and sparks off every lit fuse, once a frame. */
export function emitContinuous(fx, run) {
  const r = fx.random;
  for (const link of run.thrusters) {
    if (!link.firing || link.broken) continue;
    const dx = link.a.x - link.b.x;
    const dy = link.a.y - link.b.y;
    const l = Math.hypot(dx, dy) || 1;
    emit(fx, { kind: 'smoke', x: link.a.x + (dx / l) * 30, y: link.a.y + (dy / l) * 30, vx: (dx / l) * 160 + r.range(-30, 30), vy: (dy / l) * 160 + r.range(-30, 30), life: 0.9, max: 0.9, size: r.range(6, 12), colour: '#cfc6b8', gravity: -30 });
  }
  for (const charge of run.charges) {
    if (charge.kind !== 'bomb' || charge.spent || !charge.nodes[0].alive) continue;
    const n = charge.nodes[0];
    if (r.chance(0.7)) emit(fx, { kind: 'spark', x: n.x + 6, y: n.y - 22 + 10 * (1 - charge.fuse / charge.fuseTotal), vx: r.range(-60, 60), vy: r.range(-120, -20), life: 0.25, max: 0.25, size: 1.4, colour: '#ffe39a', gravity: 300 });
  }
}

/** Advance every particle by `dt`; chips and splinters land on `terrain` and come to rest. */
export function updateEffects(fx, dt, terrain = null) {
  for (const p of fx.particles) {
    p.life -= dt;
    if (p.resting) continue;
    p.vy += p.gravity * dt;
    p.vx *= 1 - (p.kind === 'smoke' || p.kind === 'puff' ? 1.6 : 0.4) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.vr) p.rot += p.vr * dt;
    if (terrain && (p.kind === 'chip' || p.kind === 'shard') && p.vy > 0 && insideRock(terrain, p.x, p.y)) {
      p.y -= p.vy * dt;
      p.vy *= -0.25;
      p.vx *= 0.5;
      p.vr *= 0.5;
      if (Math.abs(p.vy) < 40) {
        p.resting = true;
        p.life = Math.min(p.life + 1.5, p.max);
      }
    }
  }
  fx.particles = fx.particles.filter((p) => p.life > 0);
  for (const f of fx.flashes) {
    f.life -= dt;
    if (f.rise) f.y -= f.rise * dt;
  }
  fx.flashes = fx.flashes.filter((f) => f.life > 0);
  for (const ring of fx.rings) {
    ring.life -= dt;
    ring.radius += ring.grow * dt;
  }
  fx.rings = fx.rings.filter((ring) => ring.life > 0);
}

/** Draw the particles (world transform applied): smoke under, sparks and flashes added on top. */
export function drawEffects(ctx, fx) {
  for (const p of fx.particles) {
    const t = p.life / p.max;
    if (p.kind === 'smoke' || p.kind === 'puff') {
      ctx.globalAlpha = Math.max(0, t) * (p.kind === 'smoke' ? 0.42 : 0.45);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - t * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'shard' || p.kind === 'chip') {
      ctx.globalAlpha = Math.min(1, t * 3);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.colour;
      if (p.kind === 'chip') {
        ctx.beginPath();
        ctx.moveTo(-p.size / 2, -p.size / 3);
        ctx.lineTo(p.size / 2, -p.size / 2);
        ctx.lineTo(p.size / 3, p.size / 2);
        ctx.lineTo(-p.size / 2, p.size / 3);
        ctx.fill();
      } else ctx.fillRect(-p.size / 2, -1, p.size, 2.2);
      ctx.restore();
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const p of fx.particles) {
    const t = p.life / p.max;
    if (p.kind === 'spark') {
      ctx.globalAlpha = Math.max(0, t);
      ctx.strokeStyle = p.colour;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
    } else if (p.kind === 'fire') {
      ctx.globalAlpha = Math.max(0, t) * 0.8;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
      g.addColorStop(0, 'rgba(255,240,180,1)');
      g.addColorStop(0.4, 'rgba(255,150,50,0.8)');
      g.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const f of fx.flashes) {
    ctx.globalAlpha = f.life / f.max;
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
    g.addColorStop(0, 'rgba(255,250,220,1)');
    g.addColorStop(0.35, 'rgba(255,190,90,0.7)');
    g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  for (const ring of fx.rings) {
    ctx.globalAlpha = (ring.life / ring.max) * (ring.dust ? 0.35 : 0.7);
    ctx.strokeStyle = ring.dust ? '#d9c7a6' : '#fff1d0';
    ctx.lineWidth = ring.dust ? 10 : 3;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
