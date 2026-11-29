// Headless proof that every contract can be won (node tools/contract-check.mjs [id]): each one is
// run with its foreman's sample design and pilot, and the result, cost and stars are printed.
// TRACE=1 prints the run's progress every two seconds.
import { CONTRACTS } from '../game/src/contracts/index.js';
import { blueprintCost, createBlueprint } from '../game/src/build/blueprint.js';
import { SAMPLES } from '../game/src/build/samples.js';
import { createRun, stepRun } from '../game/src/run/simulation.js';

const only = process.argv[2];
for (const contract of CONTRACTS) {
  if (only && contract.id !== only) continue;
  const blueprint = createBlueprint(contract);
  SAMPLES[contract.id].build(blueprint);
  const run = createRun(contract, blueprint);
  const t0 = performance.now();
  let frames = 0;
  let doneAt = null;
  while (frames < 60 * 45) {
    SAMPLES[contract.id].pilot?.(run);
    stepRun(run);
    frames += 1;
    if (run.status !== 'running' && doneAt === null) doneAt = frames;
    if (doneAt !== null && frames > doneAt + 60) break;
    if (frames % 120 === 0 && process.env.TRACE) {
      const f = contract.follow?.(run);
      const where = f ? `follow=(${f.x.toFixed(0)},${f.y.toFixed(0)})` : '';
      const height = run.props.height ? `height=${run.props.height.toFixed(0)}` : '';
      console.log(`  t=${run.time.toFixed(1)} snaps=${run.stats.snaps} peak=${(run.stats.peakStress * 100).toFixed(0)}% ${where} ${height}`);
    }
  }
  const ms = (performance.now() - t0) / frames;
  const result = run.result;
  const verdict = result ? result.status.toUpperCase() : 'NO RESULT';
  console.log(`${contract.id.padEnd(11)} ${verdict} at ${run.time.toFixed(1)} s: ${result?.reason ?? ''} cost $${blueprintCost(blueprint)} / $${contract.budget}, stars ${result?.stars ?? 0}, snaps ${run.stats.snaps}, ${ms.toFixed(2)} ms/frame, nodes ${run.world.nodes.length}`);
}
