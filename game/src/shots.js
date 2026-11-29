// Screenshot scenes behind ?shot=<name>. Each one opens a contract, builds a design with the same
// blueprint calls a player's clicks make, plays the real simulation forward a fixed number of
// frames with a scripted pilot, and leaves the frame on screen. The same name always gives the
// same picture, so the screenshots are renders of the game's own code.

import { STEP } from './core/config.js';
import { addPart, clearBlueprint } from './build/blueprint.js';
import { beam, catapult, joint, loadSample, SAMPLES } from './build/samples.js';
import { selectTool, updateGhost } from './build/editor.js';
import { openContract, rebuildPreview, startRun, stepFrame } from './game.js';
import { detonate } from './run/simulation.js';
import { updateEffects } from './render/effects.js';
import { fitBox } from './render/camera.js';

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
 * The Free Yard showcase: a balloon sky-crane flying a steel girder on ropes, a sprung motor
 * buggy on the quarry floor, and charges at the chimney's left foot so it falls toward them.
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
  // The buggy on the quarry floor, sprung at the back.
  const rear = [490, 634];
  const front = [630, 634];
  const mid = [560, 634];
  const top = [560, 600];
  beam(blueprint, 'steel', rear, mid);
  beam(blueprint, 'steel', mid, front);
  beam(blueprint, 'wood', rear, top);
  beam(blueprint, 'wood', front, top);
  beam(blueprint, 'spring', mid, top);
  addPart(blueprint, { type: 'wheel', at: joint(blueprint, ...rear), motor: true });
  addPart(blueprint, { type: 'wheel', at: joint(blueprint, ...front), motor: true });
  // Charges at the chimney's left foot: the cut side is the side it falls.
  addPart(blueprint, { type: 'loose', what: 'tnt', x: 1133, y: 644.5 });
  addPart(blueprint, { type: 'loose', what: 'tnt', x: 1163, y: 644.5 });
  catapult(blueprint);
}


const SCENES = {
  /** Cover: everything moving at once in the Free Yard, the chimney mid-collapse. */
  cover(game, ui) {
    openContract(game, 'yard');
    clearBlueprint(game.blueprint);
    yardShowcase(game.blueprint);
    rebuildPreview(game);
    startRun(game);
    fitBox(game.camera, 300, 230, 1560, 760);
    let fired = false;
    playFor(game, 2.25, (run) => {
      run.controls.drive = run.time > 1.5 ? 1 : 0;
      run.controls.thrust = run.time > 0.4;
      run.controls.piston = run.time > 1.65;
      if (!fired && run.time > 1.35) {
        fired = true;
        detonate(run);
      }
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
    playFor(game, 4.95, null);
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
