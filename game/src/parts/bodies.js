// Factories for every physical thing in Rivetfall: wheels, crates, stone blocks, boulders, bombs,
// TNT, balloons and thrusters. Each one adds its nodes and links to a physics world and returns a
// record the run keeps (for motors, fuses, goals and drawing).

import { addLink, addMass, addNode, letPass, newGroup } from '../physics/world.js';
import { MATERIALS } from './materials.js';

const FRAME = MATERIALS.frame;
const ROPE = MATERIALS.rope;

/** Wheel sizes the toolbar offers. */
export const WHEEL = { radius: 22, rimMass: 2.2, torque: 110000, maxSpin: 18 };

/**
 * A wheel around `hub` (an existing node, so a wheel placed on a joint is an axle). Rim nodes
 * grip the ground; spokes and the rim are a rigid frame that collides with everything else.
 */
export function makeWheel(world, hub, options = {}) {
  const radius = options.radius ?? WHEEL.radius;
  const count = radius < 20 ? 12 : 16;
  const group = newGroup(world, false);
  if (hub.group !== 0) letPass(world, group, hub.group);
  const rims = [];
  const rimMass = (options.rimMass ?? WHEEL.rimMass) / count;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    rims.push(
      addNode(world, hub.x + Math.cos(angle) * radius, hub.y + Math.sin(angle) * radius, rimMass, {
        radius: 3.5,
        group,
        friction: 1.15,
        kind: 'tyre',
        hub,
      }),
    );
  }
  const links = [];
  for (let i = 0; i < count; i += 1) {
    links.push(addLink(world, rims[i], rims[(i + 1) % count], FRAME, { group, kind: 'rim', thick: 2.5 }));
    links.push(addLink(world, hub, rims[i], FRAME, { group, kind: 'spoke', collide: false }));
    links.push(addLink(world, rims[i], rims[(i + 4) % count], FRAME, { group, kind: 'brace', collide: false }));
  }
  addMass(hub, 0.6);
  return {
    kind: 'wheel',
    hub,
    rims,
    links,
    radius,
    motor: options.motor ?? false,
    torque: options.torque ?? WHEEL.torque,
    maxSpin: options.maxSpin ?? WHEEL.maxSpin,
    spin: 0,
    tint: options.tint ?? null,
  };
}

/**
 * A rectangular body of four corner nodes, its four edges and both diagonals: crates, stone
 * blocks, planks and TNT. `kind` picks how it is drawn and how it breaks.
 */
export function makeBox(world, cx, cy, width, height, mass, options = {}) {
  const kind = options.kind ?? 'crate';
  const group = options.group ?? newGroup(world, false);
  const angle = options.angle ?? 0;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const skin = 2.5;
  const hw = width / 2 - skin;
  const hh = height / 2 - skin;
  const corners = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([x, y]) =>
    addNode(world, cx + x * cos - y * sin, cy + x * sin + y * cos, mass / 4, {
      radius: 3,
      group,
      friction: options.friction ?? 0.75,
      kind: `${kind}-corner`,
      vx: options.vx ?? 0,
      vy: options.vy ?? 0,
    }),
  );
  const strength = options.strength ?? Infinity;
  const frame = { group, kind, strength };
  const links = [];
  for (let i = 0; i < 4; i += 1) links.push(addLink(world, corners[i], corners[(i + 1) % 4], FRAME, { ...frame, thick: skin }));
  links.push(addLink(world, corners[0], corners[2], FRAME, { ...frame, collide: false }));
  links.push(addLink(world, corners[1], corners[3], FRAME, { ...frame, collide: false }));
  return { kind, nodes: corners, links, width, height, group, tint: options.tint ?? null, label: options.label ?? null };
}

/** A wooden shipping crate: light, breakable by blasts. */
export function makeCrate(world, x, y, size = 34, options = {}) {
  return makeBox(world, x, y, size, size, options.mass ?? 3, { ...options, kind: 'crate', strength: options.strength ?? 200000 });
}

/** A dressed stone block: heavy and unbreakable, the tower-builder's brick. */
export function makeStone(world, x, y, width = 40, height = 28, options = {}) {
  return makeBox(world, x, y, width, height, options.mass ?? (width * height) / 140, { ...options, kind: 'stone', friction: 0.85 });
}

/** A long timber plank, for floors in towers and the like. */
export function makePlank(world, x, y, width = 110, height = 12, options = {}) {
  return makeBox(world, x, y, width, height, options.mass ?? width / 40, { ...options, kind: 'plank', strength: 200000 });
}

/** A boulder: one heavy round node that rolls and crushes. */
export function makeBoulder(world, x, y, options = {}) {
  const node = addNode(world, x, y, options.mass ?? 14, {
    radius: options.radius ?? 17,
    group: newGroup(world, false),
    friction: 0.7,
    kind: 'boulder',
    vx: options.vx ?? 0,
    vy: options.vy ?? 0,
  });
  return { kind: 'boulder', nodes: [node] };
}

/** A round black bomb with a lit fuse: blows `fuse` seconds after it is placed. */
export function makeBomb(world, x, y, options = {}) {
  const node = addNode(world, x, y, 2.2, { radius: 10, group: newGroup(world, false), friction: 0.5, kind: 'bomb', vx: options.vx ?? 0, vy: options.vy ?? 0 });
  return { kind: 'bomb', nodes: [node], fuse: options.fuse ?? 2.4, fuseTotal: options.fuse ?? 2.4, radius: 150, power: 2600, spent: false };
}

/** A TNT crate: waits for the detonator (or another blast), then blows hard. */
export function makeTnt(world, x, y, options = {}) {
  const box = makeBox(world, x, y, 30, 30, 2.5, { ...options, kind: 'tnt', strength: 200000 });
  return { ...box, kind: 'tnt', fuse: null, radius: 190, power: 2400, spent: false };
}

/** A balloon tethered by rope to `anchor`; its lift carries about `lift` mass units. */
export function makeBalloon(world, anchor, options = {}) {
  const lift = options.lift ?? 4;
  const height = options.height ?? 70;
  const tint = options.tint ?? '#e8553a';
  const node = addNode(world, anchor.x + (options.dx ?? 0), anchor.y - height, 0.25, {
    radius: 16,
    group: newGroup(world, false),
    friction: 0.2,
    kind: 'balloon',
    lift: lift * 980,
    drag: 3,
    tag: { tint },
  });
  const tether = addLink(world, anchor, node, ROPE, { group: node.group, kind: 'tether', strength: 80000 });
  return { kind: 'balloon', node, tether, tint, lift: lift * 980, venting: false };
}

/** A thruster housing from nozzle `a` to nose `b`; while fired it pushes toward `b`. */
export function makeThruster(world, a, b, options = {}) {
  const link = addLink(world, a, b, FRAME, { kind: 'thruster', strength: 200000, thick: 5 });
  addMass(a, 0.7);
  addMass(b, 0.7);
  link.thrust = options.thrust ?? 5200;
  link.fuel = options.fuel ?? Infinity;
  link.fuelTotal = link.fuel;
  link.firing = false;
  return { kind: 'thruster', link };
}
