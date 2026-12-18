// table-render.js — draws every screen as DOM: title, the duel table, win/loss, levels, help.
//
// The table is built to be read at a glance (and in a screenshot): the rival's hand is
// face-up across the top, your hand across the bottom, every card shows a big cost badge,
// a big power number, its family icon + name and its effect; both HP bars and your energy
// are always visible. A bitten card wears a red "+2 BITTEN" ribbon, fang badges and a
// repainted face, and the bite moment draws a fanged arrow from biter to bitten.

import { effectiveFamilyOfCard, effectivePowerOfCard } from './card-catalog.js';
import { bittenRibbonText, cardHasBeenBitten } from './bite-mutation.js';
import { livingCardPortraitSvg, rivalPortraitSvg } from './card-art.js';
import { scoreForDuel, starsForVictory } from './duel-engine.js';

export const GAME_TITLE = 'Every Card You Play BITES the Next One Alive';
export const GAME_SUBTITLE = '720 Living Cards · 96 Rivals · 60 Duels';

function healthBarHtml(combatant, sideClass) {
  const fraction = Math.max(0, combatant.hitPoints / combatant.maxHitPoints);
  const shieldText = combatant.shield > 0 ? `<span class="shield-chip">🛡 ${combatant.shield}</span>` : '';
  return `<div class="health-block ${sideClass}">
    <div class="health-label"><strong>${combatant.name}</strong>
      <span class="health-numbers">${combatant.hitPoints} / ${combatant.maxHitPoints} HP</span>${shieldText}</div>
    <div class="health-track"><div class="health-fill" style="width:${Math.round(fraction * 100)}%"></div></div>
  </div>`;
}

function energyPipsHtml(combatant) {
  let pips = '';
  for (let i = 0; i < combatant.maxEnergy; i++) {
    pips += `<span class="energy-pip ${i < combatant.energy ? 'full' : 'spent'}">◆</span>`;
  }
  return `<div class="energy-block" title="Energy"><span class="energy-label">ENERGY ${combatant.energy}/${combatant.maxEnergy}</span><span class="energy-pips">${pips}</span></div>`;
}

/**
 * One living card as HTML. `options`: { side, index, playable, keyHint, justBitten, lunging }
 * Cost top-left, power bottom-right, family banner top, effect strip bottom — all readable
 * at screenshot size. Bitten cards get the ribbon + fang badges + feral frame.
 */
export function livingCardHtml(card, options = {}) {
  const family = effectiveFamilyOfCard(card);
  const power = effectivePowerOfCard(card);
  const bitten = cardHasBeenBitten(card);
  const classes = [
    'living-card',
    `frame-${card.mutation.frameStyle}`,
    bitten ? 'is-bitten' : '',
    options.playable ? 'is-playable' : '',
    options.dimmed ? 'is-dimmed' : '',
    options.justBitten ? 'just-bitten' : '',
    options.lunging ? 'is-lunging' : '',
  ].join(' ');
  const fangBadges = bitten ? `<div class="fang-badges" title="Bitten ${card.bitesTaken} time(s)">${'🦷'.repeat(Math.min(card.bitesTaken, 4))}</div>` : '';
  const ribbon = bitten ? `<div class="bitten-ribbon">${bittenRibbonText(card)}</div>` : '';
  const keyHint = options.keyHint ? `<div class="key-hint">${options.keyHint}</div>` : '';
  const action = options.side === 'player' ? `data-action="play-card" data-index="${options.index}"` : '';
  return `<article class="${classes}" ${action} style="--family:${family.colour};--family-deep:${family.deepColour}"
      title="${card.name} — cost ${card.cost}, power ${power}, ${family.effectLabel}${bitten ? `, bitten ×${card.bitesTaken}` : ''}">
    <div class="card-cost" title="Energy cost">${card.cost}</div>
    <div class="card-family">${family.icon} ${family.name.toUpperCase()}</div>
    ${fangBadges}
    <div class="card-art">${livingCardPortraitSvg(card)}</div>
    <div class="card-name">${card.name}</div>
    <div class="card-effect">${family.effectLabel} ${power}</div>
    <div class="card-power" title="Power">${power}</div>
    ${ribbon}${keyHint}
  </article>`;
}

