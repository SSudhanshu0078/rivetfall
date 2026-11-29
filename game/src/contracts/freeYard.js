// The Free Yard: no contract, no budget, every tool, and spawning works while it runs. A quarry
// floor with a ramp, a ledge and a stone chimney to wreck, for building whatever you like.

import { STATUS_RUNNING } from '../run/simulation.js';
import { buildTower } from './props.js';

const FLOOR = 660;

export const freeYard = {
  id: 'yard',
  title: 'Free Yard',
  kind: 'Sandbox',
  brief: 'Anything goes: build, spawn and wreck. Spawn tools work while it runs; X sets off TNT.',
  objective: 'Free play: build anything, spawn anything, then wreck it',
  size: { width: 2000, height: 900 },
  palette: 'dusk',
  terrain: [
    [-900, FLOOR, 2900, FLOOR, 2900, 1000, -900, 1000],
    [80, FLOOR, 340, 520, 420, 520, 420, FLOOR],
    [1500, FLOOR, 1500, 540, 1680, 540, 1700, FLOOR],
  ],
  water: null,
  anchors: [
    { x: 860, y: FLOOR },
    { x: 1020, y: FLOOR },
    { x: 420, y: 520 },
    { x: 1500, y: 540 },
  ],
  view: { x0: 120, y0: 260, x1: 1880, y1: 800 },
  buildArea: { x0: 0, y0: 120, x1: 2000, y1: 900 },
  budget: Infinity,
  tools: ['wood', 'steel', 'road', 'rope', 'spring', 'wheel', 'motor', 'balloon', 'thruster', 'piston', 'crate', 'stone', 'boulder', 'bomb', 'tnt', 'grab', 'erase'],
  liveSpawn: true,
  stars: [],
  setup(run) {
    run.props.tower = buildTower(run, 1240, FLOOR, { columns: 3, rows: 10, floorEvery: 3, cap: true });
  },
  evaluate() {
    return { status: STATUS_RUNNING };
  },
  follow: null,
};
