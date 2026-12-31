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
  onStartDaily,
  onRestart,
  onRevive,
  onSwitchNormal,
  onCycleCamera,
  onResetCamera,
  onToggleMute,
  onToggleAutoFire,
  onToggleRayTracing,
  onTriggerBomb,
  onOpenHangar,
  onCloseHangar,
  onSelectSkin,
  onBuyUpgrade,
  onLeft,
  onRight,
  onSetLane,
  onJump,
  onDuckChange,
  onManualFireChange,
  onUserGesture,
  onTouchModeChange,
} = {}) {
  const scorePillEl = document.getElementById('score-pill');
  const scoreEl = document.getElementById('score-value');
  const highScoreEl = document.getElementById('high-score-value');
  const speedEl = document.getElementById('speed-value');
  const gemsEl = document.getElementById('gems-value');
  const feverBarEl = document.getElementById('fever-bar');
  const feverFillEl = document.getElementById('fever-fill');
  const bombBtnEl = document.getElementById('bomb-btn');
  const bombCountEl = document.getElementById('bomb-count');
  const btnBombEl = document.getElementById('btn-bomb');
  const openHangarBtnEl = document.getElementById('open-hangar-btn');
  const gameoverHangarBtnEl = document.getElementById('gameover-hangar-btn');
  const hangarOverlayEl = document.getElementById('hangar-overlay');
  const closeHangarBtnEl = document.getElementById('close-hangar-btn');
  const walletGemsEl = document.getElementById('wallet-gems');
  const hangarMissionsEl = document.getElementById('hangar-missions');
  const hangarSkinsEl = document.getElementById('hangar-skins');
  const hangarUpgradesEl = document.getElementById('hangar-upgrades');
  const weaponPillEl = document.getElementById('weapon-pill');
  const weaponLabelEl = document.getElementById('weapon-label');
  const autofireBtnEl = document.getElementById('autofire-btn');
  const autofireLabelEl = document.getElementById('autofire-label');
  const rtBtnEl = document.getElementById('rt-btn');
  const rtLabelEl = document.getElementById('rt-label');
  const touchToggleBtnEl = document.getElementById('touch-toggle-btn');
  const touchModeLabelEl = document.getElementById('touch-mode-label');
  const touchControlsEl = document.getElementById('touch-controls');
  const thumbPadEl = document.getElementById('thumb-pad');
  const thumbKnobEl = document.getElementById('thumb-knob');
  const laneSliderEl = document.getElementById('lane-slider');
  const laneSliderPuckEl = document.getElementById('lane-slider-puck');
  const btnJumpSplitEl = document.getElementById('btn-jump-split');
  const btnDuckSplitEl = document.getElementById('btn-duck-split');
  const touchBombBadgeEl = document.getElementById('touch-bomb-badge');
  const btnFireEl = document.getElementById('btn-fire');
  const bossBarEl = document.getElementById('boss-bar');
  const bossNameEl = document.getElementById('boss-name');
  const bossHpTextEl = document.getElementById('boss-hp-text');
  const bossHpFillEl = document.getElementById('boss-hp-fill');
  const comboPillEl = document.getElementById('combo-pill');
  const comboEl = document.getElementById('combo-value');
  const biomeLabelEl = document.getElementById('biome-label');
  const modeBadgeEl = document.getElementById('mode-badge');
  const modeBadgeLabelEl = document.getElementById('mode-badge-label');
  const cameraBtnEl = document.getElementById('camera-btn');
  const cameraLabelEl = document.getElementById('camera-label');
  const cameraResetBtnEl = document.getElementById('camera-reset-btn');
  const muteBtnEl = document.getElementById('mute-btn');
  const muteIconEl = document.getElementById('mute-icon');
  const powerupBarEl = document.getElementById('powerup-bar');
  const calloutEl = document.getElementById('callout-banner');
  const controlsHintEl = document.getElementById('controls-hint');
  const fpsCounterEl = document.getElementById('fps-counter');
  const startOverlayEl = document.getElementById('start-overlay');
  const startBtnEl = document.getElementById('start-btn');
  const dailyBtnEl = document.getElementById('daily-btn');
  const gameOverOverlayEl = document.getElementById('game-over-overlay');
  const gameoverCauseEl = document.getElementById('gameover-cause');
  const gameoverGapEl = document.getElementById('gameover-gap');
  const gameoverMissionsEl = document.getElementById('gameover-missions');
  const reviveBtnEl = document.getElementById('revive-btn');
  const switchModeBtnEl = document.getElementById('switch-mode-btn');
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
  let lastFpsText = null;
  let lastFpsClass = '';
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
          comboPillEl.classList.toggle('combo-tier-2', c >= 4 && c < 8);
          comboPillEl.classList.toggle('combo-tier-3', c >= 8);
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
          boostRemaining = 0,
          homingRemaining = 0,
          homingPermanent = false,
        } = extra.powerUps;
        const appleSec = appleRemaining > 0 ? Math.ceil(appleRemaining) : 0;
        const magSec = magnetRemaining > 0 ? Math.ceil(magnetRemaining) : 0;
        const megaSec = megaRemaining > 0 ? Math.ceil(megaRemaining) : 0;
        const boostSec = boostRemaining > 0 ? Math.ceil(boostRemaining) : 0;
        const homSec = homingRemaining > 0 ? Math.ceil(homingRemaining) : 0;
        const key = `${megaSec}|${appleSec}|${shieldActive ? 1 : 0}|${magSec}|${boostSec}|${homSec}|${homingPermanent ? 1 : 0}`;
        if (key !== lastPowerUpKey) {
          lastPowerUpKey = key;
          const chips = [];
          if (megaSec > 0) {
            chips.push(`<div class="powerup-chip mega">🍄 巨無霸 ${megaSec}s</div>`);
          }
          if (appleSec > 0) {
            chips.push(`<div class="powerup-chip apple">🍎 金蘋果衝刺 ${appleSec}s</div>`);
          }
          if (boostSec > 0) {
            chips.push(`<div class="powerup-chip boost">⚡ 加速衝刺 ${boostSec}s</div>`);
          }
          if (shieldActive) {
            chips.push('<div class="powerup-chip shield">🛡️ 鑽石護盾</div>');
          }
          if (magSec > 0) {
            chips.push(`<div class="powerup-chip magnet">🧲 寶石磁鐵 ${magSec}s</div>`);
          }
          if (homingPermanent) {
            chips.push('<div class="powerup-chip homing">🚀 追蹤飛彈常駐</div>');
          } else if (homSec > 0) {
            chips.push(`<div class="powerup-chip homing">🚀 追蹤飛彈 ${homSec}s</div>`);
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
    if (btnFireEl) {
      btnFireEl.classList.toggle('is-auto-dim', Boolean(autoFire));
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

  function setRayTracing(enabled) {
    const on = Boolean(enabled);
    if (rtBtnEl) {
      rtBtnEl.classList.toggle('is-on', on);
      rtBtnEl.setAttribute('aria-pressed', String(on));
    }
    if (rtLabelEl) {
      rtLabelEl.textContent = on ? '光追 ON' : '光追';
    }
  }

  function updateFps(fps, rtEnabled = false) {
    if (!fpsCounterEl) return;
    const val = Number.isFinite(fps) ? Math.max(0, Math.round(fps)) : 0;
    const text = rtEnabled ? `${val} FPS • RT` : `${val} FPS`;
    const cls = val >= 50 ? 'fps-good' : val >= 30 ? 'fps-mid' : 'fps-low';
    if (text !== lastFpsText) {
      fpsCounterEl.textContent = text;
      lastFpsText = text;
    }
    if (cls !== lastFpsClass) {
      fpsCounterEl.className = cls;
      lastFpsClass = cls;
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

  function setRunMode(mode = 'normal', dateKey = '') {
    if (!modeBadgeEl) return;
    const isDaily = mode === 'daily';
    modeBadgeEl.hidden = !isDaily;
    if (isDaily && modeBadgeLabelEl) {
      modeBadgeLabelEl.textContent = dateKey ? `📅 每日挑戰 ${dateKey}` : '📅 每日挑戰';
    }
  }

  function showStart({ dailyDate = '', dailyBest = 0 } = {}) {
    if (dailyBtnEl) {
      const labelDate = dailyDate ? `${dailyDate} ` : '';
      dailyBtnEl.textContent = `📅 每日挑戰 ${labelDate}(今日最佳 ${formatScore(dailyBest)})`;
    }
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

    if (gameoverCauseEl) {
      if (stats.deathCause) {
        gameoverCauseEl.textContent = `💀 ${stats.deathCause}`;
        gameoverCauseEl.hidden = false;
      } else {
        gameoverCauseEl.hidden = true;
      }
    }

    if (gameoverGapEl) {
      const isDaily = stats.runMode === 'daily';
      const label = isDaily ? '今日最佳' : '最高分';
      if (stats.isNewBest) {
        gameoverGapEl.textContent = `🏆 突破${label}紀錄！`;
        gameoverGapEl.classList.add('is-new-best');
      } else {
        const gap = Math.max(0, Math.ceil(stats.gapToBest ?? 0));
        gameoverGapEl.textContent = `距離${label}還差 ${gap} 分`;
        gameoverGapEl.classList.remove('is-new-best');
      }
      gameoverGapEl.hidden = false;
    }

    if (gameoverMissionsEl) {
      if (Array.isArray(stats.missions) && stats.missions.length > 0) {
        gameoverMissionsEl.innerHTML = stats.missions
          .map(
            (m) => `<div class="gameover-mission-row ${m.completed ? 'is-done' : ''}">
              <span>${m.completed ? '✅' : '🎯'} ${m.title}</span>
              <span>${m.progress}/${m.target}</span>
            </div>`
          )
          .join('');
        gameoverMissionsEl.hidden = false;
      } else {
        gameoverMissionsEl.hidden = true;
      }
    }

    if (reviveBtnEl) {
      const info = stats.reviveInfo;
      if (info && info.revivesLeft > 0) {
        reviveBtnEl.hidden = false;
        reviveBtnEl.disabled = !info.canRevive;
        reviveBtnEl.textContent = info.canRevive
          ? `💎 ${info.reviveCost} 花寶石復活（剩 ${info.revivesLeft} 次）`
          : `💎 需 ${info.reviveCost} 復活（持有 ${info.totalGems}）`;
      } else {
        reviveBtnEl.hidden = true;
      }
    }

    if (switchModeBtnEl) {
      switchModeBtnEl.hidden = stats.runMode !== 'daily';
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

  function handleDailyClick() {
    dailyBtnEl?.blur();
    onStartDaily?.();
  }

  function handleReviveClick() {
    reviveBtnEl?.blur();
    onRevive?.();
  }

  function handleSwitchModeClick() {
    switchModeBtnEl?.blur();
    onSwitchNormal?.();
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

  function handleRtClick() {
    rtBtnEl?.blur();
    onToggleRayTracing?.();
  }

  function updateFever(ratio = 0, active = false) {
    if (feverFillEl) {
      const pct = Math.max(0, Math.min(100, ratio * 100));
      feverFillEl.style.width = `${pct}%`;
    }
    if (feverBarEl) {
      feverBarEl.classList.toggle('is-fever', Boolean(active));
    }
  }

  function updateBombs(count = 0) {
    const n = Math.max(0, Math.floor(count));
    if (bombCountEl) {
      bombCountEl.textContent = String(n);
    }
    if (touchBombBadgeEl) {
      touchBombBadgeEl.textContent = String(n);
    }
    if (bombBtnEl) {
      bombBtnEl.disabled = n <= 0;
      bombBtnEl.style.opacity = n <= 0 ? '0.5' : '1';
    }
    if (btnBombEl) {
      btnBombEl.style.opacity = n <= 0 ? '0.45' : '1';
    }
  }

  function renderHangar(state) {
    if (!state) return;
    if (walletGemsEl) {
      walletGemsEl.textContent = String(state.totalGems ?? 0);
    }
    if (hangarMissionsEl && Array.isArray(state.missions)) {
      hangarMissionsEl.innerHTML = state.missions
        .map(
          (m) => `
          <div class="mission-row ${m.completed ? 'is-done' : ''}">
            <span>${m.completed ? '✅' : '🎯'} ${m.title} (${m.progress}/${m.target})</span>
            <span>+💎 ${m.reward}</span>
          </div>`
        )
        .join('');
    }
    if (hangarSkinsEl) {
      hangarSkinsEl.innerHTML = CONFIG.SKINS.map((s) => {
        const unlocked = state.unlockedSkins.includes(s.id);
        const equipped = state.selectedSkin === s.id;
        const canBuy = state.totalGems >= s.cost;
        const btnText = equipped ? '已裝備' : unlocked ? '裝備' : `💎 ${s.cost} 解鎖`;
        const btnClass = equipped ? 'is-done' : unlocked ? 'is-equip' : '';
        return `
          <div class="shop-card ${equipped ? 'is-equipped' : ''}">
            <div class="shop-card-title">${s.emoji} ${s.name}</div>
            <div class="shop-card-desc">${s.desc}</div>
            <button type="button" class="shop-btn ${btnClass}" data-skin-id="${s.id}" ${
          equipped || (!unlocked && !canBuy) ? 'disabled' : ''
        }>${btnText}</button>
          </div>`;
      }).join('');
    }
    if (hangarUpgradesEl) {
      hangarUpgradesEl.innerHTML = CONFIG.UPGRADES.map((u) => {
        const maxLv = u.maxLevel || 1;
        const lv = Math.max(0, Math.min(maxLv, Number(state.upgrades?.[u.id]) || 0));
        const maxed = lv >= maxLv;
        const nextCost = maxed ? null : (u.costs?.[lv] ?? u.cost ?? 0);
        const canBuy = !maxed && state.totalGems >= nextCost;
        const btnText = maxed ? '已滿級 MAX' : `💎 ${nextCost} ${lv > 0 ? '升級' : '購買'}`;
        const pips = maxLv > 1
          ? `<div class="upgrade-level-row">
              <span class="upgrade-lv-badge">Lv.${lv}/${maxLv}</span>
              <span class="upgrade-pips">${Array.from({ length: maxLv }, (_, idx) => `<span class="upgrade-pip ${idx < lv ? 'is-filled' : ''}"></span>`).join('')}</span>
            </div>`
          : '';
        return `
          <div class="shop-card ${maxed ? 'is-equipped' : ''}">
            <div class="shop-card-title">${u.emoji} ${u.name}</div>
            ${pips}
            <div class="shop-card-desc">${u.desc}</div>
            <button type="button" class="shop-btn ${maxed ? 'is-done' : ''}" data-upgrade-id="${u.id}" ${
          maxed || !canBuy ? 'disabled' : ''
        }>${btnText}</button>
          </div>`;
      }).join('');
    }
  }

  function showHangar(state) {
    renderHangar(state);
    if (hangarOverlayEl) hangarOverlayEl.hidden = false;
  }

  function hideHangar() {
    if (hangarOverlayEl) hangarOverlayEl.hidden = true;
  }

  function isHangarOpen() {
    return Boolean(hangarOverlayEl && !hangarOverlayEl.hidden);
  }

  function handleAutoFireClick() {
    autofireBtnEl?.blur();
    onToggleAutoFire?.();
  }

  function handleBombClick() {
    bombBtnEl?.blur();
    onTriggerBomb?.();
  }

  function handleOpenHangarClick() {
    openHangarBtnEl?.blur();
    gameoverHangarBtnEl?.blur();
    onOpenHangar?.();
  }

  function handleCloseHangarClick() {
    closeHangarBtnEl?.blur();
    hideHangar();
    onCloseHangar?.();
  }

  function handleHangarSkinsClick(e) {
    const btn = e.target.closest('button[data-skin-id]');
    if (btn && !btn.disabled) {
      onSelectSkin?.(btn.dataset.skinId);
    }
  }

  function handleHangarUpgradesClick(e) {
    const btn = e.target.closest('button[data-upgrade-id]');
    if (btn && !btn.disabled) {
      onBuyUpgrade?.(btn.dataset.upgradeId);
    }
  }

  function haptic(ms = 10) {
    try {
      navigator.vibrate?.(ms);
    } catch {
      // Ignore unsupported vibrate
    }
  }

  const isCoarseDevice = Boolean(
    window.matchMedia?.('(pointer: coarse)')?.matches ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
  );

  function loadInitialTouchMode() {
    try {
      const saved = window.localStorage.getItem(CONFIG.TOUCH_MODE_STORAGE_KEY);
      if (saved === 'pad' || saved === 'split' || saved === 'off') {
        return saved;
      }
    } catch {}
    return isCoarseDevice ? 'pad' : 'off';
  }

  const MODE_LABELS = { pad: '圓盤', split: '滑軌', off: '' };
  let touchMode = loadInitialTouchMode();

  function setTouchMode(mode, { persist = true } = {}) {
    touchMode = mode === 'pad' || mode === 'split' ? mode : 'off';
    const show = touchMode !== 'off';
    if (touchControlsEl) {
      touchControlsEl.dataset.touchMode = touchMode;
      touchControlsEl.hidden = !show;
    }
    document.body.classList.toggle('touch-ui-active', show);
    if (touchToggleBtnEl) {
      touchToggleBtnEl.classList.toggle('is-on', show);
      touchToggleBtnEl.setAttribute('aria-pressed', String(show));
    }
    if (touchModeLabelEl) {
      touchModeLabelEl.textContent = MODE_LABELS[touchMode];
    }
    if (persist) {
      try {
        window.localStorage.setItem(CONFIG.TOUCH_MODE_STORAGE_KEY, touchMode);
      } catch {}
    }
    return touchMode;
  }

  function getTouchMode() {
    return touchMode;
  }

  function setTouchControlsVisible(visible) {
    return setTouchMode(visible ? 'pad' : 'off');
  }

  function updateLaneSlider(lane = 0) {
    if (!laneSliderPuckEl) return;
    const idx = Math.max(0, Math.min(2, Math.round(lane) + 1));
    // Each segment is 1/3 of slider width
    laneSliderPuckEl.style.transform = `translateX(${idx * 100}%)`;
  }

  setTouchMode(touchMode, { persist: false });
  updateLaneSlider(0);

  function handleTouchToggleClick() {
    touchToggleBtnEl?.blur();
    const order = ['pad', 'split', 'off'];
    const next = order[(order.indexOf(touchMode) + 1) % order.length];
    setTouchMode(next);
    onUserGesture?.();
    onTouchModeChange?.(next);
  }

  // Multi-touch bindings
  const touchCleanup = [];

  // 1. Thumb Pad (circular continuous chain-swipe + hold-down duck)
  if (thumbPadEl && thumbKnobEl) {
    let padPointerId = null;
    let padCenterX = 0;
    let padCenterY = 0;
    let padAnchorX = 0;
    let padAnchorY = 0;
    let padDucking = false;

    const resetPad = () => {
      padPointerId = null;
      thumbPadEl.classList.remove('is-active');
      thumbKnobEl.style.transform = 'translate(0px, 0px)';
      if (padDucking) {
        padDucking = false;
        onDuckChange?.(false);
      }
    };

    const onPadDown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      padPointerId = e.pointerId;
      try { thumbPadEl.setPointerCapture(e.pointerId); } catch {}
      const rect = thumbPadEl.getBoundingClientRect();
      padCenterX = rect.left + rect.width * 0.5;
      padCenterY = rect.top + rect.height * 0.5;
      padAnchorX = e.clientX;
      padAnchorY = e.clientY;
      thumbPadEl.classList.add('is-active');
      onUserGesture?.();
      haptic(8);
      onPadMove(e);
    };

    const onPadMove = (e) => {
      if (e.pointerId !== padPointerId) return;
      e.preventDefault();
      e.stopPropagation();

      // Update movable knob clamped to radius 40px
      const cx = e.clientX - padCenterX;
      const cy = e.clientY - padCenterY;
      const cDist = Math.hypot(cx, cy);
      const maxR = 40;
      const kScale = cDist > maxR ? maxR / cDist : 1;
      thumbKnobEl.style.transform = `translate(${cx * kScale}px, ${cy * kScale}px)`;

      // Hold-down duck zone while thumb stays pulled down
      const wantDuck = cy > 24 && Math.abs(cy) >= Math.abs(cx) * 0.85;
      if (wantDuck && !padDucking) {
        padDucking = true;
        onDuckChange?.(true);
        haptic(8);
      } else if (!wantDuck && padDucking) {
        padDucking = false;
        onDuckChange?.(false);
      }

      // Continuous chain-swipe from anchor (no finger lift required!)
      const dx = e.clientX - padAnchorX;
      const dy = e.clientY - padAnchorY;
      if (Math.hypot(dx, dy) >= 24) {
        if (Math.abs(dx) >= Math.abs(dy)) {
          if (dx > 0) onRight?.();
          else onLeft?.();
          haptic(10);
        } else if (dy < 0) {
          onJump?.();
          haptic(12);
        }
        padAnchorX = e.clientX;
        padAnchorY = e.clientY;
      }
    };

    const onPadUp = (e) => {
      if (e.pointerId !== padPointerId) return;
      e.preventDefault();
      e.stopPropagation();
      try { thumbPadEl.releasePointerCapture(e.pointerId); } catch {}
      resetPad();
    };

    thumbPadEl.addEventListener('pointerdown', onPadDown);
    thumbPadEl.addEventListener('pointermove', onPadMove);
    thumbPadEl.addEventListener('pointerup', onPadUp);
    thumbPadEl.addEventListener('pointercancel', onPadUp);
    thumbPadEl.addEventListener('contextmenu', (e) => e.preventDefault());
    touchCleanup.push(() => {
      thumbPadEl.removeEventListener('pointerdown', onPadDown);
      thumbPadEl.removeEventListener('pointermove', onPadMove);
      thumbPadEl.removeEventListener('pointerup', onPadUp);
      thumbPadEl.removeEventListener('pointercancel', onPadUp);
    });
  }

  // 2. 3-Lane Direct Slider Track (left/center/right direct lane mapping)
  if (laneSliderEl) {
    let sliderPointerId = null;
    let lastSliderLane = 0;

    const applySliderAt = (clientX) => {
      const rect = laneSliderEl.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = (clientX - rect.left) / rect.width;
      let target = lastSliderLane;
      if (ratio < 0.34 - (lastSliderLane === -1 ? -0.04 : 0.02)) {
        target = -1;
      } else if (ratio > 0.66 + (lastSliderLane === 1 ? -0.04 : 0.02)) {
        target = 1;
      } else if (ratio >= 0.35 && ratio <= 0.65) {
        target = 0;
      }
      if (target !== lastSliderLane || sliderPointerId !== null) {
        if (target !== lastSliderLane) haptic(10);
        lastSliderLane = target;
        updateLaneSlider(target);
        onSetLane?.(target);
      }
    };

    const onSliderDown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      sliderPointerId = e.pointerId;
      try { laneSliderEl.setPointerCapture(e.pointerId); } catch {}
      onUserGesture?.();
      applySliderAt(e.clientX);
    };

    const onSliderMove = (e) => {
      if (e.pointerId !== sliderPointerId) return;
      e.preventDefault();
      e.stopPropagation();
      applySliderAt(e.clientX);
    };

    const onSliderUp = (e) => {
      if (e.pointerId !== sliderPointerId) return;
      e.preventDefault();
      e.stopPropagation();
      try { laneSliderEl.releasePointerCapture(e.pointerId); } catch {}
      sliderPointerId = null;
    };

    laneSliderEl.addEventListener('pointerdown', onSliderDown);
    laneSliderEl.addEventListener('pointermove', onSliderMove);
    laneSliderEl.addEventListener('pointerup', onSliderUp);
    laneSliderEl.addEventListener('pointercancel', onSliderUp);
    laneSliderEl.addEventListener('contextmenu', (e) => e.preventDefault());
    touchCleanup.push(() => {
      laneSliderEl.removeEventListener('pointerdown', onSliderDown);
      laneSliderEl.removeEventListener('pointermove', onSliderMove);
      laneSliderEl.removeEventListener('pointerup', onSliderUp);
      laneSliderEl.removeEventListener('pointercancel', onSliderUp);
    });
  }

  function bindTouchButton(el, { onDown, onUp } = {}) {
    if (!el) return;
    const activeIds = new Set();
    const down = (e) => {
      e.preventDefault();
      e.stopPropagation();
      activeIds.add(e.pointerId);
      el.classList.add('is-pressed');
      onUserGesture?.();
      haptic(8);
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

  bindTouchButton(btnJumpSplitEl, { onDown: () => onJump?.() });
  bindTouchButton(btnDuckSplitEl, {
    onDown: () => onDuckChange?.(true),
    onUp: () => onDuckChange?.(false),
  });
  bindTouchButton(btnBombEl, { onDown: () => onTriggerBomb?.() });
  bindTouchButton(btnFireEl, {
    onDown: () => onManualFireChange?.(true),
    onUp: () => onManualFireChange?.(false),
  });

  startBtnEl?.addEventListener('click', handleStartClick);
  dailyBtnEl?.addEventListener('click', handleDailyClick);
  reviveBtnEl?.addEventListener('click', handleReviveClick);
  switchModeBtnEl?.addEventListener('click', handleSwitchModeClick);
  restartBtnEl?.addEventListener('click', handleRestartClick);
  cameraBtnEl?.addEventListener('click', handleCameraClick);
  cameraResetBtnEl?.addEventListener('click', handleCameraResetClick);
  muteBtnEl?.addEventListener('click', handleMuteClick);
  rtBtnEl?.addEventListener('click', handleRtClick);
  autofireBtnEl?.addEventListener('click', handleAutoFireClick);
  bombBtnEl?.addEventListener('click', handleBombClick);
  openHangarBtnEl?.addEventListener('click', handleOpenHangarClick);
  gameoverHangarBtnEl?.addEventListener('click', handleOpenHangarClick);
  closeHangarBtnEl?.addEventListener('click', handleCloseHangarClick);
  hangarSkinsEl?.addEventListener('click', handleHangarSkinsClick);
  hangarUpgradesEl?.addEventListener('click', handleHangarUpgradesClick);
  touchToggleBtnEl?.addEventListener('click', handleTouchToggleClick);

  function dispose() {
    if (calloutTimerId) window.clearTimeout(calloutTimerId);
    if (milestoneTimerId) window.clearTimeout(milestoneTimerId);
    startBtnEl?.removeEventListener('click', handleStartClick);
    dailyBtnEl?.removeEventListener('click', handleDailyClick);
    reviveBtnEl?.removeEventListener('click', handleReviveClick);
    switchModeBtnEl?.removeEventListener('click', handleSwitchModeClick);
    restartBtnEl?.removeEventListener('click', handleRestartClick);
    cameraBtnEl?.removeEventListener('click', handleCameraClick);
    cameraResetBtnEl?.removeEventListener('click', handleCameraResetClick);
    muteBtnEl?.removeEventListener('click', handleMuteClick);
    rtBtnEl?.removeEventListener('click', handleRtClick);
    autofireBtnEl?.removeEventListener('click', handleAutoFireClick);
    bombBtnEl?.removeEventListener('click', handleBombClick);
    openHangarBtnEl?.removeEventListener('click', handleOpenHangarClick);
    gameoverHangarBtnEl?.removeEventListener('click', handleOpenHangarClick);
    closeHangarBtnEl?.removeEventListener('click', handleCloseHangarClick);
    hangarSkinsEl?.removeEventListener('click', handleHangarSkinsClick);
    hangarUpgradesEl?.removeEventListener('click', handleHangarUpgradesClick);
    touchToggleBtnEl?.removeEventListener('click', handleTouchToggleClick);
    for (const cleanup of touchCleanup) cleanup();
  }

  return {
    update,
    setCameraLabel,
    updateWeapon,
    updateBoss,
    updateFever,
    updateBombs,
    renderHangar,
    showHangar,
    hideHangar,
    isHangarOpen,
    setTouchControlsVisible,
    setTouchMode,
    getTouchMode,
    updateLaneSlider,
    setMuted,
    setRayTracing,
    updateFps,
    showCallout,
    pulseMilestone,
    setRunMode,
    showStart,
    hideStart,
    showGameOver,
    hideGameOver,
    setHintVisible,
    dispose,
  };
}