function handRowHtml(state, side, ui) {
  const combatant = side === 'player' ? state.player : state.rival;
  const cards = combatant.hand
    .map((card, index) =>
      livingCardHtml(card, {
        side,
        index,
        playable: side === 'player' && state.activeSide === 'player' && state.phase === 'playing' && card.cost <= combatant.energy && !ui.animating,
        dimmed: side === 'player' && card.cost > combatant.energy,
        keyHint: side === 'player' ? String(index + 1) : '',
        justBitten: ui.justBitten && ui.justBitten.side === side && ui.justBitten.index === index,
        lunging: ui.lunging && ui.lunging.side === side && ui.lunging.index === index,
      }),
    )
    .join('');
  return `<section class="hand-row hand-${side}" aria-label="${side === 'player' ? 'Your hand' : 'Rival hand, face-up'}">${cards || '<p class="empty-hand">No cards left!</p>'}</section>`;
}

/** Fanged arrow from the biter's slot to the bitten card, drawn over the hand row. */
function biteArrowHtml(ui) {
  if (!ui.biteArrow) return '';
  const { side } = ui.biteArrow;
  return `<div class="bite-arrow bite-arrow-${side}" aria-hidden="true">
    <svg viewBox="0 0 300 70"><path d="M14 62 Q150 -30 268 40" fill="none" stroke="#ffffff" stroke-width="15" stroke-linecap="round"/>
    <path d="M14 62 Q150 -30 268 40" fill="none" stroke="#ff2e4d" stroke-width="9" stroke-linecap="round"/>
    <polygon points="256,20 298,50 250,60" fill="#ff2e4d" stroke="#ffffff" stroke-width="3"/>
    <text x="140" y="26" text-anchor="middle" font-size="32">🦷</text></svg>
    <span class="bite-arrow-label">BITES! +2</span>
  </div>`;
}

function duelLogHtml(state) {
  const lines = state.log.slice(-2);
  return `<div class="duel-log" role="status">${lines.map((line) => `<p>${line}</p>`).join('')}</div>`;
}

function endOfDuelOverlayHtml(state, ui) {
  if (state.phase === 'playing') return '';
  const won = state.phase === 'won';
  const stars = won ? starsForVictory(state) : 0;
  const starRow = won
    ? `<div class="victory-stars">${'★'.repeat(stars)}<span class="star-empty">${'★'.repeat(3 - stars)}</span></div>`
    : '';
  const headline = won ? 'VICTORY!' : 'DEFEAT';
  const subline = won
    ? `${state.duel.rival.name} bows to your bite-chain. Score ${scoreForDuel(state)} · HP left ${state.player.hitPoints}`
    : `“${state.duel.rival.taunt}” — ${state.duel.rival.name}. Score ${scoreForDuel(state)}`;
  const nextButton =
    won && state.duel.duelNumber < 60
      ? `<button class="big-button" data-action="next-duel">Next duel ▸</button>`
      : won
        ? `<button class="big-button" data-action="show-levels">All 60 duels beaten!</button>`
        : `<button class="big-button" data-action="retry-duel">Retry duel ↻</button>`;
  return `<div class="overlay end-overlay ${won ? 'is-victory' : 'is-defeat'}">
    <div class="overlay-panel">
      <h2 class="end-headline">${headline}</h2>
      ${starRow}
      <p class="end-subline">${subline}</p>
      <p class="end-stats">Cards played ${state.cardsPlayedByPlayer} · Bite bonus fed +${state.totalBiteBonusFed} · Rounds ${state.round}</p>
      <div class="overlay-buttons">${nextButton}
        <button class="ghost-button" data-action="show-levels">Duel ladder</button>
        <button class="ghost-button" data-action="show-title">Title</button>
      </div>
    </div>
  </div>`;
}

