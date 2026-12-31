import { CONFIG, laneToX } from './config.js';
import { createDinoModel } from './voxelModels.js';

export function createPlayer(
  scene,
  textures,
  { onJump, onDoubleJump, onLand, onLaneSwitch } = {}
) {
  const dino = createDinoModel(textures);
  scene.add(dino.group);

  let lane = 0;
  let lastLane = 0;
  let lastLaneSwitchAt = 0;
  let x = laneToX(0);
  let y = 0;
  let vx = 0;
  let vy = 0;
  let isGrounded = true;
  let duckHeld = false;
  let isDead = false;
  let isReady = false;
  let megaActive = false;
  let megaScale = 1.0;
  let muzzleFlash = 0;
  let muzzleColor = 0xfef08a;
  let runPhase = 0;
  let idleTime = 0;
  let jumpBufferTimer = 0;
  let roll = 0;
  let squash = 0;
  let fastFallingThisJump = false;
  let doubleJumpEnabled = false;
  let jumpsRemaining = 1;

  function syncModel() {
    dino.group.position.set(x, y, CONFIG.PLAYER_Z);
    dino.setPose({
      runPhase,
      isGrounded,
      isDucking: isGrounded && duckHeld && !isDead && !isReady,
      isDead,
      isReady,
      idleTime,
      roll,
      squash,
      megaScale,
    });
    dino.setMuzzleFlash?.(muzzleFlash, muzzleColor);
  }

  function executeJump({ silent = false, isDouble = false } = {}) {
    vy = isDouble ? CONFIG.JUMP_VELOCITY * 0.94 : CONFIG.JUMP_VELOCITY;
    isGrounded = false;
    fastFallingThisJump = false;
    jumpBufferTimer = 0;
    squash = -0.18;
    if (isDouble) {
      jumpsRemaining = 0;
      if (!silent) onDoubleJump?.();
    } else {
      jumpsRemaining = doubleJumpEnabled ? 1 : 0;
      if (!silent) onJump?.();
    }
  }

  function launch(launchVy = CONFIG.RAMP_LAUNCH_VY) {
    if (isDead || isReady) return;
    vy = launchVy;
    isGrounded = false;
    fastFallingThisJump = false;
    jumpBufferTimer = 0;
    jumpsRemaining = doubleJumpEnabled ? 1 : 0;
    squash = -0.22;
  }

  function setDoubleJumpEnabled(enabled) {
    doubleJumpEnabled = Boolean(enabled);
    if (isGrounded) {
      jumpsRemaining = doubleJumpEnabled ? 2 : 1;
    }
  }

  function setSkin(skinId) {
    dino.setSkin?.(skinId);
  }

  function switchLane(delta) {
    if (isDead || isReady || !Number.isFinite(delta) || delta === 0) {
      return;
    }
    const step = delta > 0 ? 1 : -1;
    const nextLane = Math.max(CONFIG.LANE_MIN, Math.min(CONFIG.LANE_MAX, lane + step));
    if (nextLane !== lane) {
      lastLane = lane;
      lane = nextLane;
      lastLaneSwitchAt = performance.now();
      onLaneSwitch?.(lane, step);
    }
  }

  function setLane(targetLane) {
    if (isDead || isReady || !Number.isFinite(targetLane)) {
      return;
    }
    const clamped = Math.max(CONFIG.LANE_MIN, Math.min(CONFIG.LANE_MAX, Math.round(targetLane)));
    if (clamped !== lane) {
      const step = clamped > lane ? 1 : -1;
      lastLane = lane;
      lane = clamped;
      lastLaneSwitchAt = performance.now();
      onLaneSwitch?.(lane, step);
    }
  }

  function jump(opts) {
    if (isDead || isReady) {
      return;
    }
    if (isGrounded) {
      executeJump(opts);
    } else if (jumpsRemaining > 0) {
      executeJump({ ...opts, isDouble: true });
    } else {
      jumpBufferTimer = CONFIG.JUMP_BUFFER_SEC;
    }
  }

  function setDuck(active) {
    if (isDead || isReady) {
      duckHeld = false;
      return;
    }
    duckHeld = Boolean(active);
  }

  function setDead(dead) {
    isDead = Boolean(dead);
    if (isDead) {
      isReady = false;
      duckHeld = false;
      megaActive = false;
      jumpBufferTimer = 0;
      vy = 0;
      vx = 0;
      roll = 0;
      squash = 0;
      muzzleFlash = 0;
    }
    syncModel();
  }

  function setReady(ready) {
    isReady = Boolean(ready);
    if (isReady) {
      duckHeld = false;
      isDead = false;
    }
    syncModel();
  }

  function setMega(active) {
    megaActive = Boolean(active);
  }

  function triggerMuzzleFlash(colorHex = 0xfef08a) {
    muzzleFlash = 1.0;
    muzzleColor = colorHex;
  }

  function setPowerUpVisuals(opts) {
    dino.setPowerUpVisuals?.(opts);
  }

  function setFirstPerson(enabled) {
    dino.setFirstPersonHidden?.(enabled);
  }

  function update(dt, speed = CONFIG.BASE_SPEED) {
    const safeDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
    if (isDead) {
      syncModel();
      return;
    }

    if (muzzleFlash > 0) {
      muzzleFlash = Math.max(0, muzzleFlash - safeDt * 14);
    }

    const targetScale = megaActive ? CONFIG.MEGA_SCALE : 1.0;
    megaScale += (targetScale - megaScale) * (1 - Math.exp(-9.0 * safeDt));
    if (Math.abs(megaScale - targetScale) < 0.005) {
      megaScale = targetScale;
    }

    if (isReady) {
      idleTime += safeDt;
      squash += (0 - squash) * Math.min(1, safeDt * 12);
      roll += (0 - roll) * Math.min(1, safeDt * 12);
      syncModel();
      return;
    }

    const prevX = x;
    const targetX = laneToX(lane);
    const dx = targetX - x;
    if (dx !== 0) {
      const maxStep = CONFIG.LANE_SWITCH_SPEED * safeDt;
      x = Math.abs(dx) <= maxStep ? targetX : x + Math.sign(dx) * maxStep;
    }
    vx = safeDt > 0 ? (x - prevX) / safeDt : 0;

    // Smooth banking roll into lane switches
    const targetRoll = Math.max(-0.28, Math.min(0.28, (-vx / CONFIG.LANE_SWITCH_SPEED) * 0.28));
    roll += (targetRoll - roll) * (1 - Math.exp(-15 * safeDt));

    // Smoothly relax squash/stretch impulse
    squash += (0 - squash) * (1 - Math.exp(-14 * safeDt));

    if (!isGrounded || vy > 0) {
      if (duckHeld && !isGrounded) {
        fastFallingThisJump = true;
      }
      const gravity =
        duckHeld && !isGrounded
          ? CONFIG.GRAVITY * CONFIG.FAST_FALL_GRAVITY_MULT
          : CONFIG.GRAVITY;

      y += (vy - 0.5 * gravity * safeDt) * safeDt;
      vy -= gravity * safeDt;

      if (y <= 0) {
        y = 0;
        vy = 0;
        isGrounded = true;
        jumpsRemaining = doubleJumpEnabled ? 2 : 1;
        const wasFastFall = fastFallingThisJump;
        fastFallingThisJump = false;
        squash = wasFastFall ? 0.24 : 0.14;
        onLand?.({ x, z: CONFIG.PLAYER_Z, fastFall: wasFastFall });
        if (jumpBufferTimer > 0) {
          executeJump();
        }
      } else {
        jumpBufferTimer = Math.max(0, jumpBufferTimer - safeDt);
      }
    } else if (jumpBufferTimer > 0) {
      executeJump();
    }

    const safeSpeed = Math.max(0, Number.isFinite(speed) ? speed : CONFIG.BASE_SPEED);
    runPhase += safeDt * (safeSpeed * 0.6875);

    syncModel();
  }

  function reset() {
    lane = 0;
    lastLane = 0;
    lastLaneSwitchAt = 0;
    x = laneToX(0);
    y = 0;
    vx = 0;
    vy = 0;
    isGrounded = true;
    duckHeld = false;
    isDead = false;
    isReady = false;
    megaActive = false;
    megaScale = 1.0;
    muzzleFlash = 0;
    runPhase = 0;
    idleTime = 0;
    jumpBufferTimer = 0;
    roll = 0;
    squash = 0;
    fastFallingThisJump = false;
    jumpsRemaining = doubleJumpEnabled ? 2 : 1;
    dino.setPowerUpVisuals?.({
      appleRemaining: 0,
      shieldActive: false,
      magnetRemaining: 0,
      invulnRemaining: 0,
      elapsed: 0,
    });
    syncModel();
  }

  function getHitbox(outBox = {}) {
    const isDucking = isGrounded && duckHeld && !isDead && !isReady;
    const spec = isDucking
      ? CONFIG.HITBOX.DINO_DUCKING
      : CONFIG.HITBOX.DINO_STANDING;
    const scale = Math.max(1.0, megaScale * 0.85);
    outBox.minX = x - spec.halfWidth * scale;
    outBox.maxX = x + spec.halfWidth * scale;
    outBox.minY = y;
    outBox.maxY = y + spec.height * megaScale;
    outBox.minZ = CONFIG.PLAYER_Z - spec.halfDepth * scale;
    outBox.maxZ = CONFIG.PLAYER_Z + spec.halfDepth * scale;
    return outBox;
  }

  function getState() {
    return {
      lane,
      lastLane,
      lastLaneSwitchAt,
      x,
      y,
      vx,
      vy,
      megaScale,
      isGrounded,
      isDucking: isGrounded && duckHeld && !isDead && !isReady,
      isDead,
      isReady,
    };
  }

  syncModel();

  return {
    switchLane,
    setLane,
    jump,
    launch,
    setDoubleJumpEnabled,
    setSkin,
    setDuck,
    setDead,
    setReady,
    setMega,
    triggerMuzzleFlash,
    setPowerUpVisuals,
    setFirstPerson,
    update,
    reset,
    getHitbox,
    getState,
  };
}
