import { CONFIG } from './config.js';

function formatScore(value) {
  const safeValue = Number.isFinite(value) ? value : 0;
  return String(Math.max(0, Math.floor(safeValue))).padStart(5, '0');
}

function formatSpeed(speed) {
  const safeSpeed = Number.isFinite(speed) ? speed : CONFIG.BASE_SPEED;
  return `${(Math.max(0, safeSpeed) / CONFIG.BASE_SPEED).toFixed(1)}x`;
}

export function createHud({
  onStart,
  onRestart,
  onCycleCamera,
  onResetCamera,
  onToggleMute,
  onToggleAutoFire,
  onLeft,
  onRight,
  onJump,
  onDuckChange,
  onManualFireChange,
  onUserGesture,
  onToggleTouchControls,
} = {}) {
  const scorePillEl = document.getElementById('score-pill');
  const scoreEl = document.getElementById('score-value');
  const highScoreEl = document.getElementById('high-score-value');
  const speedEl = document.getElementById('speed-value');
  const gemsEl = document.getElementById('gems-value');
  const weaponPillEl = document.getElementById('weapon-pill');
  const weaponLabelEl = document.getElementById('weapon-label');
  const autofireBtnEl = document.getElementById('autofire-btn');
  const autofireLabelEl = document.getElementById('autofire-label');
  const touchToggleBtnEl = document.getElementById('touch-toggle-btn');
  const touchControlsEl = document.getElementById('touch-controls');
  const btnLeftEl = document.getElementById('btn-left');
  const btnRightEl = document.getElementById('btn-right');
  const btnJumpEl = document.getElementById('btn-jump');
  const btnDuckEl = document.getElementById('btn-duck');
  const btnFireEl = document.getElementById('btn-fire');
  const bossBarEl = document.getElementById('boss-bar');
  const bossNameEl = document.getElementById('boss-name');
  const bossHpTextEl = document.getElementById('boss-hp-text');
  const bossHpFillEl = document.getElementById('boss-hp-fill');
  const comboPillEl = document.getElementById('combo-pill');
  const comboEl = document.getElementById('combo-value');
  const biomeLabelEl = document.getElementById('biome-label');
  const cameraBtnEl = document.getElementById('camera-btn');
  const cameraLabelEl = document.getElementById('camera-label');
  const cameraResetBtnEl = document.getElementById('camera-reset-btn');
  const muteBtnEl = document.getElementById('mute-btn');
  const muteIconEl = document.getElementById('mute-icon');
  const powerupBarEl = document.getElementById('powerup-bar');
  const calloutEl = document.getElementById('callout-banner');
  const controlsHintEl = document.getElementById('controls-hint');
  const startOverlayEl = document.getElementById('start-overlay');
  const startBtnEl = document.getElementById('start-btn');
  const gameOverOverlayEl = document.getElementById('game-over-overlay');
  const finalScoreEl = document.getElementById('final-score-value');
  const finalGemsEl = document.getElementById('final-gems-value');
  const finalComboEl = document.getElementById('final-combo-value');
  const restartBtnEl = document.getElementById('restart-btn');

  let lastScoreText = null;
  let lastHighScoreText = null;
  let lastSpeedText = null;
  let lastGemsText = null;
  let lastComboValue = null;
  let lastBiomeText = null;
  let lastCameraText = null;
  let lastWeaponKey = '';
  let lastPowerUpKey = '';
  let calloutTimerId = 0;
  let milestoneTimerId = 0;

  function update(score, highScore, speed, extra = null) {
    const scoreText = formatScore(score);
    const highScoreText = formatScore(highScore);
    const speedText = formatSpeed(speed);

    if (scoreEl && scoreText !== lastScoreText) {
      scoreEl.textContent = scoreText;
      lastScoreText = scoreText;
    }
    if (highScoreEl && highScoreText !== lastHighScoreText) {
      highScoreEl.textContent = highScoreText;
      lastHighScoreText = highScoreText;
    }
    if (speedEl && speedText !== lastSpeedText) {
      speedEl.textContent = speedText;
      lastSpeedText = speedText;
    }

    if (extra) {
      if (gemsEl && extra.gems !== undefined) {
        const gText = String(Math.max(0, Math.floor(extra.gems)));
        if (gText !== lastGemsText) {
          gemsEl.textContent = gText;
          lastGemsText = gText;
        }
      }

      if (comboPillEl && comboEl && extra.combo !== undefined) {
        const c = Math.max(1, Math.floor(extra.combo));
        if (c !== lastComboValue) {
          comboPillEl.hidden = c <= 1;
          comboEl.textContent = `x${c}`;
          lastComboValue = c;
        }
      }

      if (biomeLabelEl && extra.biomeLabel && extra.biomeLabel !== lastBiomeText) {
        biomeLabelEl.textContent = extra.biomeLabel;
        lastBiomeText = extra.biomeLabel;
      }

      if (powerupBarEl && extra.powerUps) {
        const {
          appleRemaining = 0,
          shieldActive = false,
          magnetRemaining = 0,
          megaRemaining = 0,
        } = extra.powerUps;
        const appleSec = appleRemaining > 0 ? Math.ceil(appleRemaining) : 0;
        const magSec = magnetRemaining > 0 ? Math.ceil(magnetRemaining) : 0;
        const megaSec = megaRemaining > 0 ? Math.ceil(megaRemaining) : 0;
        const key = `${megaSec}|${appleSec}|${shieldActive ? 1 : 0}|${magSec}`;
        if (key !== lastPowerUpKey) {
          lastPowerUpKey = key;
          const chips = [];
          if (megaSec > 0) {
            chips.push(`<div class="powerup-chip mega">🍄 巨無霸 ${megaSec}s</div>`);
          }
          if (appleSec > 0) {
            chips.push(`<div class="powerup-chip apple">🍎 金蘋果衝刺 ${appleSec}s</div>`);
          }
          if (shieldActive) {
            chips.push('<div class="powerup-chip shield">🛡️ 鑽石護盾</div>');
          }
          if (magSec > 0) {
            chips.push(`<div class="powerup-chip magnet">🧲 寶石磁鐵 ${magSec}s</div>`);
          }
          powerupBarEl.innerHTML = chips.join('');
        }
      }
    }
  }

  function setCameraLabel(label) {
    if (cameraLabelEl && label && label !== lastCameraText) {
      cameraLabelEl.textContent = label;
      lastCameraText = label;
    }
  }

  function updateWeapon({ type = 'vulcan', level = 1, autoFire = true } = {}) {
    const key = `${type}|${level}|${autoFire ? 1 : 0}`;
    if (key === lastWeaponKey) {
      return;
    }
    lastWeaponKey = key;
    if (weaponPillEl) {
      weaponPillEl.classList.toggle('is-vulcan', type !== 'laser');
      weaponPillEl.classList.toggle('is-laser', type === 'laser');
    }
    if (weaponLabelEl) {
      weaponLabelEl.textContent =
        type === 'laser' ? `🔵 藍雷射 Lv.${level}` : `🔴 紅砲 Lv.${level}`;
    }
    if (autofireBtnEl) {
      autofireBtnEl.classList.toggle('is-on', Boolean(autoFire));
      autofireBtnEl.setAttribute('aria-pressed', String(Boolean(autoFire)));
    }
    if (autofireLabelEl) {
      autofireLabelEl.textContent = autoFire ? '自動' : '手動';
    }
  }

  function updateBoss({ active = false, name = '', hp = 0, maxHp = 1 } = {}) {
    if (!bossBarEl) {
      return;
    }
    bossBarEl.hidden = !active;
    if (!active) {
      return;
    }
    if (bossNameEl) {
      bossNameEl.textContent = name;
    }
    const safeMax = Math.max(1, maxHp);
    const safeHp = Math.max(0, Math.ceil(hp));
    if (bossHpTextEl) {
      bossHpTextEl.textContent = `${safeHp} / ${Math.ceil(safeMax)}`;
    }
    if (bossHpFillEl) {
      const pct = Math.max(0, Math.min(100, (hp / safeMax) * 100));
      bossHpFillEl.style.width = `${pct}%`;
    }
  }

  function setMuted(muted) {
    if (muteIconEl) {
      muteIconEl.textContent = muted ? '🔇' : '🔊';
    }
    if (muteBtnEl) {
      muteBtnEl.setAttribute('aria-pressed', String(Boolean(muted)));
    }
  }

  function showCallout(text, tone = 'combo', durationMs = 1200) {
    if (!calloutEl) {
      return;
    }
    if (calloutTimerId) {
      window.clearTimeout(calloutTimerId);
      calloutTimerId = 0;
    }
    calloutEl.className = `tone-${tone}`;
    calloutEl.textContent = text;
    calloutEl.hidden = false;
    // Restart animation cleanly
    void calloutEl.offsetWidth;
    calloutTimerId = window.setTimeout(() => {
      calloutEl.hidden = true;
      calloutTimerId = 0;
    }, durationMs);
  }

  function pulseMilestone() {
    if (!scorePillEl) {
      return;
    }
    if (milestoneTimerId) {
      window.clearTimeout(milestoneTimerId);
    }
    scorePillEl.classList.add('milestone-pulse');
    milestoneTimerId = window.setTimeout(() => {
      scorePillEl.classList.remove('milestone-pulse');
      milestoneTimerId = 0;
    }, 360);
  }

  function showStart() {
    if (startOverlayEl) {
      startOverlayEl.hidden = false;
    }
  }

  function hideStart() {
    if (startOverlayEl) {
      startOverlayEl.hidden = true;
    }
  }

  function showGameOver(finalScore, highScore, stats = {}) {
    const finalText = formatScore(finalScore);
    const bestText = formatScore(highScore);

    if (finalScoreEl) {
      finalScoreEl.textContent = finalText;
    }
    if (highScoreEl && bestText !== lastHighScoreText) {
      highScoreEl.textContent = bestText;
      lastHighScoreText = bestText;
    }
    if (finalGemsEl) {
      finalGemsEl.textContent = String(Math.max(0, Math.floor(stats.gems ?? 0)));
    }
    if (finalComboEl) {
      finalComboEl.textContent = `x${Math.max(1, Math.floor(stats.maxCombo ?? 1))}`;
    }
    if (gameOverOverlayEl) {
      gameOverOverlayEl.hidden = false;
    }
  }

  function hideGameOver() {
    if (gameOverOverlayEl) {
      gameOverOverlayEl.hidden = true;
    }
  }

  function setHintVisible(visible) {
    if (controlsHintEl) {
      controlsHintEl.classList.toggle('is-hidden', !visible);
    }
  }

  function handleStartClick() {
    startBtnEl?.blur();
    onStart?.();
  }

  function handleRestartClick() {
    restartBtnEl?.blur();
    onRestart?.();
  }

  function handleCameraClick() {
    cameraBtnEl?.blur();
    onCycleCamera?.();
  }

  function handleCameraResetClick() {
    cameraResetBtnEl?.blur();
    onResetCamera?.();
  }

  function handleMuteClick() {
    muteBtnEl?.blur();
    onToggleMute?.();
  }

  function handleAutoFireClick() {
    autofireBtnEl?.blur();
    onToggleAutoFire?.();
  }

  function setTouchControlsVisible(visible) {
    const show = Boolean(visible);
    if (touchControlsEl) {
      touchControlsEl.hidden = !show;
    }
    document.body.classList.toggle('touch-ui-active', show);
    if (touchToggleBtnEl) {
      touchToggleBtnEl.classList.toggle('is-on', show);
      touchToggleBtnEl.setAttribute('aria-pressed', String(show));
    }
  }

  let touchVisible = Boolean(
    window.matchMedia?.('(pointer: coarse)')?.matches ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
  );
  setTouchControlsVisible(touchVisible);

  function handleTouchToggleClick() {
    touchToggleBtnEl?.blur();
    touchVisible = !touchVisible;
    setTouchControlsVisible(touchVisible);
    onToggleTouchControls?.(touchVisible);
  }

  // Multi-touch bindings for on-screen buttons
  const touchCleanup = [];
  function bindTouchButton(el, { onDown, onUp } = {}) {
    if (!el) return;
    const activeIds = new Set();
    const down = (e) => {
      e.preventDefault();
      e.stopPropagation();
      activeIds.add(e.pointerId);
      el.classList.add('is-pressed');
      onUserGesture?.();
      onDown?.();
    };
    const up = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!activeIds.has(e.pointerId)) return;
      activeIds.delete(e.pointerId);
      if (activeIds.size === 0) {
        el.classList.remove('is-pressed');
        onUp?.();
      }
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    touchCleanup.push(() => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('pointerleave', up);
    });
  }

  bindTouchButton(btnLeftEl, { onDown: () => onLeft?.() });
  bindTouchButton(btnRightEl, { onDown: () => onRight?.() });
  bindTouchButton(btnJumpEl, { onDown: () => onJump?.() });
  bindTouchButton(btnDuckEl, {
    onDown: () => onDuckChange?.(true),
    onUp: () => onDuckChange?.(false),
  });
  bindTouchButton(btnFireEl, {
    onDown: () => onManualFireChange?.(true),
    onUp: () => onManualFireChange?.(false),
  });

  startBtnEl?.addEventListener('click', handleStartClick);
  restartBtnEl?.addEventListener('click', handleRestartClick);
  cameraBtnEl?.addEventListener('click', handleCameraClick);
  cameraResetBtnEl?.addEventListener('click', handleCameraResetClick);
  muteBtnEl?.addEventListener('click', handleMuteClick);
  autofireBtnEl?.addEventListener('click', handleAutoFireClick);
  touchToggleBtnEl?.addEventListener('click', handleTouchToggleClick);

  function dispose() {
    if (calloutTimerId) window.clearTimeout(calloutTimerId);
    if (milestoneTimerId) window.clearTimeout(milestoneTimerId);
    startBtnEl?.removeEventListener('click', handleStartClick);
    restartBtnEl?.removeEventListener('click', handleRestartClick);
    cameraBtnEl?.removeEventListener('click', handleCameraClick);
    cameraResetBtnEl?.removeEventListener('click', handleCameraResetClick);
    muteBtnEl?.removeEventListener('click', handleMuteClick);
    autofireBtnEl?.removeEventListener('click', handleAutoFireClick);
    touchToggleBtnEl?.removeEventListener('click', handleTouchToggleClick);
    for (const cleanup of touchCleanup) cleanup();
  }

  return {
    update,
    setCameraLabel,
    updateWeapon,
    updateBoss,
    setTouchControlsVisible,
    setMuted,
    showCallout,
    pulseMilestone,
    showStart,
    hideStart,
    showGameOver,
    hideGameOver,
    setHintVisible,
    dispose,
  };
}
