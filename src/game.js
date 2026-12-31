import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createSceneContext } from './sceneSetup.js';
import { createGameTextures } from './textures.js';
import { createTrack } from './track.js';
import { createPlayer } from './player.js';
import { createObstacleManager } from './obstacles.js';
import { createCollectibleManager } from './collectibles.js';
import { createParticleSystem } from './particles.js';
import { createBiomeController } from './biomes.js';
import { createAudioController } from './audio.js';
import { createWeaponSystem } from './weapons.js';
import { createBossManager } from './boss.js';
import { createEventManager } from './events.js';
import { createProgressionManager } from './progression.js';
import { createRayTracer } from './raytracer.js';
import { boxesOverlap } from './collision.js';

function loadHighScore() {
  try {
    const raw = window.localStorage.getItem(CONFIG.STORAGE_KEY);
    const parsed = Number.parseInt(raw ?? '0', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(value) {
  try {
    window.localStorage.setItem(CONFIG.STORAGE_KEY, String(Math.max(0, Math.floor(value))));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function createGame({ container, hud, onGameOver } = {}) {
  const audio = createAudioController();
  const progression = createProgressionManager();

  const sceneCtx = createSceneContext(container, {
    onPresetChange: (preset) => {
      hud?.setCameraLabel(preset.label);
      player.setFirstPerson(preset.firstPerson);
      hud?.showCallout(`🎥 ${preset.label}`, 'biome', 900);
    },
    onCanvasTap: () => {
      if (status === 'READY' && !hud?.isHangarOpen?.()) {
        audio.unlock();
        startRun();
      }
    },
    onSwipe: (dir) => {
      if (hud?.isHangarOpen?.()) return;
      audio.unlock();
      if (dir === 'left') {
        switchLane(-1);
      } else if (dir === 'right') {
        switchLane(1);
      } else if (dir === 'up') {
        jump();
      } else if (dir === 'down') {
        swipeDuckRemaining = 0.62;
        swipeDuckHeld = true;
        syncDuckState();
      }
    },
    onSwipeEnd: (dir) => {
      if (dir === 'down') {
        swipeDuckHeld = false;
        syncDuckState();
      }
    },
  });

  const textures = createGameTextures();
  const track = createTrack(sceneCtx.scene, textures);
  const particles = createParticleSystem(sceneCtx.scene);
  const biomes = createBiomeController(sceneCtx, track);
  const collectibles = createCollectibleManager(sceneCtx.scene, textures);
  const weapons = createWeaponSystem(sceneCtx.scene, textures);
  const boss = createBossManager(sceneCtx.scene, textures);
  const events = createEventManager(sceneCtx.scene, textures);
  const raytracer = createRayTracer(sceneCtx.renderer, textures);

  function renderFrame() {
    if (raytracer.isEnabled()) {
      raytracer.render({
        camera: sceneCtx.camera,
        scene: sceneCtx.scene,
        biome: biomes.getCurrentBiome(),
        nightFactor: biomes.getNightFactor(),
        distance,
        elapsed: runElapsed,
        playerState: player.getState(),
        skinId: progression.getActiveSkin().id,
        firstPerson: sceneCtx.getCameraPreset().firstPerson,
        shieldActive,
        appleActive: appleRemaining > 0,
        obstacles: obstacles.getActive(),
        qblocks: obstacles.getQuestionBlocks(),
        drones: obstacles.getDrones(),
        ramps: obstacles.getRamps(),
        boostPads: obstacles.getBoostPads(),
        collectibles: collectibles.getActive(),
        weaponVisuals: weapons.getActiveVisuals(),
        bossVisual: boss.getVisualState(),
        meteors: events.getActiveMeteors(),
      });
    } else {
      sceneCtx.renderer.render(sceneCtx.scene, sceneCtx.camera);
    }
  }

  const player = createPlayer(sceneCtx.scene, textures, {
    onJump: () => {
      audio.playJump();
      const ps = player.getState();
      particles.spawnRunDust(ps.x, CONFIG.PLAYER_Z, 0xe7d3a8);
    },
    onDoubleJump: () => {
      audio.playDoubleJump();
      const ps = player.getState();
      particles.spawnGemBurst(ps.x, ps.y, CONFIG.PLAYER_Z, 0x38bdf8);
    },
    onLand: ({ x, z, fastFall }) => {
      audio.playLand(fastFall);
      particles.spawnLandDust(x, z, 0xe7d3a8, fastFall || megaRemaining > 0);
      if (fastFall || megaRemaining > 0) {
        sceneCtx.addShake(megaRemaining > 0 ? 0.34 : 0.22);
      }
    },
    onLaneSwitch: () => {
      audio.playLaneSwitch();
    },
  });

  const obstacles = createObstacleManager(sceneCtx.scene, textures);

  const timer = new THREE.Timer();
  timer.connect(document);

  const playerBoxScratch = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 };
  const obstacleBoxScratch = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 };

  let status = 'READY';
  let speed = CONFIG.BASE_SPEED;
  let effectiveSpeed = CONFIG.BASE_SPEED;
  let distance = 0;
  let score = 0;
  let bonusScore = 0;
  let lastMilestone = 0;
  let nextBossThreshold = CONFIG.BOSS_SCORE_STEP;
  let bossTierCount = 0;
  let runElapsed = 0;
  let highScore = loadHighScore();
  let gems = 0;
  let combo = 1;
  let maxCombo = 1;
  let comboTimer = 0;

  let appleRemaining = 0;
  let shieldActive = false;
  let magnetRemaining = 0;
  let megaRemaining = 0;
  let boostRemaining = 0;
  let homingTempRemaining = 0;
  let invulnRemaining = 0;
  let hitStopRemaining = 0;
  let dustTimer = 0;

  // Raiden weapon & bomb state
  let weaponType = 'vulcan';
  let weaponLevel = 1;
  let autoFire = true;
  let manualFireHeld = false;
  let fireCooldown = 0;
  let homingCooldown = 0.5;
  let bombs = 1;

  // Touch swipe ducking
  let manualDuckHeld = false;
  let swipeDuckHeld = false;
  let swipeDuckRemaining = 0;

  let gameOverAtMs = 0;
  let hintTimeoutId = 0;
  let rafId = 0;
  let started = false;
  let disposed = false;

  // Rolling FPS tracker (300ms window, zero per-frame DOM writes)
  let fpsFrameCount = 0;
  let fpsWindowStart = performance.now();
  let currentFps = 0;

  function applySkinAndUpgrades() {
    const skin = progression.getActiveSkin();
    player.setSkin(skin.id);
    player.setDoubleJumpEnabled(progression.hasUpgrade('doubleJump'));
    bombs = Math.min(CONFIG.BOMB_MAX, 1 + (progression.hasUpgrade('extraBomb') ? 1 : 0));
    if (skin.id === 'ender') {
      weaponType = 'laser';
    } else {
      weaponType = 'vulcan';
    }
    weaponLevel = 1;
    shieldActive = skin.id === 'frost';
  }

  function recordMission(metric, value = 1) {
    const done = progression.recordEvent(metric, value);
    for (const m of done) {
      audio.playMissionComplete();
      hud?.showCallout(`✅ 任務完成：${m.title} (+💎${m.reward})`, 'smash', 1700);
    }
  }

  function syncDuckState() {
    const active = manualDuckHeld || swipeDuckHeld || swipeDuckRemaining > 0;
    if (status === 'RUNNING') {
      player.setDuck(active);
    } else if (!active) {
      player.setDuck(false);
    }
  }

  function scheduleHintFade() {
    if (hintTimeoutId) {
      window.clearTimeout(hintTimeoutId);
      hintTimeoutId = 0;
    }
    hud?.setHintVisible(true);
    hintTimeoutId = window.setTimeout(() => {
      hud?.setHintVisible(false);
      hintTimeoutId = 0;
    }, CONFIG.HINT_DURATION_MS + 1800);
  }

  function pushHudUpdate() {
    hud?.update(score, highScore, effectiveSpeed, {
      gems,
      combo,
      biomeLabel: biomes.getCurrentBiome().label,
      powerUps: {
        appleRemaining,
        shieldActive,
        magnetRemaining,
        megaRemaining,
        boostRemaining,
        homingRemaining: homingTempRemaining,
        homingPermanent: progression.hasUpgrade('homingUnlock'),
      },
    });
    hud?.updateWeapon({ type: weaponType, level: weaponLevel, autoFire });
    hud?.updateBoss(boss.getStatus());
    hud?.updateFever(events.getFeverRatio(), events.isFeverActive());
    hud?.updateBombs(bombs);
    hud?.updateLaneSlider?.(player.getState().lane);
  }

  function awardComboEvent(basePoints) {
    combo = Math.min(CONFIG.COMBO_MAX, combo + 1);
    if (combo > maxCombo) {
      maxCombo = combo;
    }
    comboTimer = CONFIG.COMBO_DECAY_SEC;
    recordMission('combo', combo);
    const gained = basePoints * combo;
    bonusScore += gained;
    return gained;
  }

  function applyRaidenCapsule(pickedType) {
    const type = pickedType === 'laser' ? 'laser' : 'vulcan';
    if (type === weaponType) {
      if (weaponLevel < CONFIG.WEAPON_MAX_LEVEL) {
        weaponLevel += 1;
        audio.playWeaponUpgrade();
        const name = type === 'laser' ? '藍雷射' : '紅砲';
        hud?.showCallout(`⬆️ ${name} Lv.${weaponLevel}!`, 'shield', 1200);
      } else {
        bonusScore += CONFIG.MAX_POWER_BONUS;
        homingTempRemaining = Math.max(homingTempRemaining, CONFIG.HOMING_TEMP_DURATION_SEC);
        audio.playWeaponUpgrade();
        hud?.showCallout(`MAX POWER! +${CONFIG.MAX_POWER_BONUS} 🚀追蹤飛彈`, 'smash', 1300);
      }
    } else {
      weaponType = type;
      audio.playWeaponUpgrade();
      const name = type === 'laser' ? '🔵 切換藍雷射！' : '🔴 切換紅砲散彈！';
      hud?.showCallout(name, type === 'laser' ? 'shield' : 'combo', 1200);
    }
    hud?.updateWeapon({ type: weaponType, level: weaponLevel, autoFire });
  }

  function grantQuestionBlockReward(x, y, z) {
    audio.playQuestionBlock();
    particles.spawnGemBurst(x, y + 0.5, z, 0xfacc15);
    recordMission('qblock', 1);
    const roll = Math.random();

    if (roll < 0.25) {
      gems += CONFIG.QBLOCK_COIN_BONUS;
      progression.addGems(CONFIG.QBLOCK_COIN_BONUS);
      recordMission('gems', CONFIG.QBLOCK_COIN_BONUS);
      bonusScore += CONFIG.QBLOCK_COIN_BONUS * 30;
      hud?.showCallout(`? 金幣雨 +${CONFIG.QBLOCK_COIN_BONUS} 💎`, 'smash', 1250);
    } else if (roll < 0.44) {
      megaRemaining = CONFIG.MEGA_DURATION_SEC;
      player.setMega(true);
      audio.playMegaMushroom();
      hud?.showCallout('🍄 巨無霸暴走！碾壓一切！', 'combo', 1400);
    } else if (roll < 0.62) {
      applyRaidenCapsule(weaponType);
    } else if (roll < 0.78) {
      bombs = Math.min(CONFIG.BOMB_MAX, bombs + 1);
      audio.playWeaponUpgrade();
      hud?.showCallout('? 獲得 💣 雷電核彈！', 'combo', 1250);
    } else if (roll < 0.90) {
      shieldActive = true;
      audio.playPowerUp('shield');
      hud?.showCallout('? 獲得鑽石護盾！', 'shield', 1250);
    } else {
      homingTempRemaining = CONFIG.HOMING_TEMP_DURATION_SEC;
      audio.playPowerUp('magnet');
      hud?.showCallout('? 啟動 🚀 追蹤飛彈！', 'biome', 1250);
    }
  }

  function triggerBomb() {
    if (status !== 'RUNNING' || bombs <= 0) {
      return false;
    }
    bombs -= 1;
    audio.unlock();
    audio.playMegaBomb();
    sceneCtx.addShake(0.9);
    const pState = player.getState();
    weapons.triggerBombShockwave(pState.x, CONFIG.PLAYER_Z);
    weapons.clearEnemyBullets();
    events.clearMeteors();
    boss.clearBeams();

    const cleared = obstacles.clearAllLethal();
    for (let i = 0; i < cleared.length; i += 1) {
      const o = cleared[i];
      particles.spawnSmashDebris(o.x, o.y, o.z, 0xfacc15, 8);
      bonusScore += CONFIG.BOMB_CLEAR_SCORE;
    }

    if (boss.isFighting()) {
      const bRes = boss.damage(CONFIG.BOMB_BOSS_DAMAGE);
      if (bRes.defeated) {
        handleBossDefeated(bRes, pState.lane);
      }
    }

    invulnRemaining = Math.max(invulnRemaining, 1.0);
    recordMission('bomb', 1);
    hud?.showCallout('💣 雷電核彈全清場！', 'smash', 1350);
    pushHudUpdate();
    return true;
  }

  function handleBossDefeated(res, playerLane) {
    weapons.clearEnemyBullets();
    boss.clearBeams();
    audio.playBossDefeat();
    sceneCtx.addShake(0.8);
    bonusScore += CONFIG.BOSS_REWARD_SCORE;
    gems += 8;
    progression.addGems(8);
    recordMission('gems', 8);
    recordMission('boss', 1);
    particles.spawnSmashDebris(res.x, res.y, res.z, 0xf43f5e, 28);
    particles.spawnSmashDebris(res.x, res.y + 0.5, res.z, 0xfacc15, 22);
    collectibles.spawnRaidenCapsule(playerLane, -65);
    bombs = Math.min(CONFIG.BOMB_MAX, bombs + 1);
    hud?.showCallout(
      `🎉 擊破 Boss！+${CONFIG.BOSS_REWARD_SCORE} & +8💎 & +1💣`,
      'smash',
      1900
    );
  }

  function enterGameOver() {
    status = 'GAME_OVER';
    manualDuckHeld = false;
    swipeDuckHeld = false;
    swipeDuckRemaining = 0;
    gameOverAtMs = performance.now();
    player.setDead(true);
    audio.playGameOver();
    sceneCtx.addShake(0.62);
    const pState = player.getState();
    particles.spawnCrashDebris(pState.x, pState.y, CONFIG.PLAYER_Z);

    if (score > highScore) {
      highScore = score;
    }
    saveHighScore(highScore);
    pushHudUpdate();
    hud?.showGameOver(score, highScore, { gems, maxCombo });
    onGameOver?.();
  }

  function handleNonFatalHit(hitPos, reasonText) {
    if (invulnRemaining > 0) {
      return false;
    }
    if (shieldActive) {
      shieldActive = false;
      invulnRemaining = CONFIG.INVULN_AFTER_SHIELD_SEC;
      particles.spawnShieldShatter(hitPos.x, hitPos.y, hitPos.z);
      audio.playShieldBreak();
      sceneCtx.addShake(0.45);
      hud?.showCallout(reasonText || '🛡️ 護盾抵擋！', 'shield', 1100);
      return false;
    }
    hitStopRemaining = 0.05;
    return true;
  }

  function checkTerrainAndQBlocks(pState) {
    player.getHitbox(playerBoxScratch);

    // Jump Ramps
    const ramps = obstacles.getRamps();
    for (let i = 0; i < ramps.length; i += 1) {
      const r = ramps[i];
      if (r.used) continue;
      r.getHitbox(obstacleBoxScratch);
      if (boxesOverlap(playerBoxScratch, obstacleBoxScratch)) {
        r.used = true;
        player.launch(CONFIG.RAMP_LAUNCH_VY);
        audio.playRampLaunch();
        particles.spawnGemBurst(r.x, 1.0, r.z, 0x38bdf8);
        recordMission('ramp', 1);
        hud?.showCallout('🚀 飛天跳台！', 'shield', 950);
      }
    }

    // Boost Pads
    const boosts = obstacles.getBoostPads();
    for (let i = 0; i < boosts.length; i += 1) {
      const bp = boosts[i];
      if (bp.used) continue;
      bp.getHitbox(obstacleBoxScratch);
      if (boxesOverlap(playerBoxScratch, obstacleBoxScratch)) {
        bp.used = true;
        boostRemaining = CONFIG.BOOST_DURATION_SEC;
        bonusScore += CONFIG.BOOST_SCORE;
        audio.playBoostPad();
        particles.spawnGemBurst(pState.x, 0.4, CONFIG.PLAYER_Z, 0x22d3ee);
        hud?.showCallout(`⚡ 極速衝刺！+${CONFIG.BOOST_SCORE}`, 'combo', 950);
      }
    }

    // Mario ? Blocks
    const qblocks = obstacles.getQuestionBlocks();
    if (qblocks.length === 0) return;
    const prevMaxY = playerBoxScratch.maxY;
    playerBoxScratch.maxY += 0.28;
    for (let i = 0; i < qblocks.length; i += 1) {
      const qb = qblocks[i];
      if (qb.used) continue;
      qb.getHitbox(obstacleBoxScratch);
      if (boxesOverlap(playerBoxScratch, obstacleBoxScratch)) {
        const res = obstacles.bumpQuestionBlock(qb.id);
        if (res.bumped) {
          grantQuestionBlockReward(res.x, res.y, res.z);
        }
      }
    }
    playerBoxScratch.maxY = prevMaxY;
  }

  function checkNearMisses(activeObstacles, pState) {
    const now = performance.now();
    for (let i = 0; i < activeObstacles.length; i += 1) {
      const obs = activeObstacles[i];
      if (obs.nearMissChecked) continue;
      if (obs.z > CONFIG.PLAYER_Z + 0.45) {
        obs.nearMissChecked = true;
        const recentSwitchFromObsLane =
          pState.lastLane === obs.lane &&
          now - pState.lastLaneSwitchAt <= 650 &&
          pState.lane !== obs.lane;
        const sameLaneClear = pState.lane === obs.lane;
        const clearedGround =
          (obs.type === 'cactus' || obs.type === 'pipe' || obs.type === 'boulder') &&
          !pState.isGrounded;
        const clearedPtero = obs.type === 'pterosaur' && pState.isDucking;

        if ((sameLaneClear && (clearedGround || clearedPtero)) || recentSwitchFromObsLane) {
          const gained = awardComboEvent(CONFIG.NEAR_MISS_SCORE);
          if (events.addFever(12)) {
            onFeverActivated();
          }
          audio.playNearMiss(combo);
          hud?.showCallout(`CLOSE CALL! x${combo} +${gained}`, 'combo', 950);
        }
      }
    }
  }

  function onFeverActivated() {
    audio.playFeverStart();
    sceneCtx.addShake(0.35);
    const cleared = obstacles.clearAllLethal();
    for (const o of cleared) {
      particles.spawnGemBurst(o.x, o.y, o.z, 0xfacc15);
    }
    hud?.showCallout('🌟 FEVER 黃金衝刺！狂吃寶石！', 'smash', 1700);
  }

  function handleObstacleCollisions(activeObstacles, pState) {
    player.getHitbox(playerBoxScratch);
    const canCrush = appleRemaining > 0 || megaRemaining > 0 || boostRemaining > 0;

    for (let i = 0; i < activeObstacles.length; i += 1) {
      const obs = activeObstacles[i];
      if (typeof obs.getSweptHitbox === 'function') {
        obs.getSweptHitbox(obstacleBoxScratch);
      } else {
        obs.getHitbox(obstacleBoxScratch);
      }
      if (!boxesOverlap(playerBoxScratch, obstacleBoxScratch)) continue;

      if (canCrush) {
        const smashed = obstacles.smashById(obs.id);
        if (smashed) {
          const pts = megaRemaining > 0 ? CONFIG.CRUSH_SCORE : CONFIG.SMASH_SCORE;
          particles.spawnSmashDebris(smashed.x, smashed.y, smashed.z, smashed.colorHex, 18);
          bonusScore += pts;
          audio.playSmash();
          sceneCtx.addShake(megaRemaining > 0 ? 0.4 : 0.3);
          hud?.showCallout(megaRemaining > 0 ? `CRUSH! +${pts}` : `SMASH! +${pts}`, 'smash', 850);
          invulnRemaining = Math.max(invulnRemaining, CONFIG.INVULN_AFTER_APPLE_SEC * 0.25);
        }
        continue;
      }

      if (invulnRemaining > 0) continue;

      if (shieldActive) {
        shieldActive = false;
        invulnRemaining = CONFIG.INVULN_AFTER_SHIELD_SEC;
        const smashed = obstacles.smashById(obs.id);
        particles.spawnShieldShatter(pState.x, pState.y, CONFIG.PLAYER_Z);
        if (smashed) {
          particles.spawnSmashDebris(smashed.x, smashed.y, smashed.z, 0x38bdf8, 12);
        }
        audio.playShieldBreak();
        sceneCtx.addShake(0.45);
        hud?.showCallout('🛡️ 護盾抵擋！', 'shield', 1100);
        continue;
      }

      hitStopRemaining = 0.05;
      return true;
    }
    return false;
  }

  function tick(ts) {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);
    timer.update(ts);
    const dt = Math.max(0, Math.min(timer.getDelta(), 0.05));

    // Update rolling FPS counter every ~300ms
    fpsFrameCount += 1;
    const nowMs = performance.now();
    const fpsElapsed = nowMs - fpsWindowStart;
    if (fpsElapsed >= 300) {
      currentFps = Math.round((fpsFrameCount * 1000) / fpsElapsed);
      fpsFrameCount = 0;
      fpsWindowStart = nowMs;
      hud?.updateFps?.(currentFps, raytracer.isEnabled());
    }

    if (hitStopRemaining > 0) {
      hitStopRemaining -= dt;
      if (hitStopRemaining <= 0 && status === 'RUNNING') {
        enterGameOver();
      }
      renderFrame();
      return;
    }

    if (status === 'READY') {
      player.update(dt, CONFIG.BASE_SPEED);
      biomes.update(dt, 0);
      const pState = player.getState();
      sceneCtx.updateCamera(pState.x, pState.y, dt, {
        speed: CONFIG.BASE_SPEED,
        dashActive: false,
        isDucking: false,
      });
      renderFrame();
      return;
    }

    if (status === 'RUNNING') {
      runElapsed += dt;

      if (appleRemaining > 0) appleRemaining = Math.max(0, appleRemaining - dt);
      if (magnetRemaining > 0) magnetRemaining = Math.max(0, magnetRemaining - dt);
      if (boostRemaining > 0) boostRemaining = Math.max(0, boostRemaining - dt);
      if (homingTempRemaining > 0) homingTempRemaining = Math.max(0, homingTempRemaining - dt);
      if (invulnRemaining > 0) invulnRemaining = Math.max(0, invulnRemaining - dt);
      if (swipeDuckRemaining > 0) {
        swipeDuckRemaining = Math.max(0, swipeDuckRemaining - dt);
        if (swipeDuckRemaining <= 0) syncDuckState();
      }

      if (megaRemaining > 0) {
        megaRemaining = Math.max(0, megaRemaining - dt);
        if (megaRemaining <= 0) {
          player.setMega(false);
          invulnRemaining = Math.max(invulnRemaining, CONFIG.INVULN_AFTER_MEGA_SEC);
        }
      }

      if (combo > 1) {
        comboTimer -= dt;
        if (comboTimer <= 0) {
          combo = 1;
          comboTimer = 0;
        }
      }

      speed = Math.min(CONFIG.MAX_SPEED, CONFIG.BASE_SPEED + runElapsed * CONFIG.SPEED_ACCEL);
      let mult = 1;
      if (appleRemaining > 0) mult = Math.max(mult, CONFIG.APPLE_SPEED_MULT);
      if (boostRemaining > 0) mult = Math.max(mult, CONFIG.BOOST_SPEED_MULT);
      if (events.isFeverActive()) mult = Math.max(mult, 1.2);
      effectiveSpeed = speed * mult;
      distance += effectiveSpeed * dt;

      const nextScore = Math.floor(distance * CONFIG.SCORE_RATE) + bonusScore;
      if (nextScore > score) score = nextScore;
      if (score > highScore) highScore = score;

      const milestoneBucket = Math.floor(score / CONFIG.MILESTONE_STEP);
      if (milestoneBucket > lastMilestone && score >= CONFIG.MILESTONE_STEP) {
        lastMilestone = milestoneBucket;
        audio.playMilestone();
        hud?.pulseMilestone();
      }

      // Trigger rotating Biome Bosses
      if (!boss.isActive() && !events.isFeverActive() && score >= nextBossThreshold) {
        bossTierCount += 1;
        nextBossThreshold += CONFIG.BOSS_SCORE_STEP;
        events.clearMeteors();
        boss.spawn(bossTierCount);
        audio.playBossWarning();
        hud?.showCallout(`⚠️ 警告！${boss.getStatus().name} 來襲！`, 'combo', 2000);
      }

      // Trigger periodic Meteor Shower between Bosses
      if (events.maybeTriggerMeteor(score, { bossActive: boss.isActive() })) {
        audio.playMeteorWarn();
        hud?.showCallout('☄️ 隕石雨來襲！閃避紅圈！', 'combo', 1600);
      }

      track.update(dt, effectiveSpeed);
      player.update(dt, effectiveSpeed);
      player.setPowerUpVisuals({
        appleRemaining,
        shieldActive,
        magnetRemaining,
        invulnRemaining,
        elapsed: runElapsed,
      });

      const pState = player.getState();

      // Main Raiden weapon firing
      fireCooldown = Math.max(0, fireCooldown - dt);
      if ((autoFire || manualFireHeld) && fireCooldown <= 0) {
        const muzzleHex = weapons.firePlayerWeapon({
          x: pState.x,
          y: pState.y,
          z: CONFIG.PLAYER_Z,
          weaponType,
          weaponLevel,
          isDucking: pState.isDucking,
          megaScale: pState.megaScale,
        });
        player.triggerMuzzleFlash(muzzleHex);
        if (weaponType === 'laser') {
          fireCooldown = CONFIG.LASER_FIRE_INTERVAL;
          audio.playLaserShot();
        } else {
          fireCooldown = CONFIG.VULCAN_FIRE_INTERVAL;
          audio.playVulcanShot();
        }
      }

      // Homing Missiles sub-weapon (permanent upgrade or temp pickup)
      const homingActive = progression.hasUpgrade('homingUnlock') || homingTempRemaining > 0;
      if (homingActive) {
        homingCooldown = Math.max(0, homingCooldown - dt);
        if (homingCooldown <= 0 && (boss.isFighting() || obstacles.getDrones().length > 0)) {
          if (weapons.fireHomingMissiles({ x: pState.x, y: pState.y, z: CONFIG.PLAYER_Z })) {
            audio.playMissileShot();
            homingCooldown = CONFIG.HOMING_INTERVAL;
          }
        }
      }

      obstacles.update(dt, effectiveSpeed, runElapsed, collectibles, {
        weapons,
        bossActive: boss.isActive(),
        feverActive: events.isFeverActive(),
        meteorActive: events.isMeteorActive(),
      });
      boss.update(dt, {
        weapons,
        playerLane: pState.lane,
        onLaserFire: (phase) => {
          if (phase === 'fire') {
            audio.playLaserBeam();
            sceneCtx.addShake(0.28);
          } else {
            audio.playMeteorWarn();
          }
        },
      });

      biomes.update(dt, score, (newBiome) => {
        audio.playBiomeChange();
        hud?.showCallout(`${newBiome.label}`, 'biome', 1500);
      });
      obstacles.setNightGlow(biomes.getNightFactor());

      // Footstep dust particles
      if (pState.isGrounded && !pState.isDead) {
        dustTimer += dt;
        const interval = Math.max(0.055, 0.14 - (effectiveSpeed - CONFIG.BASE_SPEED) * 0.003);
        if (dustTimer >= interval) {
          dustTimer = 0;
          particles.spawnRunDust(
            pState.x,
            CONFIG.PLAYER_Z,
            events.isFeverActive()
              ? 0xfacc15
              : megaRemaining > 0
              ? 0xf87171
              : boostRemaining > 0
              ? 0x22d3ee
              : 0xe7d3a8
          );
        }
      }

      player.getHitbox(playerBoxScratch);
      const isGoldenSkin = progression.getActiveSkin().id === 'golden';
      const pickups = collectibles.update(
        dt,
        effectiveSpeed,
        runElapsed,
        pState,
        playerBoxScratch,
        { magnetActive: magnetRemaining > 0 || isGoldenSkin }
      );

      if (pickups.gems.length > 0) {
        const count = pickups.gems.length;
        const gemVal = Math.round(CONFIG.GEM_SCORE * (isGoldenSkin ? 1.5 : 1));
        gems += count;
        progression.addGems(count);
        recordMission('gems', count);
        bonusScore += gemVal * count;
        if (events.addFever(count * 7)) {
          onFeverActivated();
        }
        audio.playGem(combo);
        for (const g of pickups.gems) {
          particles.spawnGemBurst(g.x, g.y, g.z, 0x2dd4bf);
        }
      }

      for (const pu of pickups.powerUps) {
        if (pu.kind === 'raiden') {
          particles.spawnGemBurst(pu.x, pu.y, pu.z, pu.weaponType === 'laser' ? 0x38bdf8 : 0xef4444);
          applyRaidenCapsule(pu.weaponType);
        } else if (pu.kind === 'mushroom') {
          megaRemaining = CONFIG.MEGA_DURATION_SEC;
          player.setMega(true);
          audio.playMegaMushroom();
          particles.spawnGemBurst(pu.x, pu.y, pu.z, 0xef4444);
          hud?.showCallout('🍄 巨無霸暴走！碾壓一切！', 'combo', 1400);
        } else if (pu.kind === 'apple') {
          audio.playPowerUp('apple');
          appleRemaining = CONFIG.APPLE_DURATION_SEC;
          particles.spawnGemBurst(pu.x, pu.y, pu.z, 0xfacc15);
          hud?.showCallout('🍎 金蘋果狂暴衝刺！', 'smash', 1300);
        } else if (pu.kind === 'shield') {
          audio.playPowerUp('shield');
          shieldActive = true;
          particles.spawnGemBurst(pu.x, pu.y, pu.z, 0x38bdf8);
          hud?.showCallout('🛡️ 獲得鑽石護盾！', 'shield', 1300);
        } else {
          audio.playPowerUp('magnet');
          magnetRemaining = CONFIG.MAGNET_DURATION_SEC;
          particles.spawnGemBurst(pu.x, pu.y, pu.z, 0xa855f7);
          hud?.showCallout('🧲 啟動寶石磁鐵！', 'combo', 1300);
        }
      }

      checkTerrainAndQBlocks(pState);

      let lethalHit = false;
      const canCrush = appleRemaining > 0 || megaRemaining > 0 || boostRemaining > 0;

      // Meteor shower & FEVER update
      events.update(dt, {
        collectibles,
        playerBox: playerBoxScratch,
        canCrush,
        onMeteorWarn: () => audio.playMeteorWarn(),
        onMeteorImpact: (pos) => {
          audio.playMeteorImpact();
          particles.spawnSmashDebris(pos.x, pos.y, pos.z, 0xff3b1f, 12);
          sceneCtx.addShake(0.24);
        },
        onMeteorHitPlayer: (pos) => {
          if (handleNonFatalHit(pos, '🛡️ 護盾擋下隕石！')) {
            lethalHit = true;
          }
        },
      });

      // Boss laser beam hit check
      if (!lethalHit && !canCrush) {
        const beamHit = boss.checkBeamHit(playerBoxScratch);
        if (beamHit && handleNonFatalHit(beamHit, '🛡️ 護盾擋下雷射！')) {
          lethalHit = true;
        }
      }

      // Weapons collision (Boss + Supply Drones destructible; obstacles deflect!)
      weapons.update(dt, {
        obstacles: obstacles.getActive(),
        drones: obstacles.getDrones(),
        boss,
        playerBox: playerBoxScratch,
        canCrushBullets: canCrush,
        onDeflectObstacle: (obs, pos) => {
          particles.spawnDeflectSpark(pos.x, pos.y, pos.z);
        },
        onHitDrone: (drone, dmg, pos) => {
          const res = obstacles.damageDroneById(drone.id, dmg);
          if (res.destroyed) {
            bonusScore += CONFIG.DRONE_SCORE;
            audio.playEnemyDestroy();
            recordMission('drone', 1);
            if (events.addFever(16)) {
              onFeverActivated();
            }
            particles.spawnSmashDebris(res.x, res.y, res.z, 0xfacc15, 16);
            particles.spawnSmashDebris(res.x, res.y, res.z, 0xef4444, 10);
            sceneCtx.addShake(0.2);
            const dropZ = Math.min(-26, res.z - 4);
            if (Math.random() < 0.65) {
              collectibles.spawnRaidenCapsule(res.lane, dropZ);
            } else {
              collectibles.spawnGemLine(res.lane, dropZ, 1.05, 3, 2.5);
            }
            hud?.showCallout(`📦 擊落補給機！+${CONFIG.DRONE_SCORE}`, 'smash', 1100);
          } else if (res.hit) {
            audio.playHitEnemy();
            particles.spawnDeflectSpark(pos.x, pos.y, pos.z);
          }
        },
        onHitBoss: (dmg, pos) => {
          const res = boss.damage(dmg);
          if (res.defeated) {
            handleBossDefeated(res, pState.lane);
          } else {
            audio.playHitEnemy();
            particles.spawnGemBurst(pos.x, pos.y, pos.z, 0x38bdf8);
          }
        },
        onBulletCrushed: (pos) => {
          particles.spawnGemBurst(pos.x, pos.y, pos.z, 0xfacc15);
          bonusScore += 10;
        },
        onBulletHitPlayer: (pos) => {
          if (handleNonFatalHit(pos, '🛡️ 護盾擋下子彈！')) {
            lethalHit = true;
          }
        },
      });

      const active = obstacles.getActive();
      if (!lethalHit) {
        lethalHit = handleObstacleCollisions(active, pState);
      }
      if (!lethalHit) {
        checkNearMisses(active, pState);
        pushHudUpdate();
      }

      particles.update(dt, effectiveSpeed);
      sceneCtx.updateCamera(pState.x, pState.y, dt, {
        speed: effectiveSpeed,
        dashActive: appleRemaining > 0 || megaRemaining > 0 || boostRemaining > 0,
        isDucking: pState.isDucking,
      });
    } else {
      particles.update(dt, 0);
      const pState = player.getState();
      sceneCtx.updateCamera(pState.x, pState.y, dt, {
        speed: CONFIG.BASE_SPEED,
        dashActive: false,
        isDucking: false,
      });
    }

    renderFrame();
  }

  function startRun() {
    if (disposed || status !== 'READY') return false;
    audio.unlock();
    progression.startRunMissions();
    applySkinAndUpgrades();
    status = 'RUNNING';
    player.setReady(false);
    hud?.hideHangar();
    hud?.hideStart();
    scheduleHintFade();
    audio.playStart();
    player.jump({ silent: true });
    pushHudUpdate();
    return true;
  }

  function openHangar() {
    audio.unlock();
    hud?.showHangar(progression.getState());
  }

  function selectSkin(skinId) {
    const res = progression.buyOrEquipSkin(skinId);
    if (res.ok) {
      audio.playUnlock();
      player.setSkin(res.skin.id);
      hud?.renderHangar(progression.getState());
      hud?.showCallout(
        res.action === 'buy' ? `🎉 解鎖 ${res.skin.name}！` : `✨ 已裝備 ${res.skin.name}`,
        'smash',
        1100
      );
    }
  }

  function buyUpgrade(upgradeId) {
    const res = progression.buyUpgrade(upgradeId);
    if (res.ok) {
      audio.playUnlock();
      hud?.renderHangar(progression.getState());
      hud?.showCallout(`⚡ 獲得強化：${res.upgrade.name}！`, 'shield', 1200);
    }
  }

  function isReady() {
    return status === 'READY';
  }

  function isGameOver() {
    return status === 'GAME_OVER';
  }

  function switchLane(delta) {
    if (status === 'RUNNING') {
      audio.unlock();
      player.switchLane(delta);
    }
  }

  function setLane(targetLane) {
    if (status === 'RUNNING') {
      audio.unlock();
      player.setLane(targetLane);
    }
  }

  function jump() {
    if (status === 'READY' && !hud?.isHangarOpen?.()) {
      startRun();
      return;
    }
    if (status === 'RUNNING') {
      audio.unlock();
      player.jump();
    }
  }

  function setDuck(active) {
    manualDuckHeld = Boolean(active);
    syncDuckState();
  }

  function setManualFire(active) {
    manualFireHeld = Boolean(active);
    if (manualFireHeld) audio.unlock();
  }

  function toggleAutoFire() {
    autoFire = !autoFire;
    hud?.updateWeapon({ type: weaponType, level: weaponLevel, autoFire });
    hud?.showCallout(autoFire ? '🔫 自動連射：開' : '🔫 自動連射：關 (按 J 開火)', 'biome', 900);
    return autoFire;
  }

  function cycleCamera() {
    return sceneCtx.cycleCameraPreset();
  }

  function resetCamera() {
    sceneCtx.resetOrbit();
    hud?.showCallout('↺ 鏡頭已歸位', 'biome', 750);
  }

  function toggleMute() {
    const muted = audio.toggleMute();
    hud?.setMuted(muted);
    return muted;
  }

  function toggleRayTracing() {
    const on = raytracer.toggle();
    hud?.setRayTracing?.(on);
    hud?.updateFps?.(currentFps, on);
    hud?.showCallout(
      on ? '✨ GLSL 即時光線追蹤：開' : '🎨 標準 WebGL 渲染',
      on ? 'shield' : 'biome',
      1150
    );
    return on;
  }

  function unlockAudio() {
    audio.unlock();
  }

  function restart({ bypassGuard = false } = {}) {
    if (disposed) return false;
    if (
      status === 'GAME_OVER' &&
      !bypassGuard &&
      performance.now() - gameOverAtMs < CONFIG.RESTART_GUARD_MS
    ) {
      return false;
    }

    audio.unlock();
    progression.startRunMissions();
    status = 'RUNNING';
    runElapsed = 0;
    distance = 0;
    score = 0;
    bonusScore = 0;
    lastMilestone = 0;
    nextBossThreshold = CONFIG.BOSS_SCORE_STEP;
    bossTierCount = 0;
    gems = 0;
    combo = 1;
    maxCombo = 1;
    comboTimer = 0;
    appleRemaining = 0;
    magnetRemaining = 0;
    megaRemaining = 0;
    boostRemaining = 0;
    homingTempRemaining = 0;
    invulnRemaining = 0;
    hitStopRemaining = 0;
    dustTimer = 0;
    fireCooldown = 0;
    homingCooldown = 0.5;
    manualFireHeld = false;
    manualDuckHeld = false;
    swipeDuckHeld = false;
    swipeDuckRemaining = 0;
    speed = CONFIG.BASE_SPEED;
    effectiveSpeed = CONFIG.BASE_SPEED;
    gameOverAtMs = 0;

    track.reset();
    obstacles.reset();
    collectibles.reset();
    weapons.reset();
    boss.reset();
    events.reset();
    particles.reset();
    biomes.reset();
    obstacles.setNightGlow(0);
    player.reset();
    applySkinAndUpgrades();
    player.setFirstPerson(sceneCtx.getCameraPreset().firstPerson);
    sceneCtx.updateCamera(0, 0, 0, {
      speed: CONFIG.BASE_SPEED,
      dashActive: false,
      isDucking: false,
    });

    hud?.hideHangar();
    hud?.hideStart();
    hud?.hideGameOver();
    pushHudUpdate();
    renderFrame();
    return true;
  }

  function getSnapshot() {
    const pState = player.getState();
    const pBox = player.getHitbox({ minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 });
    const active = obstacles.getActive();
    const serializedObstacles = active.map((obs) => {
      const box = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 };
      obs.getHitbox(box);
      return Object.freeze({
        id: obs.id,
        type: obs.type,
        lane: obs.lane,
        hp: obs.hp,
        z: (box.minZ + box.maxZ) * 0.5,
        minY: box.minY,
        maxY: box.maxY,
        hitbox: Object.freeze(box),
      });
    });
    const orbit = sceneCtx.getOrbitState();
    const biome = biomes.getCurrentBiome();
    const prog = progression.getState();
    const bCounts = weapons.getCounts();

    return Object.freeze({
      mode: 'PLAY',
      state: status,
      status,
      score,
      highScore,
      gems,
      totalGems: prog.totalGems,
      skin: prog.selectedSkin,
      missions: prog.missions,
      combo,
      maxCombo,
      speed: effectiveSpeed,
      baseSpeed: speed,
      distance,
      runElapsed,
      biome: biome.id,
      biomeLabel: biome.label,
      cameraPreset: orbit.presetId,
      cameraPresetLabel: orbit.presetLabel,
      orbit,
      touchMode: hud?.getTouchMode?.() ?? 'off',
      muted: audio.isMuted(),
      rayTracing: raytracer.isEnabled(),
      fps: currentFps,
      weapon: Object.freeze({ type: weaponType, level: weaponLevel }),
      autoFire,
      bombs,
      fever: events.getStatus(),
      meteorActive: events.isMeteorActive(),
      megaRemaining,
      boss: boss.getStatus(),
      bulletCounts: bCounts,
      missileCount: bCounts.missiles ?? 0,
      powerUps: Object.freeze({
        appleRemaining,
        shieldActive,
        magnetRemaining,
        megaRemaining,
        boostRemaining,
        homingRemaining: homingTempRemaining,
      }),
      lane: pState.lane,
      x: pState.x,
      y: pState.y,
      vy: pState.vy,
      megaScale: pState.megaScale,
      playerX: pState.x,
      playerY: pState.y,
      playerVy: pState.vy,
      isGrounded: pState.isGrounded,
      isDucking: pState.isDucking,
      isDead: pState.isDead,
      playerHitbox: Object.freeze(pBox),
      activeObstacles: Object.freeze(serializedObstacles),
      activeObstacleCount: active.length,
      questionBlockCount: obstacles.getQuestionBlocks().length,
      droneCount: obstacles.getDrones().length,
      rampCount: obstacles.getRamps().length,
      boostPadCount: obstacles.getBoostPads().length,
      boulderCount: active.filter((o) => o.type === 'boulder').length,
      activeCollectibleCount: collectibles.getActive().length,
    });
  }

  function start() {
    if (started || disposed) return;
    started = true;
    status = 'READY';
    player.setReady(true);
    applySkinAndUpgrades();
    hud?.setCameraLabel(sceneCtx.getCameraPreset().label);
    hud?.setMuted(audio.isMuted());
    hud?.setRayTracing?.(raytracer.isEnabled());
    hud?.hideGameOver();
    hud?.hideHangar();
    hud?.showStart();
    hud?.setHintVisible(true);
    pushHudUpdate();

    sceneCtx.updateCamera(0, 0, 0, {
      speed: CONFIG.BASE_SPEED,
      dashActive: false,
      isDucking: false,
    });
    renderFrame();
    rafId = requestAnimationFrame(tick);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (hintTimeoutId) {
      window.clearTimeout(hintTimeoutId);
      hintTimeoutId = 0;
    }
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    timer.dispose();
    raytracer.dispose();
    weapons.dispose();
    boss.dispose();
    events.dispose();
    particles.dispose();
    collectibles.dispose();
    biomes.dispose();
    audio.dispose();
    sceneCtx.dispose();
  }

  return {
    start,
    startRun,
    restart,
    openHangar,
    selectSkin,
    buyUpgrade,
    triggerBomb,
    getSnapshot,
    dispose,
    switchLane,
    setLane,
    jump,
    setDuck,
    setManualFire,
    toggleAutoFire,
    cycleCamera,
    resetCamera,
    toggleMute,
    toggleRayTracing,
    unlockAudio,
    isReady,
    isGameOver,
  };
}
