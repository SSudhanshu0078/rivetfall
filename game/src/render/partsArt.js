// How every part looks. Beams by material (timber grain, riveted steel, striped road deck, twisted
// rope, coiled springs) with a stress glow as they near their strength; bolts and anchor plates;
// tyres with turning spokes; crates, dressed stone, planks and TNT; balloons, thrusters and their
// flames; bombs and boulders; the Ridley & Sons truck and the contract cargo boxes.

import { MATERIAL_COLOURS, stressColour } from './palette.js';

const TAU = Math.PI * 2;
/** Links the game draws as part of a body, never as a beam. */
const HIDDEN = new Set(['rim', 'spoke', 'brace', 'crate', 'stone', 'plank', 'tnt', 'truck', 'truck-brace', 'mortar', 'cargo', 'cargo-brace', 'driver', 'driver-brace', 'thruster']);

/** A beam from (ax, ay) to (bx, by) in its material, with an optional stress ratio. */
export function drawBeam(ctx, kind, ax, ay, bx, by, stress = 0, options = {}) {
  const length = Math.hypot(bx - ax, by - ay);
  if (length < 0.5) return;
  const angle = Math.atan2(by - ay, bx - ax);
  const colours = MATERIAL_COLOURS[kind] ?? MATERIAL_COLOURS.wood;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;
  if (options.stressView) {
    // A load map: a dark casing, the member filled with its stress colour, hot ones glowing.
    const hot = Math.max(0, Math.min(1, (stress - 0.6) / 0.4));
    ctx.fillStyle = 'rgba(16,18,24,0.7)';
    roundRect(ctx, -3.5, -5, length + 7, 10, 5);
    ctx.fill();
    if (hot > 0) {
      ctx.shadowColor = stressColour(stress);
      ctx.shadowBlur = 6 + 14 * hot;
    }
    ctx.fillStyle = stressColour(stress);
    roundRect(ctx, -2, -3.5, length + 4, 7, 3.5);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(0, -2.6, length, 1.4);
    ctx.restore();
    return;
  }
  if (kind === 'wood') {
    ctx.fillStyle = colours.dark;
    roundRect(ctx, -3, -4.5, length + 6, 9, 3);
    ctx.fill();
    ctx.fillStyle = colours.body;
    roundRect(ctx, -2, -3.5, length + 4, 7, 2.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,55,25,0.55)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(2, -1.2);
    ctx.bezierCurveTo(length * 0.3, -2.2, length * 0.6, 0.2, length - 2, -1.4);
    ctx.moveTo(4, 1.6);
    ctx.bezierCurveTo(length * 0.4, 0.6, length * 0.7, 2.4, length - 4, 1.2);
    ctx.stroke();
    ctx.fillStyle = colours.light;
    ctx.globalAlpha *= 0.5;
    ctx.fillRect(0, -3.2, length, 1.2);
  } else if (kind === 'steel') {
    ctx.fillStyle = colours.dark;
    roundRect(ctx, -3, -5, length + 6, 10, 2);
    ctx.fill();
    ctx.fillStyle = colours.body;
    ctx.fillRect(-1.5, -3.8, length + 3, 7.6);
    ctx.fillStyle = colours.light;
    ctx.fillRect(-1.5, -3.8, length + 3, 1.6);
    ctx.fillStyle = colours.dark;
    ctx.fillRect(-1.5, -0.6, length + 3, 1.2);
    ctx.fillStyle = '#cfd8df';
    for (let x = 6; x < length - 3; x += 12) {
      ctx.beginPath();
      ctx.arc(x, -2.2, 0.9, 0, TAU);
      ctx.arc(x, 2.2, 0.9, 0, TAU);
      ctx.fill();
    }
  } else if (kind === 'road') {
    ctx.fillStyle = '#6b4a2c';
    ctx.fillRect(-2, 1, length + 4, 5);
    ctx.fillStyle = colours.dark;
    roundRect(ctx, -3, -5.5, length + 6, 8, 2);
    ctx.fill();
    ctx.fillStyle = colours.body;
    ctx.fillRect(-2, -4.5, length + 4, 6);
    ctx.fillStyle = colours.stripe;
    for (let x = 4; x < length - 6; x += 18) ctx.fillRect(x, -2, 9, 1.4);
    ctx.fillStyle = colours.light;
    ctx.fillRect(-2, -4.5, length + 4, 1);
  } else if (kind === 'rope' || kind === 'tether') {
    ctx.strokeStyle = colours.dark;
    ctx.lineWidth = kind === 'tether' ? 1.2 : 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(length, 0);
    ctx.stroke();
    if (kind === 'rope') {
      ctx.strokeStyle = colours.light;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([2.5, 2.5]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(length, 0);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  } else if (kind === 'piston') {
    // Barrel from the a end, polished rod sliding out of it to the b end.
    const barrel = Math.min(length - 4, (options.base ?? length) * 0.62);
    ctx.fillStyle = '#c9d3da';
    roundRect(ctx, barrel - 2, -2.4, length - barrel + 2, 4.8, 2.4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(barrel, -1.6, length - barrel - 2, 1.1);
    ctx.fillStyle = colours.dark;
    roundRect(ctx, -3, -6, barrel + 3, 12, 3);
    ctx.fill();
    ctx.fillStyle = colours.body;
    roundRect(ctx, -1.5, -4.6, barrel, 9.2, 2.5);
    ctx.fill();
    ctx.fillStyle = colours.light;
    ctx.fillRect(1, -3.8, barrel - 5, 1.6);
    ctx.fillStyle = colours.dark;
    ctx.fillRect(barrel - 5, -6.5, 4, 13);
    ctx.fillStyle = colours.stripe;
    ctx.fillRect(barrel * 0.3, -4.6, 3, 9.2);
  } else if (kind === 'spring') {
    const coils = Math.max(4, Math.round(length / 7));
    ctx.strokeStyle = colours.dark;
    ctx.lineWidth = 3.2;
    zigzag(ctx, length, coils, 5);
    ctx.strokeStyle = colours.light;
    ctx.lineWidth = 1.4;
    zigzag(ctx, length, coils, 5);
  }
  if (stress > 0.55 && !options.ghost) {
    const heat = Math.min(1, (stress - 0.55) / 0.45);
    ctx.globalAlpha = (options.alpha ?? 1) * (0.25 + 0.6 * heat);
    ctx.fillStyle = stressColour(stress);
    if (heat > 0.7) {
      ctx.shadowColor = '#ff5a2a';
      ctx.shadowBlur = 10 * heat;
    }
    roundRect(ctx, -2, -3, length + 4, 6, 3);
    ctx.fill();
  }
  ctx.restore();
}

function zigzag(ctx, length, coils, amplitude) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let i = 1; i < coils * 2; i += 1) ctx.lineTo((i / (coils * 2)) * length, i % 2 ? -amplitude : amplitude);
  ctx.lineTo(length, 0);
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Every visible link of a world (beams, ropes, springs, tethers). */
export function drawLinks(ctx, links, options = {}) {
  // Ropes and tethers first, so beams sit over them.
  for (const pass of [0, 1]) {
    for (const link of links) {
      if (link.broken || HIDDEN.has(link.kind)) continue;
      const soft = link.kind === 'rope' || link.kind === 'tether' || link.kind === 'spring';
      if ((pass === 0) !== soft) continue;
      const stress = link.strength < Infinity ? link.load / link.strength : 0;
      drawBeam(ctx, link.kind, link.a.x, link.a.y, link.b.x, link.b.y, stress, { stressView: options.stressView && link.tag?.part && link.kind !== 'tether', base: link.base });
    }
  }
}

/** A brass bolt at a joint. */
export function drawBolt(ctx, x, y, radius = 4) {
  ctx.fillStyle = '#3b2f22';
  ctx.beginPath();
  ctx.arc(x, y, radius + 1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#d9c393';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8a7148';
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.4, 0, TAU);
  ctx.fill();
}

/** A steel anchor plate bolted into rock. */
export function drawAnchor(ctx, x, y, options = {}) {
  ctx.save();
  if (options.ghost) ctx.globalAlpha = 0.7;
  ctx.fillStyle = '#2a2f34';
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * TAU + Math.PI / 6;
    ctx.lineTo(x + Math.cos(angle) * 9, y + Math.sin(angle) * 9);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9aa6ae';
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * TAU + Math.PI / 6;
    ctx.lineTo(x + Math.cos(angle) * 7.5, y + Math.sin(angle) * 7.5);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8b04a';
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, TAU);
  ctx.fill();
  if (options.ghost) {
    ctx.strokeStyle = 'rgba(232,176,74,0.8)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/** A wheel: tyre with tread, rim, turning spokes; a motor wheel has an orange drive hub. */
export function drawWheel(ctx, x, y, radius, angle, motor, options = {}) {
  const outer = radius + 3.5;
  ctx.save();
  ctx.translate(x, y);
  if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;
  ctx.fillStyle = '#1d1e21';
  ctx.beginPath();
  ctx.arc(0, 0, outer, 0, TAU);
  ctx.fill();
  ctx.rotate(angle);
  ctx.fillStyle = '#34363b';
  for (let i = 0; i < 16; i += 1) {
    ctx.rotate(TAU / 16);
    ctx.fillRect(outer - 4, -2, 4, 4);
  }
  const rim = ctx.createRadialGradient(-3, -3, 2, 0, 0, radius * 0.7);
  rim.addColorStop(0, '#f0f2f4');
  rim.addColorStop(1, '#8d949c');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.66, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#5a6068';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU;
    ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
    ctx.lineTo(Math.cos(a) * radius * 0.6, Math.sin(a) * radius * 0.6);
  }
  ctx.stroke();
  ctx.fillStyle = motor ? '#e8913a' : '#6b727a';
  ctx.beginPath();
  ctx.arc(0, 0, motor ? 6.5 : 4.5, 0, TAU);
  ctx.fill();
  if (motor) {
    ctx.fillStyle = '#7a3f12';
    ctx.fillRect(-1, -6, 2, 12);
  }
  ctx.restore();
}

/** The box a body's four corners make, pushed out by its collision skin. */
function boxCorners(nodes, skin = 2.5) {
  const cx = (nodes[0].x + nodes[1].x + nodes[2].x + nodes[3].x) / 4;
  const cy = (nodes[0].y + nodes[1].y + nodes[2].y + nodes[3].y) / 4;
  return nodes.map((n) => {
    const dx = n.x - cx;
    const dy = n.y - cy;
    const d = Math.hypot(dx, dy) || 1;
    return { x: n.x + (dx / d) * skin * 1.41, y: n.y + (dy / d) * skin * 1.41 };
  });
}

function pathOf(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
}

/** Put the context in a box's own frame: origin at its first corner, x along its top edge. */
function boxFrame(ctx, c) {
  const angle = Math.atan2(c[1].y - c[0].y, c[1].x - c[0].x);
  const w = Math.hypot(c[1].x - c[0].x, c[1].y - c[0].y);
  const h = Math.hypot(c[3].x - c[0].x, c[3].y - c[0].y);
  ctx.translate(c[0].x, c[0].y);
  ctx.rotate(angle);
  return { w, h };
}

/** A crate, stone block, plank or TNT crate. */
export function drawBlock(ctx, body, time) {
  if (!body.nodes.every((n) => n.alive)) return;
  const c = boxCorners(body.nodes);
  const kind = body.kind;
  const shade = ((body.group * 2654435761) >>> 0) / 4294967296;
  ctx.save();
  pathOf(ctx, c);
  if (kind === 'stone') {
    const base = body.tint ?? `hsl(${32 + shade * 14}, ${10 + shade * 8}%, ${55 + shade * 10}%)`;
    ctx.fillStyle = base;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(40,34,28,0.85)';
    ctx.stroke();
    const { w, h } = boxFrame(ctx, c);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(1.5, 1.5, w - 3, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(1.5, h - 3.5, w - 3, 2);
    ctx.strokeStyle = 'rgba(40,30,20,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w * (0.2 + shade * 0.3), h * 0.3);
    ctx.lineTo(w * (0.35 + shade * 0.3), h * 0.62);
    ctx.lineTo(w * (0.3 + shade * 0.4), h * 0.8);
    ctx.stroke();
  } else if (kind === 'plank') {
    ctx.fillStyle = '#a8733f';
    ctx.fill();
    ctx.strokeStyle = '#5a3a1c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const { w, h } = boxFrame(ctx, c);
    ctx.strokeStyle = 'rgba(80,45,20,0.5)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(3, h * 0.35);
    ctx.bezierCurveTo(w * 0.3, h * 0.2, w * 0.6, h * 0.55, w - 3, h * 0.4);
    ctx.moveTo(3, h * 0.7);
    ctx.bezierCurveTo(w * 0.4, h * 0.85, w * 0.7, h * 0.6, w - 3, h * 0.72);
    ctx.stroke();
    ctx.fillStyle = '#3b2a1a';
    for (const x of [6, w - 6]) {
      ctx.beginPath();
      ctx.arc(x, h / 2, 1.3, 0, TAU);
      ctx.fill();
    }
  } else if (kind === 'crate') {
    ctx.fillStyle = '#c4904f';
    ctx.fill();
    ctx.strokeStyle = '#5e3d1d';
    ctx.lineWidth = 2;
    ctx.stroke();
    const { w, h } = boxFrame(ctx, c);
    ctx.strokeStyle = '#8a5b2c';
    ctx.lineWidth = 3;
    ctx.strokeRect(3.5, 3.5, w - 7, h - 7);
    ctx.beginPath();
    ctx.moveTo(5, h - 5);
    ctx.lineTo(w - 5, 5);
    ctx.stroke();
    ctx.fillStyle = '#3e2a16';
    for (const [x, y] of [[4, 4], [w - 4, 4], [w - 4, h - 4], [4, h - 4]]) {
      ctx.beginPath();
      ctx.arc(x, y, 1.2, 0, TAU);
      ctx.fill();
    }
  } else if (kind === 'tnt') {
    const lit = body.fuse !== null && !body.spent;
    ctx.fillStyle = lit && Math.floor(time * 16) % 2 === 0 ? '#ff6a3a' : '#c2352a';
    ctx.fill();
    ctx.strokeStyle = '#3a0f0b';
    ctx.lineWidth = 2;
    ctx.stroke();
    const { w, h } = boxFrame(ctx, c);
    ctx.fillStyle = '#7a1c15';
    ctx.fillRect(2, h * 0.18, w - 4, 3);
    ctx.fillRect(2, h * 0.72, w - 4, 3);
    ctx.fillStyle = '#f7ecd6';
    ctx.font = 'bold 10px Bahnschrift, "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TNT', w / 2, h / 2 + 0.5);
    ctx.strokeStyle = '#d8c7a0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.quadraticCurveTo(w / 2 + 5, -6, w / 2 + 2, -9);
    ctx.stroke();
  }
  ctx.restore();
}

/** A boulder that rolls with its travel. */
export function drawBoulder(ctx, node) {
  const r = node.radius + 1;
  ctx.save();
  ctx.translate(node.x, node.y);
  ctx.rotate(node.x / r);
  ctx.fillStyle = '#6d665d';
  ctx.beginPath();
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * TAU;
    const k = 1 + 0.08 * Math.sin(i * 2.7);
    ctx.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3a352f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.35, r * 0.4, r * 0.25, -0.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A round bomb whose fuse burns down and whose shell blinks before it blows. */
export function drawBomb(ctx, bomb, time) {
  const n = bomb.nodes[0];
  if (!n.alive) return;
  const warn = bomb.fuse !== null && bomb.fuse < 0.8 && Math.floor(time * 14) % 2 === 0;
  const shell = ctx.createRadialGradient(n.x - 3, n.y - 4, 1, n.x, n.y, 11);
  shell.addColorStop(0, warn ? '#ff8a5a' : '#6b6f76');
  shell.addColorStop(1, warn ? '#8a1d10' : '#121316');
  ctx.fillStyle = shell;
  ctx.beginPath();
  ctx.arc(n.x, n.y, 10, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2a2b2e';
  ctx.fillRect(n.x - 3, n.y - 13, 6, 4);
  const burnt = bomb.fuse === null ? 0 : 1 - bomb.fuse / bomb.fuseTotal;
  const length = 12 * (1 - burnt);
  ctx.strokeStyle = '#cdb88d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(n.x, n.y - 13);
  ctx.quadraticCurveTo(n.x + 6, n.y - 16, n.x + length * 0.6, n.y - 13 - length);
  ctx.stroke();
}

/** A tethered balloon; it squashes a little while venting. */
export function drawBalloon(ctx, balloon) {
  const n = balloon.node;
  if (!n.alive) return;
  const squash = balloon.venting ? 0.9 : 1;
  const g = ctx.createRadialGradient(n.x - 5, n.y - 7, 2, n.x, n.y, 20);
  g.addColorStop(0, '#fff3e6');
  g.addColorStop(0.25, balloon.tint);
  g.addColorStop(1, shadeOf(balloon.tint));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(n.x, n.y - 2, 15, 18 * squash, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = shadeOf(balloon.tint);
  ctx.beginPath();
  ctx.moveTo(n.x - 3, n.y + 17 * squash);
  ctx.lineTo(n.x + 3, n.y + 17 * squash);
  ctx.lineTo(n.x, n.y + 13 * squash);
  ctx.fill();
}

function shadeOf(hex) {
  const v = parseInt(hex.slice(1), 16);
  const r = Math.round(((v >> 16) & 255) * 0.55);
  const gr = Math.round(((v >> 8) & 255) * 0.55);
  const b = Math.round((v & 255) * 0.55);
  return `rgb(${r},${gr},${b})`;
}

/** A thruster housing from nozzle to nose, with its flame while it fires. */
export function drawThruster(ctx, ax, ay, bx, by, firing, time, options = {}) {
  const length = Math.hypot(bx - ax, by - ay);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(Math.atan2(by - ay, bx - ax));
  if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;
  if (firing) {
    const flicker = 0.8 + 0.2 * Math.sin(time * 60) + 0.1 * Math.sin(time * 37);
    const flame = ctx.createLinearGradient(0, 0, -46 * flicker, 0);
    flame.addColorStop(0, 'rgba(255,255,230,0.95)');
    flame.addColorStop(0.3, 'rgba(255,200,70,0.85)');
    flame.addColorStop(0.7, 'rgba(255,100,30,0.5)');
    flame.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-4, -6);
    ctx.quadraticCurveTo(-30 * flicker, -8, -48 * flicker, 0);
    ctx.quadraticCurveTo(-30 * flicker, 8, -4, 6);
    ctx.fill();
  }
  ctx.fillStyle = '#3a3f45';
  ctx.beginPath();
  ctx.moveTo(4, -5);
  ctx.lineTo(-5, -8);
  ctx.lineTo(-5, 8);
  ctx.lineTo(4, 5);
  ctx.fill();
  const body = ctx.createLinearGradient(0, -6, 0, 6);
  body.addColorStop(0, '#dfe5ea');
  body.addColorStop(0.5, '#9aa3ab');
  body.addColorStop(1, '#5d656d');
  ctx.fillStyle = body;
  roundRect(ctx, 2, -6, length - 4, 12, 4);
  ctx.fill();
  ctx.fillStyle = '#e8913a';
  ctx.fillRect(length * 0.35, -6, 4, 12);
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(length - 3, -6);
  ctx.quadraticCurveTo(length + 9, 0, length - 3, 6);
  ctx.fill();
  ctx.restore();
}

/** The Ridley & Sons truck, drawn in the frame of its four body nodes. */
export function drawTruck(ctx, truck) {
  const [rb, fb, ft] = truck.nodes;
  if (!truck.nodes.every((n) => n.alive)) return;
  const length = Math.hypot(fb.x - rb.x, fb.y - rb.y);
  const height = Math.hypot(ft.x - fb.x, ft.y - fb.y);
  ctx.save();
  ctx.translate(rb.x, rb.y);
  ctx.rotate(Math.atan2(fb.y - rb.y, fb.x - rb.x));
  // Chassis rail and flatbed.
  ctx.fillStyle = '#26272a';
  ctx.fillRect(-4, -2, length + 8, 8);
  ctx.fillStyle = '#7c5a36';
  ctx.fillRect(-2, -10, length * 0.62, 8);
  ctx.fillStyle = '#5a3f24';
  for (let x = 6; x < length * 0.6; x += 14) ctx.fillRect(x, -10, 1.5, 8);
  ctx.fillStyle = '#26272a';
  ctx.fillRect(-2, -18, 3, 16);
  // Cab.
  const cx = length * 0.64;
  ctx.fillStyle = '#c9472f';
  ctx.beginPath();
  ctx.moveTo(cx, -2);
  ctx.lineTo(cx, -height - 4);
  ctx.lineTo(length - 14, -height - 4);
  ctx.lineTo(length - 4, -height * 0.55);
  ctx.lineTo(length + 4, -height * 0.5);
  ctx.lineTo(length + 4, -2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f0e2c4';
  ctx.fillRect(cx, -height * 0.32, length + 4 - cx, 3);
  ctx.fillStyle = '#9fd2e4';
  ctx.beginPath();
  ctx.moveTo(length - 22, -height);
  ctx.lineTo(length - 14, -height);
  ctx.lineTo(length - 7, -height * 0.6);
  ctx.lineTo(length - 22, -height * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(length + 1, -height * 0.45, 3, 4);
  ctx.fillStyle = '#f0e2c4';
  ctx.font = 'bold 5.5px Bahnschrift, "Arial Narrow", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('RIDLEY', cx + 3, -height * 0.5);
  ctx.fillStyle = '#3a3c40';
  ctx.fillRect(cx - 3, -height - 12, 3, 12);
  ctx.restore();
}

/** A contract cargo box (by role): the teal air-freight crate, or the driver in the seat box. */
export function drawCargo(ctx, nodes, role) {
  if (nodes.length !== 4 || !nodes.every((n) => n.alive)) return;
  const c = boxCorners(nodes);
  ctx.save();
  pathOf(ctx, c);
  if (role === 'driver') {
    ctx.fillStyle = '#2d3a4a';
    ctx.fill();
    ctx.strokeStyle = '#11161d';
    ctx.lineWidth = 2;
    ctx.stroke();
    const { w, h } = boxFrame(ctx, c);
    ctx.fillStyle = '#e8913a';
    ctx.fillRect(2, h * 0.55, w - 4, 3);
    // The driver: helmet and visor above the seat box.
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(w / 2, -6, 9, Math.PI, 0);
    ctx.lineTo(w / 2 + 9, 1);
    ctx.lineTo(w / 2 - 9, 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1a2230';
    ctx.fillRect(w / 2 - 1, -9, 9, 5);
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(w / 2 - 9, -4, 18, 2);
  } else {
    ctx.fillStyle = '#2f7f86';
    ctx.fill();
    ctx.strokeStyle = '#123a3e';
    ctx.lineWidth = 2;
    ctx.stroke();
    const { w, h } = boxFrame(ctx, c);
    ctx.strokeStyle = '#1d575c';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#f2e6c8';
    ctx.font = 'bold 8px Bahnschrift, "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RF-07', w / 2, h / 2 - 3);
    ctx.fillText('▲▲', w / 2, h / 2 + 7);
  }
  ctx.restore();
}

/** A toolbar icon for a tool, drawn into a small canvas context of `size` CSS px. */
export function drawToolIcon(ctx, id, size) {
  ctx.save();
  ctx.translate(size / 2, size / 2);
  const s = size / 44;
  ctx.scale(s, s);
  if (id === 'piston') {
    drawBeam(ctx, id, -16, 11, 16, -11, 0, { base: 26 });
    drawBolt(ctx, -16, 11, 3);
    drawBolt(ctx, 16, -11, 3);
  } else if (['wood', 'steel', 'road', 'rope', 'spring'].includes(id)) {
    drawBeam(ctx, id, -15, 10, 15, -10, 0);
    drawBolt(ctx, -15, 10, 3);
    drawBolt(ctx, 15, -10, 3);
  } else if (id === 'wheel' || id === 'motor') {
    drawWheel(ctx, 0, 0, 13, 0.4, id === 'motor');
  } else if (id === 'balloon') {
    drawBeam(ctx, 'tether', 0, 16, 0, 4, 0);
    drawBalloon(ctx, { node: { x: 0, y: -4, alive: true }, tint: '#e8553a', venting: false });
  } else if (id === 'thruster') {
    drawThruster(ctx, -10, 8, 12, -8, true, 0.2);
  } else if (['crate', 'stone', 'tnt'].includes(id)) {
    const k = id === 'stone' ? [17, 12] : [14, 14];
    const nodes = [[-k[0], -k[1]], [k[0], -k[1]], [k[0], k[1]], [-k[0], k[1]]].map(([x, y]) => ({ x, y, alive: true }));
    drawBlock(ctx, { kind: id, nodes, group: 3, tint: null, fuse: null, spent: false }, 0);
  } else if (id === 'boulder') {
    drawBoulder(ctx, { x: 0, y: 0, radius: 15 });
  } else if (id === 'bomb') {
    drawBomb(ctx, { nodes: [{ x: 0, y: 4, alive: true }], fuse: null, fuseTotal: 1 }, 0);
  } else if (id === 'grab') {
    ctx.fillStyle = '#efe6d6';
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(-10, -2);
    ctx.lineTo(-6, -4);
    ctx.lineTo(-4, 2);
    ctx.lineTo(-4, -14);
    ctx.lineTo(0, -14);
    ctx.lineTo(0, -2);
    ctx.lineTo(3, -12);
    ctx.lineTo(7, -11);
    ctx.lineTo(5, 0);
    ctx.lineTo(10, -6);
    ctx.lineTo(12, -3);
    ctx.lineTo(6, 14);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'erase') {
    ctx.rotate(-0.6);
    ctx.fillStyle = '#e07a6a';
    ctx.fillRect(-12, -7, 16, 14);
    ctx.fillStyle = '#efe6d6';
    ctx.fillRect(4, -7, 10, 14);
  }
  ctx.restore();
}
