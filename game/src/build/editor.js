// The editor: what the mouse does with the selected tool. While building it places beams (drag
// from joint to point, or click-click to chain), puts wheels, motors and balloons on joints, sets
// loose crates and charges, and erases parts. While a run plays it spawns from the spawn shelf
// and grabs things. Every placement is checked first, and the ghost says why when it cannot go.

import { GRID, SNAP_RADIUS } from '../core/config.js';
import { MATERIALS, linkCost } from '../parts/materials.js';
import { toolById, toolCost } from '../parts/catalog.js';
import { addJoint, addPart, blueprintCost, findJoint, hasLinkBetween, removePart } from './blueprint.js';
import { nearestNode } from '../physics/world.js';
import { spawnLive } from '../run/simulation.js';
import { insideRock } from '../core/geometry.js';

/** The editor's state. */
export function createEditor() {
  return { tool: 'wood', start: null, armed: false, downAt: null, cursor: { x: 0, y: 0 }, hoverJoint: null, hoverPart: null, ghost: null, message: null };
}

/** Pick a tool (cancels any half-placed beam). */
export function selectTool(editor, toolId) {
  editor.tool = toolId;
  editor.start = null;
  editor.armed = false;
  editor.ghost = null;
}

/** Cancel the half-placed beam (Esc or right click). */
export function cancelPlacement(editor) {
  editor.start = null;
  editor.armed = false;
}

/** Where a click at (x, y) lands: an existing joint near it, else the nearest grid point. */
export function snapPoint(blueprint, x, y, free = false) {
  const joint = findJoint(blueprint, x, y, SNAP_RADIUS);
  if (joint) return { x: joint.x, y: joint.y, joint };
  if (free) return { x: Math.round(x), y: Math.round(y), joint: null };
  return { x: Math.round(x / GRID) * GRID, y: Math.round(y / GRID) * GRID, joint: null };
}

function insideArea(area, x, y) {
  return x >= area.x0 - 0.5 && x <= area.x1 + 0.5 && y >= area.y0 - 0.5 && y <= area.y1 + 0.5;
}

/** Why a joint cannot stand at a snapped point, or null if it can. */
function jointProblem(contract, point) {
  if (point.joint) return null;
  if (!insideArea(contract.buildArea, point.x, point.y)) return 'Outside the build zone';
  if (insideRock(contract.terrain, point.x, point.y)) return 'Inside rock: bolt to an anchor';
  return null;
}

/** Recompute the ghost (and hover) for the cursor at world point `p`. */
export function updateGhost(editor, app, p, free = false) {
  editor.cursor = p;
  editor.ghost = null;
  editor.hoverJoint = null;
  editor.hoverPart = null;
  const tool = toolById(editor.tool);
  if (!tool || !app.building) return;
  const { blueprint, contract } = app;
  const spent = blueprintCost(blueprint);
  const snap = snapPoint(blueprint, p.x, p.y, free);
  if (snap.joint) editor.hoverJoint = snap.joint;

  if (tool.place === 'link') {
    if (!editor.start) return;
    const a = editor.start;
    const material = tool.material ? MATERIALS[tool.material] : null;
    const maxLength = material ? material.maxLength : 100;
    const length = Math.hypot(snap.x - a.x, snap.y - a.y);
    const cost = material ? linkCost(material, length) : toolCost(tool.id);
    let reason = null;
    if (length < 8) reason = 'Too short';
    else if (length > maxLength) reason = `Too long (max ${maxLength} px)`;
    else if (a.joint && snap.joint && hasLinkBetween(blueprint, a.joint.id, snap.joint.id)) reason = 'Already joined';
    else reason = jointProblem(contract, snap) ?? jointProblem(contract, a);
    if (!reason && spent + cost > contract.budget) reason = 'Over budget';
    editor.ghost = { place: 'link', tool: tool.id, ax: a.x, ay: a.y, bx: snap.x, by: snap.y, length, cost, valid: !reason, reason, end: snap };
  } else if (tool.place === 'joint' || tool.place === 'loose') {
    const cost = toolCost(tool.id);
    let reason = tool.place === 'joint' ? jointProblem(contract, snap) : null;
    if (tool.place === 'loose') {
      if (!insideArea(contract.buildArea, snap.x, snap.y)) reason = 'Outside the build zone';
      else if (insideRock(contract.terrain, snap.x, snap.y)) reason = 'Inside rock';
    }
    if (!reason && (tool.id === 'wheel' || tool.id === 'motor') && snap.joint && blueprint.parts.some((part) => part.type === 'wheel' && part.at === snap.joint.id)) reason = 'Already has a wheel';
    if (!reason && spent + cost > contract.budget) reason = 'Over budget';
    editor.ghost = { place: tool.place, tool: tool.id, bx: snap.x, by: snap.y, cost, valid: !reason, reason, end: snap };
  } else if (tool.place === 'erase') {
    editor.hoverPart = partUnder(blueprint, p.x, p.y);
  }
}

