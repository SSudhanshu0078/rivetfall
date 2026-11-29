// Explosions: a radial kick to every node in range, falling off with distance and shared by mass,
// snapping the links nearest the blast, popping balloons and setting off any TNT it reaches.

import { breakLink } from './world.js';

/** Share of the blast radius inside which stone, planks and crates shatter outright. */
const SHATTER = 0.45;
const SHATTERS = new Set(['stone-corner', 'plank-corner', 'crate-corner']);

/** Blow up at (x, y). `charges` is the run's list of fused charges, so TNT can chain. */
export function explode(world, x, y, radius, power, charges = []) {
  world.events.push({ type: 'boom', x, y, radius, power });
  shatterNear(world, x, y, radius * SHATTER);
  for (const n of world.nodes) {
    if (!n.alive || n.w === 0) continue;
    const dx = n.x - x;
    const dy = n.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius) continue;
    if (n.kind === 'balloon') {
      n.alive = false;
      for (const link of n.links) link.broken = true;
      world.events.push({ type: 'pop', x: n.x, y: n.y, tint: n.tag?.tint ?? '#e8553a' });
      continue;
    }
    const falloff = 1 - d / radius;
    const kick = (power * falloff * falloff) / Math.sqrt(n.mass);
    const ux = d > 1e-3 ? dx / d : 0;
    const uy = d > 1e-3 ? dy / d : -1;
    n.vx += ux * kick;
    n.vy += uy * kick - kick * 0.25;
    n.px = n.x - n.vx / 60;
    n.py = n.y - n.vy / 60;
  }
  for (const link of world.links) {
    if (link.broken || link.material.id === 'frame' && link.strength === Infinity && link.kind !== 'crate') continue;
    const mx = (link.a.x + link.b.x) / 2;
    const my = (link.a.y + link.b.y) / 2;
    const d = Math.hypot(mx - x, my - y);
    const reach = radius * (link.material.id === 'steel' ? 0.32 : 0.55);
    if (d < reach) breakLink(world, link, 'blast');
  }
  triggerCharges(x, y, radius, charges);
}

/**
 * Blocks whose centre is within `reach` of the blast are blown to pieces: their nodes go, and a
 * 'shatter' event hands their size and kind to the effects layer for debris.
 */
function shatterNear(world, x, y, reach) {
  const blocks = new Map();
  for (const n of world.nodes) {
    if (!n.alive || !SHATTERS.has(n.kind)) continue;
    if (Math.abs(n.x - x) > reach + 60 || Math.abs(n.y - y) > reach + 60) continue;
    if (!blocks.has(n.group)) blocks.set(n.group, []);
    blocks.get(n.group).push(n);
  }
  for (const nodes of blocks.values()) {
    if (nodes.length !== 4) continue;
    const cx = (nodes[0].x + nodes[1].x + nodes[2].x + nodes[3].x) / 4;
    const cy = (nodes[0].y + nodes[1].y + nodes[2].y + nodes[3].y) / 4;
    if (Math.hypot(cx - x, cy - y) > reach) continue;
    const width = Math.hypot(nodes[1].x - nodes[0].x, nodes[1].y - nodes[0].y) + 5;
    const height = Math.hypot(nodes[3].x - nodes[0].x, nodes[3].y - nodes[0].y) + 5;
    for (const n of nodes) {
      n.alive = false;
      for (const link of n.links) link.broken = true;
    }
    world.events.push({ type: 'shatter', x: cx, y: cy, width, height, kind: nodes[0].kind.replace('-corner', ''), fromX: x, fromY: y, tint: nodes[0].tag?.tint ?? null });
  }
}

/** Light the fuse of every waiting charge the blast reaches. */
function triggerCharges(x, y, radius, charges) {
  for (const charge of charges) {
    if (charge.spent || charge.fuse !== null) continue;
    const c = charge.nodes[0];
    if (Math.hypot(c.x - x, c.y - y) < radius * 0.9) charge.fuse = 0.1 + 0.002 * (Math.hypot(c.x - x, c.y - y) % 25);
  }
}
