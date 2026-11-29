// Headless checks of the physics engine (node tools/physics-check.mjs): a stone stack must stand,
// a timber bridge must carry a crate, a motor wheel must roll, a TNT blast must topple stones, and
// a hydraulic piston must lift a load out to its stroke and set it down again.
import { addLink, addMass, addNode, createPhysicsWorld, newGroup, stepWorld } from '../game/src/physics/world.js';
import { createControls, fuseActuator, motorActuator, pistonActuator } from '../game/src/physics/actuators.js';
import { makeCrate, makeStone, makeTnt, makeWheel } from '../game/src/parts/bodies.js';
import { MATERIALS } from '../game/src/parts/materials.js';

const ground = [0, 600, 2000, 600, 2000, 800, 0, 800];
function run(world, seconds) {
  const t0 = performance.now();
  for (let i = 0; i < seconds * 60; i += 1) stepWorld(world);
  return (performance.now() - t0) / (seconds * 60);
}
const report = (name, ok, detail) => console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${detail}`);

// 1. A stack of eight stone blocks stands still.
{
  const world = createPhysicsWorld([ground]);
  const stones = [];
  for (let i = 0; i < 8; i += 1) stones.push(makeStone(world, 400 + (i % 2) * 4, 600 - 14.5 - i * 28.5, 40, 28));
  const ms = run(world, 5);
  const top = stones[7].nodes;
  const drift = Math.abs(top[0].x - (400 + 4 - 17.5));
  const height = 600 - top[0].y;
  report('stone stack stands', drift < 6 && height > 200, `top drift ${drift.toFixed(1)}px, top height ${height.toFixed(0)}px, ${ms.toFixed(2)} ms/frame`);
}

// 2. A five-panel timber truss bridge between two cliffs carries a crate in the middle.
{
  const left = [0, 400, 300, 400, 300, 800, 0, 800];
  const right = [600, 400, 900, 400, 900, 800, 600, 800];
  const world = createPhysicsWorld([left, right]);
  const group = newGroup(world, false);
  const deck = [];
  for (let i = 0; i <= 5; i += 1) deck.push(addNode(world, 300 + i * 60, 400, i === 0 || i === 5 ? 0 : 0.1, { group }));
  const top = [];
  for (let i = 0; i < 5; i += 1) top.push(addNode(world, 330 + i * 60, 450, 0.1, { group }));
  const links = [];
  for (let i = 0; i < 5; i += 1) {
    links.push(addLink(world, deck[i], deck[i + 1], MATERIALS.road, { group }));
    links.push(addLink(world, deck[i], top[i], MATERIALS.wood, { group }));
    links.push(addLink(world, top[i], deck[i + 1], MATERIALS.wood, { group }));
    if (i < 4) links.push(addLink(world, top[i], top[i + 1], MATERIALS.wood, { group }));
  }
  for (const l of links) { const m = l.rest * l.material.massPerPx; addMass(l.a, m / 2); addMass(l.b, m / 2); }
  const crate = makeCrate(world, 450, 377.4, 34, { mass: 10 });
  run(world, 4);
  const sag = deck[3].y - 400;
  const maxLoad = Math.max(...links.map((l) => l.load / l.strength));
  const broken = links.filter((l) => l.broken).length;
  report('truss bridge holds a 10-mass crate', broken === 0 && sag < 12 && crate.nodes[0].y < 400, `sag ${sag.toFixed(1)}px, peak stress ${(maxLoad * 100).toFixed(0)}%, broken ${broken}`);

  const heavy = makeCrate(world, 420, 300, 40, { mass: 80 });
  run(world, 4);
  const broken2 = world.links.filter((l) => links.includes(l)).length;
  report('truss bridge fails under an 80-mass crate', broken2 < links.length || heavy.nodes[0].y > 420, `links left ${broken2}/${links.length}, heavy crate y ${heavy.nodes[0].y.toFixed(0)}`);
}

// 3. A two-wheel cart with motors drives right along flat ground.
{
  const world = createPhysicsWorld([ground]);
  const controls = createControls();
  const group = newGroup(world, false);
  const a = addNode(world, 300, 560, 2, { group });
  const b = addNode(world, 380, 560, 2, { group });
  const c = addNode(world, 340, 530, 2, { group });
  addLink(world, a, b, MATERIALS.wood, { group });
  addLink(world, a, c, MATERIALS.wood, { group });
  addLink(world, b, c, MATERIALS.wood, { group });
  const wheels = [makeWheel(world, a, { motor: true }), makeWheel(world, b, { motor: true })];
  world.actuators.push(motorActuator(wheels, controls));
  controls.drive = 1;
  const ms = run(world, 4);
  report('motor cart drives', a.x > 700 && Math.abs(c.y - a.y + 30) < 10, `moved ${(a.x - 300).toFixed(0)}px in 4 s, chassis height ${(a.y - c.y).toFixed(1)}, ${ms.toFixed(2)} ms/frame`);
}

// 4. TNT inside a stone wall knocks blocks loose.
{
  const world = createPhysicsWorld([ground]);
  const stones = [];
  for (let row = 0; row < 6; row += 1) for (let col = 0; col < 4; col += 1) stones.push(makeStone(world, 800 + col * 41, 586 - row * 29, 40, 28));
  const charges = [makeTnt(world, 760, 585)];
  world.actuators.push(fuseActuator(charges));
  run(world, 1);
  charges[0].fuse = 0.01;
  run(world, 3);
  const moved = stones.filter((s) => Math.abs(s.nodes[0].x - s.nodes[0].px) > 0 || s.nodes[0].x > 1000 || s.nodes[0].y > 590).length;
  const fallen = stones.filter((s) => s.nodes.every((n) => n.y > 540)).length;
  report('TNT topples the wall', fallen > 8, `${fallen} of ${stones.length} stones now low, ${moved} moved`);
}

// 5. A hydraulic piston on a hinged arm lifts a 5-mass load out to its stroke, then lowers it.
{
  const world = createPhysicsWorld([ground]);
  const controls = createControls();
  const group = newGroup(world, false);
  const hinge = addNode(world, 300, 600, 0, { group });
  const foot = addNode(world, 400, 600, 0, { group });
  const elbow = addNode(world, 400, 520, 1, { group });
  const tip = addNode(world, 480, 520, 5, { group });
  addLink(world, hinge, elbow, MATERIALS.steel, { group });
  addLink(world, elbow, tip, MATERIALS.steel, { group });
  addLink(world, hinge, tip, MATERIALS.steel, { group });
  const ram = addLink(world, foot, elbow, MATERIALS.piston, { group });
  ram.base = ram.rest;
  world.actuators.push(pistonActuator([ram], controls));
  run(world, 1);
  const rest = tip.y;
  controls.piston = true;
  run(world, 1.5);
  const raised = tip.y;
  controls.piston = false;
  const ms = run(world, 1.5);
  const lowered = tip.y;
  const lift = rest - raised;
  report('piston lifts and lowers a load', lift > 50 && Math.abs(lowered - rest) < 6 && !ram.broken, `tip rose ${lift.toFixed(0)}px, back within ${Math.abs(lowered - rest).toFixed(1)}px, ram ${ram.rest.toFixed(0)}px, ${ms.toFixed(2)} ms/frame`);
}
