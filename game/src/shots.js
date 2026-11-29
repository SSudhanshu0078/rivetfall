// Screenshot scenes behind ?shot=<name>. Each one opens a contract, builds a design with the same
// blueprint calls a player's clicks make, plays the real simulation forward a fixed number of
// frames with a scripted pilot, and leaves the frame on screen. The same name always gives the
// same picture, so the screenshots are renders of the game's own code.

import { STEP } from './core/config.js';
import { addPart, clearBlueprint } from './build/blueprint.js';
import { beam, catapult, joint, loadSample, SAMPLES } from './build/samples.js';
import { selectTool, updateGhost } from './build/editor.js';
import { openContract, rebuildPreview, startRun, stepFrame } from './game.js';
import { updateEffects } from './render/effects.js';
import { fitBox } from './render/camera.js';

// The cover's timing in run seconds (?tnt= ?piston= ?fuse= override them while staging).
const tune = new URLSearchParams(globalThis.location?.search ?? '');
const TNT = Number(tune.get('tnt')) || 1.4;
const PISTON = Number(tune.get('piston')) || 2.0;
const FUSE = Number(tune.get('fuse')) || 2.3;
/** The top of the Free Yard chimney's cap stone. */
const TOWER_TOP = 313.2;

/** Play the open run forward `seconds`, calling `pilot(run)` before every frame. */
function playFor(game, seconds, pilot) {
  const frames = Math.round(seconds / STEP);
  for (let i = 0; i < frames; i += 1) {
    pilot?.(game.run);
    stepFrame(game);
    updateEffects(game.effects, STEP, game.run.world.terrain);
    game.clock += STEP;
  }
}

/**
 * The Free Yard showcase: a balloon sky-crane flying a steel girder on ropes, a rocket buggy
 * jumping off the quarry ledge, the piston catapult, and charges that fell the chimney.
 */
function yardShowcase(blueprint) {
  // Sky-crane: a braced timber frame, three balloons, a thruster pushing it right.
  const tl = [380, 400];
  const tr = [460, 400];
  const br = [460, 450];
  const bl = [380, 450];
  beam(blueprint, 'wood', tl, tr);
  beam(blueprint, 'wood', tr, br);
  beam(blueprint, 'wood', br, bl);
  beam(blueprint, 'wood', bl, tl);
  beam(blueprint, 'wood', tl, br);
  addPart(blueprint, { type: 'thruster', a: joint(blueprint, 320, 452), b: joint(blueprint, 380, 450) });
  beam(blueprint, 'wood', [320, 452], tl);
  beam(blueprint, 'wood', tl, [420, 400]);
  for (const point of [tl, tr, [420, 400], tr]) addPart(blueprint, { type: 'balloon', at: joint(blueprint, ...point) });
  // Its load: a steel girder slung on two ropes.
  beam(blueprint, 'rope', bl, [380, 510]);
  beam(blueprint, 'rope', br, [460, 510]);
  beam(blueprint, 'steel', [380, 510], [460, 510]);
  rocketBuggy(blueprint);
  // Charges at the chimney's left foot: the cut side is the side it falls. A third rides on its
  // cap stone and goes off in mid-fall.
  addPart(blueprint, { type: 'loose', what: 'tnt', x: 1133, y: 644.5 });
  addPart(blueprint, { type: 'loose', what: 'tnt', x: 1163, y: 644.5 });
  addPart(blueprint, { type: 'loose', what: 'tnt', x: 1240, y: TOWER_TOP - 15.5 });
  catapult(blueprint);
}

/**
 * A sprung motor buggy with a booster, parked nose-up on the quarry ramp so it runs up and
 * jumps off the ledge. Built square to the slope: `along` runs up it, `up` stands off it.
 */
function rocketBuggy(blueprint) {
  const slope = { x0: 80, y0: 660, x1: 340, y1: 520 };
  const run = slope.x1 - slope.x0;
  const rise = slope.y1 - slope.y0;
  const len = Math.hypot(run, rise);
  const along = [run / len, rise / len];
  const up = [rise / len, -run / len];
  const ground = (x) => [x, slope.y0 + ((x - slope.x0) * rise) / run];
  const at = (x, lift, shift = 0) => {
    const [gx, gy] = ground(x);
    return [Math.round((gx + up[0] * lift + along[0] * shift) * 10) / 10, Math.round((gy + up[1] * lift + along[1] * shift) * 10) / 10];
  };
  const rear = at(170, 27);
  const front = at(290, 27);
  const mid = at(230, 27);
  const top = at(230, 62);
  const tail = at(230, 62, -58);
  beam(blueprint, 'steel', rear, mid);
  beam(blueprint, 'steel', mid, front);
  beam(blueprint, 'wood', rear, top);
  beam(blueprint, 'wood', front, top);
  beam(blueprint, 'spring', mid, top);
  beam(blueprint, 'wood', rear, tail);
  addPart(blueprint, { type: 'thruster', a: joint(blueprint, ...tail), b: joint(blueprint, ...top) });
  addPart(blueprint, { type: 'wheel', at: joint(blueprint, ...rear), motor: true });
  addPart(blueprint, { type: 'wheel', at: joint(blueprint, ...front), motor: true });
}


