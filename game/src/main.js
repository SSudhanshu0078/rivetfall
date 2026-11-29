// Boot: the canvas, renderer, sound and game, the toolbar and panels, the input wiring and the one
// animation loop. ?contract=<id> opens a contract directly; ?shot=<name> stages a screenshot scene
// instead of the loop (see shots.js) and sets window.__shotReady when it is painted.

import { CONTRACTS } from './contracts/index.js';
import { blueprintCost } from './build/blueprint.js';
import { pointerDown, pointerMove, pointerUp, cancelPlacement, selectTool } from './build/editor.js';
import { createRenderer, drawFrame, prepareScene, resizeRenderer } from './render/renderer.js';
import { panBy, screenToWorld, setViewport, zoomAt } from './render/camera.js';
import { createSound, playSound, setMuted, unlockSound } from './audio/sound.js';
import { advance, createGame, editHistory, fireDetonator, keepCameraInWorld, nextContractId, on, openContract, rebuildPreview, startRun, stopRun, toggleRun, useSample, frameContract } from './game.js';
import { createInput } from './input.js';
import { buildToolbar, updateToolbar } from './ui/toolbar.js';
import { hideResult, showBrief, showBudget, showReadout, showResult, showRunButton, showToggle, toast } from './ui/hud.js';
import { closeBoard, openBoard } from './ui/board.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const canvas = document.getElementById('stage');
const renderer = createRenderer(canvas);
const sound = createSound();
const game = createGame(renderer, sound);

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  setViewport(game.camera, window.innerWidth, window.innerHeight);
  resizeRenderer(renderer, window.innerWidth, window.innerHeight, dpr);
  if (game.contract && game.building) frameContract(game);
  fitToolbar();
}

/** Shrink the toolbar to fit narrow windows instead of letting it run off the edges. */
function fitToolbar() {
  const bar = document.getElementById('toolbar');
  bar.style.transform = 'translateX(-50%)';
  const scale = Math.min(1, (window.innerWidth - 16) / bar.scrollWidth);
  bar.style.transform = `translateX(-50%) scale(${scale.toFixed(3)})`;
}
window.addEventListener('resize', resize);

const toolbar = buildToolbar(document.getElementById('toolbar'), (id) => pickTool(id));
fitToolbar();

function pickTool(id) {
  if (!game.contract.tools.includes(id)) {
    toast('Not allowed on this contract');
    return;
  }
  selectTool(game.editor, id);
  updateToolbar(toolbar, game.contract.tools, id);
}

on(game, 'contract', (contract) => {
  prepareScene(renderer, contract);
  showBrief(contract, game.save.stars[contract.id] ?? 0);
  updateToolbar(toolbar, contract.tools, game.editor.tool);
  hideResult();
  showRunButton(false);
});
on(game, 'budget', ({ spent, budget }) => showBudget(spent, budget));
on(game, 'run', (running) => {
  showRunButton(running);
  if (!running) hideResult();
  showBudget(running ? game.run.spent : blueprintCost(game.blueprint), game.contract.budget);
});
on(game, 'result', (result) => {
  showResult(game.contract, result, game.run);
  showBrief(game.contract, game.save.stars[game.contract.id] ?? 0);
});

function run() {
  const outcome = toggleRun(game);
  if (!outcome.ok) {
    toast(outcome.message);
    playSound(sound, 'deny');
  }
}

const input = createInput(canvas, {
  gesture: () => unlockSound(sound),
  toggleRun: run,
  reset: () => {
    if (!game.building) {
      stopRun(game);
      startRun(game);
    }
  },
  escape: () => {
    closeBoard();
    cancelPlacement(game.editor);
  },
  detonate: () => fireDetonator(game),
  pistons: () => {
    if (game.building || !game.run) return;
    game.run.controls.piston = !game.run.controls.piston;
    if (game.run.pistons.length) playSound(sound, 'place');
  },
  history: (action) => editHistory(game, action),
  toggle: (what) => {
    if (what === 'stress') game.stressView = !game.stressView;
    if (what === 'slowmo') game.slowmo = !game.slowmo;
    if (what === 'sound') setMuted(sound, !sound.muted);
    showToggle('btn-stress', game.stressView);
    showToggle('btn-slow', game.slowmo);
    showToggle('btn-sound', !sound.muted);
  },
  board: () => openBoard(CONTRACTS, game.save.stars, (id) => openContract(game, id)),
  pickTool,
  pointer: (phase, p, button, shift) => {
    const world = screenToWorld(game.camera, p.x, p.y);
    const app = { building: game.building, blueprint: game.blueprint, contract: game.contract, run: game.run };
    let outcome = { changed: false };
    if (phase === 'down') outcome = pointerDown(game.editor, app, world, button, shift);
    else if (phase === 'move') pointerMove(game.editor, app, world, shift);
    else outcome = pointerUp(game.editor, app, world, shift);
    if (outcome.changed) {
      rebuildPreview(game);
      playSound(sound, outcome.erased ? 'erase' : 'place');
    } else if (outcome.message) {
      toast(outcome.message);
      playSound(sound, 'deny');
    }
    if (outcome.spawned) showBudget(game.run.spent, game.contract.budget);
  },
  pan: (dx, dy) => {
    panBy(game.camera, dx, dy);
    keepCameraInWorld(game);
  },
  zoom: (factor, p) => {
    zoomAt(game.camera, factor, p.x, p.y);
    keepCameraInWorld(game);
  },
});

const button = (id, handler) => document.getElementById(id).addEventListener('click', () => {
  unlockSound(sound);
  handler();
});
button('btn-run', run);
button('btn-board', () => openBoard(CONTRACTS, game.save.stars, (id) => openContract(game, id)));
button('btn-sample', () => useSample(game));
button('btn-undo', () => editHistory(game, 'undo'));
button('btn-clear', () => editHistory(game, 'clear'));
button('btn-stress', () => {
  game.stressView = !game.stressView;
  showToggle('btn-stress', game.stressView);
});
button('btn-slow', () => {
  game.slowmo = !game.slowmo;
  showToggle('btn-slow', game.slowmo);
});
button('btn-sound', () => {
  setMuted(sound, !sound.muted);
  showToggle('btn-sound', !sound.muted);
});
button('btn-retry', () => stopRun(game));
button('btn-next', () => openContract(game, nextContractId(game)));

function paint() {
  drawFrame(renderer, { run: game.run, camera: game.camera, editor: game.editor, effects: game.effects, time: game.clock, building: game.building, stressView: game.stressView });
  const mode = game.building ? 'build' : game.run.status === 'running' ? 'running' : game.run.status;
  showReadout(game.run, mode);
}

function loop() {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    advance(game, dt, input.throttle());
    paint();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

resize();
const shot = params.get('shot');
if (shot) {
  stageShot(game, shot, {
    pickTool,
    showResult,
    showBudget,
    toolbar,
    updateToolbar,
    // ?at=<seconds> and ?box=x0,y0,x1,y1 restage a scene at another moment or framing.
    at: Number(params.get('at')) || null,
    box: params.get('box')?.split(',').map(Number) ?? null,
    stressView: (on) => {
      game.stressView = on;
      showToggle('btn-stress', on);
    },
  });
  let painted = 0;
  const paintTwice = () => {
    paint();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintTwice);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paintTwice);
} else {
  openContract(game, params.get('contract') ?? CONTRACTS[0].id);
  if (!params.get('contract')) openBoard(CONTRACTS, game.save.stars, (id) => openContract(game, id));
  loop();
}
