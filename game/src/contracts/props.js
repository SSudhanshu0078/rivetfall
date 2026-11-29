// Contract props: the things a contract puts in the world besides the player's build. The Ridley
// & Sons delivery truck, stone-and-plank towers, cargo crates the player must carry, and the flags
// and zones a goal is judged against.

import { addJoint, addPart } from '../build/blueprint.js';
import { addLink, addMass, addNode, newGroup } from '../physics/world.js';
import { MATERIALS } from '../parts/materials.js';
import { makePlank, makeStone, makeWheel } from '../parts/bodies.js';
import { centreOf } from '../physics/actuators.js';

/**
 * The delivery truck: a rigid flatbed body on two driven wheels, its wheel hubs braced to the
 * frame. `x` is its centre and `groundY` the surface it stands on. Returns the truck record.
 */
export function buildTruck(run, x, groundY, options = {}) {
  const world = run.world;
  const group = newGroup(world, false);
  const wheelRadius = 22;
  const hubY = groundY - wheelRadius - 3.6;
  const bodyBottom = hubY - 6;
  const length = options.length ?? 120;
  const height = 34;
  const frame = MATERIALS.frame;
  const corner = (cx, cy) => addNode(world, cx, cy, 2.2, { radius: 4, group, kind: 'truck', friction: 0.6 });
  const rearBottom = corner(x - length / 2, bodyBottom);
  const frontBottom = corner(x + length / 2, bodyBottom);
  const frontTop = corner(x + length / 2, bodyBottom - height);
  const rearTop = corner(x - length / 2, bodyBottom - height);
  const nodes = [rearBottom, frontBottom, frontTop, rearTop];
  for (let i = 0; i < 4; i += 1) addLink(world, nodes[i], nodes[(i + 1) % 4], frame, { group, kind: 'truck', thick: 3 });
  addLink(world, rearBottom, frontTop, frame, { group, kind: 'truck', collide: false });
  addLink(world, frontBottom, rearTop, frame, { group, kind: 'truck', collide: false });
  const rearHub = addNode(world, x - length / 2 + 22, hubY, 2.5, { radius: 4, group, kind: 'truck-hub' });
  const frontHub = addNode(world, x + length / 2 - 22, hubY, 2.5, { radius: 4, group, kind: 'truck-hub' });
  for (const hub of [rearHub, frontHub]) {
    for (const n of nodes) addLink(world, hub, n, frame, { group, kind: 'truck-brace', collide: false });
  }
  for (const n of nodes) addMass(n, options.mass ?? 1.2);
  const wheels = [rearHub, frontHub].map((hub) => makeWheel(world, hub, { motor: true, tint: '#2b2b2e', maxSpin: options.maxSpin ?? 12 }));
  run.wheels.push(...wheels);
  const truck = { kind: 'truck', nodes, hubs: [rearHub, frontHub], wheels, livery: options.livery ?? 'RIDLEY & SONS' };
  run.bodies.push(truck);
  return truck;
}

/**
 * A tower of dressed stone, `columns` blocks wide and `rows` high, with a timber floor every
 * `floorEvery` rows. Blocks are placed a hair apart so the tower starts at rest.
 */
export function buildTower(run, x, groundY, options = {}) {
  const columns = options.columns ?? 3;
  const rows = options.rows ?? 9;
  const floorEvery = options.floorEvery ?? 3;
  const blockW = options.blockWidth ?? 40;
  const blockH = 28;
  const stones = [];
  const planks = [];
  let y = groundY;
  for (let row = 0; row < rows; row += 1) {
    const offset = row % 2 === 0 ? 0 : blockW / 2;
    const count = row % 2 === 0 ? columns : columns - 1;
    for (let c = 0; c < count; c += 1) {
      const cx = x - ((columns - 1) * (blockW + 1)) / 2 + offset + c * (blockW + 1);
      stones.push(makeStone(run.world, cx, y - blockH / 2 - 0.4, blockW, blockH, { tint: options.tint }));
    }
    y -= blockH + 0.8;
    if ((row + 1) % floorEvery === 0 && row + 1 < rows) {
      planks.push(makePlank(run.world, x, y - 6 - 0.4, columns * (blockW + 1) + 16, 12));
      y -= 12.8;
    }
  }
  if (options.cap) stones.push(makeStone(run.world, x, y - 10 - 0.4, 30, 20, { tint: '#9c4a34' }));
  run.bodies.push(...stones, ...planks);
  const mortar = mortarBlocks(run.world, [...stones, ...planks], options.mortar ?? 30000);
  return { stones, planks, mortar, x, groundY, height: groundY - y };
}