const SCENES = {
  /** Cover: everything moving at once in the Free Yard, the chimney mid-collapse. */
  cover(game, ui) {
    openContract(game, 'yard');
    clearBlueprint(game.blueprint);
    yardShowcase(game.blueprint);
    rebuildPreview(game);
    startRun(game);
    fitBox(game.camera, ...(ui.box ?? [190, 250, 1400, 672]));
    // The two left-foot charges first, the far one as the chimney falls.
    const [near, nearer, far] = [...game.run.charges].sort((a, b) => a.nodes[0].x - b.nodes[0].x);
    playFor(game, ui.at ?? 2.5, (run) => {
      run.controls.drive = run.time > 0.3 ? 1 : 0;
      run.controls.thrust = run.time > 0.4;
      run.controls.piston = run.time > PISTON;
      if (near.fuse === null && run.time > TNT) {
        near.fuse = 0.02;
        nearer.fuse = 0.14;
      }
      if (far.fuse === null && run.time > FUSE) far.fuse = 0.02;
    });
    selectTool(game.editor, 'piston');
    ui.updateToolbar(ui.toolbar, game.contract.tools, 'piston');
  },
  /** Build mode on the gorge: the truss half drawn, a timber beam being dragged. */
  build(game, ui) {
    openContract(game, 'gorge');
    clearBlueprint(game.blueprint);
    loadSample(game.blueprint, 'gorge');
    // Take off the last three timbers so the build is visibly in progress.
    const timbers = game.blueprint.parts.filter((p) => p.material === 'wood');
    game.blueprint.parts = game.blueprint.parts.filter((p) => !timbers.slice(-4).includes(p));
    rebuildPreview(game);
    ui.pickTool('wood');
    game.editor.start = { x: 1000, y: 604, joint: [...game.blueprint.joints.values()].find((j) => j.x === 1000 && j.y === 604) };
    updateGhost(game.editor, { building: true, blueprint: game.blueprint, contract: game.contract, run: game.run }, { x: 1041, y: 526 });
    game.clock = 1.3;
  },
  /**
   * The gorge truss built without its two cliff-face struts, in the stress view: it gives way
   * under the truck, the members carrying the load running amber to red as they pass their
   * strength.
   */
  run(game, ui) {
    openContract(game, 'gorge');
    clearBlueprint(game.blueprint);
    loadSample(game.blueprint, 'gorge');
    const faceAnchors = [...game.blueprint.joints.values()].filter((j) => j.fixed && j.y > 600).map((j) => j.id);
    game.blueprint.parts = game.blueprint.parts.filter((p) => !(p.type === 'link' && (faceAnchors.includes(p.a) || faceAnchors.includes(p.b))));
    rebuildPreview(game);
    startRun(game);
    playFor(game, ui.at ?? 4.95, null);
    fitBox(game.camera, ...(ui.box ?? [470, 400, 1130, 690]));
    ui.stressView(true);
  },
  /** Kestrel Mesa delivered: the balloon craft on the pad and the result card up. */
  result(game, ui) {
    openContract(game, 'sky');
    clearBlueprint(game.blueprint);
    loadSample(game.blueprint, 'sky');
    rebuildPreview(game);
    startRun(game);
    playFor(game, 11, SAMPLES.sky.pilot);
    fitBox(game.camera, 760, 170, 1500, 600);
    if (game.run.result) ui.showResult(game.contract, game.run.result, game.run);
  },
  /** The chimney contract mid-felling. */
  demolition(game) {
    openContract(game, 'demolition');
    clearBlueprint(game.blueprint);
    loadSample(game.blueprint, 'demolition');
    rebuildPreview(game);
    startRun(game);
    playFor(game, 2.6, SAMPLES.demolition.pilot);
  },
  /** The rally buggy in the air over the gap. */
  rally(game) {
    openContract(game, 'rally');
    clearBlueprint(game.blueprint);
    loadSample(game.blueprint, 'rally');
    rebuildPreview(game);
    startRun(game);
    playFor(game, 7, SAMPLES.rally.pilot);
  },
};

/** Stage the named scene (unknown names give the cover). */
export function stageShot(game, name, ui) {
  (SCENES[name] ?? SCENES.cover)(game, ui);
}
