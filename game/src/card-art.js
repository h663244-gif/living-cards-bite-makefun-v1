// card-art.js — every living card's face, drawn as inline SVG from its catalogue genes.
//
// No image files: the creature is generated from family colour, kind eye/fang style and
// mutation frame, so all 720 cards look related but distinct. A bitten card's art changes
// on the spot — eyes flare red, the body repaints in the stolen family's colour, and fang
// scars slash across its frame — which is how you SEE the bite mutation happen.

import { effectiveFamilyOfCard } from './card-catalog.js';
import { cardHasBeenBitten } from './bite-mutation.js';

function eyesForStyle(eyeStyle, bitten) {
  const pupil = bitten ? '#ff2e2e' : '#14100c';
  const glow = bitten ? 'filter:drop-shadow(0 0 3px #ff2e2e)' : '';
  switch (eyeStyle) {
    case 'slit':
      return `<g style="${glow}"><ellipse cx="38" cy="42" rx="9" ry="11" fill="#fff"/><ellipse cx="62" cy="42" rx="9" ry="11" fill="#fff"/><rect x="36.6" y="33" width="2.8" height="18" rx="1.4" fill="${pupil}"/><rect x="60.6" y="33" width="2.8" height="18" rx="1.4" fill="${pupil}"/></g>`;
    case 'stalk':
      return `<g style="${glow}"><path d="M38 44 Q30 26 24 20" stroke="#14100c" stroke-width="3" fill="none"/><path d="M62 44 Q70 26 76 20" stroke="#14100c" stroke-width="3" fill="none"/><circle cx="23" cy="18" r="8" fill="#fff"/><circle cx="77" cy="18" r="8" fill="#fff"/><circle cx="23" cy="18" r="3.6" fill="${pupil}"/><circle cx="77" cy="18" r="3.6" fill="${pupil}"/></g>`;
    case 'many':
      return `<g style="${glow}" fill="#fff"><circle cx="30" cy="38" r="6"/><circle cx="50" cy="30" r="7"/><circle cx="70" cy="38" r="6"/></g><g fill="${pupil}"><circle cx="30" cy="38" r="2.8"/><circle cx="50" cy="30" r="3.2"/><circle cx="70" cy="38" r="2.8"/></g>`;
    case 'hollow':
      return `<g style="${glow}"><ellipse cx="38" cy="42" rx="8" ry="12" fill="#0a0812"/><ellipse cx="62" cy="42" rx="8" ry="12" fill="#0a0812"/><circle cx="38" cy="42" r="2.4" fill="${bitten ? '#ff2e2e' : '#cfd8ff'}"/><circle cx="62" cy="42" r="2.4" fill="${bitten ? '#ff2e2e' : '#cfd8ff'}"/></g>`;
    case 'visor':
      return `<g style="${glow}"><rect x="26" y="34" width="48" height="13" rx="6" fill="#14100c"/><circle cx="40" cy="40.5" r="3.4" fill="${bitten ? '#ff2e2e' : '#ffe27a'}"/><circle cx="60" cy="40.5" r="3.4" fill="${bitten ? '#ff2e2e' : '#ffe27a'}"/></g>`;
    default: // round
      return `<g style="${glow}"><circle cx="38" cy="42" r="10" fill="#fff"/><circle cx="62" cy="42" r="10" fill="#fff"/><circle cx="38" cy="43" r="4.6" fill="${pupil}"/><circle cx="62" cy="43" r="4.6" fill="${pupil}"/><circle cx="40" cy="40" r="1.6" fill="#fff"/><circle cx="64" cy="40" r="1.6" fill="#fff"/></g>`;
  }
}

function fangsForStyle(fangStyle, bitten) {
  const fangLength = fangStyle === 'long' ? 15 : fangStyle === 'blunt' ? 8 : 11;
  const mouthWidth = bitten ? 30 : 22; // bitten cards grin wider — they have tasted family
  const left = 50 - mouthWidth / 2;
  const right = 50 + mouthWidth / 2;
  return `<path d="M${left} 64 Q50 ${bitten ? 78 : 73} ${right} 64 Q50 69 ${left} 64Z" fill="#2a0d12"/>
    <polygon points="${left + 3},65 ${left + 8},65 ${left + 5.5},${65 + fangLength}" fill="#fff"/>
    <polygon points="${right - 8},65 ${right - 3},65 ${right - 5.5},${65 + fangLength}" fill="#fff"/>
    <polygon points="46,${bitten ? 73 : 70} 54,${bitten ? 73 : 70} 50,${bitten ? 66 : 64}" fill="#fff" opacity="0.9"/>`;
}

function biteScarsSvg(card) {
  if (!cardHasBeenBitten(card)) return '';
  // One pair of fang punctures per bite, marching across the creature's cheek.
  let scars = '';
  for (let i = 0; i < Math.min(card.bitesTaken, 4); i++) {
    const x = 16 + i * 9;
    scars += `<g stroke="#c40f2e" stroke-width="2.6" stroke-linecap="round"><path d="M${x} 52 l4 9"/><path d="M${x + 7} 52 l-4 9"/></g>`;
  }
  return scars;
}

/**
 * The full creature portrait for a card as an SVG string (viewBox 0 0 100 92).
 * Body colour = the family it currently fights as, so a bite visibly repaints it.
 */
export function livingCardPortraitSvg(card) {
  const family = effectiveFamilyOfCard(card);
  const bitten = cardHasBeenBitten(card);
  const horns =
    card.mutation.frameStyle === 'mythic' || card.mutation.frameStyle === 'rare'
      ? `<path d="M26 30 Q16 10 8 8 Q20 22 22 34Z" fill="${family.deepColour}"/><path d="M74 30 Q84 10 92 8 Q80 22 78 34Z" fill="${family.deepColour}"/>`
      : `<path d="M30 28 Q24 14 16 12 Q26 22 27 32Z" fill="${family.deepColour}"/><path d="M70 28 Q76 14 84 12 Q74 22 73 32Z" fill="${family.deepColour}"/>`;
  return `<svg viewBox="0 0 100 92" class="card-portrait" aria-hidden="true">
    ${horns}
    <ellipse cx="50" cy="54" rx="36" ry="34" fill="${family.colour}"/>
    <ellipse cx="50" cy="64" rx="24" ry="20" fill="#ffffff" opacity="0.22"/>
    <text x="50" y="24" text-anchor="middle" font-size="17" fill="${family.deepColour}" font-weight="900">${family.icon}</text>
    ${eyesForStyle(card.kind.eyeStyle, bitten)}
    ${fangsForStyle(card.kind.fangStyle, bitten)}
    ${biteScarsSvg(card)}
  </svg>`;
}

/** Rival portrait medallion: family-coloured disc, archetype glyph, fang grin. */
export function rivalPortraitSvg(rival) {
  const family = rival.family;
  return `<svg viewBox="0 0 100 100" class="rival-portrait" aria-hidden="true">
    <circle cx="50" cy="50" r="46" fill="${family.colour}"/>
    <circle cx="50" cy="50" r="46" fill="none" stroke="${family.deepColour}" stroke-width="5"/>
    <text x="50" y="60" text-anchor="middle" font-size="46" fill="${family.deepColour}" font-weight="900">${family.icon}</text>
    <polygon points="34,72 42,72 38,86" fill="#fff"/>
    <polygon points="58,72 66,72 62,86" fill="#fff"/>
  </svg>`;
}