/**
 * Mortar every pair of neighbouring block corners with a weak link, so a tower stands and leans
 * as one mass, then crumbles where a blast or a hard landing breaks the joints.
 */
function mortarBlocks(world, blocks, strength) {
  const links = [];
  const reach = 9;
  for (let i = 0; i < blocks.length; i += 1) {
    for (let j = i + 1; j < blocks.length; j += 1) {
      for (const a of blocks[i].nodes) {
        for (const b of blocks[j].nodes) {
          if (Math.abs(a.x - b.x) > reach || Math.abs(a.y - b.y) > reach) continue;
          if (Math.hypot(a.x - b.x, a.y - b.y) > reach) continue;
          links.push(addLink(world, a, b, MATERIALS.frame, { strength, collide: false, kind: 'mortar', group: a.group }));
        }
      }
    }
  }
  return links;
}

/**
 * A locked cargo box in the blueprint: four joints and its frame, which the player builds onto.
 * `role` names the group (cargo, driver) and `mass` is the box's total mass.
 */
export function addCargoFixture(blueprint, cx, bottomY, size, mass, role = 'cargo') {
  const half = size / 2 - 2.5;
  const cy = bottomY - size / 2 - 0.4;
  const joints = [
    addJoint(blueprint, cx - half, cy - half, { locked: true, mass: mass / 4, role }),
    addJoint(blueprint, cx + half, cy - half, { locked: true, mass: mass / 4, role }),
    addJoint(blueprint, cx + half, cy + half, { locked: true, mass: mass / 4, role }),
    addJoint(blueprint, cx - half, cy + half, { locked: true, mass: mass / 4, role }),
  ];
  const style = role;
  for (let i = 0; i < 4; i += 1) addPart(blueprint, { type: 'link', material: 'frame', style, a: joints[i].id, b: joints[(i + 1) % 4].id, locked: true });
  addPart(blueprint, { type: 'link', material: 'frame', style: `${style}-brace`, a: joints[0].id, b: joints[2].id, locked: true });
  addPart(blueprint, { type: 'link', material: 'frame', style: `${style}-brace`, a: joints[1].id, b: joints[3].id, locked: true });
  blueprint.undo.length = 0;
  return joints.map((joint) => joint.id);
}

/** The live nodes of a cargo fixture in a run (by role), and their centre and speed. */
export function cargoState(run, role = 'cargo') {
  const nodes = [];
  for (const node of run.jointNodes.values()) if (node.tag?.role === role) nodes.push(node);
  const alive = nodes.filter((n) => n.alive);
  if (alive.length === 0) return { nodes, alive, centre: { x: 0, y: Infinity }, speed: 0 };
  const centre = centreOf(alive);
  let speed = 0;
  for (const n of alive) speed += Math.hypot(n.vx, n.vy);
  return { nodes, alive, centre, speed: speed / alive.length };
}

/** A goal flag the renderer draws, at (x, groundY). */
export function addFlag(run, x, groundY, label, colour = '#f2b33d') {
  (run.props.flags ??= []).push({ x, y: groundY, label, colour });
}

/** A goal or no-go zone the renderer outlines. */
export function addZone(run, zone) {
  (run.props.zones ??= []).push(zone);
  return zone;
}
