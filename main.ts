// Aurora Night Rescue — entry packager.
//
// Aurora Night Rescue is an arctic-night STOL bush-plane flight game: a small
// ski-equipped plane threads frozen-lake runways under the aurora borealis,
// its searchlight sweeping the ice for stranded researchers while the
// northern lights ripple overhead. The playable game lives in game/ and its
// stills in screenshots/; this script gathers both into the output folder
// the make.fun harness expects and writes the entry dossier beside them.
//
// Run it from this directory with, for example:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// and it leaves out/game/, out/screenshots/ and out/dossier.json behind.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Where this script lives is where the game and its screenshots live.
const here = fileURLToPath(new URL('.', import.meta.url));

// The harness tells us where the packaged entry goes; /output is the fallback.
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The dossier limits this bounty scores against.
const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Mirror one folder from the repo into the packaged entry, making room first. */
function mirrorFolder(name: string): void {
  const target = join(destination, name);
  if (!existsSync(target)) mkdirSync(target, { recursive: true });
  cpSync(join(here, name), target, { recursive: true });
}

/** Copy the game and its screenshots, then write the entry dossier. */
function packageAuroraNightRescue(): void {
  if (!existsSync(destination)) mkdirSync(destination, { recursive: true });
  mirrorFolder('game');
  mirrorFolder('screenshots');
  const dossier = buildDossier(destination, dossierCaps);
  writeFileSync(join(destination, 'dossier.json'), dossier);
}

packageAuroraNightRescue();
