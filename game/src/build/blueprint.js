// The blueprint: what the player has designed, separate from any running world. Joints are points
// (anchors bolted to the terrain are fixed; a contract's cargo joints are locked); parts reference
// joints by id. Every edit goes through here, so cost, undo and saving have one source of truth.

import { MATERIALS, linkCost } from '../parts/materials.js';
import { toolCost } from '../parts/catalog.js';

/** A fresh blueprint holding a contract's anchors and fixtures. */
export function createBlueprint(contract) {
  const blueprint = { joints: new Map(), parts: [], nextId: 1, undo: [], redo: [] };
  for (const anchor of contract.anchors) addJoint(blueprint, anchor.x, anchor.y, { fixed: true, locked: true });
  if (contract.fixtures) contract.fixtures(blueprint);
  return blueprint;
}

/** Add a joint at (x, y); options: fixed (bolted down), locked (cannot be erased), mass, role. */
export function addJoint(blueprint, x, y, options = {}) {
  const joint = { id: blueprint.nextId++, x, y, fixed: options.fixed ?? false, locked: options.locked ?? false, mass: options.mass ?? 0, role: options.role ?? null };
  blueprint.joints.set(joint.id, joint);
  return joint;
}

/** The joint within `radius` of (x, y) nearest to it, or null. */
export function findJoint(blueprint, x, y, radius) {
  let best = null;
  let bestDistance = radius * radius;
  for (const joint of blueprint.joints.values()) {
    const d = (joint.x - x) ** 2 + (joint.y - y) ** 2;
    if (d <= bestDistance) {
      best = joint;
      bestDistance = d;
    }
  }
  return best;
}

/** Add a part (a plain record with a `type`), keeping an undo step. */
export function addPart(blueprint, part) {
  remember(blueprint);
  blueprint.parts.push(part);
  return part;
}

/** Remove a part and any joint nothing else uses, keeping an undo step. */
export function removePart(blueprint, part) {
  if (part.locked) return false;
  remember(blueprint);
  blueprint.parts = blueprint.parts.filter((p) => p !== part);
  pruneJoints(blueprint);
  return true;
}

/** Drop joints no part references (anchors and locked joints stay). */
export function pruneJoints(blueprint) {
  const used = new Set();
  for (const part of blueprint.parts) for (const id of jointsOf(part)) used.add(id);
  for (const joint of [...blueprint.joints.values()]) if (!joint.fixed && !joint.locked && !used.has(joint.id)) blueprint.joints.delete(joint.id);
}

/** The joint ids a part stands on. */
export function jointsOf(part) {
  if (part.type === 'link' || part.type === 'thruster') return [part.a, part.b];
  if (part.type === 'wheel' || part.type === 'balloon') return [part.at];
  return [];
}

/** Whether a link already joins joints `a` and `b`. */
export function hasLinkBetween(blueprint, a, b) {
  return blueprint.parts.some((p) => (p.type === 'link' || p.type === 'thruster') && ((p.a === a && p.b === b) || (p.a === b && p.b === a)));
}

/** The price of one part. */
export function partCost(blueprint, part) {
  if (part.locked) return 0;
  if (part.type === 'link') {
    const a = blueprint.joints.get(part.a);
    const b = blueprint.joints.get(part.b);
    return linkCost(MATERIALS[part.material], Math.hypot(b.x - a.x, b.y - a.y));
  }
  if (part.type === 'wheel') return toolCost(part.motor ? 'motor' : 'wheel');
  if (part.type === 'loose') return toolCost(part.what);
  return toolCost(part.type);
}

/** Everything the player has spent. */
export function blueprintCost(blueprint) {
  let total = 0;
  for (const part of blueprint.parts) total += partCost(blueprint, part);
  return total;
}

/** How many unlocked parts there are of each type (for the stats panel). */
export function partCounts(blueprint) {
  const counts = {};
  for (const part of blueprint.parts) {
    if (part.locked) continue;
    const key = part.type === 'link' ? part.material : part.type === 'loose' ? part.what : part.type === 'wheel' && part.motor ? 'motor' : part.type;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

/** Push the current state on the undo stack. */
function remember(blueprint) {
  blueprint.undo.push(snapshot(blueprint));
  if (blueprint.undo.length > 80) blueprint.undo.shift();
  blueprint.redo.length = 0;
}

/** Step back one edit; false when there is none. */
export function undo(blueprint) {
  const previous = blueprint.undo.pop();
  if (!previous) return false;
  blueprint.redo.push(snapshot(blueprint));
  restore(blueprint, previous);
  return true;
}

/** Step forward again after an undo. */
export function redo(blueprint) {
  const next = blueprint.redo.pop();
  if (!next) return false;
  blueprint.undo.push(snapshot(blueprint));
  restore(blueprint, next);
  return true;
}

/** A plain copy of joints and parts (for undo and for saving). */
export function snapshot(blueprint) {
  return JSON.stringify({ joints: [...blueprint.joints.values()], parts: blueprint.parts, nextId: blueprint.nextId });
}

/** Put a snapshot back in place. */
export function restore(blueprint, text) {
  const data = JSON.parse(text);
  blueprint.joints = new Map(data.joints.map((joint) => [joint.id, joint]));
  blueprint.parts = data.parts;
  blueprint.nextId = data.nextId;
}

/** Remove every unlocked part (the Clear button), as one undo step. */
export function clearBlueprint(blueprint) {
  remember(blueprint);
  blueprint.parts = blueprint.parts.filter((part) => part.locked);
  pruneJoints(blueprint);
}
