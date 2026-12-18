// rival-roster.js — 96 named rivals and the 60-duel ladder, generated procedurally.
//
// 96 rivals = 12 families x 8 named rivals. Each rival champions one family (their deck is
// dealt mostly from it), has a portrait glyph, a temperament that steers the opponent AI,
// and a taunt for the defeat screen. The 60-duel ladder walks the roster with rising HP,
// deck power and AI smarts, so duel 60 is a genuinely harder fight than duel 1.

import { CARD_FAMILIES } from './card-catalog.js';

// Eight rival archetypes per family. defineRivalArchetype() rows are counted by main.ts
// preflight (must stay 8, so 12 families x 8 = 96 rivals).
function defineRivalArchetype(title, temperament, portrait, taunt) {
  return { title, temperament, portrait, taunt };
}

export const RIVAL_ARCHETYPES = [
  defineRivalArchetype('the Pupil', 'cautious', '◔', 'Even my cards bite harder than that.'),
  defineRivalArchetype('the Gambler', 'reckless', '◑', 'The house always bites last.'),
  defineRivalArchetype('the Keeper', 'defensive', '◕', 'My hand was never in danger.'),
  defineRivalArchetype('the Duelist', 'aggressive', '●', 'A clean bite. A clean win.'),
  defineRivalArchetype('the Schemer', 'cunning', '◐', 'You fed my best card yourself.'),
  defineRivalArchetype('the Brute', 'aggressive', '⬤', 'Teeth beat tactics. Every time.'),
  defineRivalArchetype('the Sage', 'cunning', '◎', 'I saw that bite three turns ago.'),
  defineRivalArchetype('the Champion', 'relentless', '★', 'Come back when your cards grow fangs.'),
];

// Given-name pools per family flavour; combined with the archetype title they make each of
// the 96 rivals a distinct named person rather than "Rival #37".
const RIVAL_GIVEN_NAMES = [
  ['Cinder', 'Blaze', 'Emberlyn', 'Ashford', 'Flint', 'Sear', 'Pyra', 'Coal'],
  ['Marina', 'Coral', 'Brine', 'Nerissa', 'Tidewell', 'Lagoon', 'Pearla', 'Current'],
  ['Briar', 'Thistledown', 'Hawthorn', 'Bramble', 'Nettle', 'Fern', 'Rowan', 'Thornley'],
  ['Volt', 'Tempest', 'Galvan', 'Zephyr', 'Arcus', 'Squall', 'Ion', 'Thunder'],
  ['Ossian', 'Marrow', 'Crypta', 'Skeleton', 'Relic', 'Tomb', 'Ivory', 'Grave'],
  ['Astra', 'Nova', 'Comet', 'Stella', 'Orbit', 'Lumen', 'Vega', 'Cosmo'],
  ['Mossley', 'Sprout', 'Bogart', 'Lichen', 'Peat', 'Willow', 'Hummock', 'Fernwood'],
  ['Ferric', 'Anvil', 'Rivet', 'Girder', 'Forge', 'Slag', 'Piston', 'Ore'],
  ['Opal', 'Nacre', 'Lustra', 'Shellby', 'Mother', 'Irides', 'Gleam', 'Oyster'],
  ['Cinders', 'Soot', 'Emberfall', 'Char', 'Smoke', 'Cremor', 'Dust', 'Kindle'],
  ['Honeydew', 'Amber', 'Comb', 'Nectar', 'Waxley', 'Beech', 'Syrup', 'Golden'],
  ['Nyx', 'Umbra', 'Eclipse', 'Vant', 'Null', 'Abyss', 'Shade', 'Oblivion'],
];

export const EXPECTED_ROSTER_COUNTS = { rivals: 96, duels: 60 };

/** Build all 96 rivals: every family fields its eight named champions. */
export function buildRivalRoster() {
  const roster = [];
  CARD_FAMILIES.forEach((family, familyIndex) => {
    RIVAL_ARCHETYPES.forEach((archetype, archetypeIndex) => {
      const givenName = RIVAL_GIVEN_NAMES[familyIndex][archetypeIndex];
      roster.push({
        id: `rival-${family.name.toLowerCase()}-${archetypeIndex + 1}`,
        name: `${givenName} ${archetype.title}`,
        givenName,
        familyIndex,
        family,
        archetypeIndex,
        temperament: archetype.temperament,
        portrait: archetype.portrait,
        taunt: archetype.taunt,
        // Skill tier 0..7 inside the family; the ladder adds its own scaling on top.
        tier: archetypeIndex,
      });
    });
  });
  return roster;
}

/**
 * The 60-duel ladder. Duel n picks a rival further up the roster and scales three dials:
 * rival HP, deck power (mutation bias when dealing), and AI smarts (how greedily the
 * opponent chains bites instead of playing at random).
 */
export function buildDuelLadder(roster) {
  const ladder = [];
  for (let duelNumber = 1; duelNumber <= 60; duelNumber++) {
    const progress = (duelNumber - 1) / 59; // 0 at duel 1, 1 at duel 60
    // Rotate families every duel while the archetype tier climbs Pupil -> Champion,
    // so duel 1 is a gentle Pupil and duel 60 is a Champion at full strength.
    const familyIndex = (duelNumber * 5 + 3) % 12;
    const tier = Math.min(7, Math.floor(progress * 8));
    const rival = roster[familyIndex * 8 + tier];
    ladder.push({
      duelNumber,
      rival,
      rivalHitPoints: Math.round(12 + progress * 18 + rival.tier),
      playerHitPoints: 38,
      deckPowerBias: progress, // 0 = mostly Wild cards, 1 = mostly Alpha/Mythic
      aiSmarts: Math.min(1, 0.15 + progress * 0.85),
      rewardStars: duelNumber % 10 === 0 ? 'boss' : 'normal',
      title: duelNumber % 10 === 0 ? `Boss duel ${duelNumber}` : `Duel ${duelNumber}`,
    });
  }
  return ladder;
}

/** Short label for menus: "Duel 12 — Marina the Duelist (Tide)". */
export function describeDuel(duel) {
  return `${duel.title} — ${duel.rival.name} (${duel.rival.family.icon} ${duel.rival.family.name})`;
}
