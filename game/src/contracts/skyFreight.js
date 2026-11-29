// Contract 2, Kestrel Mesa: no road reaches the high mesa, so the cargo must fly. Build a craft
// onto the locked cargo box from balloons, thrusters and beams, fly it over the canyon and land
// it on the pad. Thrusters carry five seconds of fuel each.

import { STATUS_LOST, STATUS_RUNNING, STATUS_WON } from '../run/simulation.js';
import { addCargoFixture, addFlag, addZone, cargoState } from './props.js';

const START = 600;
const MESA = 420;
const PAD = { x0: 1210, x1: 1560, y0: 300, y1: MESA + 4 };

export const skyFreight = {
  id: 'sky',
  title: 'Kestrel Mesa',
  kind: 'Flight',
  brief: 'Lift the cargo box over the canyon onto the high pad. Balloons lift; thrusters (W) push from nozzle to nose.',
  objective: 'Land the cargo on the pad and hold it there',
  size: { width: 1600, height: 900 },
  palette: 'noon',
  terrain: [
    [-900, START, 520, START, 538, 640, 516, 716, 548, 820, 530, 1000, -900, 1000],
    [1170, MESA, 2500, MESA, 2500, 1000, 1110, 1000, 1132, 820, 1118, 660, 1146, 540, 1136, 470],
  ],
  water: null,
  anchors: [],
  view: { x0: 40, y0: 150, x1: 1560, y1: 860 },
  buildArea: { x0: 60, y0: 180, x1: 620, y1: START },
  budget: 1500,
  tools: ['wood', 'steel', 'rope', 'spring', 'balloon', 'thruster', 'wheel', 'motor', 'erase'],
  thrusterFuel: 5,
  liveSpawn: false,
  fixtures(blueprint) {
    addCargoFixture(blueprint, 300, START, 40, 6, 'cargo');
  },
  stars: [
    { label: 'Spend under $900', test: (run) => run.spent <= 900 },
    { label: 'Land within 14 s', test: (run) => run.time <= 14 },
  ],
  setup(run) {
    run.props.pad = addZone(run, { ...PAD, label: 'LANDING PAD', kind: 'goal' });
    addFlag(run, 1500, MESA, 'PAD');
    run.props.held = 0;
  },
  evaluate(run) {
    const cargo = cargoState(run);
    if (cargo.alive.length < 4 || cargo.centre.y > 880) return { status: STATUS_LOST, reason: 'The cargo fell into the canyon.' };
    const onPad = cargo.alive.every((n) => n.x > PAD.x0 && n.x < PAD.x1 && n.y > PAD.y0 && n.y < PAD.y1);
    run.props.held = onPad && cargo.speed < 40 ? run.props.held + 1 / 60 : 0;
    if (run.props.held > 1) return { status: STATUS_WON, reason: 'Cargo landed on Kestrel Mesa.' };
    if (run.time > 60) return { status: STATUS_LOST, reason: 'Out of time: the buyer left.' };
    return { status: STATUS_RUNNING, progress: Math.max(0, Math.min(1, (cargo.centre.x - 300) / 1100)) };
  },
  follow(run) {
    return cargoState(run).centre;
  },
};
