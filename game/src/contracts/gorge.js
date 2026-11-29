// Contract 1, Brackwater Gorge: bridge a 480 px gorge so the Ridley & Sons truck can cross with
// its load. Anchors sit on both lips, on both cliff faces and on a rock pillar in the river.

import { STATUS_LOST, STATUS_RUNNING, STATUS_WON } from '../run/simulation.js';
import { addFlag, buildTruck } from './props.js';
import { makeCrate } from '../parts/bodies.js';

const LIP = 520;

export const gorge = {
  id: 'gorge',
  title: 'Brackwater Gorge',
  kind: 'Bridge',
  brief: 'The Ridley & Sons truck must cross the gorge with its crate. Bolt a road deck between the lips and brace it.',
  objective: 'Truck and crate reach the flag',
  size: { width: 1600, height: 900 },
  palette: 'dusk',
  terrain: [
    [-900, LIP, 560, LIP, 552, 566, 572, 612, 546, 686, 566, 760, 538, 1000, -900, 1000],
    [1040, LIP, 2500, LIP, 2500, 1000, 1064, 1000, 1034, 760, 1054, 686, 1028, 612, 1048, 566],
    [748, 1000, 766, 812, 788, 776, 832, 776, 852, 812, 868, 1000],
  ],
  water: { y: 862, x0: 500, x1: 1100 },
  anchors: [
    { x: 560, y: LIP + 5 },
    { x: 1040, y: LIP + 5 },
    { x: 566, y: 612 },
    { x: 1034, y: 612 },
    { x: 810, y: 778 },
  ],
  view: { x0: 150, y0: 270, x1: 1450, y1: 880 },
  buildArea: { x0: 520, y0: 340, x1: 1080, y1: 800 },
  budget: 1800,
  tools: ['wood', 'steel', 'road', 'rope', 'spring', 'erase'],
  liveSpawn: false,
  stars: [
    { label: 'Spend under $1,100', test: (run) => run.spent <= 1100 },
    { label: 'No beam snaps', test: (run) => run.stats.beamSnaps === 0 },
  ],
  setup(run) {
    run.props.truck = buildTruck(run, 400, LIP);
    run.props.load = makeCrate(run.world, 392, LIP - 70, 34, { mass: 5 });
    run.bodies.push(run.props.load);
    addFlag(run, 1330, LIP, 'DEPOT');
  },
  evaluate(run) {
    run.controls.autoDrive = run.time > 0.9 ? 0.5 : 0;
    const truck = run.props.truck;
    const hubs = truck.hubs.filter((n) => n.alive);
    const load = run.props.load.nodes[0];
    if (hubs.length < 2 || hubs.some((n) => n.y > 760)) return { status: STATUS_LOST, reason: 'The truck went into the gorge.' };
    if (!load.alive || load.y > 760) return { status: STATUS_LOST, reason: 'The crate fell into the river.' };
    if (hubs[0].x > 1330 && load.x > 1250) return { status: STATUS_WON, reason: 'Delivered to the depot.' };
    if (run.time > 40) return { status: STATUS_LOST, reason: 'The truck never made it across.' };
    return { status: STATUS_RUNNING, progress: Math.max(0, Math.min(1, (hubs[0].x - 420) / 910)) };
  },
  follow: null,
};
