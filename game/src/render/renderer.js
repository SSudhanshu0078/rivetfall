// The scene painter: backdrop, water, zones, terrain, then the run's links, bodies, wheels,
// thrusters, joints and balloons, then particles and the editor's overlays, all through the
// camera. It draws a run (a live one, or the unstepped preview of a blueprint in build mode).

import { SKIES } from './palette.js';
import { createBackdrop, drawBackdrop } from './backdrop.js';
import { createRockTexture, drawTerrain, drawWater } from './terrain.js';
import { applyCamera } from './camera.js';
import { drawAnchor, drawBalloon, drawBlock, drawBolt, drawBomb, drawBoulder, drawCargo, drawLinks, drawThruster, drawTruck, drawWheel } from './partsArt.js';
import { drawEffects } from './effects.js';
import { drawMotionTrails } from './motionTrails.js';
import { drawBuildArea, drawFlags, drawGhost, drawGrab, drawHover, drawSpareAnchors, drawZones } from './overlays.js';

/** A painter for one canvas. */
export function createRenderer(canvas) {
  return { canvas, ctx: canvas.getContext('2d'), dpr: 1, scene: null };
}

/** Prepare the backdrop and rock texture for a contract. */
export function prepareScene(renderer, contract) {
  const sky = SKIES[contract.palette] ?? SKIES.dusk;
  const texture = createRockTexture(sky, contract.id.length * 7 + 3);
  renderer.scene = {
    contract,
    sky,
    backdrop: createBackdrop(sky, contract.size, contract.id.length * 13 + 5),
    pattern: patternOf(renderer.ctx, texture),
  };
}

/** A repeating pattern of the rock texture, or null (flat rock colour) if the browser refuses. */
function patternOf(ctx, texture) {
  try {
    return ctx.createPattern(texture, 'repeat');
  } catch {
    return null;
  }
}

/** Match the canvas backing store to its CSS size and the screen's pixel ratio. */
export function resizeRenderer(renderer, width, height, dpr) {
  renderer.dpr = dpr;
  renderer.canvas.width = Math.round(width * dpr);
  renderer.canvas.height = Math.round(height * dpr);
}

/**
 * Paint a frame. `view` carries the run to draw, the camera, the editor (in build mode), the
 * effects layer, the clock, whether building, and whether the stress view is on.
 */
export function drawFrame(renderer, view) {
  const { ctx, dpr, scene } = renderer;
  const { run, camera, editor, effects, time, building, stressView } = view;
  drawBackdrop(ctx, scene.backdrop, camera, time, dpr);
  applyCamera(ctx, camera, dpr);
  drawWater(ctx, scene.contract.water, scene.sky, time, scene.contract.size.height);
  drawZones(ctx, run.props.zones, time);
  drawTerrain(ctx, run.world.terrain, scene.sky, scene.pattern);
  drawFlags(ctx, run.props.flags, time);
  if (building) {
    drawBuildArea(ctx, scene.contract.buildArea, camera.zoom);
    drawSpareAnchors(ctx, scene.contract, run);
  }
  drawRun(ctx, run, time, stressView);
  if (effects) drawEffects(ctx, effects);
  if (building && editor) {
    drawHover(ctx, editor, camera.zoom);
    drawGhost(ctx, editor, camera.zoom, time);
  }
  if (!building) drawGrab(ctx, run.controls.grab);
}

/** Everything a run holds, in back-to-front order. */
export function drawRun(ctx, run, time, stressView) {
  drawMotionTrails(ctx, run);
  drawLinks(ctx, run.world.links, { stressView });
  for (const body of run.bodies) {
    if (body.kind === 'truck') drawTruck(ctx, body);
    else if (body.kind === 'boulder') {
      if (body.nodes[0].alive) drawBoulder(ctx, body.nodes[0]);
    } else if (body.kind === 'bomb') drawBomb(ctx, body, time);
    else if (body.nodes?.length === 4) drawBlock(ctx, body, time);
  }
  for (const role of ['cargo', 'driver']) {
    const nodes = [];
    for (const node of run.jointNodes.values()) if (node.tag?.role === role) nodes.push(node);
    if (nodes.length === 4) drawCargo(ctx, nodes, role);
  }
  for (const wheel of run.wheels) {
    if (!wheel.hub.alive) continue;
    const rim = wheel.rims.find((n) => n.alive);
    const angle = rim ? Math.atan2(rim.y - wheel.hub.y, rim.x - wheel.hub.x) : 0;
    drawWheel(ctx, wheel.hub.x, wheel.hub.y, wheel.radius, angle, wheel.motor);
  }
  for (const link of run.thrusters) if (!link.broken) drawThruster(ctx, link.a.x, link.a.y, link.b.x, link.b.y, link.firing, time);
  for (const node of run.jointNodes.values()) {
    if (!node.alive || node.tag?.role) continue;
    if (node.w === 0) drawAnchor(ctx, node.x, node.y);
    else if (node.links.some((l) => !l.broken && l.tag?.part)) drawBolt(ctx, node.x, node.y);
  }
  for (const balloon of run.balloons) drawBalloon(ctx, balloon);
}
