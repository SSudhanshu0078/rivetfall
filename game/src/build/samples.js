// Foreman's sample designs: one working build per contract, offered by the Sample button, used
// for the screenshot scenes, and run by tools/contract-check.mjs to prove each contract winnable.
// Each one also carries the throttle a sample pilot uses (thrust windows, drive), if any.

import { addJoint, addPart, findJoint, hasLinkBetween } from './blueprint.js';
import { detonate } from '../run/simulation.js';

/** The joint at (x, y), made if there is none within a pixel. */
export function joint(blueprint, x, y) {
  return (findJoint(blueprint, x, y, 1.5) ?? addJoint(blueprint, x, y)).id;
}

/** A beam of `material` between two points (joints made as needed). */
export function beam(blueprint, material, [ax, ay], [bx, by]) {
  const a = joint(blueprint, ax, ay);
  const b = joint(blueprint, bx, by);
  if (!hasLinkBetween(blueprint, a, b)) addPart(blueprint, { type: 'link', material, a, b });
}

/** Brackwater Gorge: a Warren truss slung under a five-panel road deck. */
function gorgeTruss(blueprint) {
  const deck = [[560, 525], [660, 525], [760, 525], [860, 525], [960, 525], [1040, 525]];
  const low = [[610, 604], [710, 604], [810, 604], [910, 604], [1000, 604]];
  for (let i = 0; i < deck.length - 1; i += 1) beam(blueprint, 'road', deck[i], deck[i + 1]);
  for (let i = 0; i < low.length; i += 1) {
    beam(blueprint, 'wood', deck[i], low[i]);
    beam(blueprint, 'wood', low[i], deck[i + 1]);
    if (i < low.length - 1) beam(blueprint, 'wood', low[i], low[i + 1]);
  }
  beam(blueprint, 'wood', [566, 612], low[0]);
  beam(blueprint, 'wood', [1034, 612], low[4]);
}

/** Kestrel Mesa: a balloon kite with one angled thruster, nearly weightless before it fires. */
function skyKite(blueprint) {
  const tl = [282.5, 562.1];
  const tr = [317.5, 562.1];
  const bl = [282.5, 597.1];
  const mast = [300, 500];
  const nose = [250, 580];
  const tail = [210, 610];
  beam(blueprint, 'wood', tl, mast);
  beam(blueprint, 'wood', tr, mast);
  beam(blueprint, 'wood', tl, nose);
  beam(blueprint, 'wood', bl, nose);
  beam(blueprint, 'wood', bl, tail);
  addPart(blueprint, { type: 'thruster', a: joint(blueprint, ...tail), b: joint(blueprint, ...nose) });
  for (const point of [mast, tl, tr, mast, nose]) addPart(blueprint, { type: 'balloon', at: joint(blueprint, ...point) });
}

/** Old Mill Chimney: two TNT crates low against the right foot: the cut side is where it falls. */
function demolitionCharges(blueprint) {
  addPart(blueprint, { type: 'loose', what: 'tnt', x: 1075, y: 624.5 });
  addPart(blueprint, { type: 'loose', what: 'tnt', x: 1105, y: 624.5 });
}

/** Scree Hill Rally: a buggy on a steel rail, built round the driver box. */
function rallyBuggy(blueprint) {
  const rear = [160, 590];
  const mid = [240, 590];
  const front = [320, 590];
  const bl = [227.5, 557.1];
  const br = [252.5, 557.1];
  const tl = [227.5, 532.1];
  const tr = [252.5, 532.1];
  beam(blueprint, 'steel', rear, mid);
  beam(blueprint, 'steel', mid, front);
  beam(blueprint, 'wood', rear, bl);
  beam(blueprint, 'wood', mid, bl);
  beam(blueprint, 'wood', mid, br);
  beam(blueprint, 'wood', front, br);
  beam(blueprint, 'wood', rear, tl);
  beam(blueprint, 'wood', front, tr);
  addPart(blueprint, { type: 'wheel', at: joint(blueprint, ...rear), motor: true });
  addPart(blueprint, { type: 'wheel', at: joint(blueprint, ...front), motor: true });
}

/**
 * A piston catapult on the two floor anchors: a timber A-frame, a hinged timber arm with a hook
 * at its tip, and a ram standing under the arm. When the pistons go out (H) the ram throws the
 * arm up and over and lobs the crate in its hook toward the chimney.
 */
export function catapult(blueprint, load = 'crate') {
  const foot = [860, 660];
  const anchor = [1020, 660];
  const apex = [940, 580];
  const elbow = [875, 598];
  const tip = [822, 585];
  beam(blueprint, 'wood', foot, apex);
  beam(blueprint, 'wood', anchor, apex);
  beam(blueprint, 'wood', apex, elbow);
  beam(blueprint, 'wood', elbow, tip);
  beam(blueprint, 'wood', apex, tip);
  beam(blueprint, 'wood', tip, [817, 563]);
  beam(blueprint, 'piston', foot, elbow);
  if (load) addPart(blueprint, { type: 'loose', what: load, x: 845, y: 562 });
}

/** Free Yard: the piston catapult, and a TNT charge at the chimney foot for afterwards. */
function yardCatapult(blueprint) {
  catapult(blueprint);
  addPart(blueprint, { type: 'loose', what: 'tnt', x: 1150, y: 644.5 });
}

/** Sample builders and their pilots, by contract id. */
export const SAMPLES = {
  gorge: { build: gorgeTruss, pilot: null },
  sky: { build: skyKite, pilot: (run) => { run.controls.thrust = run.time > 0.8 && run.time < 5.8; } },
  demolition: { build: demolitionCharges, pilot: (run) => { if (!run.props.fired && run.time > 1.2) { run.props.fired = true; detonate(run); } } },
  rally: { build: rallyBuggy, pilot: (run) => { run.controls.drive = run.time > 0.6 ? 1 : 0; } },
  yard: { build: yardCatapult, pilot: (run) => { run.controls.piston = run.time > 1; } },
};

/** Replace the unlocked parts of `blueprint` with the contract's sample. */
export function loadSample(blueprint, contractId) {
  const sample = SAMPLES[contractId];
  if (sample) sample.build(blueprint);
}
