// Trace one contract's sample run (node tools/trace.mjs <id> [seconds]): every snap with the link
// that went and its load, the first impacts, and a probe line every half second.
import { contractById } from '../game/src/contracts/index.js';
import { createBlueprint } from '../game/src/build/blueprint.js';
import { SAMPLES } from '../game/src/build/samples.js';
import { cargoState } from '../game/src/contracts/props.js';
import { createRun, stepRun } from '../game/src/run/simulation.js';

const contract = contractById(process.argv[2]);
const seconds = Number(process.argv[3] ?? 12);
const blueprint = createBlueprint(contract);
SAMPLES[contract.id].build(blueprint);
const run = createRun(contract, blueprint);
const fmt = (n) => `(${n.x.toFixed(0)},${n.y.toFixed(0)})`;
let impacts = 0;
for (let frame = 0; frame < seconds * 60; frame += 1) {
  SAMPLES[contract.id].pilot?.(run);
  const events = stepRun(run);
  for (const e of events) {
    if (e.type === 'snap') {
      const l = e.link;
      console.log(`t=${run.time.toFixed(2)} SNAP ${l.kind} ${fmt(l.a)}-${fmt(l.b)} load ${l.load.toFixed(0)} / ${l.strength} force ${l.force.toFixed(0)} cause ${e.cause}`);
    } else if (e.type === 'impact' && impacts < 12) {
      impacts += 1;
      console.log(`t=${run.time.toFixed(2)} impact ${e.kind} at (${e.x.toFixed(0)},${e.y.toFixed(0)}) speed ${e.speed.toFixed(0)}`);
    } else if (e.type !== 'impact') console.log(`t=${run.time.toFixed(2)} ${e.type} at (${e.x.toFixed(0)},${e.y.toFixed(0)})`);
  }
  if (frame % 30 === 29) {
    const parts = [`t=${run.time.toFixed(1)}`, `status=${run.status}`, `peak=${(run.stats.peakStress * 100).toFixed(0)}%`];
    if (run.props.truck) parts.push(`truck hubs ${run.props.truck.hubs.map(fmt).join(' ')}`);
    if (contract.id === 'sky' || contract.id === 'rally') {
      const c = cargoState(run, contract.id === 'rally' ? 'driver' : 'cargo');
      parts.push(`cargo ${fmt(c.centre)} speed ${c.speed.toFixed(0)} alive ${c.alive.length}`);
    }
    if (run.props.height !== undefined) parts.push(`height ${run.props.height.toFixed(0)}`);
    const worst = run.playerLinks.filter((l) => !l.broken && l.strength < Infinity).sort((a, b) => b.load / b.strength - a.load / a.strength)[0];
    if (worst) parts.push(`worst ${worst.kind} ${fmt(worst.a)}-${fmt(worst.b)} ${(100 * worst.load / worst.strength).toFixed(0)}%`);
    console.log(parts.join('  '));
  }
}
console.log('result', run.result);
