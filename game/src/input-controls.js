// input-controls.js — mouse + keyboard, routed through one action dispatcher.
//
// Clicks land on elements with data-action attributes (cards, buttons, level tiles);
// keys 1-5 play hand slots, Space/Enter ends the turn, H help, M mute, Esc closes
// overlays. main.js supplies the handler; this module only translates events to actions.

export function installInputControls(rootElement, dispatchAction) {
  rootElement.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target || target.disabled) return;
    dispatchAction(target.dataset.action, target.dataset);
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '5') {
      dispatchAction('play-card', { index: String(Number(key) - 1) });
    } else if (key === ' ' || key === 'enter') {
      event.preventDefault();
      dispatchAction('end-turn', {});
    } else if (key === 'h') {
      dispatchAction('toggle-help', {});
    } else if (key === 'm') {
      dispatchAction('toggle-mute', {});
    } else if (key === 'escape') {
      dispatchAction('close-overlays', {});
    }
  });
}

/** Scale the fixed 1280x720 stage to fit any desktop window without distortion. */
export function fitStageToWindow(stageElement) {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stageElement.style.transform = `translate(-50%, -50%) scale(${scale})`;
}
