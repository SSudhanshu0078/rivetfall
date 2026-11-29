// Contract 4, Scree Hill Rally: build a car around the driver's seat box and drive it (D or the
// right arrow) over rolling scree, across a crevasse and up to the summit flag.

import { STATUS_LOST, STATUS_RUNNING, STATUS_WON } from '../run/simulation.js';
import { addCargoFixture, addFlag, cargoState } from './props.js';

/** The hill's surface, left to right, as a height profile. */
const PROFILE = [
  [-900, 620], [420, 620], [560, 604], [700, 560], [820, 540], [900, 556], [1000, 600], [1100, 628],
  [1200, 610], [1260, 598],
];
const FAR = [
  [1310, 600], [1520, 612], [1640, 600], [1760, 575], [1880, 540], [2000, 505], [2120, 475], [2240, 452], [3500, 452],
];

/** A solid polygon under a height profile. */
function underProfile(points, bottom = 1000) {
  const flat = points.flat();
  const last = points[points.length - 1];
  return [...flat, last[0], bottom, points[0][0], bottom];
}

export const rally = {
  id: 'rally',
  title: 'Scree Hill Rally',
  kind: 'Vehicle',
  brief: 'Build a car around the driver box. Motor wheels drive with D / → (A / ← reverses). Cross the crevasse and climb to the summit.',
  objective: 'Driver reaches the summit flag',
  size: { width: 2600, height: 900 },
  palette: 'dawn',
  terrain: [underProfile(PROFILE), underProfile(FAR)],
  water: { y: 880, x0: 1260, x1: 1310 },
  anchors: [],
  view: { x0: -160, y0: 330, x1: 900, y1: 720 },
  buildArea: { x0: 60, y0: 400, x1: 470, y1: 620 },
  budget: 1200,
  tools: ['wood', 'steel', 'spring', 'rope', 'wheel', 'motor', 'balloon', 'thruster', 'erase'],
  thrusterFuel: 3,
  liveSpawn: false,
  fixtures(blueprint) {
    addCargoFixture(blueprint, 240, 560, 30, 3, 'driver');
  },
  stars: [
    { label: 'Spend under $800', test: (run) => run.spent <= 800 },
    { label: 'Summit within 20 s', test: (run) => run.time <= 20 },
  ],
  setup(run) {
    addFlag(run, 2400, 452, 'SUMMIT');
  },
  evaluate(run) {
    const driver = cargoState(run, 'driver');
    if (driver.alive.length < 4 || driver.centre.y > 840) return { status: STATUS_LOST, reason: 'The driver fell into the gap.' };
    if (driver.centre.x > 2400) return { status: STATUS_WON, reason: 'Summit reached.' };
    if (run.time > 60) return { status: STATUS_LOST, reason: 'Out of fuel on the scree.' };
    return { status: STATUS_RUNNING, progress: Math.max(0, Math.min(1, (driver.centre.x - 240) / 2160)) };
  },
  follow(run) {
    return cargoState(run, 'driver').centre;
  },
};
