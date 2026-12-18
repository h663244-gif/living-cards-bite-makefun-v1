// screenshot-poses.js — deterministic ?shot= poses of the real game for screenshots.
//
// Each pose builds a genuine duel state through the same engine the player uses, then
// freezes it at the photogenic moment: the cover is mid-duel at the bite instant (banner,
// fanged arrow, bitten monster, both face-up hands, both HP bars), plus title, victory
// and defeat. No mock-ups — if the game changes, the screenshots change with it.

import { buildLivingCard } from './card-catalog.js';
import { startDuel } from './duel-engine.js';

// Family indices: Ember 0, Tide 1, Thorn 2, Storm 3, Bone 4, Star 5, Moss 6, Iron 7,
// Pearl 8, Ash 9, Honey 10, Void 11. Kind indices follow CREATURE_KINDS order.
function poseCard(familyIndex, kindIndex, mutationIndex, bitesTaken = 0, bittenFamilyIndex = null) {
  const card = buildLivingCard(familyIndex, kindIndex, mutationIndex);
  card.bitesTaken = bitesTaken;
  card.bittenFamilyIndex = bittenFamilyIndex;
  return card;
}

function coverDuelState(ladder) {
  const state = startDuel(ladder[6], 20261218); // Duel 7
  state.round = 3;
  state.player.hitPoints = 24;
  state.player.maxHitPoints = 24;
  state.player.shield = 5;
  state.player.energy = 4;
  state.player.maxEnergy = 5;
  state.rival.hitPoints = 17;
  state.rival.maxHitPoints = 26;
  state.rival.shield = 3;
  state.rival.energy = 5;
  state.rival.maxEnergy = 5;
  // Your hand: the Alpha Storm Hydra has been bitten twice and now fights as Ember, power 13.
  state.player.hand = [
    poseCard(1, 3, 1), // Feral Tide Viper
    poseCard(3, 10, 2, 2, 0), // Alpha Storm Hydra, BITTEN x2 -> Ember, +4
    poseCard(2, 9, 0), // Wild Thorn Knight
    poseCard(5, 12, 1), // Feral Star Oracle
    poseCard(11, 13, 2), // Alpha Void Reaper
  ];
  // Rival hand, face-up: their Ash Serpent is already bitten once — plan around it.
  state.rival.hand = [
    poseCard(4, 6, 0), // Wild Bone Golem
    poseCard(9, 8, 1, 1, 4), // Feral Ash Serpent, bitten -> Bone
    poseCard(8, 5, 0), // Wild Pearl Moth
    poseCard(7, 11, 1), // Feral Iron Titan
    poseCard(10, 2, 0), // Wild Honey Cub
  ];
  state.log = [
    'Feral Tide Viper drains 3 and heals 3.',
    '⚔ Feral Tide Viper BITES Alpha Storm Hydra: now ▲ Ember, power 11 → 13!',
  ];
  state.cardsPlayedByPlayer = 6;
  state.totalBiteBonusFed = 8;
  return state;
}

function finishedDuelState(ladder, won) {
  const state = coverDuelState(ladder);
  state.phase = won ? 'won' : 'lost';
  state.round = 6;
  state.cardsPlayedByPlayer = 14;
  state.totalBiteBonusFed = 18;
  if (won) {
    state.rival.hitPoints = 0;
    state.player.hitPoints = 19;
    state.log = ['Alpha Storm Hydra strikes for 13.', 'The rival bows. Your bite-chain wins the duel!'];
  } else {
    state.player.hitPoints = 0;
    state.rival.hitPoints = 9;
    state.log = ['Feral Iron Titan strikes for 9.', 'Your last card folds its fangs. Defeat.'];
  }
  return state;
}

/** Fan of five showpiece cards for the title screen. */
export function titleFanCards() {
  return [
    poseCard(1, 8, 2), // Alpha Tide Serpent
    poseCard(0, 14, 3, 1, 0), // Mythic Ember Dragon, bitten once
    poseCard(3, 10, 2, 2, 0), // Alpha Storm Hydra, bitten twice -> Ember monster
    poseCard(5, 12, 3), // Mythic Star Oracle
    poseCard(11, 13, 2), // Alpha Void Reaper
  ];
}

/**
 * Resolve a ?shot= pose name to { screen, state, ui } or null for normal play.
 * ui carries the cover banner, bite arrow and frozen animation flags.
 */
export function resolveScreenshotPose(shotName, ladder) {
  switch (shotName) {
    case 'cover':
      return {
        screen: 'duel',
        state: coverDuelState(ladder),
        ui: {
          banner: 'EVERY CARD YOU PLAY <span class="banner-bites">BITES</span> THE NEXT ONE ALIVE!',
          biteBanner: 'IT BIT THE NEXT CARD! +2',
          biteArrow: { side: 'player' },
          justBitten: { side: 'player', index: 1 },
          animating: true, // freeze the moment; no buttons invite a click in the shot
        },
      };
    case 'title':
      return { screen: 'title', state: null, ui: {} };
    case 'win':
      return { screen: 'duel', state: finishedDuelState(ladder, true), ui: { animating: true } };
    case 'loss':
      return { screen: 'duel', state: finishedDuelState(ladder, false), ui: { animating: true } };
    default:
      return null;
  }
}