function helpOverlayHtml(ui) {
  if (!ui.helpOpen) return '';
  return `<div class="overlay"><div class="overlay-panel help-panel">
    <h2>How to play</h2>
    <p><strong>Your hand is alive.</strong> Every card you play <span class="bite-word">BITES</span> the next card in your hand:
    the bitten card steals the biter's family (suit, colour, effect), gains <strong>+2 power</strong> — stacking — and grows fangs.
    Chain bites down the hand to grow a monster, then unleash it.</p>
    <p>The rival's hand is <strong>face-up</strong>: watch their monster grow and stun, shield or race it.
    Playing your last card wraps around and bites your first.</p>
    <ul class="help-list">
      <li>Click a card or press <kbd>1</kbd>–<kbd>5</kbd> to play it · <kbd>Space</kbd> ends your turn</li>
      <li>◆ Energy refills each round and grows as rounds pass; the number in the blue gem is the cost</li>
      <li>Families: ▲ Ember strike · ≈ Tide drain · ✿ Thorn shield · ϟ Storm stun · ☠ Bone strike · ★ Star heal ·
          ❦ Moss heal · ⚙ Iron shield · ● Pearl drain · ✦ Ash burn · ⬢ Honey heal · ◐ Void stun</li>
      <li>720 living cards (12 families × 15 creatures × 4 mutations) · 96 named rivals · 60-duel ladder</li>
      <li><kbd>H</kbd> help · <kbd>M</kbd> mute · <kbd>Esc</kbd> close / pause</li>
    </ul>
    <div class="overlay-buttons"><button class="big-button" data-action="toggle-help">Back to the duel</button></div>
  </div></div>`;
}

function levelSelectOverlayHtml(ui) {
  if (!ui.levelsOpen) return '';
  const buttons = ui.ladder
    .map((duel) => {
      const unlocked = duel.duelNumber <= ui.unlockedDuel;
      const stars = ui.starsByDuel[duel.duelNumber] || 0;
      return `<button class="level-button ${unlocked ? '' : 'is-locked'} ${duel.rewardStars === 'boss' ? 'is-boss' : ''}"
        ${unlocked ? `data-action="start-duel" data-duel="${duel.duelNumber}"` : 'disabled'}
        title="${duel.title} — ${duel.rival.name} (${duel.rival.family.name}), ${duel.rivalHitPoints} HP">
        <span class="level-number">${duel.duelNumber}</span>
        <span class="level-stars">${stars ? '★'.repeat(stars) : unlocked ? duel.rival.family.icon : '🔒'}</span>
      </button>`;
    })
    .join('');
  return `<div class="overlay"><div class="overlay-panel levels-panel">
    <h2>The 60-duel ladder</h2>
    <p class="levels-sub">96 rivals rotate through the ladder — HP, deck power and AI smarts rise every duel. Bosses every 10.</p>
    <div class="level-grid">${buttons}</div>
    <div class="overlay-buttons"><button class="ghost-button" data-action="close-levels">Close</button></div>
  </div></div>`;
}

