// Contacts: nodes are circles, links are capsules, terrain is solid polygons. Once a frame the
// broad phase (a spatial hash over link bounds) lists the node-link and node-polygon pairs close
// enough to touch this frame; every sub-step then pushes overlapping pairs apart and applies
// Coulomb friction to the sliding between them. A hard hit is reported as an 'impact' event.

import { CONTACT_MARGIN, HASH_CELL, STEP } from '../core/config.js';
import { groupPairKey } from './world.js';

/**
 * A contact cancels the approach it sees each sub-step in full, but clears overlap left over (a
 * block placed half inside another) no faster than this separation speed, in px/s, so overlaps
 * ease apart instead of throwing parts across the yard and loading beams with phantom impacts.
 */
const MAX_SEPARATION = 30;
const hash = new Map();
let stamp = 1;

/** Rebuild the frame's contact lists. */
export function findContacts(world) {
  const pairsLinks = world.contacts.links;
  const pairsPolys = world.contacts.polys;
  pairsLinks.length = 0;
  pairsPolys.length = 0;
  hash.clear();

  for (const link of world.links) {
    if (!link.collide || link.broken) continue;
    const pad = link.thick + CONTACT_MARGIN;
    const x0 = Math.floor((Math.min(link.a.x, link.b.x) - pad) / HASH_CELL);
    const x1 = Math.floor((Math.max(link.a.x, link.b.x) + pad) / HASH_CELL);
    const y0 = Math.floor((Math.min(link.a.y, link.b.y) - pad) / HASH_CELL);
    const y1 = Math.floor((Math.max(link.a.y, link.b.y) + pad) / HASH_CELL);
    for (let cx = x0; cx <= x1; cx += 1) {
      for (let cy = y0; cy <= y1; cy += 1) {
        const key = cx * 73856093 + cy * 19349663;
        let cell = hash.get(key);
        if (!cell) {
          cell = [];
          hash.set(key, cell);
        }
        cell.push(link);
      }
    }
  }

  for (const n of world.nodes) {
    if (!n.collide || !n.alive) continue;
    const speed = Math.hypot(n.vx, n.vy) * STEP;
    const reach = n.radius + CONTACT_MARGIN + speed;
    if (n.w > 0) {
      for (const poly of world.terrain) {
        if (n.x + reach < poly.minX || n.x - reach > poly.maxX || n.y + reach < poly.minY || n.y - reach > poly.maxY) continue;
        pairsPolys.push(n, poly);
      }
    }
    stamp += 1;
    const x0 = Math.floor((n.x - reach) / HASH_CELL);
    const x1 = Math.floor((n.x + reach) / HASH_CELL);
    const y0 = Math.floor((n.y - reach) / HASH_CELL);
    const y1 = Math.floor((n.y + reach) / HASH_CELL);
    for (let cx = x0; cx <= x1; cx += 1) {
      for (let cy = y0; cy <= y1; cy += 1) {
        const cell = hash.get(cx * 73856093 + cy * 19349663);
        if (!cell) continue;
        for (const link of cell) {
          if (link.seen === stamp) continue;
          link.seen = stamp;
          if (!mayTouch(world, n, link)) continue;
          if (n.w === 0 && link.a.w === 0 && link.b.w === 0) continue;
          const t = closestT(n.x, n.y, link);
          const cx2 = link.a.x + (link.b.x - link.a.x) * t;
          const cy2 = link.a.y + (link.b.y - link.a.y) * t;
          const limit = reach + link.thick;
          if ((n.x - cx2) ** 2 + (n.y - cy2) ** 2 > limit * limit) continue;
          pairsLinks.push(n, link);
        }
      }
    }
  }
}

/** Whether node `n` may collide with `link` at all. */
function mayTouch(world, n, link) {
  if (link.a === n || link.b === n) return false;
  if (n.group !== 0 && n.group === link.group && world.solidGroups.has(n.group)) return false;
  if (n.hub !== null && (link.a === n.hub || link.b === n.hub)) return false;
  if (link.a.hub === n || link.b.hub === n) return false;
  if (world.passPairs.size > 0 && n.group !== link.group && world.passPairs.has(groupPairKey(n.group, link.group))) return false;
  return true;
}

/** The parameter in [0, 1] of the point on `link` closest to (x, y). */
function closestT(x, y, link) {
  const dx = link.b.x - link.a.x;
  const dy = link.b.y - link.a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-9) return 0;
  const t = ((x - link.a.x) * dx + (y - link.a.y) * dy) / len2;
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

/** Resolve this frame's contacts once (called every sub-step). */
export function solveContacts(world, h) {
  const polys = world.contacts.polys;
  for (let i = 0; i < polys.length; i += 2) solveTerrain(world, polys[i], polys[i + 1], h);
  const links = world.contacts.links;
  for (let i = 0; i < links.length; i += 2) {
    const link = links[i + 1];
    if (!link.broken) solveNodeLink(world, links[i], link, h);
  }
}

