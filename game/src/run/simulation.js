// One run of a contract: the physics world built from the contract's terrain, the player's
// blueprint and the contract's own setup (a truck, a tower), stepped frame by frame and judged
// by the contract's goal. A run keeps going after it is won or lost, so the wreck plays out.

import { createPhysicsWorld, stepWorld } from '../physics/world.js';
import { balloonActuator, createControls, fuseActuator, grabActuator, motorActuator, pistonActuator, thrusterActuator } from '../physics/actuators.js';
import { assembleBlueprint, spawnLoose } from './assemble.js';
import { blueprintCost } from '../build/blueprint.js';
import { toolCost } from '../parts/catalog.js';

export const STATUS_RUNNING = 'running';
export const STATUS_WON = 'won';
export const STATUS_LOST = 'lost';

/** Build a run of `contract` from `blueprint`. */
export function createRun(contract, blueprint) {
  const world = createPhysicsWorld(contract.terrain, contract.size);
  const run = {
    contract,
    blueprint,
    world,
    controls: createControls(),
    jointNodes: new Map(),
    playerLinks: [],
    wheels: [],
    thrusters: [],
    pistons: [],
    balloons: [],
    charges: [],
    bodies: [],
    props: {},
    status: STATUS_RUNNING,
    result: null,
    time: 0,
    spent: blueprintCost(blueprint),
    stats: { snaps: 0, beamSnaps: 0, booms: 0, peakStress: 0, impacts: 0 },
  };
  assembleBlueprint(run, blueprint);
  if (contract.setup) contract.setup(run);
  world.actuators.push(motorActuator(run.wheels, run.controls));
  world.actuators.push(thrusterActuator(run.thrusters, run.controls));
  world.actuators.push(balloonActuator(run.balloons, run.controls));
  world.actuators.push(pistonActuator(run.pistons, run.controls));
  world.actuators.push(fuseActuator(run.charges));
  world.actuators.push(grabActuator(run.controls));
  return run;
}

/** Advance the run one frame and return the frame's events (snaps, booms, impacts, pops). */
export function stepRun(run) {
  stepWorld(run.world);
  run.time += 1 / 60;
  const events = run.world.events.splice(0);
  for (const event of events) {
    if (event.type === 'snap') {
      run.stats.snaps += 1;
      if (event.link.tag?.part) run.stats.beamSnaps += 1;
    }
    else if (event.type === 'boom') run.stats.booms += 1;
    else if (event.type === 'impact') run.stats.impacts += 1;
  }
  let peak = 0;
  for (const link of run.playerLinks) if (!link.broken && link.strength < Infinity) peak = Math.max(peak, link.load / link.strength);
  run.stats.peakStress = peak;
  if (run.status === STATUS_RUNNING && run.contract.evaluate) {
    const verdict = run.contract.evaluate(run);
    if (verdict?.progress !== undefined) run.progress = verdict.progress;
    if (verdict && verdict.status !== STATUS_RUNNING) {
      run.status = verdict.status;
      run.controls.autoDrive = 0;
      run.result = { ...verdict, time: run.time, spent: run.spent, stars: verdict.status === STATUS_WON ? starsFor(run) : 0 };
    }
  }
  return events;
}

/** Stars for a won run: one for the win, more for each of the contract's thresholds met. */
function starsFor(run) {
  let stars = 1;
  for (const rule of run.contract.stars ?? []) if (rule.test(run)) stars += 1;
  return Math.min(3, stars);
}

/** Drop something from the spawn shelf into the running world; it is charged to the run. */
export function spawnLive(run, what, x, y) {
  if (!run.contract.liveSpawn) return null;
  const body = spawnLoose(run, what, x, y);
  if (body) run.spent += toolCost(what);
  return body;
}

/** Set off every waiting TNT crate, nearest the first one first. */
export function detonate(run) {
  let delay = 0.02;
  for (const charge of run.charges) {
    if (charge.kind !== 'tnt' || charge.spent || charge.fuse !== null) continue;
    charge.fuse = delay;
    delay += 0.12;
  }
}
