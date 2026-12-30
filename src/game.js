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

  const sceneCtx = createSceneContext(container, {
    onPresetChange: (preset) => {
      hud?.setCameraLabel(preset.label);
      player.setFirstPerson(preset.firstPerson);
      hud?.showCallout(`🎥 ${preset.label}`, 'biome', 900);
    },
    onCanvasTap: () => {
      if (status === 'READY') {
        audio.unlock();
        startRun();
      }
    },
    onSwipe: (dir) => {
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

  const player = createPlayer(sceneCtx.scene, textures, {
    onJump: () => {
      audio.playJump();
      const ps = player.getState();
      particles.spawnRunDust(ps.x, CONFIG.PLAYER_Z, 0xe7d3a8);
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

  const playerBoxScratch = {
    minX: 0,
    maxX: 0,
    minY: 0,
    maxY: 0,
    minZ: 0,
    maxZ: 0,
  };
  const obstacleBoxScratch = {
    minX: 0,
    maxX: 0,
    minY: 0,
    maxY: 0,
    minZ: 0,
    maxZ: 0,
  };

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
  let invulnRemaining = 0;
  let hitStopRemaining = 0;
  let dustTimer = 0;

  // Raiden weapon state
  let weaponType = 'vulcan'; // 'vulcan' | 'laser'
  let weaponLevel = 1;
  let autoFire = true;
  let manualFireHeld = false;
  let fireCooldown = 0;
  let manualDuckHeld = false;
  let swipeDuckHeld = false;
  let swipeDuckRemaining = 0;

  function syncDuckState() {
    const active = manualDuckHeld || swipeDuckHeld || swipeDuckRemaining > 0;
    if (status === 'RUNNING') {
      player.setDuck(active);
    } else if (!active) {
      player.setDuck(false);
    }
  }

  let gameOverAtMs = 0;
  let hintTimeoutId = 0;
  let rafId = 0;
  let started = false;
  let disposed = false;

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
      powerUps: { appleRemaining, shieldActive, magnetRemaining, megaRemaining },
    });
    hud?.updateWeapon({ type: weaponType, level: weaponLevel, autoFire });
    hud?.updateBoss(boss.getStatus());
  }

  function awardComboEvent(basePoints) {
    combo = Math.min(CONFIG.COMBO_MAX, combo + 1);
    if (combo > maxCombo) {
      maxCombo = combo;
    }
    comboTimer = CONFIG.COMBO_DECAY_SEC;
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
        audio.playWeaponUpgrade();
        hud?.showCallout(`MAX POWER! +${CONFIG.MAX_POWER_BONUS}`, 'smash', 1200);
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
    const roll = Math.random();

    if (roll < 0.30) {
      gems += CONFIG.QBLOCK_COIN_BONUS;
      bonusScore += CONFIG.QBLOCK_COIN_BONUS * 30;
      hud?.showCallout(`? 金幣雨 +${CONFIG.QBLOCK_COIN_BONUS} 💎`, 'smash', 1250);
    } else if (roll < 0.52) {
      megaRemaining = CONFIG.MEGA_DURATION_SEC;
      player.setMega(true);
      audio.playMegaMushroom();
      hud?.showCallout('🍄 巨無霸暴走！碾壓一切！', 'combo', 1400);
    } else if (roll < 0.74) {
      applyRaidenCapsule(weaponType);
    } else if (roll < 0.88) {
      shieldActive = true;
      audio.playPowerUp('shield');
      hud?.showCallout('? 獲得鑽石護盾！', 'shield', 1250);
    } else {
      appleRemaining = CONFIG.APPLE_DURATION_SEC;
      audio.playPowerUp('apple');
      hud?.showCallout('? 金蘋果狂暴衝刺！', 'smash', 1250);
    }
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

  function checkQuestionBlockBumps() {
    const qblocks = obstacles.getQuestionBlocks();
    if (qblocks.length === 0) {
      return;
    }
    player.getHitbox(playerBoxScratch);
    // Slightly extend top box slightly so jumps near the block feel generous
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
      if (obs.nearMissChecked) {
        continue;
      }
      if (obs.z > CONFIG.PLAYER_Z + 0.45) {
        obs.nearMissChecked = true;
        const recentSwitchFromObsLane =
          pState.lastLane === obs.lane &&
          now - pState.lastLaneSwitchAt <= 650 &&
          pState.lane !== obs.lane;
        const sameLaneClear = pState.lane === obs.lane;
        const clearedGround = (obs.type === 'cactus' || obs.type === 'pipe') && !pState.isGrounded;
        const clearedPtero = obs.type === 'pterosaur' && pState.isDucking;

        if ((sameLaneClear && (clearedGround || clearedPtero)) || recentSwitchFromObsLane) {
          const gained = awardComboEvent(CONFIG.NEAR_MISS_SCORE);
          audio.playNearMiss(combo);
          hud?.showCallout(`CLOSE CALL! x${combo} +${gained}`, 'combo', 950);
        }
      }
    }
  }

  function handleObstacleCollisions(activeObstacles, pState) {
    player.getHitbox(playerBoxScratch);
    const canCrush = appleRemaining > 0 || megaRemaining > 0;

    for (let i = 0; i < activeObstacles.length; i += 1) {
      const obs = activeObstacles[i];
      if (typeof obs.getSweptHitbox === 'function') {
        obs.getSweptHitbox(obstacleBoxScratch);
      } else {
        obs.getHitbox(obstacleBoxScratch);
      }

      if (!boxesOverlap(playerBoxScratch, obstacleBoxScratch)) {
        continue;
      }

      if (canCrush) {
        const smashed = obstacles.smashById(obs.id);
        if (smashed) {
          const pts = megaRemaining > 0 ? CONFIG.CRUSH_SCORE : CONFIG.SMASH_SCORE;
          particles.spawnSmashDebris(smashed.x, smashed.y, smashed.z, smashed.colorHex, 18);
          bonusScore += pts;
          audio.playSmash();
          sceneCtx.addShake(megaRemaining > 0 ? 0.40 : 0.32);
          hud?.showCallout(
            megaRemaining > 0 ? `CRUSH! +${pts}` : `SMASH! +${pts}`,
            'smash',
            850
          );
          invulnRemaining = Math.max(invulnRemaining, CONFIG.INVULN_AFTER_APPLE_SEC * 0.25);
        }
        continue;
      }

      if (invulnRemaining > 0) {
        continue;
      }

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
    if (disposed) {
      return;
    }
    rafId = requestAnimationFrame(tick);
    timer.update(ts);
    const dt = Math.max(0, Math.min(timer.getDelta(), 0.05));

    if (hitStopRemaining > 0) {
      hitStopRemaining -= dt;
      if (hitStopRemaining <= 0 && status === 'RUNNING') {
        enterGameOver();
      }
      sceneCtx.renderer.render(sceneCtx.scene, sceneCtx.camera);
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
      sceneCtx.renderer.render(sceneCtx.scene, sceneCtx.camera);
      return;
    }

    if (status === 'RUNNING') {
      runElapsed += dt;

      if (appleRemaining > 0) appleRemaining = Math.max(0, appleRemaining - dt);
      if (magnetRemaining > 0) magnetRemaining = Math.max(0, magnetRemaining - dt);
      if (invulnRemaining > 0) invulnRemaining = Math.max(0, invulnRemaining - dt);
      if (swipeDuckRemaining > 0) {
        swipeDuckRemaining = Math.max(0, swipeDuckRemaining - dt);
        if (swipeDuckRemaining <= 0) {
          syncDuckState();
        }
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

      speed = Math.min(
        CONFIG.MAX_SPEED,
        CONFIG.BASE_SPEED + runElapsed * CONFIG.SPEED_ACCEL
      );
      effectiveSpeed = appleRemaining > 0 ? speed * CONFIG.APPLE_SPEED_MULT : speed;
      distance += effectiveSpeed * dt;

      const nextScore = Math.floor(distance * CONFIG.SCORE_RATE) + bonusScore;
      if (nextScore > score) {
        score = nextScore;
      }
      if (score > highScore) {
        highScore = score;
      }

      const milestoneBucket = Math.floor(score / CONFIG.MILESTONE_STEP);
      if (milestoneBucket > lastMilestone && score >= CONFIG.MILESTONE_STEP) {
        lastMilestone = milestoneBucket;
        audio.playMilestone();
        hud?.pulseMilestone();
      }

      // Trigger periodic Raiden Pterosaur King Boss
      if (!boss.isActive() && score >= nextBossThreshold) {
        bossTierCount += 1;
        nextBossThreshold += CONFIG.BOSS_SCORE_STEP;
        boss.spawn(bossTierCount);
        audio.playBossWarning();
        hud?.showCallout(`⚠️ 警告！雷電翼龍王 Lv.${bossTierCount} 來襲！`, 'combo', 2000);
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

      // Raiden weapon firing (Auto-fire OR held manual fire)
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

      obstacles.update(dt, effectiveSpeed, runElapsed, collectibles, {
        weapons,
        bossActive: boss.isActive(),
      });
      boss.update(dt, { weapons, playerLane: pState.lane });

      biomes.update(dt, score, (newBiome) => {
        audio.playBiomeChange();
        hud?.showCallout(`${newBiome.label}`, 'biome', 1500);
      });
      obstacles.setNightGlow(biomes.getNightFactor());

      // Footstep dust particles while running on the ground
      if (pState.isGrounded && !pState.isDead) {
        dustTimer += dt;
        const interval = Math.max(0.055, 0.14 - (effectiveSpeed - CONFIG.BASE_SPEED) * 0.003);
        if (dustTimer >= interval) {
          dustTimer = 0;
          particles.spawnRunDust(
            pState.x,
            CONFIG.PLAYER_Z,
            megaRemaining > 0 ? 0xf87171 : appleRemaining > 0 ? 0xfacc15 : 0xe7d3a8
          );
        }
      }

      player.getHitbox(playerBoxScratch);
      const pickups = collectibles.update(
        dt,
        effectiveSpeed,
        runElapsed,
        pState,
        playerBoxScratch,
        { magnetActive: magnetRemaining > 0 }
      );

      for (let i = 0; i < pickups.gems.length; i += 1) {
        const g = pickups.gems[i];
        gems += 1;
        bonusScore += CONFIG.GEM_SCORE;
        audio.playGem(combo);
        particles.spawnGemBurst(g.x, g.y, g.z, 0x2dd4bf);
      }

      for (let i = 0; i < pickups.powerUps.length; i += 1) {
        const pu = pickups.powerUps[i];
        if (pu.kind === 'raiden') {
          particles.spawnGemBurst(
            pu.x,
            pu.y,
            pu.z,
            pu.weaponType === 'laser' ? 0x38bdf8 : 0xef4444
          );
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
          particles.spawnGemBurst(pu.x, pu.y, pu.z, 0xef4444);
          hud?.showCallout('🧲 啟動寶石磁鐵！', 'combo', 1300);
        }
      }

      checkQuestionBlockBumps();

      let lethalHit = false;
      const canCrush = appleRemaining > 0 || megaRemaining > 0;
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
            weapons.clearEnemyBullets();
            audio.playBossDefeat();
            sceneCtx.addShake(0.75);
            bonusScore += CONFIG.BOSS_REWARD_SCORE;
            gems += 8;
            particles.spawnSmashDebris(res.x, res.y, res.z, 0xf43f5e, 28);
            particles.spawnSmashDebris(res.x, res.y + 0.5, res.z, 0xfacc15, 22);
            collectibles.spawnRaidenCapsule(pState.lane, -65);
            hud?.showCallout(
              `🎉 擊破翼龍王！+${CONFIG.BOSS_REWARD_SCORE} & +8 💎`,
              'smash',
              1800
            );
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
        dashActive: appleRemaining > 0 || megaRemaining > 0,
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

    sceneCtx.renderer.render(sceneCtx.scene, sceneCtx.camera);
  }

  function startRun() {
    if (disposed || status !== 'READY') {
      return false;
    }
    audio.unlock();
    status = 'RUNNING';
    player.setReady(false);
    hud?.hideStart();
    scheduleHintFade();
    audio.playStart();
    player.jump({ silent: true });
    pushHudUpdate();
    return true;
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

  function jump() {
    if (status === 'READY') {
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
    if (manualFireHeld) {
      audio.unlock();
    }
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

  function unlockAudio() {
    audio.unlock();
  }

  function restart({ bypassGuard = false } = {}) {
    if (disposed) {
      return false;
    }
    if (
      status === 'GAME_OVER' &&
      !bypassGuard &&
      performance.now() - gameOverAtMs < CONFIG.RESTART_GUARD_MS
    ) {
      return false;
    }

    audio.unlock();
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
    shieldActive = false;
    magnetRemaining = 0;
    megaRemaining = 0;
    invulnRemaining = 0;
    hitStopRemaining = 0;
    dustTimer = 0;
    weaponType = 'vulcan';
    weaponLevel = 1;
    fireCooldown = 0;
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
    particles.reset();
    biomes.reset();
    obstacles.setNightGlow(0);
    player.reset();
    player.setFirstPerson(sceneCtx.getCameraPreset().firstPerson);
    sceneCtx.updateCamera(0, 0, 0, {
      speed: CONFIG.BASE_SPEED,
      dashActive: false,
      isDucking: false,
    });

    hud?.hideStart();
    hud?.hideGameOver();
    pushHudUpdate();
    sceneCtx.renderer.render(sceneCtx.scene, sceneCtx.camera);
    return true;
  }

  function getSnapshot() {
    const pState = player.getState();
    const pBox = player.getHitbox({
      minX: 0,
      maxX: 0,
      minY: 0,
      maxY: 0,
      minZ: 0,
      maxZ: 0,
    });
    const active = obstacles.getActive();
    const serializedObstacles = active.map((obs) => {
      const box = {
        minX: 0,
        maxX: 0,
        minY: 0,
        maxY: 0,
        minZ: 0,
        maxZ: 0,
      };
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

    return Object.freeze({
      mode: 'PLAY',
      state: status,
      status,
      score,
      highScore,
      gems,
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
      muted: audio.isMuted(),
      weapon: Object.freeze({ type: weaponType, level: weaponLevel }),
      autoFire,
      megaRemaining,
      boss: boss.getStatus(),
      bulletCounts: weapons.getCounts(),
      powerUps: Object.freeze({
        appleRemaining,
        shieldActive,
        magnetRemaining,
        megaRemaining,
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
      activeCollectibleCount: collectibles.getActive().length,
    });
  }

  function start() {
    if (started || disposed) {
      return;
    }
    started = true;
    status = 'READY';
    player.setReady(true);
    hud?.setCameraLabel(sceneCtx.getCameraPreset().label);
    hud?.setMuted(audio.isMuted());
    hud?.hideGameOver();
    hud?.showStart();
    hud?.setHintVisible(true);
    pushHudUpdate();

    sceneCtx.updateCamera(0, 0, 0, {
      speed: CONFIG.BASE_SPEED,
      dashActive: false,
      isDucking: false,
    });
    sceneCtx.renderer.render(sceneCtx.scene, sceneCtx.camera);
    rafId = requestAnimationFrame(tick);
  }

  function dispose() {
    if (disposed) {
      return;
    }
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
    weapons.dispose();
    boss.dispose();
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
    getSnapshot,
    dispose,
    switchLane,
    jump,
    setDuck,
    setManualFire,
    toggleAutoFire,
    cycleCamera,
    resetCamera,
    toggleMute,
    unlockAudio,
    isReady,
    isGameOver,
  };
}
