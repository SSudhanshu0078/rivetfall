// Speed streaks: anything moving fast leaves a short tapered smear behind it, as long as the
// distance it covers in a few hundredths of a second and as wide as it is. A thrown crate, a
// tumbling chimney block or a buggy wheel in the air then reads as moving even in a still frame.
// Drawn under the bodies, from the live node velocities; it never touches the physics.

const MIN_SPEED = 240;
const SMEAR_SECONDS = 0.075;
const MAX_LENGTH = 120;

/** Smears for the fast bodies, wheels and loose beam joints of a run. */
export function drawMotionTrails(ctx, run) {
  for (const body of run.bodies) {
    if (!body.nodes?.length) continue;
    const alive = body.nodes.filter((n) => n.alive);
    if (alive.length === 0) continue;
    const size = body.kind === 'boulder' ? 26 : body.kind === 'bomb' ? 20 : Math.min(body.width ?? 30, body.height ?? 30);
    smear(ctx, alive, size, body.kind === 'stone' ? '235,225,205' : '255,236,200');
  }
  for (const wheel of run.wheels) {
    if (wheel.hub.alive) smear(ctx, [wheel.hub], wheel.radius * 1.6, '230,230,235');
  }
  for (const link of run.world.links) {
    if (!link.tag?.part || link.broken) continue;
    smearLink(ctx, link);
  }
  ctx.globalAlpha = 1;
}

/** A tapered smear behind the centre of `nodes`, `size` wide. */
function smear(ctx, nodes, size, rgb) {
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  for (const n of nodes) {
    x += n.x;
    y += n.y;
    vx += n.vx;
    vy += n.vy;
  }
  const k = 1 / nodes.length;
  x *= k;
  y *= k;
  vx *= k;
  vy *= k;
  const speed = Math.hypot(vx, vy);
  if (speed < MIN_SPEED) return;
  const length = Math.min(MAX_LENGTH, speed * SMEAR_SECONDS);
  const ux = vx / speed;
  const uy = vy / speed;
  const half = size / 2;
  const tx = x - ux * length;
  const ty = y - uy * length;
  const strength = Math.min(1, (speed - MIN_SPEED) / 400);
  const g = ctx.createLinearGradient(x, y, tx, ty);
  g.addColorStop(0, `rgba(${rgb},${0.55 * strength})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - uy * half, y + ux * half);
  ctx.lineTo(tx - uy * half * 0.25, ty + ux * half * 0.25);
  ctx.lineTo(tx + uy * half * 0.25, ty - ux * half * 0.25);
  ctx.lineTo(x + uy * half, y - ux * half);
  ctx.closePath();
  ctx.fill();
}

/** A faint swept band behind a player's beam whose ends are both moving fast (a catapult arm). */
function smearLink(ctx, link) {
  const { a, b } = link;
  const va = Math.hypot(a.vx, a.vy);
  const vb = Math.hypot(b.vx, b.vy);
  if (Math.max(va, vb) < MIN_SPEED * 1.5) return;
  const back = SMEAR_SECONDS * 0.8;
  const strength = Math.min(1, (Math.max(va, vb) - MIN_SPEED * 1.5) / 500);
  ctx.globalAlpha = 0.28 * strength;
  ctx.fillStyle = '#fff3dc';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(b.x - b.vx * back, b.y - b.vy * back);
  ctx.lineTo(a.x - a.vx * back, a.y - a.vy * back);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}
