const PREVENT_DEFAULT_CODES = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Space',
]);

const KEY_TO_CODE = new Map([
  [' ', 'Space'],
  ['Spacebar', 'Space'],
  ['ArrowLeft', 'ArrowLeft'],
  ['ArrowRight', 'ArrowRight'],
  ['ArrowUp', 'ArrowUp'],
  ['ArrowDown', 'ArrowDown'],
  ['Enter', 'Enter'],
  ['a', 'KeyA'],
  ['A', 'KeyA'],
  ['d', 'KeyD'],
  ['D', 'KeyD'],
  ['w', 'KeyW'],
  ['W', 'KeyW'],
  ['s', 'KeyS'],
  ['S', 'KeyS'],
  ['r', 'KeyR'],
  ['R', 'KeyR'],
  ['v', 'KeyV'],
  ['V', 'KeyV'],
  ['c', 'KeyC'],
  ['C', 'KeyC'],
  ['x', 'KeyX'],
  ['X', 'KeyX'],
  ['m', 'KeyM'],
  ['M', 'KeyM'],
  ['f', 'KeyF'],
  ['F', 'KeyF'],
  ['j', 'KeyJ'],
  ['J', 'KeyJ'],
  ['e', 'KeyE'],
  ['E', 'KeyE'],
  ['t', 'KeyT'],
  ['T', 'KeyT'],
]);

function getCode(event) {
  if (event.code) {
    return event.code;
  }
  return KEY_TO_CODE.get(event.key) ?? '';
}

export function createInputController(handlers = {}) {
  const heldDuckKeys = new Set();
  const heldFireKeys = new Set();
  let duckActive = false;
  let fireActive = false;

  function releaseDuck() {
    heldDuckKeys.clear();
    if (duckActive) {
      duckActive = false;
      handlers.onDuckChange?.(false);
    }
  }

  function releaseFire() {
    heldFireKeys.clear();
    if (fireActive) {
      fireActive = false;
      handlers.onManualFireChange?.(false);
    }
  }

  function onKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    const code = getCode(event);
    if (!code) {
      return;
    }

    if (PREVENT_DEFAULT_CODES.has(code)) {
      event.preventDefault();
    }

    // Global utility keys available in every state
    if (!event.repeat && (code === 'KeyV' || code === 'KeyC')) {
      handlers.onCycleCamera?.();
      return;
    }
    if (!event.repeat && code === 'KeyX') {
      handlers.onResetCamera?.();
      return;
    }
    if (!event.repeat && code === 'KeyM') {
      handlers.onToggleMute?.();
      return;
    }
    if (!event.repeat && code === 'KeyF') {
      handlers.onToggleAutoFire?.();
      return;
    }
    if (!event.repeat && code === 'KeyE') {
      handlers.onTriggerBomb?.();
      return;
    }
    if (!event.repeat && code === 'KeyT') {
      handlers.onToggleRayTracing?.();
      return;
    }

    handlers.onUserGesture?.();

    if (handlers.isReady?.()) {
      if (
        !event.repeat &&
        (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || code === 'Enter')
      ) {
        if (code === 'Enter') {
          event.preventDefault();
        }
        handlers.onStart?.();
      }
      return;
    }

    if (handlers.isGameOver?.()) {
      if (!event.repeat && (code === 'Space' || code === 'Enter' || code === 'KeyR')) {
        if (code === 'Enter') {
          event.preventDefault();
        }
        handlers.onRestart?.();
      }
      return;
    }

    if (code === 'ArrowLeft' || code === 'KeyA') {
      if (!event.repeat) {
        handlers.onLeft?.();
      }
      return;
    }

    if (code === 'ArrowRight' || code === 'KeyD') {
      if (!event.repeat) {
        handlers.onRight?.();
      }
      return;
    }

    if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
      if (!event.repeat) {
        handlers.onJump?.();
      }
      return;
    }

    if (code === 'ArrowDown' || code === 'KeyS') {
      heldDuckKeys.add(code);
      if (!duckActive) {
        duckActive = true;
        handlers.onDuckChange?.(true);
      }
      return;
    }

    if (code === 'KeyJ' || code === 'ShiftLeft' || code === 'ShiftRight') {
      heldFireKeys.add(code);
      if (!fireActive) {
        fireActive = true;
        handlers.onManualFireChange?.(true);
      }
    }
  }

  function onKeyUp(event) {
    const code = getCode(event);
    if (code === 'ArrowDown' || code === 'KeyS') {
      heldDuckKeys.delete(code);
      if (heldDuckKeys.size === 0 && duckActive) {
        duckActive = false;
        handlers.onDuckChange?.(false);
      }
      return;
    }
    if (code === 'KeyJ' || code === 'ShiftLeft' || code === 'ShiftRight') {
      heldFireKeys.delete(code);
      if (heldFireKeys.size === 0 && fireActive) {
        fireActive = false;
        handlers.onManualFireChange?.(false);
      }
    }
  }

  function onBlur() {
    releaseDuck();
    releaseFire();
  }

  function onVisibilityChange() {
    if (document.hidden || document.visibilityState !== 'visible') {
      releaseDuck();
      releaseFire();
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibilityChange);

  function reset() {
    releaseDuck();
    releaseFire();
  }

  function dispose() {
    reset();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  }

  return {
    reset,
    dispose,
  };
}
