// Turns a blueprint into physics: one node per joint (anchors pinned), one link per beam with its
// mass shared by its two joints, then wheels, balloons, thrusters and loose objects on top.

import { addLink, addMass, addNode, newGroup } from '../physics/world.js';
import { MATERIALS } from '../parts/materials.js';
import { makeBalloon, makeBoulder, makeBomb, makeCrate, makeStone, makeThruster, makeTnt, makeWheel } from '../parts/bodies.js';

const BALLOON_TINTS = ['#e8553a', '#f2b33d', '#3fa7c9', '#8fc35a', '#d9668f'];

/** Build every part of `blueprint` into `run.world`, filling the run's lists. */
export function assembleBlueprint(run, blueprint) {
  const world = run.world;
  const groups = new Map();
  const groupFor = (role) => {
    const key = role ?? 'player';
    if (!groups.has(key)) groups.set(key, newGroup(world, false));
    return groups.get(key);
  };

  const used = new Set();
  for (const part of blueprint.parts) {
    if (part.type === 'link' || part.type === 'thruster') {
      used.add(part.a);
      used.add(part.b);
    } else if (part.type === 'wheel' || part.type === 'balloon') used.add(part.at);
  }

  for (const joint of blueprint.joints.values()) {
    if (!used.has(joint.id) && !joint.role) continue;
    const node = addNode(world, joint.x, joint.y, joint.fixed ? 0 : 0.15 + joint.mass, {
      radius: 4,
      group: groupFor(joint.role),
      friction: 0.7,
      kind: joint.fixed ? 'anchor' : joint.role ?? 'joint',
      tag: { joint: joint.id, role: joint.role },
    });
    run.jointNodes.set(joint.id, node);
  }

  for (const part of blueprint.parts) {
    if (part.type !== 'link') continue;
    const a = run.jointNodes.get(part.a);
    const b = run.jointNodes.get(part.b);
    const material = MATERIALS[part.material];
    const group = a.tag.role === b.tag.role ? a.group : groupFor(null);
    const link = addLink(world, a, b, material, { group, kind: part.style ?? material.id, tag: { part } });
    const mass = link.rest * material.massPerPx;
    addMass(a, mass / 2);
    addMass(b, mass / 2);
    run.playerLinks.push(link);
    if (material.stroke) {
      link.base = link.rest;
      run.pistons.push(link);
    }
  }

  for (const part of blueprint.parts) {
    if (part.type === 'thruster') {
      const thruster = makeThruster(world, run.jointNodes.get(part.a), run.jointNodes.get(part.b), { fuel: run.contract.thrusterFuel ?? Infinity });
      run.thrusters.push(thruster.link);
      run.playerLinks.push(thruster.link);
    } else if (part.type === 'wheel') {
      run.wheels.push(makeWheel(world, run.jointNodes.get(part.at), { motor: part.motor }));
    } else if (part.type === 'balloon') {
      run.balloons.push(makeBalloon(world, run.jointNodes.get(part.at), { tint: BALLOON_TINTS[run.balloons.length % BALLOON_TINTS.length] }));
    } else if (part.type === 'loose') {
      spawnLoose(run, part.what, part.x, part.y);
    }
  }
}

/** Drop a loose object into the world (from the blueprint, or live from the spawn shelf). */
export function spawnLoose(run, what, x, y, options = {}) {
  const world = run.world;
  let body;
  if (what === 'crate') body = makeCrate(world, x, y, 34, options);
  else if (what === 'stone') body = makeStone(world, x, y, 40, 28, options);
  else if (what === 'boulder') body = makeBoulder(world, x, y, options);
  else if (what === 'bomb') {
    body = makeBomb(world, x, y, options);
    run.charges.push(body);
  } else if (what === 'tnt') {
    body = makeTnt(world, x, y, options);
    run.charges.push(body);
  } else return null;
  run.bodies.push(body);
  return body;
}
