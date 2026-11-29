// Rivetfall hand-in (Node 22, standard library only).
//
// The game itself is game/: static files a desktop browser opens offline. This program copies
// game/ and screenshots/ into the output directory and writes dossier.json, the summary the
// make.fun judge reads, with the kit's vendored library (vendor/makefun-game.ts, unchanged).
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's caps, as the competition's gate applies them. */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy game/ and screenshots/ next to where dossier.json will go. */
function stageOutput(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

/** A short local report of what was handed in, so a failed cap is easy to spot before submitting. */
function describeOutput(): string {
  const shots = readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.')).sort();
  const lines = shots.map((name) => `  screenshots/${name} ${statSync(join(out, 'screenshots', name)).size} bytes`);
  return [`Rivetfall handed in to ${out}`, ...lines].join('\n');
}

stageOutput();
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  if (process.env.MAKEFUN_OUTPUT_DIR) console.log(describeOutput());
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
