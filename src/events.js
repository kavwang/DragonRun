import * as THREE from 'three';
import { CONFIG, laneToX } from './config.js';
import { createMeteorModel } from './voxelModels.js';
import { boxesOverlap } from './collision.js';
import { runRandom } from './rng.js';

const METEOR_POOL_SIZE = 8;

export function createEventManager(scene, textures) {
  const group = new THREE.Group();
  scene.add(group);

  const meteorPool = [];
  const activeMeteors = [];
  const impactBoxScratch = {
    minX: 0,
    maxX: 0,
    minY: 0,
    maxY: 0,
    minZ: 0,
    maxZ: 0,
  };

  for (let i = 0; i < METEOR_POOL_SIZE; i += 1) {
    const model = createMeteorModel(textures);
    model.group.visible = false;
    group.add(model.group);
    meteorPool.push({
      model,
      lane: 0,
      x: 0,
      y: 26,
      z: -12,
      elapsed: 0,
      duration: CONFIG.METEOR_WARN_SEC,
    });
  }

  let feverCharge = 0;
  let feverRemaining = 0;
  let feverGemTimer = 0;
  let feverLanePhase = 0;

  let meteorTimer = 0;
  let meteorSpawnCd = 0;
  let nextMeteorScore = CONFIG.METEOR_SCORE_INTERVAL;

  function addFever(amount) {
    if (feverRemaining > 0) {
      return false;
    }
    feverCharge = Math.min(CONFIG.FEVER_MAX, feverCharge + Math.max(0, amount));
    if (feverCharge >= CONFIG.FEVER_MAX) {
      feverCharge = 0;
      feverRemaining = CONFIG.FEVER_DURATION_SEC;
      feverGemTimer = 0;
      clearMeteors();
      return true;
    }
    return false;
  }

  function isFeverActive() {
    return feverRemaining > 0;
  }

  function getFeverRatio() {
    if (feverRemaining > 0) {
      return Math.max(0, Math.min(1, feverRemaining / CONFIG.FEVER_DURATION_SEC));
    }
    return Math.max(0, Math.min(1, feverCharge / CONFIG.FEVER_MAX));
  }

  function isMeteorActive() {
    return meteorTimer > 0;
  }

  function spawnMeteorWave(onWarn) {
    const lanes = [-1, 0, 1];
    // Pick 1 or 2 lanes (never all 3!)
    for (let i = lanes.length - 1; i > 0; i -= 1) {
      const j = Math.floor(runRandom() * (i + 1));
      const tmp = lanes[i];
      lanes[i] = lanes[j];
      lanes[j] = tmp;
    }
    const count = runRandom() < 0.55 ? 1 : 2;
    let spawned = 0;
    for (let i = 0; i < count; i += 1) {
      if (meteorPool.length === 0) break;
      const m = meteorPool.pop();
      m.lane = lanes[i];
      m.x = laneToX(m.lane);
      m.z = CONFIG.PLAYER_Z - (runRandom() < 0.5 ? 0 : 1.6);
      m.y = 26;
      m.elapsed = 0;
      m.duration = CONFIG.METEOR_WARN_SEC;
      m.model.group.position.set(m.x, m.y, m.z);
      m.model.groundRing.position.y = 0.06 - m.y;
      m.model.group.visible = true;
      activeMeteors.push(m);
      spawned += 1;
    }
    if (spawned > 0) {
      onWarn?.();
    }
  }

  function deferMeteorAfter(score, gap = CONFIG.METEOR_SCORE_INTERVAL) {
    const safeScore = Math.max(0, Number.isFinite(score) ? score : 0);
    if (nextMeteorScore === Infinity) {
      nextMeteorScore = safeScore + gap;
    } else {
      nextMeteorScore = Math.max(nextMeteorScore, safeScore + gap);
    }
  }

  function maybeTriggerMeteor(score, { bossActive = false } = {}) {
    if (bossActive || feverRemaining > 0 || meteorTimer > 0) {
      return false;
    }
    if (score >= nextMeteorScore) {
      // Do not advance early; defer until shower completes
      nextMeteorScore = Infinity;
      meteorTimer = CONFIG.METEOR_DURATION_SEC;
      meteorSpawnCd = 0.4;
      return true;
    }
    return false;
  }

  function clearMeteors() {
    for (let i = activeMeteors.length - 1; i >= 0; i -= 1) {
      const m = activeMeteors[i];
      m.model.group.visible = false;
      meteorPool.push(m);
    }
    activeMeteors.length = 0;
    meteorTimer = 0;
  }

  function update(
    dt,
    {
      score = 0,
      collectibles = null,
      playerBox = null,
      canCrush = false,
      onMeteorWarn,
      onMeteorImpact,
      onMeteorHitPlayer,
    } = {}
  ) {
    const safeDt = Math.max(0, Math.min(dt, 0.05));

    // FEVER Coin Rush ribbon spawner
    if (feverRemaining > 0) {
      feverRemaining = Math.max(0, feverRemaining - safeDt);
      feverGemTimer -= safeDt;
      if (feverGemTimer <= 0 && collectibles) {
        feverGemTimer = 0.16;
        feverLanePhase += 0.55;
        const lane = Math.round(Math.sin(feverLanePhase));
        collectibles.spawnGem(lane, 1.05 + Math.abs(Math.cos(feverLanePhase)) * 0.45, -72);
      }
    }

    // Meteor Shower timer & spawning
    if (meteorTimer > 0) {
      meteorTimer = Math.max(0, meteorTimer - safeDt);
      meteorSpawnCd -= safeDt;
      if (meteorSpawnCd <= 0) {
        spawnMeteorWave(onMeteorWarn);
        meteorSpawnCd = 1.65;
      }
      if (meteorTimer <= 0) {
        nextMeteorScore = Math.max(0, Number.isFinite(score) ? score : 0) + CONFIG.METEOR_SCORE_INTERVAL;
      }
    }

    // Advance active falling meteors
    for (let i = activeMeteors.length - 1; i >= 0; i -= 1) {
      const m = activeMeteors[i];
      m.elapsed += safeDt;
      const t = Math.min(1, m.elapsed / m.duration);
      // Accelerate drop toward the track
      m.y = 26 * (1 - t * t) + 0.5;
      m.model.group.position.set(m.x, m.y, m.z);
      m.model.coreGroup.rotation.x += safeDt * 6;
      m.model.coreGroup.rotation.y += safeDt * 5;
      m.model.groundRing.position.y = 0.06 - m.y;
      const ringScale = 0.72 + Math.sin(m.elapsed * 22) * 0.16 + t * 0.35;
      m.model.groundRing.scale.setScalar(ringScale);

      if (t >= 1) {
        const impactPos = { x: m.x, y: 0.7, z: m.z };
        onMeteorImpact?.(impactPos);

        if (playerBox && !canCrush) {
          impactBoxScratch.minX = m.x - 1.05;
          impactBoxScratch.maxX = m.x + 1.05;
          impactBoxScratch.minY = 0;
          impactBoxScratch.maxY = 2.1;
          impactBoxScratch.minZ = m.z - 1.05;
          impactBoxScratch.maxZ = m.z + 1.05;
          if (boxesOverlap(playerBox, impactBoxScratch)) {
            onMeteorHitPlayer?.(impactPos);
          }
        }

        m.model.group.visible = false;
        meteorPool.push(m);
        const last = activeMeteors.length - 1;
        if (i !== last) activeMeteors[i] = activeMeteors[last];
        activeMeteors.pop();
      }
    }
  }

  function getStatus() {
    return Object.freeze({
      feverActive: feverRemaining > 0,
      feverRatio: getFeverRatio(),
      feverRemaining,
      meteorActive: meteorTimer > 0,
      activeMeteors: activeMeteors.length,
    });
  }

  function getActiveMeteors() {
    return activeMeteors.map((m) => ({
      x: m.x,
      y: m.y,
      z: m.z,
    }));
  }

  function reset() {
    feverCharge = 0;
    feverRemaining = 0;
    feverGemTimer = 0;
    feverLanePhase = 0;
    nextMeteorScore = CONFIG.METEOR_SCORE_INTERVAL;
    clearMeteors();
  }

  function dispose() {
    reset();
    if (group.parent) {
      group.parent.remove(group);
    }
  }

  return {
    addFever,
    isFeverActive,
    getFeverRatio,
    isMeteorActive,
    clearMeteors,
    deferMeteorAfter,
    maybeTriggerMeteor,
    update,
    getStatus,
    getActiveMeteors,
    reset,
    dispose,
  };
}