/** The full duel table: rival bar + face-up hand, middle strip, your hand, your bar. */
export function renderDuelTable(state, ui) {
  const banner = ui.banner ? `<div class="cover-banner">${ui.banner}</div>` : '';
  const biteBanner = ui.biteBanner ? `<div class="bite-banner">${ui.biteBanner}</div>` : '';
  const turnLabel =
    state.phase !== 'playing'
      ? state.phase === 'won'
        ? 'Duel won!'
        : 'Duel lost'
      : state.activeSide === 'player'
        ? 'Your turn — play a card, it bites the next one!'
        : `${state.duel.rival.givenName} is playing… watch their bites!`;
  return `<main class="stage duel-stage">
    ${banner}
    <header class="combatant-bar rival-bar">
      <div class="rival-identity">${rivalPortraitSvg(state.duel.rival)}
        <div><div class="rival-name">${state.duel.rival.name}</div>
        <div class="rival-meta">${state.duel.title} · ${state.duel.rival.family.icon} ${state.duel.rival.family.name} · ${state.duel.rival.temperament}</div></div>
      </div>
      ${healthBarHtml(state.rival, 'rival-health')}
      <div class="deck-count" title="Rival deck">🂠 ${state.rival.deck.length}</div>
    </header>
    <div class="hand-wrap">${handRowHtml(state, 'rival', ui)}${ui.biteArrow?.side === 'rival' ? biteArrowHtml(ui) : ''}</div>
    <section class="middle-strip">
      <div class="round-chip">ROUND ${state.round}</div>
      ${duelLogHtml(state)}
      <div class="turn-label">${turnLabel}</div>
      <button class="end-turn-button" data-action="end-turn" ${state.activeSide !== 'player' || state.phase !== 'playing' || ui.animating ? 'disabled' : ''}>END TURN ▸</button>
    </section>
    <div class="hand-wrap">${handRowHtml(state, 'player', ui)}${ui.biteArrow?.side === 'player' ? biteArrowHtml(ui) : ''}</div>
    <footer class="combatant-bar player-bar">
      ${healthBarHtml(state.player, 'player-health')}
      ${energyPipsHtml(state.player)}
      <div class="deck-count" title="Your deck">🂠 ${state.player.deck.length}</div>
      <nav class="table-buttons">
        <button class="ghost-button" data-action="toggle-help" title="Help (H)">? Help</button>
        <button class="ghost-button" data-action="show-levels" title="Duel ladder">Ladder</button>
        <button class="ghost-button" data-action="toggle-mute" title="Mute (M)">${ui.muted ? '🔇 Sound' : '🔊 Sound'}</button>
        <button class="ghost-button" data-action="show-title" title="Title screen">Title</button>
      </nav>
    </footer>
    ${biteBanner}
    ${endOfDuelOverlayHtml(state, ui)}
    ${helpOverlayHtml(ui)}
    ${levelSelectOverlayHtml(ui)}
  </main>`;
}

/** Title screen: name, hook, the 720/96/60 numbers, a fan of living cards, Play. */
export function renderTitleScreen(ui, fanCards) {
  const fan = fanCards
    .map((card, i) => `<div class="fan-card" style="--fan-angle:${(i - 2) * 11}deg;--fan-lift:${Math.abs(i - 2) * 14}px">${livingCardHtml(card, {})}</div>`)
    .join('');
  return `<main class="stage title-stage">
    <div class="title-kicker">🦷 A CARD GAME WHERE THE CARDS EAT EACH OTHER 🦷</div>
    <h1 class="game-title">Every Card You Play<br/><span class="title-bites">BITES</span> the Next One Alive!</h1>
    <p class="title-hook">Chain bites down your hand: each played card mutates the next — stealing its family, +2 power, fangs out.
    Grow a monster. Unleash it. The rival's hand is face-up, and theirs bites too.</p>
    <div class="title-numbers">
      <span class="number-chip"><strong>720</strong> living cards</span>
      <span class="number-chip"><strong>96</strong> named rivals</span>
      <span class="number-chip"><strong>60</strong> duels</span>
      <span class="number-chip"><strong>+2</strong> per bite, stacking</span>
    </div>
    <div class="title-fan">${fan}</div>
    <div class="title-buttons">
      <button class="big-button play-button" data-action="play">▶ PLAY — Duel ${ui.unlockedDuel}</button>
      <button class="ghost-button" data-action="show-levels">Duel ladder</button>
      <button class="ghost-button" data-action="toggle-help">How to play</button>
      <button class="ghost-button" data-action="toggle-mute">${ui.muted ? '🔇 Sound' : '🔊 Sound'}</button>
    </div>
    <p class="title-controls">Mouse or keys 1–5 to play a card · Space ends turn · H help · M mute</p>
    ${helpOverlayHtml(ui)}
    ${levelSelectOverlayHtml(ui)}
  </main>`;
}
