// The simulation: point masses (nodes) joined by links, stepped with small-step XPBD. Every frame
// is split into SUBSTEPS; each sub-step integrates the nodes, solves each link once and resolves
// the contacts found for that frame. A link's force comes straight out of its XPBD multiplier, so
// the load a beam carries is real, is shown as stress, and snaps the beam when it passes its
// strength. The world knows nothing about drawing or the DOM, so it also runs under Node.

import { DAMPING, GRAVITY, KILL_MARGIN, LOAD_SMOOTHING, STEP, SUBSTEPS } from '../core/config.js';
import { findContacts, solveContacts } from './contacts.js';

let nextId = 1;
/** Share of a rigid link's stretching speed removed each sub-step. */
const LINK_DAMPING = 0.5;
/** Seconds after the jacks are down before any link may snap: the build takes its own weight first. */
const SETTLE_GRACE = 0.25;

/** An empty world over `terrain` (a list of solid polygons, each a flat [x0, y0, x1, y1, ...]). */
export function createPhysicsWorld(terrain = [], bounds = { width: 2000, height: 1200 }) {
  const world = {
    nodes: [],
    links: [],
    terrain: terrain.map(preparePolygon),
    bounds,
    /** Groups whose members do not collide with each other (one player build, one wheel). */
    solidGroups: new Set(),
    /** Pairs of groups that pass through each other (a wheel and the vehicle it is mounted on). */
    passPairs: new Set(),
    events: [],
    time: 0,
    frame: 0,
    /** Contacts found at the start of the frame: [node, link] pairs and [node, polygon] pairs. */
    contacts: { links: [], polys: [] },
    actuators: [],
    /** Fires that burn on (node, seconds left) for the effects layer. */
    timers: [],
    /** Seconds over which gravity eases in at the start of a run, as the build's jacks come down. */
    settle: 0.4,
  };
  return world;
}

/** Precomputed edges and bounds of a solid polygon. */
function preparePolygon(points) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < points.length; i += 2) {
    minX = Math.min(minX, points[i]);
    maxX = Math.max(maxX, points[i]);
    minY = Math.min(minY, points[i + 1]);
    maxY = Math.max(maxY, points[i + 1]);
  }
  return { points, minX, minY, maxX, maxY, friction: 0.9 };
}

/** A new group id; `selfCollide` false makes its members pass through each other. */
export function newGroup(world, selfCollide = false) {
  const id = nextId++;
  if (!selfCollide) world.solidGroups.add(id);
  return id;
}

/** Let groups `a` and `b` pass through each other. */
export function letPass(world, a, b) {
  world.passPairs.add(groupPairKey(a, b));
}

/** The key of an unordered pair of groups. */
export function groupPairKey(a, b) {
  return a < b ? a * 1048576 + b : b * 1048576 + a;
}

/**
 * Add a node. `mass` 0 or Infinity pins it in place (an anchor). Options: radius, group,
 * collide, friction, kind (what it is, for drawing), hub (a node whose links it ignores),
 * lift (an upward force, balloons), tag (anything the owner wants back).
 */
export function addNode(world, x, y, mass, options = {}) {
  const pinned = !(mass > 0) || mass === Infinity;
  const node = {
    id: nextId++,
    x,
    y,
    px: x,
    py: y,
    vx: options.vx ?? 0,
    vy: options.vy ?? 0,
    fx: 0,
    fy: 0,
    mass: pinned ? Infinity : mass,
    w: pinned ? 0 : 1 / mass,
    radius: options.radius ?? 4,
    group: options.group ?? 0,
    collide: options.collide ?? true,
    friction: options.friction ?? 0.6,
    kind: options.kind ?? 'joint',
    hub: options.hub ?? null,
    lift: options.lift ?? 0,
    drag: options.drag ?? 0,
    tag: options.tag ?? null,
    alive: true,
    links: [],
    impactCooldown: 0,
    spin: 0,
  };
  world.nodes.push(node);
  return node;
}

/** Add `mass` to a node (a beam's half share), keeping pinned nodes pinned. */
export function addMass(node, mass) {
  if (node.w === 0) return;
  node.mass += mass;
  node.w = 1 / node.mass;
}

/**
 * Join two nodes. `material` gives strength, compliance, thickness and whether it collides;
 * options may override rest length, group and kind and attach a tag.
 */
export function addLink(world, a, b, material, options = {}) {
  const rest = options.rest ?? Math.hypot(b.x - a.x, b.y - a.y);
  const link = {
    id: nextId++,
    a,
    b,
    rest,
    material,
    compliance: options.compliance ?? material.compliance,
    strength: options.strength ?? material.strength,
    tensionOnly: material.tensionOnly,
    collide: options.collide ?? material.collide,
    thick: options.thick ?? material.thick,
    group: options.group ?? a.group,
    kind: options.kind ?? material.id,
    tag: options.tag ?? null,
    force: 0,
    forceSum: 0,
    load: 0,
    broken: false,
    thrust: 0,
  };
  a.links.push(link);
  b.links.push(link);
  world.links.push(link);
  return link;
}

/** Break a link now: it is removed at the end of the frame and an event tells effects and sound. */
export function breakLink(world, link, cause = 'load') {
  if (link.broken) return;
  link.broken = true;
  const x = (link.a.x + link.b.x) / 2;
  const y = (link.a.y + link.b.y) / 2;
  world.events.push({ type: 'snap', x, y, link, cause, material: link.material.id });
}

/** Remove a node and every link on it (no event: the caller decides what that looks like). */
export function removeNode(world, node) {
  node.alive = false;
  for (const link of node.links) link.broken = true;
}

