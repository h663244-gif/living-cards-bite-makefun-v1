// bite-mutation.js — THE mechanic: every card you play BITES the next card in your hand.
//
// The bitten card visibly mutates in three ways, all permanent for the rest of the duel:
//   1. It steals the biter's family (suit, colour, icon and effect) — its face repaints.
//   2. It gains +2 power, stacking with every further bite (fang badges count the bites).
//   3. Its eyes go feral and bite marks scar its frame.
// Chain bites down the hand and the last card becomes a monster; then unleash it.
// The opponent's face-up hand obeys exactly the same rule on their turn, so you can watch
// their monster grow and plan around it.

import { CARD_FAMILIES, effectiveFamilyOfCard, effectivePowerOfCard } from './card-catalog.js';

export const BITE_POWER_BONUS = 2;

/**
 * Which card gets bitten when the card at `playedIndex` leaves a hand of `handSize` cards?
 * The next card to the right; playing the last card wraps around and bites the first.
 * A one-card hand has nothing to bite (returns -1).
 */
export function biteTargetIndex(playedIndex, handSize) {
  if (handSize <= 1) return -1;
  return playedIndex + 1 < handSize ? playedIndex + 1 : 0;
}

/**
 * Apply one bite: `bittenCard` is mutated by `biterCard`. Returns a report the renderer
 * turns into the lunge/shake/banner animation and the log line.
 */
export function applyBiteMutation(biterCard, bittenCard) {
  const stolenFamily = effectiveFamilyOfCard(biterCard);
  const previousFamily = effectiveFamilyOfCard(bittenCard);
  const powerBefore = effectivePowerOfCard(bittenCard);
  bittenCard.bitesTaken += 1;
  bittenCard.bittenFamilyIndex = CARD_FAMILIES.indexOf(stolenFamily);
  return {
    biterCard,
    bittenCard,
    stolenFamily,
    previousFamily,
    familyChanged: previousFamily !== stolenFamily,
    powerBefore,
    powerAfter: effectivePowerOfCard(bittenCard),
    bitesTotal: bittenCard.bitesTaken,
    bannerText: `IT BIT THE NEXT CARD! +${BITE_POWER_BONUS}`,
  };
}

/** True once a card has been bitten at least once (feral eyes, fang badge, ribbon). */
export function cardHasBeenBitten(card) {
  return card.bitesTaken > 0;
}

/** The ribbon text pinned across a bitten card, e.g. "+4 BITTEN ×2". */
export function bittenRibbonText(card) {
  if (!cardHasBeenBitten(card)) return '';
  const bonus = card.bitesTaken * BITE_POWER_BONUS;
  return card.bitesTaken > 1 ? `+${bonus} BITTEN ×${card.bitesTaken}` : `+${bonus} BITTEN`;
}

/**
 * How monstrous a hand has become: total bite bonus sitting in it. The AI uses this to
 * decide whether to keep feeding its monster or unleash it now.
 */
export function totalBiteBonusInHand(hand) {
  return hand.reduce((sum, card) => sum + card.bitesTaken * BITE_POWER_BONUS, 0);
}
