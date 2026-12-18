// main.ts — entry program for "Every Card You Play BITES the Next One Alive — 720 Living
// Cards, 96 Rivals, 60 Duels!" (make.fun best-card-game-20261218-0000).
//
// The game itself is the static site under game/ (index.html + ES modules, no library, no
// network request): a living-card duel game where every card you play bites the next card
// in your hand, mutating it (+2 power stacking, steals the biter's family, grows fangs).
// 720 living cards (12 families x 15 creature kinds x 4 mutations), 96 named rivals
// (12 families x 8 archetypes) and a 60-duel ladder are generated procedurally in game/src/.
//
// This program hands the entry in. Before copying anything it preflights the deliverables
// AND audits the advertised content numbers against the game source itself: it counts the
// defineFamily/defineKind/defineMutation/defineRivalArchetype rows the catalogue is built
// from (12 x 15 x 4 = 720 cards, 12 x 8 = 96 rivals), checks the 60-duel ladder bound,
// scans game/ for any network reference, and verifies each screenshot's byte size and
// pixel dimensions. Then it copies game/ and screenshots/ into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes dossier.json with the
// vendored make.fun library. It never deletes the output directory.
//
// Play locally:  node serve.ts        then open the printed localhost address.
// Dry-run here:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const entryDirectory = fileURLToPath(new URL('.', import.meta.url));
const outputDirectory = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const EXPECTED_SCREENSHOTS = ['1-cover.jpg', '2-title.jpg', '3-win.jpg', '4-loss.jpg'];
const MAX_SCREENSHOT_BYTES = 262144; // 256 KiB, the scorer's per-screenshot cap
const EXPECTED_CONTENT = { families: 12, kinds: 15, mutations: 4, cards: 720, rivalArchetypes: 8, rivals: 96, duels: 60 };

function readEntryFile(relativePath: string): string {
  return readFileSync(join(entryDirectory, relativePath), 'utf8');
}

/** Count catalogue rows like `defineFamily(` at line starts — the generator's own inputs. */
function countCatalogueRows(source: string, rowFunction: string): number {
  const matches = source.match(new RegExp(`^\\s*${rowFunction}\\(`, 'gm'));
  return matches ? matches.length : 0;
}

/**
 * Audit the advertised 720 / 96 / 60 against the source the game actually runs, so the
 * title's numbers can never drift from the generated content.
 */
function auditAdvertisedContentCounts(problems: string[]): void {
  const catalogSource = readEntryFile('game/src/card-catalog.js');
  const rosterSource = readEntryFile('game/src/rival-roster.js');
  const families = countCatalogueRows(catalogSource, 'defineFamily');
  const kinds = countCatalogueRows(catalogSource, 'defineKind');
  const mutations = countCatalogueRows(catalogSource, 'defineMutation');
  const rivalArchetypes = countCatalogueRows(rosterSource, 'defineRivalArchetype');
  if (families !== EXPECTED_CONTENT.families) problems.push(`card families: counted ${families}, expected ${EXPECTED_CONTENT.families}`);
  if (kinds !== EXPECTED_CONTENT.kinds) problems.push(`creature kinds: counted ${kinds}, expected ${EXPECTED_CONTENT.kinds}`);
  if (mutations !== EXPECTED_CONTENT.mutations) problems.push(`mutations: counted ${mutations}, expected ${EXPECTED_CONTENT.mutations}`);
  if (families * kinds * mutations !== EXPECTED_CONTENT.cards) {
    problems.push(`living cards: ${families} x ${kinds} x ${mutations} = ${families * kinds * mutations}, expected ${EXPECTED_CONTENT.cards}`);
  }
  if (rivalArchetypes !== EXPECTED_CONTENT.rivalArchetypes) {
    problems.push(`rival archetypes: counted ${rivalArchetypes}, expected ${EXPECTED_CONTENT.rivalArchetypes}`);
  }
  if (families * rivalArchetypes !== EXPECTED_CONTENT.rivals) {
    problems.push(`rivals: ${families} x ${rivalArchetypes} = ${families * rivalArchetypes}, expected ${EXPECTED_CONTENT.rivals}`);
  }
  if (!/duelNumber <= 60/.test(rosterSource)) problems.push('duel ladder bound "duelNumber <= 60" not found in rival-roster.js');
}