/** The unlocked part nearest a point, with a highlight segment for drawing. */
function partUnder(blueprint, x, y) {
  let best = null;
  let bestDistance = 14;
  for (const part of blueprint.parts) {
    if (part.locked) continue;
    let d = Infinity;
    let highlight = null;
    if (part.type === 'link' || part.type === 'thruster') {
      const a = blueprint.joints.get(part.a);
      const b = blueprint.joints.get(part.b);
      d = segmentDistance(x, y, a, b);
      highlight = { ax: a.x, ay: a.y, bx: b.x, by: b.y };
    } else if (part.type === 'wheel') {
      const j = blueprint.joints.get(part.at);
      d = Math.max(0, Math.hypot(x - j.x, y - j.y) - 18);
      highlight = { ax: j.x - 24, ay: j.y, bx: j.x + 24, by: j.y };
    } else if (part.type === 'balloon') {
      const j = blueprint.joints.get(part.at);
      d = Math.max(0, Math.hypot(x - j.x, y - (j.y - 70)) - 14);
      highlight = { ax: j.x, ay: j.y, bx: j.x, by: j.y - 70 };
    } else if (part.type === 'loose') {
      d = Math.max(0, Math.hypot(x - part.x, y - part.y) - 14);
      highlight = { ax: part.x - 18, ay: part.y, bx: part.x + 18, by: part.y };
    }
    if (d < bestDistance) {
      bestDistance = d;
      best = { part, highlight };
    }
  }
  return best;
}

function segmentDistance(x, y, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len2));
  return Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t));
}

/** The joint at a snapped point, made if it is a fresh grid point. */
function jointAt(blueprint, point) {
  return point.joint ?? addJoint(blueprint, point.x, point.y);
}

/**
 * The mouse went down at world point `p` with `button` (0 left, 2 right). Returns
 * { changed, message } so the caller can rebuild the preview and tell the player.
 */
export function pointerDown(editor, app, p, button, free = false) {
  if (button === 2) {
    cancelPlacement(editor);
    return { changed: false };
  }
  const tool = toolById(editor.tool);
  if (!app.building) return runPointerDown(editor, app, p, tool);
  updateGhost(editor, app, p, free);
  if (tool.place === 'link') {
    if (editor.start && editor.armed) return placeLink(editor, app, true);
    const snap = snapPoint(app.blueprint, p.x, p.y, free);
    const problem = jointProblem(app.contract, snap);
    if (problem) return { changed: false, message: problem };
    editor.start = snap;
    editor.armed = false;
    editor.downAt = { x: p.x, y: p.y };
    return { changed: false };
  }
  if (tool.place === 'joint' || tool.place === 'loose') {
    const ghost = editor.ghost;
    if (!ghost?.valid) return { changed: false, message: ghost?.reason };
    if (tool.place === 'loose') {
      addPart(app.blueprint, { type: 'loose', what: tool.id, x: ghost.bx, y: ghost.by });
    } else {
      const joint = jointAt(app.blueprint, ghost.end);
      if (tool.id === 'balloon') addPart(app.blueprint, { type: 'balloon', at: joint.id });
      else addPart(app.blueprint, { type: 'wheel', at: joint.id, motor: tool.id === 'motor' });
    }
    return { changed: true, placed: tool.id };
  }
  if (tool.place === 'erase') {
    const hit = partUnder(app.blueprint, p.x, p.y);
    if (hit && removePart(app.blueprint, hit.part)) return { changed: true, erased: true };
  }
  return { changed: false };
}

/** The mouse moved to `p` (world). */
export function pointerMove(editor, app, p, free = false) {
  if (!app.building) {
    const grab = app.run?.controls.grab;
    if (grab) {
      grab.x = p.x;
      grab.y = p.y;
    }
    editor.cursor = p;
    return;
  }
  updateGhost(editor, app, p, free);
}

/** The mouse came up at `p`: a drag places its beam; a click arms click-click chaining. */
export function pointerUp(editor, app, p, free = false) {
  if (!app.building) {
    if (app.run) app.run.controls.grab = null;
    return { changed: false };
  }
  const tool = toolById(editor.tool);
  if (tool.place !== 'link' || !editor.start || editor.armed) return { changed: false };
  updateGhost(editor, app, p, free);
  const dragged = editor.downAt && Math.hypot(p.x - editor.downAt.x, p.y - editor.downAt.y) > 6;
  if (!dragged) {
    editor.armed = true;
    return { changed: false };
  }
  return placeLink(editor, app, false);
}

/** Place the ghost beam; when chaining, the new end becomes the next start. */
function placeLink(editor, app, chain) {
  const ghost = editor.ghost;
  if (!ghost?.valid) return { changed: false, message: ghost?.reason };
  const a = jointAt(app.blueprint, editor.start);
  const b = jointAt(app.blueprint, ghost.end);
  if (ghost.tool === 'thruster') addPart(app.blueprint, { type: 'thruster', a: a.id, b: b.id });
  else addPart(app.blueprint, { type: 'link', material: toolById(ghost.tool).material, a: a.id, b: b.id });
  if (chain) {
    editor.start = { x: b.x, y: b.y, joint: b };
    editor.armed = true;
  } else {
    editor.start = null;
    editor.ghost = null;
  }
  return { changed: true, placed: ghost.tool };
}

/** While a run plays: spawn from the shelf, or grab with the hand. */
function runPointerDown(editor, app, p, tool) {
  const run = app.run;
  if (!run) return { changed: false };
  if (tool.place === 'grab' || !app.contract.liveSpawn || tool.place !== 'loose') {
    const node = nearestNode(run.world, p.x, p.y, 36);
    if (node) {
      run.controls.grab = { node, x: p.x, y: p.y };
      return { changed: false };
    }
    return { changed: false, message: tool.place === 'loose' ? 'Spawning is off in this contract' : null };
  }
  if (insideRock(app.contract.terrain, p.x, p.y)) return { changed: false, message: 'Inside rock' };
  if (run.spent + toolCost(tool.id) > app.contract.budget) return { changed: false, message: 'Over budget' };
  const body = spawnLive(run, tool.id, p.x, p.y);
  return { changed: false, spawned: body ? tool.id : null };
}
