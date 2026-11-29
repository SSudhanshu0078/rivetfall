// World-space overlays: the blueprint grid over the build area, goal and no-go zones, goal flags,
// the editor's ghost part with its length and price, hovered joints, and the grab hand's line.

import { GRID } from '../core/config.js';
import { drawAnchor, drawBalloon, drawBeam, drawBlock, drawBolt, drawBomb, drawBoulder, drawThruster, drawWheel } from './partsArt.js';

/** The blueprint grid and dashed outline of where the player may build. */
export function drawBuildArea(ctx, area, zoom) {
  ctx.save();
  ctx.fillStyle = 'rgba(64,150,220,0.07)';
  ctx.fillRect(area.x0, area.y0, area.x1 - area.x0, area.y1 - area.y0);
  ctx.strokeStyle = 'rgba(150,210,255,0.14)';
  ctx.lineWidth = 1 / zoom;
  ctx.beginPath();
  for (let x = Math.ceil(area.x0 / GRID) * GRID; x <= area.x1; x += GRID) {
    ctx.moveTo(x, area.y0);
    ctx.lineTo(x, area.y1);
  }
  for (let y = Math.ceil(area.y0 / GRID) * GRID; y <= area.y1; y += GRID) {
    ctx.moveTo(area.x0, y);
    ctx.lineTo(area.x1, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150,210,255,0.6)';
  ctx.lineWidth = 2 / zoom;
  ctx.setLineDash([10 / zoom, 6 / zoom]);
  ctx.strokeRect(area.x0, area.y0, area.x1 - area.x0, area.y1 - area.y0);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(190,228,255,0.85)';
  ctx.font = `600 ${12 / zoom}px Bahnschrift, "Segoe UI", sans-serif`;
  ctx.fillText('BUILD ZONE', area.x0 + 8 / zoom, area.y0 + 16 / zoom);
  ctx.restore();
}

/** Goal zones (gold, dashed) and protected zones (red, hatched), with their labels. */
export function drawZones(ctx, zones, time) {
  for (const zone of zones ?? []) {
    const w = zone.x1 - zone.x0;
    const h = zone.y1 - zone.y0;
    ctx.save();
    if (zone.kind === 'protect') {
      ctx.fillStyle = 'rgba(210,60,50,0.12)';
      ctx.fillRect(zone.x0, zone.y0, w, h);
      drawSignalHouse(ctx, zone);
      ctx.strokeStyle = 'rgba(230,80,60,0.8)';
    } else {
      const pulse = 0.5 + 0.5 * Math.sin(time * 3);
      ctx.fillStyle = `rgba(242,179,61,${0.07 + 0.05 * pulse})`;
      ctx.fillRect(zone.x0, zone.y0, w, h);
      ctx.strokeStyle = 'rgba(242,179,61,0.85)';
    }
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(zone.x0, zone.y0, w, h);
    ctx.setLineDash([]);
    ctx.font = '600 12px Bahnschrift, "Segoe UI", sans-serif';
    ctx.fillStyle = zone.kind === 'protect' ? '#ffb3a6' : '#ffe3a3';
    ctx.fillText(zone.label, zone.x0 + 6, zone.y0 - 6);
    ctx.restore();
  }
}

/** The signal house the demolition contract protects: a small brick hut with a lamp. */
function drawSignalHouse(ctx, zone) {
  const x = zone.x0 + 20;
  const base = zone.y1;
  const w = zone.x1 - zone.x0 - 40;
  ctx.fillStyle = '#8c4a36';
  ctx.fillRect(x, base - 64, w, 64);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = base - 60; y < base; y += 8) ctx.fillRect(x, y, w, 1);
  ctx.fillStyle = '#3c2a24';
  ctx.beginPath();
  ctx.moveTo(x - 8, base - 64);
  ctx.lineTo(x + w / 2, base - 92);
  ctx.lineTo(x + w + 8, base - 64);
  ctx.fill();
  ctx.fillStyle = '#f6d77b';
  ctx.fillRect(x + w / 2 - 12, base - 50, 24, 18);
  ctx.fillStyle = '#2a1d18';
  ctx.fillRect(x + 12, base - 36, 16, 36);
}