/** The game must play offline: no URL, fetch or XHR anywhere under game/. */
function scanGameForNetworkReferences(problems: string[]): void {
  const forbiddenPatterns = [/https?:\/\//, /\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/];
  const walk = (directory: string, relative: string): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const relativePath = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(join(directory, entry.name), relativePath);
      else if (/\.(html|js|css|json)$/.test(entry.name)) {
        const text = readFileSync(join(directory, entry.name), 'utf8');
        for (const pattern of forbiddenPatterns) {
          if (pattern.test(text)) problems.push(`game/${relativePath} contains a network reference matching ${pattern}`);
        }
      }
    }
  };
  walk(join(entryDirectory, 'game'), '');
}

/** Pixel dimensions from a JPEG's start-of-frame segment, or null if unparseable. */
function jpegDimensions(bytes: Buffer): { width: number; height: number } | null {
  let offset = 2; // skip SOI
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1];
    const segmentLength = bytes.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
    }
    offset += 2 + segmentLength;
  }
  return null;
}

function auditScreenshots(problems: string[]): void {
  for (const screenshotName of EXPECTED_SCREENSHOTS) {
    const screenshotPath = join(entryDirectory, 'screenshots', screenshotName);
    if (!existsSync(screenshotPath)) {
      problems.push(`screenshots/${screenshotName} is missing`);
      continue;
    }
    const bytes = readFileSync(screenshotPath);
    if (bytes.length > MAX_SCREENSHOT_BYTES) {
      problems.push(`screenshots/${screenshotName} is ${bytes.length} bytes (max ${MAX_SCREENSHOT_BYTES})`);
    }
    const dimensions = jpegDimensions(bytes);
    if (!dimensions) {
      problems.push(`screenshots/${screenshotName} is not a parseable JPEG`);
    } else if (Math.max(dimensions.width, dimensions.height) > 1280 || Math.min(dimensions.width, dimensions.height) < 480) {
      problems.push(
        `screenshots/${screenshotName} is ${dimensions.width}x${dimensions.height} (long edge must be <= 1280, short edge >= 480)`,
      );
    }
  }
}

/** Fail loudly before copying if any deliverable, count or cap is wrong. */
function preflightEntryDeliverables(): void {
  const problems: string[] = [];
  if (!existsSync(join(entryDirectory, 'game', 'index.html'))) {
    problems.push('game/index.html is missing (the page a browser opens)');
  }
  if (!existsSync(join(entryDirectory, 'vendor', 'makefun-game.ts'))) {
    problems.push('vendor/makefun-game.ts is missing (copied unchanged from the kit)');
  }
  auditAdvertisedContentCounts(problems);
  scanGameForNetworkReferences(problems);
  auditScreenshots(problems);
  if (problems.length > 0) {
    console.error(`main.ts: preflight failed:\n${problems.map((problem) => `  ${problem}`).join('\n')}`);
    process.exit(1);
  }
  console.log(
    `main.ts: preflight ok — ${EXPECTED_CONTENT.cards} living cards, ${EXPECTED_CONTENT.rivals} rivals, ` +
      `${EXPECTED_CONTENT.duels} duels audited in source; game/ has no network references.`,
  );
}

/** Copy game/ and screenshots/ into the output directory, creating it if needed. */
function copyEntryFilesToOutput(): void {
  mkdirSync(outputDirectory, { recursive: true });
  cpSync(join(entryDirectory, 'game'), join(outputDirectory, 'game'), { recursive: true });
  mkdirSync(join(outputDirectory, 'screenshots'), { recursive: true });
  cpSync(join(entryDirectory, 'screenshots'), join(outputDirectory, 'screenshots'), { recursive: true });
}

// The scorer's own caps: at most 4 screenshots of 256 KiB, game/ file/byte/path limits.
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: MAX_SCREENSHOT_BYTES },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Human-readable detail when buildDossier refuses, so a local run shows what to fix. */
function describeDossierRefusal(error: Error): string {
  const lines = [`main.ts: no dossier.json written: ${error.message}`];
  const screenshotsDirectory = join(outputDirectory, 'screenshots');
  if (existsSync(screenshotsDirectory)) {
    for (const name of readdirSync(screenshotsDirectory).sort()) {
      lines.push(`  screenshots/${name}: ${statSync(join(screenshotsDirectory, name)).size} bytes`);
    }
  }
  return lines.join('\n');
}

preflightEntryDeliverables();
copyEntryFilesToOutput();
try {
  writeFileSync(join(outputDirectory, 'dossier.json'), buildDossier(outputDirectory, dossierCaps));
  console.log('main.ts: game/, screenshots/ and dossier.json written to the output directory.');
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(describeDossierRefusal(error));
  process.exitCode = 1;
}
