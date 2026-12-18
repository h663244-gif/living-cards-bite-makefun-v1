// duel-engine.js — the turn machine for one duel: deal, play, bite, resolve, end turn.
//
// Pure state + rules, no DOM. The renderer draws whatever this engine reports, and the
// opponent AI drives the rival side through the same playCardFromHand() the player uses,
// so both hands obey identical bite rules. All randomness flows from one seeded RNG, so a
// duel is reproducible from its seed (screenshot poses rely on that).

import { buildLivingCard, effectiveFamilyOfCard, effectivePowerOfCard } from './card-catalog.js';
import { applyBiteMutation, biteTargetIndex } from './bite-mutation.js';

export const HAND_SIZE = 5;
export const DECK_SIZE = 30;

/** Deterministic seeded RNG (mulberry32): same seed, same duel, every time. */
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleInPlace(items, random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * Deal a 30-card deck from the 720-card catalogue. `favouredFamilyIndex` biases the deck
 * toward one family (rivals champion theirs; the player deck is a rainbow mix), and
 * `deckPowerBias` (0..1) slides the mutation mix from Wild toward Mythic up the ladder.
 */
export function buildDeckFromCatalog(random, favouredFamilyIndex, deckPowerBias) {
  const deck = [];
  for (let slot = 0; slot < DECK_SIZE; slot++) {
    const familyIndex =
      favouredFamilyIndex !== null && random() < 0.45
        ? favouredFamilyIndex
        : Math.floor(random() * 12);
    const kindIndex = Math.floor(random() * 15);
    const mutationRoll = random() + deckPowerBias * 0.55;
    const mutationIndex = mutationRoll < 0.45 ? 0 : mutationRoll < 0.75 ? 1 : mutationRoll < 0.95 ? 2 : 3;
    deck.push(buildLivingCard(familyIndex, kindIndex, mutationIndex));
  }
  return shuffleInPlace(deck, random);
}

function makeCombatant(name, hitPoints, deck) {
  return {
    name,
    hitPoints,
    maxHitPoints: hitPoints,
    shield: 0,
    energy: 0,
    maxEnergy: 0,
    hand: [],
    deck,
    discardCount: 0,
    stunnedCards: 0, // cards the rival must skip next turn (Storm/Void stun)
  };
}

function drawCardsIntoHand(combatant, count) {
  while (count > 0 && combatant.deck.length > 0 && combatant.hand.length < HAND_SIZE + 2) {
    combatant.hand.push(combatant.deck.pop());
    count -= 1;
  }
}

/** Start a duel from a ladder entry. Returns the full mutable duel state. */
export function startDuel(duel, seed) {
  const random = createSeededRandom(seed);
  const player = makeCombatant('YOU', duel.playerHitPoints, buildDeckFromCatalog(random, null, 0.2 + duel.deckPowerBias * 0.6));
  const rival = makeCombatant(
    duel.rival.name.toUpperCase(),
    duel.rivalHitPoints,
    buildDeckFromCatalog(random, duel.rival.familyIndex, duel.deckPowerBias * 0.75),
  );
  drawCardsIntoHand(player, HAND_SIZE);
  drawCardsIntoHand(rival, HAND_SIZE);
  const state = {
    duel,
    seed,
    random,
    player,
    rival,
    round: 1,
    activeSide: 'player',
    phase: 'playing', // 'playing' | 'won' | 'lost'
    log: [`${duel.title}: ${duel.rival.name} bares their fangs. Their hand is face-up — plan your bites!`],
    lastBiteReport: null,
    cardsPlayedByPlayer: 0,
    totalBiteBonusFed: 0,
  };
  beginTurnForSide(state, 'player');
  return state;
}

/** Energy curve: 3 on round 1, +1 every two rounds, capped at 8. Refill hand to five. */
export function energyForRound(round) {
  return Math.min(8, 3 + Math.floor((round - 1) / 2));
}

export function beginTurnForSide(state, side) {
  const combatant = side === 'player' ? state.player : state.rival;
  combatant.maxEnergy = energyForRound(state.round);
  combatant.energy = combatant.maxEnergy;
  drawCardsIntoHand(combatant, HAND_SIZE - combatant.hand.length);
  state.activeSide = side;
}

function applyDamageToCombatant(target, amount) {
  const absorbed = Math.min(target.shield, amount);
  target.shield -= absorbed;
  const through = amount - absorbed;
  target.hitPoints = Math.max(0, target.hitPoints - through);
  return { absorbed, through };
}

/**
 * Resolve a played card's family effect. Power is the bite-boosted power, so a fed
 * monster hits/shields/heals for its full mutated strength.
 */
export function resolveCardEffect(state, side, card) {
  const self = side === 'player' ? state.player : state.rival;
  const foe = side === 'player' ? state.rival : state.player;
  const family = effectiveFamilyOfCard(card);
  const power = effectivePowerOfCard(card);
  const events = [];
  switch (family.effect) {
    case 'strike': {
      const hit = applyDamageToCombatant(foe, power);
      events.push(`${card.name} strikes for ${hit.through}${hit.absorbed ? ` (${hit.absorbed} shielded)` : ''}.`);
      break;
    }
    case 'burn': {
      const hit = applyDamageToCombatant(foe, power);
      const splash = applyDamageToCombatant(foe, 1);
      events.push(`${card.name} burns for ${hit.through} + ${splash.through} smoulder.`);
      break;
    }
    case 'drain': {
      const hit = applyDamageToCombatant(foe, Math.ceil(power * 0.7));
      const healed = Math.min(self.maxHitPoints - self.hitPoints, hit.through);
      self.hitPoints += healed;
      events.push(`${card.name} drains ${hit.through} and heals ${healed}.`);
      break;
    }
    case 'shield': {
      self.shield += power;
      events.push(`${card.name} raises a ${power}-point shield.`);
      break;
    }
    case 'heal': {
      const healed = Math.min(self.maxHitPoints - self.hitPoints, power);
      self.hitPoints += healed;
      events.push(`${card.name} heals ${healed} HP.`);
      break;
    }
    case 'stun': {
      const hit = applyDamageToCombatant(foe, Math.ceil(power * 0.6));
      foe.stunnedCards += 1;
      events.push(`${card.name} stuns for ${hit.through}; a rival card will skip its turn.`);
      break;
    }
    default:
      events.push(`${card.name} snaps its jaws.`);
  }
  return events;
}

/**
 * Play the card at `handIndex` for `side`: pay energy, resolve its effect, then THE BITE —
 * it lunges at the next card in hand, which mutates (+2 power, steals the family).
 * Returns { ok, reason?, events, biteReport } for the renderer to animate.
 */
export function playCardFromHand(state, side, handIndex) {
  if (state.phase !== 'playing') return { ok: false, reason: 'duel-over', events: [] };
  if (state.activeSide !== side) return { ok: false, reason: 'not-your-turn', events: [] };
  const self = side === 'player' ? state.player : state.rival;
  const card = self.hand[handIndex];
  if (!card) return { ok: false, reason: 'no-card', events: [] };
  if (card.cost > self.energy) return { ok: false, reason: 'not-enough-energy', events: [] };

  self.energy -= card.cost;
  self.hand.splice(handIndex, 1);
  self.discardCount += 1;
  if (side === 'player') state.cardsPlayedByPlayer += 1;

  const events = resolveCardEffect(state, side, card);

  // THE BITE: the played card bites the next card still in hand before it leaves.
  let biteReport = null;
  const targetIndex = biteTargetIndex(handIndex, self.hand.length);
  if (targetIndex >= 0) {
    biteReport = applyBiteMutation(card, self.hand[targetIndex]);
    state.lastBiteReport = { ...biteReport, side, targetIndex };
    if (side === 'player') state.totalBiteBonusFed += 2;
    events.push(
      `⚔ ${card.name} BITES ${biteReport.bittenCard.name}: now ${biteReport.stolenFamily.icon} ${biteReport.stolenFamily.name}, power ${biteReport.powerBefore} → ${biteReport.powerAfter}!`,
    );
  }
  state.log.push(...events);
  updateDuelPhase(state);
  return { ok: true, card, events, biteReport };
}

/** End the active side's turn and hand over; round advances after the rival acts. */
export function endTurnForSide(state, side) {
  if (state.phase !== 'playing' || state.activeSide !== side) return false;
  if (side === 'player') {
    beginTurnForSide(state, 'rival');
  } else {
    state.round += 1;
    beginTurnForSide(state, 'player');
    state.log.push(`— Round ${state.round}: your hand refills, energy ${state.player.maxEnergy}. Chain your bites! —`);
  }
  return true;
}

export function updateDuelPhase(state) {
  if (state.rival.hitPoints <= 0) state.phase = 'won';
  else if (state.player.hitPoints <= 0) state.phase = 'lost';
  return state.phase;
}

/** Stars for a win: 3 for a near-flawless bite-chain, 1 for crawling out alive. */
export function starsForVictory(state) {
  const hpFraction = state.player.hitPoints / state.player.maxHitPoints;
  if (hpFraction >= 0.7) return 3;
  if (hpFraction >= 0.4) return 2;
  return 1;
}

/** Score shown on the win/loss screens. */
export function scoreForDuel(state) {
  return (
    state.cardsPlayedByPlayer * 10 +
    state.totalBiteBonusFed * 15 +
    Math.max(0, state.player.hitPoints) * 20 +
    (state.phase === 'won' ? 500 : 0)
  );
}
