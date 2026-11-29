// The game controller: which contract is open, the blueprint being built, the build preview or
// the live run, and the switch between them. Each frame it feeds the throttle to the run, steps
// it in fixed frames (slower in slow motion), routes the world's events to effects and sound, and
// records results and stars.

import { STEP } from './core/config.js';
import { createRandom } from './core/random.js';
import { loadSave, writeSave } from './core/storage.js';
import { CONTRACTS, contractById } from './contracts/index.js';
import { blueprintCost, clearBlueprint, createBlueprint, restore, snapshot, undo, redo } from './build/blueprint.js';
import { loadSample } from './build/samples.js';
import { cancelPlacement, createEditor, selectTool } from './build/editor.js';
import { createRun, detonate, stepRun, STATUS_RUNNING } from './run/simulation.js';
import { addShake, clampToWorld, createCamera, fitBox, follow, updateShake } from './render/camera.js';
import { createEffects, emitContinuous, reactToEvents, updateEffects } from './render/effects.js';
import { playSound, soundEvents, updateLoops } from './audio/sound.js';

/** A fresh game around a renderer and a sound engine. */
export function createGame(renderer, sound) {
  return {
    renderer,
    sound,
    camera: createCamera(),
    editor: createEditor(),
    effects: createEffects(),
    random: createRandom(5),
    save: loadSave(),
    contract: null,
    blueprint: null,
    run: null,
    building: true,
    stressView: false,
    slowmo: false,
    clock: 0,
    accumulator: 0,
    slowPhase: 0,
    resultShown: false,
    listeners: {},
  };
}

/** Subscribe to a game event (contract, run, result, budget). */
export function on(game, name, handler) {
  (game.listeners[name] ??= []).push(handler);
}

function emit(game, name, payload) {
  for (const handler of game.listeners[name] ?? []) handler(payload);
}

/** Open a contract: its saved design (or a fresh blueprint), its first tool and its view. */
export function openContract(game, id) {
  const contract = contractById(id);
  game.contract = contract;
  game.blueprint = createBlueprint(contract);
  const saved = game.save.designs[contract.id];
  if (saved) {
    try {
      restore(game.blueprint, saved);
    } catch {
      game.blueprint = createBlueprint(contract);
    }
  }
  game.blueprint.undo.length = 0;
  selectTool(game.editor, contract.tools[0]);
  game.building = true;
  game.resultShown = false;
  game.effects = createEffects();
  rebuildPreview(game);
  frameContract(game);
  emit(game, 'contract', contract);
}

/** Point the camera at the contract's view box. */
export function frameContract(game) {
  const view = game.contract.view ?? { x0: 0, y0: 0, x1: game.contract.size.width, y1: game.contract.size.height };
  fitBox(game.camera, view.x0, view.y0, view.x1, view.y1);
}

/** Rebuild the unstepped preview run after the blueprint changes, and save the design. */
export function rebuildPreview(game) {
  game.run = createRun(game.contract, game.blueprint);
  game.run.preview = true;
  game.save.designs[game.contract.id] = snapshot(game.blueprint);
  writeSave(game.save);
  emit(game, 'budget', { spent: blueprintCost(game.blueprint), budget: game.contract.budget });
}

/** Start a run of the current blueprint (refused when it is over budget). */
export function startRun(game) {
  const spent = blueprintCost(game.blueprint);
  if (spent > game.contract.budget) return { ok: false, message: 'Over budget: erase something first' };
  cancelPlacement(game.editor);
  game.run = createRun(game.contract, game.blueprint);
  game.building = false;
  game.resultShown = false;
  game.accumulator = 0;
  game.effects = createEffects();
  playSound(game.sound, 'run');
  emit(game, 'run', true);
  return { ok: true };
}

/** Stop the run and go back to building. */
export function stopRun(game) {
  game.building = true;
  game.resultShown = false;
  rebuildPreview(game);
  frameContract(game);
  emit(game, 'run', false);
}

/** Toggle between building and running. */
export function toggleRun(game) {
  if (game.building) return startRun(game);
  stopRun(game);
  return { ok: true };
}

/** Undo, redo or clear an edit, then rebuild the preview. */
export function editHistory(game, action) {
  if (!game.building) return;
  const done = action === 'undo' ? undo(game.blueprint) : action === 'redo' ? redo(game.blueprint) : (clearBlueprint(game.blueprint), true);
  if (done) rebuildPreview(game);
}

/** Replace the build with the foreman's sample. */
export function useSample(game) {
  if (!game.building) stopRun(game);
  clearBlueprint(game.blueprint);
  loadSample(game.blueprint, game.contract.id);
  rebuildPreview(game);
}

/** Set off TNT in the running world. */
export function fireDetonator(game) {
  if (!game.building && game.run) detonate(game.run);
}

/** The next contract on the board after the current one. */
export function nextContractId(game) {
  const index = CONTRACTS.indexOf(game.contract);
  return CONTRACTS[(index + 1) % CONTRACTS.length].id;
}

/**
 * Advance by `dt` seconds of wall time with the keyboard throttle `keys`
 * ({ drive, thrust, vent }). Returns the frame's world events.
 */
export function advance(game, dt, keys) {
  game.clock += dt;
  const run = game.run;
  const events = [];
  if (!game.building && run) {
    run.controls.drive = keys.drive;
    run.controls.thrust = keys.thrust;
    run.controls.vent = keys.vent;
    game.accumulator += Math.min(dt, 0.25) * (game.slowmo ? 0.3 : 1);
    while (game.accumulator >= STEP) {
      game.accumulator -= STEP;
      events.push(...stepFrame(game));
    }
    if (run.status !== STATUS_RUNNING && !game.resultShown && run.time - run.result.time > 1.2) {
      game.resultShown = true;
      recordResult(game);
      emit(game, 'result', run.result);
    }
    const target = game.contract.follow?.(run);
    if (target) follow(game.camera, target, game.contract.size);
  }
  updateEffects(game.effects, dt * (game.slowmo && !game.building ? 0.3 : 1), game.run?.world.terrain);
  updateShake(game.camera, game.random);
  updateLoops(game.sound, run, !game.building);
  return events;
}

/** One fixed physics frame of the run, with effects and sound for what happened in it. */
export function stepFrame(game) {
  const run = game.run;
  const events = stepRun(run);
  const shake = reactToEvents(game.effects, events);
  if (shake > 0) addShake(game.camera, shake);
  emitContinuous(game.effects, run);
  soundEvents(game.sound, events);
  if (run.result && run.result.time === run.time) playSound(game.sound, run.result.status === 'won' ? 'win' : 'lose');
  return events;
}

/** Keep the best stars for the contract. */
function recordResult(game) {
  const result = game.run.result;
  if (result.status !== 'won') return;
  const id = game.contract.id;
  game.save.stars[id] = Math.max(game.save.stars[id] ?? 0, result.stars);
  writeSave(game.save);
}

/** Keep the camera over the world after a pan or zoom. */
export function keepCameraInWorld(game) {
  clampToWorld(game.camera, game.contract.size);
}