/** Goal flags: a pole, a waving pennant and a board with the label. */
export function drawFlags(ctx, flags, time) {
  for (const flag of flags ?? []) {
    ctx.save();
    ctx.strokeStyle = '#2b2b2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(flag.x, flag.y);
    ctx.lineTo(flag.x, flag.y - 90);
    ctx.stroke();
    ctx.fillStyle = flag.colour;
    ctx.beginPath();
    ctx.moveTo(flag.x, flag.y - 90);
    for (let i = 0; i <= 8; i += 1) ctx.lineTo(flag.x + i * 5, flag.y - 90 + Math.sin(time * 5 + i * 0.8) * 3 + i * 0.6);
    for (let i = 8; i >= 0; i -= 1) ctx.lineTo(flag.x + i * 5, flag.y - 66 + Math.sin(time * 5 + i * 0.8) * 3 - i * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1f2429';
    ctx.fillRect(flag.x - 30, flag.y - 32, 60, 18);
    ctx.fillStyle = '#ffe3a3';
    ctx.font = '700 11px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(flag.label, flag.x, flag.y - 19);
    ctx.restore();
  }
}

/** Anchors not used by the build, shown as bolt-holes to build from. */
export function drawSpareAnchors(ctx, contract, run) {
  for (const anchor of contract.anchors) {
    let used = false;
    for (const node of run.jointNodes.values()) if (node.w === 0 && Math.hypot(node.x - anchor.x, node.y - anchor.y) < 1) used = true;
    if (!used) drawAnchor(ctx, anchor.x, anchor.y, { ghost: true });
  }
}

/** The editor's ghost: the part about to be placed, red when it cannot go there. */
export function drawGhost(ctx, editor, zoom, time) {
  const ghost = editor.ghost;
  if (!ghost) return;
  const alpha = 0.55 + 0.15 * Math.sin(time * 6);
  ctx.save();
  if (ghost.place === 'link') {
    if (ghost.tool === 'thruster') drawThruster(ctx, ghost.ax, ghost.ay, ghost.bx, ghost.by, false, time, { alpha });
    else drawBeam(ctx, ghost.tool, ghost.ax, ghost.ay, ghost.bx, ghost.by, 0, { alpha, ghost: true });
    drawBolt(ctx, ghost.ax, ghost.ay, 4);
    drawBolt(ctx, ghost.bx, ghost.by, 4);
    if (!ghost.valid) {
      ctx.strokeStyle = 'rgba(240,80,60,0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(ghost.ax, ghost.ay);
      ctx.lineTo(ghost.bx, ghost.by);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    label(ctx, (ghost.ax + ghost.bx) / 2, (ghost.ay + ghost.by) / 2 - 14, ghost.valid ? `${Math.round(ghost.length)} px · $${ghost.cost}` : ghost.reason, ghost.valid, zoom);
  } else if (ghost.place === 'joint' || ghost.place === 'loose') {
    ctx.globalAlpha = alpha;
    const { bx: x, by: y } = ghost;
    if (ghost.tool === 'wheel' || ghost.tool === 'motor') drawWheel(ctx, x, y, 22, 0, ghost.tool === 'motor');
    else if (ghost.tool === 'balloon') {
      drawBeam(ctx, 'tether', x, y, x, y - 54, 0);
      drawBalloon(ctx, { node: { x, y: y - 70, alive: true }, tint: '#e8553a', venting: false });
    } else if (ghost.tool === 'boulder') drawBoulder(ctx, { x, y, radius: 17 });
    else if (ghost.tool === 'bomb') drawBomb(ctx, { nodes: [{ x, y, alive: true }], fuse: null, fuseTotal: 1 }, time);
    else if (['crate', 'stone', 'tnt'].includes(ghost.tool)) {
      const [hw, hh] = ghost.tool === 'stone' ? [17.5, 11.5] : ghost.tool === 'tnt' ? [12.5, 12.5] : [14.5, 14.5];
      const nodes = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([dx, dy]) => ({ x: x + dx, y: y + dy, alive: true }));
      drawBlock(ctx, { kind: ghost.tool, nodes, group: 5, tint: null, fuse: null, spent: false }, time);
    }
    ctx.globalAlpha = 1;
    label(ctx, x, y - 40, ghost.valid ? `$${ghost.cost}` : ghost.reason, ghost.valid, zoom);
  }
  ctx.restore();
}

/** A rounded tag with text, in screen-constant size. */
function label(ctx, x, y, text, good, zoom) {
  ctx.save();
  ctx.font = `600 ${12 / zoom}px Bahnschrift, "Segoe UI", sans-serif`;
  const w = ctx.measureText(text).width + 12 / zoom;
  const h = 18 / zoom;
  ctx.fillStyle = good ? 'rgba(20,26,32,0.85)' : 'rgba(120,30,22,0.9)';
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = good ? '#ffe3a3' : '#ffd6cf';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5 / zoom);
  ctx.restore();
}

/** A ring on the joint or part the cursor is over. */
export function drawHover(ctx, editor, zoom) {
  if (editor.hoverJoint) {
    ctx.strokeStyle = 'rgba(255,227,163,0.95)';
    ctx.lineWidth = 2 / zoom;
    ctx.beginPath();
    ctx.arc(editor.hoverJoint.x, editor.hoverJoint.y, 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (editor.hoverPart?.highlight) {
    const h = editor.hoverPart.highlight;
    ctx.strokeStyle = 'rgba(240,90,70,0.9)';
    ctx.lineWidth = 6;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.moveTo(h.ax, h.ay);
    ctx.lineTo(h.bx, h.by);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

/** The grab hand's elastic line from cursor to the node it holds. */
export function drawGrab(ctx, grab) {
  if (!grab || !grab.node.alive) return;
  ctx.strokeStyle = 'rgba(255,227,163,0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(grab.node.x, grab.node.y);
  ctx.lineTo(grab.x, grab.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffe3a3';
  ctx.beginPath();
  ctx.arc(grab.x, grab.y, 5, 0, Math.PI * 2);
  ctx.fill();
}
