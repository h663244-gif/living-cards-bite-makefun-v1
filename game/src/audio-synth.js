// audio-synth.js — all sound is synthesised live with WebAudio; zero audio files.
//
// The bite gets its own sound (a wet chomp: two quick noise snaps over a falling blip),
// because the bite is the game. Everything is guarded so headless/screenshot runs and
// browsers without audio simply stay silent.

let audioContext = null;
let muted = false;

export function setSoundMuted(nextMuted) {
  muted = nextMuted;
  return muted;
}

export function isSoundMuted() {
  return muted;
}

function ensureAudioContext() {
  if (muted) return null;
  try {
    if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume();
    return audioContext;
  } catch {
    return null;
  }
}

function playTone(frequencyStart, frequencyEnd, durationSeconds, type, volume, delaySeconds = 0) {
  const context = ensureAudioContext();
  if (!context) return;
  const startAt = context.currentTime + delaySeconds;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequencyStart, startAt);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, frequencyEnd), startAt + durationSeconds);
  gain.gain.setValueAtTime(volume, startAt);
  gain.gain.exponentialRampToValueAtTime(0.001, startAt + durationSeconds);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + durationSeconds + 0.02);
}

function playNoiseSnap(durationSeconds, volume, delaySeconds = 0) {
  const context = ensureAudioContext();
  if (!context) return;
  const startAt = context.currentTime + delaySeconds;
  const buffer = context.createBuffer(1, context.sampleRate * durationSeconds, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume, startAt);
  gain.gain.exponentialRampToValueAtTime(0.001, startAt + durationSeconds);
  source.connect(filter).connect(gain).connect(context.destination);
  source.start(startAt);
}

/** Card leaves the hand: a soft paper flick. */
export function playCardFlickSound() {
  playNoiseSnap(0.08, 0.12);
  playTone(520, 760, 0.09, 'triangle', 0.08);
}

/** THE BITE: chomp-chomp. Bigger monsters chomp deeper. */
export function playBiteChompSound(bitesTotal = 1) {
  const depth = Math.max(0.55, 1 - bitesTotal * 0.09);
  playNoiseSnap(0.07, 0.3);
  playTone(340 * depth, 90 * depth, 0.13, 'square', 0.16);
  playNoiseSnap(0.07, 0.26, 0.11);
  playTone(280 * depth, 70 * depth, 0.16, 'square', 0.15, 0.11);
}

/** Damage landing on a combatant. */
export function playHitThudSound() {
  playTone(150, 55, 0.18, 'sine', 0.3);
  playNoiseSnap(0.1, 0.14);
}

/** Shield up / heal sparkle. */
export function playShieldChimeSound() {
  playTone(660, 990, 0.16, 'sine', 0.14);
  playTone(990, 1320, 0.18, 'sine', 0.1, 0.09);
}

export function playVictoryFanfareSound() {
  [523, 659, 784, 1046].forEach((note, i) => playTone(note, note, 0.24, 'triangle', 0.16, i * 0.13));
}

export function playDefeatDroneSound() {
  [392, 330, 262, 196].forEach((note, i) => playTone(note, note * 0.94, 0.32, 'sawtooth', 0.07, i * 0.17));
}
