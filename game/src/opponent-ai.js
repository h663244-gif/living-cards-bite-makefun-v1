// opponent-ai.js — how the 96 rivals play their face-up hand.
//
// Every rival obeys the same bite rule as the player. Temperament + ladder smarts decide
// the order: aggressive rivals unleash their biggest card first, cunning rivals feed bites
// into one monster before striking, defensive rivals shield and heal, reckless rivals play
// whatever fits. Low-smarts rivals (early duels) often pick at random; duel-60 rivals
// almost always find the best bite chain. The renderer calls planRivalTurn() and then
// animates the returned plays one at a time through the duel engine.

import { effectivePowerOfCard } from './card-catalog.js';
import { totalBiteBonusInHand } from './bite-mutation.js';

/** Score one candidate play for a temperament; higher is more tempting. */
export function scoreCandidatePlay(state, card, handIndex, temperament) {
  const power = effectivePowerOfCard(card);
  const hand = state.rival.hand;
  const nextCard = hand[handIndex + 1] ?? hand[0];
  // Biting a card that is already fed compounds the monster — cunning rivals love this.
  const biteValue = nextCard && nextCard !== card ? 2 + nextCard.bitesTaken * 3 : 0;
  const lethalBonus = power >= state.player.hitPoints + state.player.shield ? 100 : 0;
  switch (temperament) {
    case 'aggressive':
    case 'relentless':
      return power * 2 + biteValue + lethalBonus;
    case 'cunning':
      return biteValue * 3 + power + lethalBonus;
    case 'defensive':
      return (card.effect === 'shield' || card.effect === 'heal' ? power * 2.5 : power) + biteValue;
    case 'cautious':
      return power + biteValue - card.cost;
    case 'reckless':
      return power + biteValue + state.random() * 8;
    default:
      return power + biteValue;
  }
}

/**
 * Choose the rival's next play, or -1 to end their turn. `aiSmarts` (0..1 from the ladder)
 * is the chance the rival picks its best-scored affordable card instead of a random one.
 * A stunned rival skips that many plays (Storm/Void stun), which the log announces.
 */
export function chooseRivalPlay(state) {
  const rival = state.rival;
  if (rival.stunnedCards > 0) {
    rival.stunnedCards -= 1;
    state.log.push(`${rival.name} is stunned and skips a card!`);
    return -2; // stunned skip; caller may ask again
  }
  const affordable = rival.hand
    .map((card, index) => ({ card, index }))
    .filter(({ card }) => card.cost <= rival.energy);
  if (affordable.length === 0) return -1;

  // Hold the monster back one more bite if it is still growing and the rival is cunning.
  const monsterBonus = totalBiteBonusInHand(rival.hand);
  const temperament = state.duel.rival.temperament;
  if (temperament === 'cunning' && monsterBonus >= 4 && affordable.length > 1) {
    const nonMonster = affordable.filter(({ card }) => card.bitesTaken === 0);
    if (nonMonster.length > 0) affordable.splice(0, affordable.length, ...nonMonster);
  }

  if (state.random() > state.duel.aiSmarts) {
    return affordable[Math.floor(state.random() * affordable.length)].index;
  }
  let best = affordable[0];
  let bestScore = -Infinity;
  for (const candidate of affordable) {
    const score = scoreCandidatePlay(state, candidate.card, candidate.index, temperament);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best.index;
}
