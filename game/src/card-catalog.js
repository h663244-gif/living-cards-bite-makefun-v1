// card-catalog.js — the living-card catalogue, generated procedurally and deterministically.
//
// 720 living cards = 12 families x 15 creature kinds x 4 mutations. Every combination is a
// real, playable card with its own name, cost, power, effect and face. Nothing here is a
// placeholder: buildLivingCardCatalog() materialises all 720 cards, and the duel engine
// deals hands straight out of this catalogue.
//
// A family is a suit with a temperament: it decides the card's colour, its icon, and what
// happens when the card is played (strike, shield, heal, drain, stun, ...). When a played
// card BITES the next card in hand, the bitten card steals the biter's family — so the
// family table below is also the mutation table.

// One row per family. defineFamily() rows are counted by main.ts preflight (must stay 12).
function defineFamily(name, icon, colour, deepColour, effect, effectLabel, flavour) {
  return { name, icon, colour, deepColour, effect, effectLabel, flavour };
}

export const CARD_FAMILIES = [
  defineFamily('Ember', '▲', '#ff7a2f', '#8f2d05', 'strike', 'Strike', 'It runs hot and bites first.'),
  defineFamily('Tide', '≈', '#2fb9ff', '#075a8f', 'drain', 'Drain', 'It drinks the strength out of rivals.'),
  defineFamily('Thorn', '✿', '#57d95e', '#1c6b24', 'shield', 'Shield', 'Barbed hide, patient heart.'),
  defineFamily('Storm', 'ϟ', '#ffd92f', '#8f6d05', 'stun', 'Stun', 'A crackle, then silence.'),
  defineFamily('Bone', '☠', '#e8e3d5', '#6b6455', 'strike', 'Strike', 'Old teeth, older grudges.'),
  defineFamily('Star', '★', '#b78bff', '#4b238f', 'heal', 'Heal', 'It glows where it was bitten.'),
  defineFamily('Moss', '❦', '#8fd94a', '#3d6b14', 'heal', 'Heal', 'Soft outside, stubborn inside.'),
  defineFamily('Iron', '⚙', '#9fb4c7', '#3c4c5c', 'shield', 'Shield', 'It clanks when it dreams.'),
  defineFamily('Pearl', '●', '#ffd9ec', '#8f4a6d', 'drain', 'Drain', 'Beautiful, and quietly hungry.'),
  defineFamily('Ash', '✦', '#ff5d5d', '#7a1414', 'burn', 'Burn', 'Still smouldering from the last duel.'),
  defineFamily('Honey', '⬢', '#ffb52f', '#8f5a05', 'heal', 'Heal', 'Sweet until the fangs come out.'),
  defineFamily('Void', '◐', '#7d6bff', '#241457', 'stun', 'Stun', 'Half here, half somewhere worse.'),
];

// One row per creature kind. defineKind() rows are counted by main.ts preflight (must stay 15).
// basePower/baseCost are the kind's spine; family and mutation bend them per card.
function defineKind(name, basePower, baseCost, eyeStyle, fangStyle, blurb) {
  return { name, basePower, baseCost, eyeStyle, fangStyle, blurb };
}

export const CREATURE_KINDS = [
  defineKind('Imp', 2, 1, 'round', 'small', 'Small, quick, all appetite.'),
  defineKind('Newt', 2, 1, 'stalk', 'small', 'Watches you from two directions.'),
  defineKind('Cub', 3, 1, 'round', 'small', 'Cute for exactly one second.'),
  defineKind('Viper', 3, 2, 'slit', 'long', 'It smiles with its whole jaw.'),
  defineKind('Hound', 4, 2, 'round', 'long', 'Loyal to whoever fed it last.'),
  defineKind('Moth', 3, 2, 'many', 'small', 'Drawn to bright, biteable things.'),
  defineKind('Golem', 5, 3, 'slit', 'blunt', 'Slow to wake, hard to stop.'),
  defineKind('Wraith', 5, 3, 'hollow', 'long', 'You hear the bite before you see it.'),
  defineKind('Serpent', 6, 3, 'slit', 'long', 'Coiled around its own card frame.'),
  defineKind('Knight', 6, 4, 'visor', 'blunt', 'Chivalry, but with fangs.'),
  defineKind('Hydra', 7, 4, 'many', 'long', 'Every head wants the next card.'),
  defineKind('Titan', 8, 5, 'round', 'blunt', 'The table creaks under it.'),
  defineKind('Oracle', 5, 3, 'many', 'small', 'It already knows who it will bite.'),
  defineKind('Reaper', 7, 4, 'hollow', 'long', 'Harvests hands, one card at a time.'),
  defineKind('Dragon', 9, 5, 'slit', 'long', 'The card it bites becomes legend.'),
];

