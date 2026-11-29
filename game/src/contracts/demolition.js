// Contract 3, Old Mill Chimney: bring the condemned stone stack down into the rubble yard to its
// right without touching the signal house on its left. Place TNT, bombs or boulders, or build a
// ram, and press X to detonate. Bombs dropped while it runs come out of the same budget.

import { STATUS_LOST, STATUS_RUNNING, STATUS_WON } from '../run/simulation.js';
import { addZone, buildTower } from './props.js';

const GROUND = 640;
const HOUSE = { x0: 620, x1: 760, y0: 540, y1: GROUND };

export const demolition = {
  id: 'demolition',
  title: 'Old Mill Chimney',
  kind: 'Demolition',
  brief: 'Topple the condemned chimney into the rubble yard (right) and keep every block off the signal house (left).',
  objective: 'Chimney under 100 px tall, signal house untouched',
  size: { width: 1600, height: 900 },
  palette: 'overcast',
  terrain: [
    [-900, GROUND, 2500, GROUND, 2500, 1000, -900, 1000],
    [180, GROUND, 260, 560, 420, 560, 520, GROUND],
  ],
  water: null,
  anchors: [
    { x: 880, y: GROUND },
    { x: 1120, y: GROUND },
  ],
  view: { x0: 340, y0: 190, x1: 1600, y1: 720 },
  buildArea: { x0: 780, y0: 260, x1: 1320, y1: GROUND },
  budget: 400,
  tools: ['tnt', 'bomb', 'boulder', 'wood', 'steel', 'rope', 'spring', 'piston', 'wheel', 'motor', 'erase'],
  liveSpawn: true,
  stars: [
    { label: 'Spend under $240', test: (run) => run.spent <= 240 },
    { label: 'All rubble lands right of the base', test: (run) => run.props.tower.stones.every((s) => !s.nodes[0].alive || s.nodes[0].x > 930) },
  ],
  setup(run) {
    run.props.tower = buildTower(run, 1000, GROUND, { columns: 3, rows: 12, floorEvery: 4, cap: true });
    run.props.house = addZone(run, { ...HOUSE, label: 'SIGNAL HOUSE', kind: 'protect' });
    addZone(run, { x0: 1060, x1: 1560, y0: GROUND - 60, y1: GROUND, label: 'RUBBLE YARD', kind: 'goal' });
    run.props.firstBlast = null;
  },
  evaluate(run) {
    const tower = run.props.tower;
    if (run.props.firstBlast === null && run.stats.booms > 0) run.props.firstBlast = run.time;
    for (const body of tower.stones) {
      for (const n of body.nodes) if (n.alive && n.x > HOUSE.x0 && n.x < HOUSE.x1 && n.y > HOUSE.y0) return { status: STATUS_LOST, reason: 'Rubble smashed the signal house.' };
    }
    let top = GROUND;
    for (const body of tower.stones) for (const n of body.nodes) if (n.alive && Math.abs(n.x - tower.x) < 90) top = Math.min(top, n.y);
    const height = GROUND - top;
    run.props.height = height;
    const settled = tower.stones.every((s) => s.nodes.every((n) => !n.alive || Math.hypot(n.vx, n.vy) < 25));
    if (height < 100 && settled && run.time > 1.5) return { status: STATUS_WON, reason: 'The chimney is down.' };
    if (run.time > 30 || (run.props.firstBlast !== null && run.time - run.props.firstBlast > 14)) return { status: STATUS_LOST, reason: `The chimney still stands ${Math.round(height)} px tall.` };
    return { status: STATUS_RUNNING, progress: Math.max(0, Math.min(1, 1 - (height - 100) / (tower.height - 100))) };
  },
  follow: null,
};