/** Push node `n` out of a solid polygon (or off its surface) and apply ground friction. */
function solveTerrain(world, n, poly, h) {
  const p = poly.points;
  let bestD2 = Infinity;
  let qx = 0;
  let qy = 0;
  let inside = false;
  const count = p.length;
  for (let i = 0, j = count - 2; i < count; j = i, i += 2) {
    const ax = p[j];
    const ay = p[j + 1];
    const bx = p[i];
    const by = p[i + 1];
    if ((ay > n.y) !== (by > n.y) && n.x < ((bx - ax) * (n.y - ay)) / (by - ay) + ax) inside = !inside;
    const ex = bx - ax;
    const ey = by - ay;
    const len2 = ex * ex + ey * ey;
    let t = len2 > 0 ? ((n.x - ax) * ex + (n.y - ay) * ey) / len2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const cx = ax + ex * t;
    const cy = ay + ey * t;
    const d2 = (n.x - cx) ** 2 + (n.y - cy) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      qx = cx;
      qy = cy;
    }
  }
  const d = Math.sqrt(bestD2);
  if (!inside && d >= n.radius) return;
  let nx;
  let ny;
  if (d < 1e-6) {
    nx = 0;
    ny = -1;
  } else if (inside) {
    nx = (qx - n.x) / d;
    ny = (qy - n.y) / d;
  } else {
    nx = (n.x - qx) / d;
    ny = (n.y - qy) / d;
  }
  // Cancel this sub-step's approach in full; clear older overlap no faster than MAX_SEPARATION.
  const overlap = inside ? d + n.radius : n.radius - d;
  const separating = (n.x - n.px) * nx + (n.y - n.py) * ny;
  const cancel = Math.min(Math.max(0, -separating), overlap);
  const resolve = Math.min(overlap - cancel, Math.max(0, MAX_SEPARATION * h - Math.max(0, separating)));
  const depth = cancel;
  reportImpact(world, n, nx, ny, h, null);
  n.x += nx * (cancel + resolve);
  n.y += ny * (cancel + resolve);
  // Friction: cancel the sliding this sub-step, up to mu times the push-out.
  const sx = n.x - n.px;
  const sy = n.y - n.py;
  const along = sx * -ny + sy * nx;
  const mu = Math.min(n.friction, poly.friction);
  const limit = mu * depth;
  const cut = Math.abs(along) <= limit ? along : Math.sign(along) * limit;
  n.x -= -ny * cut;
  n.y -= nx * cut;
}

/** Push node `n` and the two ends of `link` apart where the circle overlaps the capsule. */
function solveNodeLink(world, n, link, h) {
  const a = link.a;
  const b = link.b;
  const t = closestT(n.x, n.y, link);
  const cx = a.x + (b.x - a.x) * t;
  const cy = a.y + (b.y - a.y) * t;
  let dx = n.x - cx;
  let dy = n.y - cy;
  const d = Math.sqrt(dx * dx + dy * dy);
  const reach = n.radius + link.thick;
  if (d >= reach) return;
  if (d < 1e-6) {
    dx = -(b.y - a.y);
    dy = b.x - a.x;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
  } else {
    dx /= d;
    dy /= d;
  }
  const wa = a.w * (1 - t);
  const wb = b.w * t;
  const wsum = n.w + wa * (1 - t) + wb * t;
  if (wsum === 0) return;
  const relX = n.x - n.px - ((a.x - a.px) * (1 - t) + (b.x - b.px) * t);
  const relY = n.y - n.py - ((a.y - a.py) * (1 - t) + (b.y - b.py) * t);
  const separating = relX * dx + relY * dy;
  const overlap = reach - d;
  const cancel = Math.min(Math.max(0, -separating), overlap);
  const resolve = Math.min(overlap - cancel, Math.max(0, MAX_SEPARATION * h - Math.max(0, separating)));
  const depth = cancel;
  reportImpact(world, n, dx, dy, h, link);
  const lambda = (cancel + resolve) / wsum;
  n.x += dx * lambda * n.w;
  n.y += dy * lambda * n.w;
  a.x -= dx * lambda * wa;
  a.y -= dy * lambda * wa;
  b.x -= dx * lambda * wb;
  b.y -= dy * lambda * wb;

  // Friction on the relative sliding between the node and the contact point on the link.
  const rvx = n.x - n.px - ((a.x - a.px) * (1 - t) + (b.x - b.px) * t);
  const rvy = n.y - n.py - ((a.y - a.py) * (1 - t) + (b.y - b.py) * t);
  const along = rvx * -dy + rvy * dx;
  const mu = Math.min(n.friction, 0.8);
  const limit = mu * depth;
  const cut = (Math.abs(along) <= limit ? along : Math.sign(along) * limit) / wsum;
  n.x -= -dy * cut * n.w;
  n.y -= dx * cut * n.w;
  a.x += -dy * cut * wa;
  a.y += dx * cut * wa;
  b.x += -dy * cut * wb;
  b.y += dx * cut * wb;
}

/** A node arriving fast along the contact normal makes an impact event (for dust and sound). */
function reportImpact(world, n, nx, ny, h, link) {
  if (n.impactCooldown > 0 || n.w === 0) return;
  const approach = -((n.x - n.px) * nx + (n.y - n.py) * ny) / h;
  if (approach < 340) return;
  n.impactCooldown = 0.25;
  world.events.push({ type: 'impact', x: n.x - nx * n.radius, y: n.y - ny * n.radius, speed: approach, mass: n.mass, kind: n.kind, onLink: link !== null });
}