// One row per mutation. defineMutation() rows are counted by main.ts preflight (must stay 4).
// A mutation is the card's starting twist; being bitten stacks more power on top of it.
function defineMutation(name, powerBonus, costBonus, frameStyle, trait) {
  return { name, powerBonus, costBonus, frameStyle, trait };
}

export const CARD_MUTATIONS = [
  defineMutation('Wild', 0, 0, 'common', 'Untamed and unbitten — for now.'),
  defineMutation('Feral', 1, 0, 'uncommon', 'Already half-feral, teeth bared.'),
  defineMutation('Alpha', 2, 1, 'rare', 'The pack follows this one.'),
  defineMutation('Mythic', 3, 1, 'mythic', 'Collectors whisper about this print.'),
];

export const EXPECTED_CATALOG_COUNTS = { families: 12, kinds: 15, mutations: 4, cards: 720 };

/** Rarity label for a card, from its mutation frame. */
export function rarityLabelForMutation(mutation) {
  return { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', mythic: 'Mythic' }[mutation.frameStyle];
}

/**
 * Build one living card from its family/kind/mutation coordinates. The same coordinates
 * always produce the same card (the catalogue is a pure function of its three axes), which
 * is what makes the 720 count auditable: 12 x 15 x 4 distinct ids, no duplicates.
 */
export function buildLivingCard(familyIndex, kindIndex, mutationIndex) {
  const family = CARD_FAMILIES[familyIndex];
  const kind = CREATURE_KINDS[kindIndex];
  const mutation = CARD_MUTATIONS[mutationIndex];
  const power = kind.basePower + mutation.powerBonus;
  const cost = Math.max(1, Math.min(6, kind.baseCost + mutation.costBonus));
  return {
    id: `${family.name.toLowerCase()}-${kind.name.toLowerCase()}-${mutation.name.toLowerCase()}`,
    name: `${mutation.name} ${family.name} ${kind.name}`,
    familyIndex,
    kindIndex,
    mutationIndex,
    family,
    kind,
    mutation,
    cost,
    power,
    effect: family.effect,
    effectLabel: family.effectLabel,
    rarity: rarityLabelForMutation(mutation),
    // Live duel state, reset every time the card is dealt into a hand:
    bitesTaken: 0, // how many times the card to its left has bitten it (+2 power each)
    bittenFamilyIndex: null, // family stolen from the biter, once bitten
  };
}

/** Materialise the full 720-card catalogue in family/kind/mutation order. */
export function buildLivingCardCatalog() {
  const catalog = [];
  for (let f = 0; f < CARD_FAMILIES.length; f++) {
    for (let k = 0; k < CREATURE_KINDS.length; k++) {
      for (let m = 0; m < CARD_MUTATIONS.length; m++) {
        catalog.push(buildLivingCard(f, k, m));
      }
    }
  }
  return catalog;
}

/** The family a card currently fights as: its stolen family once bitten, else its own. */
export function effectiveFamilyOfCard(card) {
  return card.bittenFamilyIndex === null ? card.family : CARD_FAMILIES[card.bittenFamilyIndex];
}

/** Power right now, including +2 for every bite the card has taken. */
export function effectivePowerOfCard(card) {
  return card.power + card.bitesTaken * 2;
}

/** One-line readable summary used in the duel log and card tooltips. */
export function describeLivingCard(card) {
  const family = effectiveFamilyOfCard(card);
  return `${card.name} (${family.icon} ${family.name}, cost ${card.cost}, power ${effectivePowerOfCard(card)}, ${family.effectLabel})`;
}
