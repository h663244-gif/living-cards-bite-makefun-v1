// main.js — wires the catalogue, roster, engine, AI, renderer, input and sound together.
//
// Screen flow: title -> duel table -> victory/defeat overlay -> next duel / ladder.
// Playing a card runs the bite animation beat (lunge, chomp, banner, arrow, mutated card
// shaking) before control returns; the rival's whole turn is animated the same way, card
// by card, so you watch their face-up hand bite itself into a monster.

import { buildLivingCardCatalog } from './card-catalog.js';
import { buildDuelLadder, buildRivalRoster } from './rival-roster.js';
import { endTurnForSide, playCardFromHand, starsForVictory, startDuel } from './duel-engine.js';
import { chooseRivalPlay } from './opponent-ai.js';
import { renderDuelTable, renderTitleScreen } from './table-render.js';
import { fitStageToWindow, installInputControls } from './input-controls.js';
import { resolveScreenshotPose, titleFanCards } from './screenshot-poses.js';
import {
  isSoundMuted,
  playBiteChompSound,
  playCardFlickSound,
  playDefeatDroneSound,
  playHitThudSound,
  playShieldChimeSound,
  playVictoryFanfareSound,
  setSoundMuted,
} from './audio-synth.js';

const catalog = buildLivingCardCatalog(); // all 720 living cards, generated at boot
const roster = buildRivalRoster(); // all 96 named rivals
const ladder = buildDuelLadder(roster); // the 60-duel ladder
console.info(`Living Cards: ${catalog.length} cards, ${roster.length} rivals, ${ladder.length} duels generated.`);

const appElement = document.getElementById('app');
const progress = loadProgress();

const ui = {
  screen: 'title',
  ladder,
  unlockedDuel: progress.unlockedDuel,
  starsByDuel: progress.starsByDuel,
  muted: false,
  helpOpen: false,
  levelsOpen: false,
  animating: false,
  banner: '',
  biteBanner: '',
  biteArrow: null,
  justBitten: null,
  lunging: null,
};
let duelState = null;

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem('living-cards-bite-progress-v1') || 'null');
    if (saved && saved.unlockedDuel >= 1 && saved.unlockedDuel <= 60) return saved;
  } catch {
    // Private mode / file origin: progression simply lives for the session.
  }
  return { unlockedDuel: 1, starsByDuel: {} };
}

function saveProgress() {
  ui.unlockedDuel = progress.unlockedDuel;
  ui.starsByDuel = progress.starsByDuel;
  try {
    localStorage.setItem('living-cards-bite-progress-v1', JSON.stringify(progress));
  } catch {
    // Session-only progression is fine.
  }
}

function render() {
  appElement.innerHTML =
    ui.screen === 'title' || !duelState ? renderTitleScreen(ui, titleFanCards()) : renderDuelTable(duelState, ui);
  const stage = appElement.querySelector('.stage');
  if (stage) fitStageToWindow(stage);
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function clearBiteEffects() {
  ui.biteBanner = '';
  ui.biteArrow = null;
  ui.justBitten = null;
  ui.lunging = null;
}

/** Show the bite beat for a play the engine already resolved, then settle. */
async function animateResolvedPlay(side, result) {
  playCardFlickSound();
  if (result.biteReport) {
    ui.biteBanner = result.biteReport.bannerText;
    ui.biteArrow = { side };
    ui.justBitten = { side, index: duelState.lastBiteReport.targetIndex };
    playBiteChompSound(result.biteReport.bitesTotal);
  }
  const effect = result.card.effect;
  if (effect === 'shield' || effect === 'heal') playShieldChimeSound();
  else playHitThudSound();
  render();
  await wait(result.biteReport ? 950 : 550);
  clearBiteEffects();
  render();
}

function recordDuelOutcomeIfFinished() {
  if (!duelState || duelState.phase === 'playing') return;
  if (duelState.phase === 'won') {
    playVictoryFanfareSound();
    const duelNumber = duelState.duel.duelNumber;
    progress.starsByDuel[duelNumber] = Math.max(progress.starsByDuel[duelNumber] || 0, starsForVictory(duelState));
    progress.unlockedDuel = Math.min(60, Math.max(progress.unlockedDuel, duelNumber + 1));
    saveProgress();
  } else {
    playDefeatDroneSound();
  }
}

async function playerPlaysCard(handIndex) {
  if (ui.screen !== 'duel' || ui.animating || !duelState) return;
  const result = playCardFromHand(duelState, 'player', handIndex);
  if (!result.ok) return;
  ui.animating = true;
  await animateResolvedPlay('player', result);
  ui.animating = false;
  recordDuelOutcomeIfFinished();
  render();
}

async function runRivalTurn() {
  ui.animating = true;
  render();
  await wait(650);
  let safety = 24; // a rival can never play more cards than this in one turn
  while (duelState.phase === 'playing' && safety-- > 0) {
    const choice = chooseRivalPlay(duelState);
    if (choice === -1) break;
    if (choice === -2) {
      render(); // stunned skip, announced in the log
      await wait(600);
      continue;
    }
    const result = playCardFromHand(duelState, 'rival', choice);
    if (!result.ok) break;
    await animateResolvedPlay('rival', result);
  }
  if (duelState.phase === 'playing') endTurnForSide(duelState, 'rival');
  ui.animating = false;
  recordDuelOutcomeIfFinished();
  render();
}

function startDuelByNumber(duelNumber) {
  const duel = ladder[Math.max(1, Math.min(60, duelNumber)) - 1];
  duelState = startDuel(duel, (Date.now() % 2147483647) + duelNumber * 7919);
  ui.screen = 'duel';
  ui.levelsOpen = false;
  ui.helpOpen = false;
  clearBiteEffects();
  render();
}

async function dispatchAction(action, dataset) {
  switch (action) {
    case 'play':
      startDuelByNumber(progress.unlockedDuel);
      break;
    case 'start-duel':
      startDuelByNumber(Number(dataset.duel));
      break;
    case 'next-duel':
      startDuelByNumber(duelState.duel.duelNumber + 1);
      break;
    case 'retry-duel':
      startDuelByNumber(duelState.duel.duelNumber);
      break;
    case 'play-card':
      await playerPlaysCard(Number(dataset.index));
      break;
    case 'end-turn':
      if (ui.screen === 'duel' && !ui.animating && duelState?.phase === 'playing' && duelState.activeSide === 'player') {
        endTurnForSide(duelState, 'player');
        await runRivalTurn();
      }
      break;
    case 'show-title':
      ui.screen = 'title';
      ui.levelsOpen = false;
      render();
      break;
    case 'show-levels':
      ui.levelsOpen = true;
      render();
      break;
    case 'close-levels':
      ui.levelsOpen = false;
      render();
      break;
    case 'toggle-help':
      ui.helpOpen = !ui.helpOpen;
      render();
      break;
    case 'toggle-mute':
      ui.muted = setSoundMuted(!isSoundMuted());
      render();
      break;
    case 'close-overlays':
      ui.helpOpen = false;
      ui.levelsOpen = false;
      render();
      break;
    default:
      break;
  }
}

installInputControls(appElement, dispatchAction);
window.addEventListener('resize', render);

// Screenshot poses (?shot=cover|title|win|loss) freeze a real duel state for the camera.
const shotName = new URLSearchParams(window.location.search).get('shot');
const pose = shotName ? resolveScreenshotPose(shotName, ladder) : null;
if (pose) {
  ui.screen = pose.screen;
  duelState = pose.state;
  Object.assign(ui, pose.ui);
}
render();