/** Advance the world by one fixed frame. */
export function stepWorld(world) {
  const h = STEP / SUBSTEPS;
  for (const actuator of world.actuators) actuator.apply(world, STEP);
  findContacts(world);
  for (const link of world.links) link.forceSum = 0;

  for (let s = 0; s < SUBSTEPS; s += 1) {
    integrate(world, h);
    solveLinks(world, h);
    solveContacts(world, h);
    updateVelocities(world, h);
    dampLinks(world);
  }

  settleLoads(world);
  world.time += STEP;
  world.frame += 1;
  sweep(world);
}

/** Move every free node by its velocity after gravity, lift and the frame's applied forces. */
function integrate(world, h) {
  const nodes = world.nodes;
  const ease = world.settle > 0 ? Math.min(1, world.time / world.settle) : 1;
  const g = GRAVITY * ease;
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i];
    if (n.w === 0 || !n.alive) {
      n.px = n.x;
      n.py = n.y;
      continue;
    }
    n.vx += n.fx * n.w * h;
    n.vy += (g + (n.fy - n.lift * ease) * n.w) * h;
    // Drag is a force against velocity (balloons have a lot of it for very little mass).
    const keep = n.drag > 0 ? DAMPING * Math.max(0, 1 - n.drag * n.w * h) : DAMPING;
    n.vx *= keep;
    n.vy *= keep;
    n.px = n.x;
    n.py = n.y;
    n.x += n.vx * h;
    n.y += n.vy * h;
  }
}

/** One XPBD pass over the links; each link's force this sub-step is its multiplier over h². */
function solveLinks(world, h) {
  const links = world.links;
  const h2 = h * h;
  for (let i = 0; i < links.length; i += 1) {
    const link = links[i];
    if (link.broken) continue;
    const a = link.a;
    const b = link.b;
    const wsum = a.w + b.w;
    if (wsum === 0) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length < 1e-6) continue;
    // A piston's length runs at its rate a little every sub-step, never in one jump.
    if (link.restRate) link.rest = Math.min(link.restMax, Math.max(link.restMin, link.rest + link.restRate * h));
    const c = length - link.rest;
    if (link.tensionOnly && c <= 0) continue;
    const alpha = link.compliance / h2;
    const lambda = -c / (wsum + alpha);
    const nx = dx / length;
    const ny = dy / length;
    a.x -= a.w * lambda * nx;
    a.y -= a.w * lambda * ny;
    b.x += b.w * lambda * nx;
    b.y += b.w * lambda * ny;
    link.forceSum -= lambda / h2;
  }
}

/** Velocities follow the positions the solver settled on. */
function updateVelocities(world, h) {
  const nodes = world.nodes;
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i];
    if (n.w === 0) continue;
    n.vx = (n.x - n.px) / h;
    n.vy = (n.y - n.py) / h;
  }
}

/**
 * Damp each rigid link's stretching velocity (the speed its two ends part or close), so a stiff
 * truss settles instead of ringing; motion across the link is left alone.
 */
function dampLinks(world) {
  const links = world.links;
  for (let i = 0; i < links.length; i += 1) {
    const link = links[i];
    if (link.broken || link.compliance > 1e-4) continue;
    const a = link.a;
    const b = link.b;
    const wsum = a.w + b.w;
    if (wsum === 0) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length < 1e-6) continue;
    const nx = dx / length;
    const ny = dy / length;
    const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (link.tensionOnly && closing < 0) continue;
    const impulse = (closing * LINK_DAMPING) / wsum;
    a.vx += nx * impulse * a.w;
    a.vy += ny * impulse * a.w;
    b.vx -= nx * impulse * b.w;
    b.vy -= ny * impulse * b.w;
  }
}

/** Average each link's force over the frame, smooth it, and snap the links it overloads. */
function settleLoads(world) {
  for (const link of world.links) {
    if (link.broken) continue;
    link.force = link.forceSum / SUBSTEPS;
    const magnitude = Math.abs(link.force);
    link.load += (magnitude - link.load) * LOAD_SMOOTHING;
    if (link.load > link.strength && world.time > world.settle + SETTLE_GRACE) breakLink(world, link, 'load');
  }
  for (const n of world.nodes) {
    n.fx = 0;
    n.fy = 0;
    if (n.impactCooldown > 0) n.impactCooldown -= STEP;
  }
}

/** Drop broken links and dead or fallen nodes. */
function sweep(world) {
  const floor = world.bounds.height + KILL_MARGIN;
  let removedLinks = false;
  for (const n of world.nodes) {
    if (n.alive && (n.y > floor || n.x < -KILL_MARGIN || n.x > world.bounds.width + KILL_MARGIN || n.y < -2 * KILL_MARGIN)) {
      removeNode(world, n);
    }
  }
  for (const link of world.links) if (link.broken) removedLinks = true;
  if (removedLinks) {
    world.links = world.links.filter((link) => !link.broken);
    for (const n of world.nodes) if (n.links.some((link) => link.broken)) n.links = n.links.filter((link) => !link.broken);
  }
  if (world.nodes.some((n) => !n.alive)) world.nodes = world.nodes.filter((n) => n.alive);
}

/** Total kinetic energy, used by goals to tell when a scene has settled. */
export function kineticEnergy(world) {
  let energy = 0;
  for (const n of world.nodes) if (n.w > 0) energy += 0.5 * n.mass * (n.vx * n.vx + n.vy * n.vy);
  return energy;
}

/** The free node nearest (x, y) within `reach`, or null. */
export function nearestNode(world, x, y, reach, filter = null) {
  let best = null;
  let bestDistance = reach * reach;
  for (const n of world.nodes) {
    if (n.w === 0 || (filter && !filter(n))) continue;
    const d = (n.x - x) ** 2 + (n.y - y) ** 2;
    if (d < bestDistance) {
      bestDistance = d;
      best = n;
    }
  }
  return best;
}
