import * as THREE from 'three';
import { CONFIG, laneToX } from './config.js';
import {
  createCactusModel,
  createPterosaurModel,
  createPipeModel,
  createQuestionBlockModel,
  createSupplyDroneModel,
  createRampModel,
  createBoostPadModel,
  createBoulderModel,
  createLavaCrackModel,
} from './voxelModels.js';
import { runRandom } from './rng.js';

const CACTUS_HITBOX_SPECS = [
  CONFIG.HITBOX.CACTUS_SMALL,
  CONFIG.HITBOX.CACTUS_TALL,
  CONFIG.HITBOX.CACTUS_CLUSTER,
];

const BASE_PTERO_Y = 1.85;
const LANES = [-1, 0, 1];
const POWERUP_KINDS = ['raiden', 'mushroom', 'apple', 'shield', 'magnet'];

function shuffleLanes(out) {
  out[0] = LANES[0];
  out[1] = LANES[1];
  out[2] = LANES[2];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(runRandom() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function computeWaveGap(speed, bossActive = false) {
  const minGap = 21 + speed * 0.62;
  const maxGap = 31 + speed * 0.85;
  const base = minGap + runRandom() * (maxGap - minGap);
  return bossActive ? base * 1.75 : base;
}

function destroyColorForType(type) {
  if (type === 'pterosaur') return 0x9c4d7e;
  if (type === 'pipe') return 0x22c55e;
  if (type === 'lava') return 0xf97316;
  return 0x3b8c32;
}

export function createObstacleManager(scene, textures) {
  const obstacleGroup = new THREE.Group();
  scene.add(obstacleGroup);

  const cactusPools = [[], [], []];
  const pteroPool = [];
  const pipePool = [];
  const qblockPool = [];
  const dronePool = [];
  const rampPool = [];
  const boostPool = [];
  const boulderPool = [];
  const lavaPool = [];
  const allPteros = [];
  const activeEntries = [];
  const activeQBlocks = [];
  const activeDrones = [];
  const activeRamps = [];
  const activeBoosts = [];
  const laneScratch = [-1, 0, 1];

  let nextId = 1;
  let waveCount = 0;
  let pterosaurSpawnedThisRun = false;
  let distanceSinceLastWave = 0;
  let nextWaveGap = 0;
  let nightGlowFactor = 0;
  let lastPowerUpWave = 0;
  let lastQBlockWave = 0;
  let lastDroneWave = 0;
  let lastTerrainWave = 0;
  let pteroFireCooldown = 1.8;

  function createEntryRecord({ type, variant, mesh, model, hitboxSpec }) {
    const maxHp = CONFIG.OBSTACLE_HP[type] ?? 2;
    const entry = {
      id: 0,
      type,
      variant,
      lane: 0,
      x: 0,
      y: 0,
      z: CONFIG.SPAWN_Z,
      prevZ: CONFIG.SPAWN_Z,
      phaseOffset: 0,
      active: false,
      nearMissChecked: false,
      hasFired: false,
      hp: maxHp,
      maxHp,
      hitFlash: 0,
      mesh,
      model,
      hitboxSpec,
      api: null,
    };

    entry.api = {
      get id() {
        return entry.id;
      },
      get type() {
        return entry.type;
      },
      get lane() {
        return entry.lane;
      },
      get x() {
        return entry.x;
      },
      get y() {
        return entry.y;
      },
      get z() {
        return entry.z;
      },
      get hp() {
        return entry.hp;
      },
      get mesh() {
        return entry.mesh;
      },
      get nearMissChecked() {
        return entry.nearMissChecked;
      },
      set nearMissChecked(v) {
        entry.nearMissChecked = Boolean(v);
      },
      getHitbox(outBox = {}) {
        const spec = entry.hitboxSpec;
        if (entry.type === 'pterosaur') {
          const yOffset = entry.y - BASE_PTERO_Y;
          outBox.minX = entry.x - spec.halfWidth;
          outBox.maxX = entry.x + spec.halfWidth;
          outBox.minY = spec.minY + yOffset;
          outBox.maxY = spec.maxY + yOffset;
          outBox.minZ = entry.z - spec.halfDepth;
          outBox.maxZ = entry.z + spec.halfDepth;
        } else {
          outBox.minX = entry.x - spec.halfWidth;
          outBox.maxX = entry.x + spec.halfWidth;
          outBox.minY = spec.minY;
          outBox.maxY = spec.maxY;
          outBox.minZ = entry.z - spec.halfDepth;
          outBox.maxZ = entry.z + spec.halfDepth;
        }
        return outBox;
      },
      getSweptHitbox(outBox = {}) {
        entry.api.getHitbox(outBox);
        const spec = entry.hitboxSpec;
        outBox.minZ = Math.min(entry.prevZ, entry.z) - spec.halfDepth;
        outBox.maxZ = Math.max(entry.prevZ, entry.z) + spec.halfDepth;
        return outBox;
      },
    };

    return entry;
  }

  function createPooledCactus(variant) {
    const mesh = createCactusModel(variant, textures);
    mesh.visible = false;
    obstacleGroup.add(mesh);
    return createEntryRecord({
      type: 'cactus',
      variant,
      mesh,
      model: null,
      hitboxSpec: CACTUS_HITBOX_SPECS[variant],
    });
  }

  function createPooledPterosaur() {
    const model = createPterosaurModel(textures);
    model.setNightGlow?.(nightGlowFactor);
    model.group.visible = false;
    obstacleGroup.add(model.group);
    allPteros.push(model);
    return createEntryRecord({
      type: 'pterosaur',
      variant: 0,
      mesh: model.group,
      model,
      hitboxSpec: CONFIG.HITBOX.PTEROSAUR,
    });
  }

  function createPooledPipe() {
    const model = createPipeModel(textures);
    model.group.visible = false;
    obstacleGroup.add(model.group);
    return createEntryRecord({
      type: 'pipe',
      variant: 0,
      mesh: model.group,
      model,
      hitboxSpec: CONFIG.HITBOX.PIPE,
    });
  }

  function createPooledQBlock() {
    const model = createQuestionBlockModel(textures);
    model.group.visible = false;
    obstacleGroup.add(model.group);
    const qb = {
      id: 0,
      lane: 0,
      x: 0,
      y: CONFIG.QUESTION_BLOCK_Y,
      z: CONFIG.SPAWN_Z,
      used: false,
      bounceTimer: 0,
      model,
      mesh: model.group,
      api: null,
    };
    qb.api = {
      get id() {
        return qb.id;
      },
      get lane() {
        return qb.lane;
      },
      get used() {
        return qb.used;
      },
      get x() {
        return qb.x;
      },
      get y() {
        return qb.y;
      },
      get z() {
        return qb.z;
      },
      getHitbox(outBox = {}) {
        const s = CONFIG.HITBOX.QUESTION_BLOCK;
        outBox.minX = qb.x - s.halfWidth;
        outBox.maxX = qb.x + s.halfWidth;
        outBox.minY = qb.y - s.halfHeight;
        outBox.maxY = qb.y + s.halfHeight;
        outBox.minZ = qb.z - s.halfDepth;
        outBox.maxZ = qb.z + s.halfDepth;
        return outBox;
      },
    };
    return qb;
  }

  for (let v = 0; v < 3; v += 1) {
    for (let i = 0; i < 6; i += 1) {
      cactusPools[v].push(createPooledCactus(v));
    }
  }
  for (let i = 0; i < 8; i += 1) {
    pteroPool.push(createPooledPterosaur());
  }
  for (let i = 0; i < 6; i += 1) {
    pipePool.push(createPooledPipe());
  }
  function createPooledDrone() {
    const model = createSupplyDroneModel(textures);
    model.group.visible = false;
    obstacleGroup.add(model.group);
    const dr = {
      id: 0,
      lane: 0,
      x: 0,
      y: CONFIG.DRONE_Y,
      z: CONFIG.SPAWN_Z,
      hp: CONFIG.DRONE_HP,
      hitFlash: 0,
      model,
      mesh: model.group,
      api: null,
    };
    dr.api = {
      get id() { return dr.id; },
      get lane() { return dr.lane; },
      get x() { return dr.x; },
      get y() { return dr.y; },
      get z() { return dr.z; },
      get hp() { return dr.hp; },
      getHitbox(outBox = {}) {
        const s = CONFIG.HITBOX.DRONE;
        outBox.minX = dr.x - s.halfWidth;
        outBox.maxX = dr.x + s.halfWidth;
        outBox.minY = dr.y - s.halfHeight;
        outBox.maxY = dr.y + s.halfHeight;
        outBox.minZ = dr.z - s.halfDepth;
        outBox.maxZ = dr.z + s.halfDepth;
        return outBox;
      },
    };
    return dr;
  }

  for (let i = 0; i < 6; i += 1) {
    qblockPool.push(createPooledQBlock());
  }
  function createPooledBoulder() {
    const model = createBoulderModel(textures);
    model.group.visible = false;
    obstacleGroup.add(model.group);
    const rec = createEntryRecord({
      type: 'boulder',
      variant: 0,
      mesh: model.group,
      model,
      hitboxSpec: CONFIG.HITBOX.BOULDER,
    });
    rec.baseX = 0;
    rec.swayPhase = 0;
    return rec;
  }

  function createPooledLava() {
    const model = createLavaCrackModel(textures);
    model.group.visible = false;
    obstacleGroup.add(model.group);
    return createEntryRecord({
      type: 'lava',
      variant: 0,
      mesh: model.group,
      model,
      hitboxSpec: CONFIG.HITBOX.LAVA_CRACK,
    });
  }

  function createPooledRamp() {
    const mesh = createRampModel();
    mesh.visible = false;
    obstacleGroup.add(mesh);
    const r = { id: 0, lane: 0, x: 0, z: CONFIG.SPAWN_Z, used: false, mesh, api: null };
    r.api = {
      get id() { return r.id; },
      get lane() { return r.lane; },
      get x() { return r.x; },
      get z() { return r.z; },
      get used() { return r.used; },
      set used(v) { r.used = Boolean(v); },
      getHitbox(outBox = {}) {
        const s = CONFIG.HITBOX.RAMP;
        outBox.minX = r.x - s.halfWidth;
        outBox.maxX = r.x + s.halfWidth;
        outBox.minY = s.minY;
        outBox.maxY = s.maxY;
        outBox.minZ = r.z - s.halfDepth;
        outBox.maxZ = r.z + s.halfDepth;
        return outBox;
      },
    };
    return r;
  }

  function createPooledBoostPad() {
    const mesh = createBoostPadModel();
    mesh.visible = false;
    obstacleGroup.add(mesh);
    const p = { id: 0, lane: 0, x: 0, z: CONFIG.SPAWN_Z, used: false, mesh, api: null };
    p.api = {
      get id() { return p.id; },
      get lane() { return p.lane; },
      get x() { return p.x; },
      get z() { return p.z; },
      get used() { return p.used; },
      set used(v) { p.used = Boolean(v); },
      getHitbox(outBox = {}) {
        const s = CONFIG.HITBOX.BOOST_PAD;
        outBox.minX = p.x - s.halfWidth;
        outBox.maxX = p.x + s.halfWidth;
        outBox.minY = s.minY;
        outBox.maxY = s.maxY;
        outBox.minZ = p.z - s.halfDepth;
        outBox.maxZ = p.z + s.halfDepth;
        return outBox;
      },
    };
    return p;
  }

  for (let i = 0; i < 4; i += 1) {
    dronePool.push(createPooledDrone());
  }
  for (let i = 0; i < 4; i += 1) {
    boulderPool.push(createPooledBoulder());
    rampPool.push(createPooledRamp());
    boostPool.push(createPooledBoostPad());
  }
  for (let i = 0; i < 6; i += 1) {
    lavaPool.push(createPooledLava());
  }

  function acquireCactus(variant) {
    const pool = cactusPools[variant];
    return pool.length > 0 ? pool.pop() : createPooledCactus(variant);
  }

  function acquirePterosaur() {
    return pteroPool.length > 0 ? pteroPool.pop() : createPooledPterosaur();
  }

  function acquirePipe() {
    return pipePool.length > 0 ? pipePool.pop() : createPooledPipe();
  }

  function acquireQBlock() {
    return qblockPool.length > 0 ? qblockPool.pop() : createPooledQBlock();
  }

  function setEntryFlash(entry, amount) {
    if (entry.model?.setHitFlash) {
      entry.model.setHitFlash(amount);
    } else if (entry.mesh?.userData?.setHitFlash) {
      entry.mesh.userData.setHitFlash(amount);
    }
  }

  function releaseEntry(entry) {
    entry.active = false;
    entry.nearMissChecked = false;
    entry.hasFired = false;
    entry.hitFlash = 0;
    setEntryFlash(entry, 0);
    entry.mesh.visible = false;
    entry.mesh.scale.set(1, 1, 1);
    if (entry.type === 'pterosaur') {
      pteroPool.push(entry);
    } else if (entry.type === 'pipe') {
      pipePool.push(entry);
    } else if (entry.type === 'boulder') {
      boulderPool.push(entry);
    } else if (entry.type === 'lava') {
      lavaPool.push(entry);
    } else {
      cactusPools[entry.variant].push(entry);
    }
  }

  function releaseQBlock(qb) {
    qb.used = false;
    qb.bounceTimer = 0;
    qb.model.setUsed(false);
    qb.model.setBounce(0);
    qb.mesh.visible = false;
    qblockPool.push(qb);
  }

  function acquireDrone() {
    return dronePool.length > 0 ? dronePool.pop() : createPooledDrone();
  }

  function releaseDrone(dr) {
    dr.hitFlash = 0;
    dr.model.updateAnimation(0, 0);
    dr.mesh.visible = false;
    dronePool.push(dr);
  }

  function spawnDrone(lane, zPos) {
    const dr = acquireDrone();
    dr.id = nextId;
    nextId += 1;
    dr.lane = lane;
    dr.x = laneToX(lane);
    dr.y = CONFIG.DRONE_Y;
    dr.z = zPos;
    dr.hp = CONFIG.DRONE_HP;
    dr.hitFlash = 0;
    dr.mesh.position.set(dr.x, dr.y, dr.z);
    dr.mesh.visible = true;
    activeDrones.push(dr);
    return dr;
  }

  function spawnRamp(lane, zPos, collectibles) {
    const r = rampPool.length > 0 ? rampPool.pop() : createPooledRamp();
    r.id = nextId;
    nextId += 1;
    r.lane = lane;
    r.x = laneToX(lane);
    r.z = zPos;
    r.used = false;
    r.mesh.position.set(r.x, 0, r.z);
    r.mesh.visible = true;
    activeRamps.push(r);
    if (collectibles) {
      collectibles.spawnGem(lane, 3.6, zPos - 5.5);
      collectibles.spawnGem(lane, 4.4, zPos - 9.0);
      collectibles.spawnGem(lane, 3.8, zPos - 12.5);
    }
    return r;
  }

  function spawnBoostPad(lane, zPos) {
    const p = boostPool.length > 0 ? boostPool.pop() : createPooledBoostPad();
    p.id = nextId;
    nextId += 1;
    p.lane = lane;
    p.x = laneToX(lane);
    p.z = zPos;
    p.used = false;
    p.mesh.position.set(p.x, 0, p.z);
    p.mesh.visible = true;
    activeBoosts.push(p);
    return p;
  }

  function spawnBoulder(zPos) {
    const entry = boulderPool.length > 0 ? boulderPool.pop() : createPooledBoulder();
    entry.id = nextId;
    nextId += 1;
    entry.lane = 0;
    entry.baseX = 0;
    entry.x = 0;
    entry.y = 0;
    entry.z = zPos;
    entry.prevZ = zPos;
    entry.swayPhase = runRandom() * Math.PI * 2;
    entry.active = true;
    entry.nearMissChecked = false;
    entry.mesh.position.set(0, 0, zPos);
    entry.mesh.visible = true;
    activeEntries.push(entry);
    return entry;
  }

  function spawnLavaCrack(lane, zPos) {
    const entry = lavaPool.length > 0 ? lavaPool.pop() : createPooledLava();
    entry.id = nextId;
    nextId += 1;
    entry.lane = lane;
    entry.x = laneToX(lane);
    entry.y = 0;
    entry.z = zPos;
    entry.prevZ = zPos;
    entry.active = true;
    entry.nearMissChecked = false;
    entry.mesh.position.set(entry.x, 0, entry.z);
    entry.mesh.visible = true;
    activeEntries.push(entry);
    return entry;
  }

  function spawnObstacle(
    kind,
    lane,
    zPos,
    animElapsed,
    { forcedVariant = null, scaleY = 1.0 } = {}
  ) {
    let entry;
    let yPos = 0;
    if (kind === 'pterosaur') {
      entry = acquirePterosaur();
      yPos = BASE_PTERO_Y + runRandom() * 0.06;
      entry.phaseOffset = runRandom() * Math.PI * 2;
      entry.model.updateAnimation(animElapsed + entry.phaseOffset);
      entry.mesh.scale.set(1, 1, 1);
      pterosaurSpawnedThisRun = true;
    } else if (kind === 'pipe') {
      entry = acquirePipe();
      yPos = 0;
      entry.mesh.scale.set(1, 1, 1);
    } else {
      const variant = forcedVariant !== null ? forcedVariant : Math.floor(runRandom() * 3);
      entry = acquireCactus(variant);
      yPos = 0;
      entry.mesh.scale.set(1, scaleY, 1);
    }

    entry.id = nextId;
    nextId += 1;
    entry.lane = lane;
    entry.x = laneToX(lane);
    entry.y = yPos;
    entry.z = zPos;
    entry.prevZ = zPos;
    entry.hp = entry.maxHp;
    entry.hitFlash = 0;
    entry.hasFired = false;
    entry.nearMissChecked = false;
    entry.active = true;
    setEntryFlash(entry, 0);
    entry.mesh.position.set(entry.x, entry.y, entry.z);
    entry.mesh.visible = true;
    activeEntries.push(entry);
    return entry;
  }

  function spawnQuestionBlock(lane, zPos) {
    const qb = acquireQBlock();
    qb.id = nextId;
    nextId += 1;
    qb.lane = lane;
    qb.x = laneToX(lane);
    qb.y = CONFIG.QUESTION_BLOCK_Y;
    qb.z = zPos;
    qb.used = false;
    qb.bounceTimer = 0;
    qb.model.setUsed(false);
    qb.model.setBounce(0);
    qb.mesh.position.set(qb.x, qb.y, qb.z);
    qb.mesh.visible = true;
    activeQBlocks.push(qb);
    return qb;
  }

  function maybeSpawnPowerUp(collectibles, clearLane, zPos, shieldChanceBonus = 0) {
    if (!collectibles || waveCount < 3) {
      return;
    }
    if (waveCount - lastPowerUpWave >= 5 || (waveCount - lastPowerUpWave >= 4 && runRandom() < 0.5)) {
      const kind =
        shieldChanceBonus > 0 && runRandom() < shieldChanceBonus
          ? 'shield'
          : POWERUP_KINDS[Math.floor(runRandom() * POWERUP_KINDS.length)];
      collectibles.spawnPowerUp(kind, clearLane, zPos - 7.5);
      lastPowerUpWave = waveCount;
    }
  }

  function spawnWave(
    animElapsed,
    collectibles,
    bossActive = false,
    feverActive = false,
    { biomeId = 'desert', shieldChanceBonus = 0 } = {}
  ) {
    waveCount += 1;
    shuffleLanes(laneScratch);
    const spawnZ = CONFIG.SPAWN_Z;

    // During FEVER Coin Rush, spawn zero lethal obstacles — only fun ramps & boost pads!
    if (feverActive) {
      if (waveCount % 2 === 0) {
        spawnBoostPad(laneScratch[0], spawnZ);
      }
      return;
    }

    // During boss fight keep waves light & readable (1 obstacle + helpful ? blocks / capsules)
    if (bossActive) {
      const kind = runRandom() < 0.45 ? 'pipe' : 'cactus';
      spawnObstacle(kind, laneScratch[0], spawnZ, animElapsed);
      if (waveCount - lastQBlockWave >= 2) {
        spawnQuestionBlock(laneScratch[2], spawnZ - 6);
        lastQBlockWave = waveCount;
      } else if (collectibles && runRandom() < 0.55) {
        collectibles.spawnRaidenCapsule(laneScratch[1], spawnZ - 4);
      }
      return;
    }

    // Starting wave 4, mix in structured solvable 3-lane formations
    const useStructured = waveCount >= 4 && runRandom() < 0.36;

    if (useStructured) {
      const roll = runRandom();
      if (roll < 0.34) {
        // Jump wall: 3 low jumpable cacti across all 3 lanes
        for (const lane of LANES) {
          spawnObstacle('cactus', lane, spawnZ, animElapsed, {
            forcedVariant: 0,
            scaleY: 0.72,
          });
        }
        collectibles?.spawnGemArc?.(laneScratch[0], spawnZ, 2.95);
        return;
      }

      if (roll < 0.66) {
        // Duck wave: 3 mid-altitude pterosaurs across all 3 lanes
        for (const lane of LANES) {
          spawnObstacle('pterosaur', lane, spawnZ, animElapsed);
        }
        collectibles?.spawnGemLine?.(laneScratch[0], spawnZ, 0.65, 3, 2.4);
        return;
      }

      // Choice wall: 1 pterosaur (duck), 1 Mario pipe (shoot/jump), 1 small cactus
      spawnObstacle('pterosaur', laneScratch[0], spawnZ, animElapsed);
      spawnObstacle('pipe', laneScratch[1], spawnZ, animElapsed);
      spawnObstacle('cactus', laneScratch[2], spawnZ, animElapsed, {
        forcedVariant: 0,
        scaleY: 0.72,
      });
      if (runRandom() < 0.6) {
        collectibles?.spawnGemArc?.(laneScratch[2], spawnZ, 2.95);
      } else {
        collectibles?.spawnGemLine?.(laneScratch[0], spawnZ, 0.65, 3, 2.2);
      }
      return;
    }

    // Classic 1- or 2-lane waves with biome-specific mechanics
    const laneCount = runRandom() < 0.5 ? 1 : 2;
    let includePtero = false;
    if (waveCount === 1) {
      includePtero = false;
    } else if (waveCount === 2) {
      includePtero = runRandom() < (biomeId === 'night' ? 0.66 : 0.45);
    } else if (waveCount === 3) {
      includePtero = !pterosaurSpawnedThisRun || runRandom() < (biomeId === 'night' ? 0.66 : 0.55);
    } else {
      includePtero = runRandom() < (biomeId === 'night' ? 0.66 : 0.38);
    }

    if (includePtero) {
      spawnObstacle('pterosaur', laneScratch[0], spawnZ, animElapsed);
      if (runRandom() < 0.65) {
        collectibles?.spawnGemLine?.(laneScratch[0], spawnZ, 0.68, 3, 2.2);
      }
      if (laneCount === 2) {
        const r = runRandom();
        const secondPteroCutoff = biomeId === 'night' ? 0.52 : 0.30;
        const secondType = r < secondPteroCutoff ? 'pterosaur' : r < 0.68 ? 'pipe' : 'cactus';
        spawnObstacle(secondType, laneScratch[1], spawnZ, animElapsed);
      }
    } else {
      for (let i = 0; i < laneCount; i += 1) {
        const kind = waveCount >= 2 && runRandom() < 0.32 ? 'pipe' : 'cactus';
        spawnObstacle(kind, laneScratch[i], spawnZ, animElapsed);
      }
      if (runRandom() < 0.55) {
        collectibles?.spawnGemArc?.(laneScratch[0], spawnZ, 3.0);
      }
    }

    // Nether biome: spawn 1-2 jumpable molten lava cracks (never blocking all 3 lanes!)
    if (biomeId === 'nether' && waveCount >= 2 && runRandom() < 0.72) {
      const crackCount = runRandom() < 0.45 ? 2 : 1;
      for (let k = 0; k < crackCount; k += 1) {
        const crackLane = laneScratch[2 - k];
        spawnLavaCrack(crackLane, spawnZ - 6.5 - k * 2.5);
      }
    }

    // Mesa biome: extra rolling boulders for dynamic dodging
    if (biomeId === 'mesa' && waveCount % 2 === 0 && runRandom() < 0.6) {
      spawnBoulder(spawnZ - 11);
    }

    const freeLane = laneScratch[2];
    if (waveCount >= 2 && waveCount - lastQBlockWave >= 2) {
      spawnQuestionBlock(freeLane, spawnZ - 6.5);
      lastQBlockWave = waveCount;
    } else if (waveCount >= 2 && runRandom() < 0.42) {
      collectibles?.spawnGemLine?.(freeLane, spawnZ - 4, 1.05, 3, 2.6);
    }
    if (waveCount >= 2 && waveCount - lastDroneWave >= 4) {
      spawnDrone(laneScratch[1], spawnZ - 8);
      lastDroneWave = waveCount;
    }
    if (waveCount >= 2 && waveCount - lastTerrainWave >= 3) {
      lastTerrainWave = waveCount;
      const tRoll = runRandom();
      const rampCut = biomeId === 'mesa' ? 0.24 : 0.42;
      const boostCut = biomeId === 'mesa' ? 0.38 : 0.78;
      if (tRoll < rampCut) {
        spawnRamp(freeLane, spawnZ - 5, collectibles);
      } else if (tRoll < boostCut) {
        spawnBoostPad(freeLane, spawnZ - 4);
      } else {
        spawnBoulder(spawnZ - 9);
      }
    }
    maybeSpawnPowerUp(collectibles, freeLane, spawnZ, shieldChanceBonus);
  }

  function update(
    dt,
    speed = CONFIG.BASE_SPEED,
    runElapsed = 0,
    collectibles = null,
    {
      weapons = null,
      bossActive = false,
      feverActive = false,
      meteorActive = false,
      biomeId = 'desert',
      shieldChanceBonus = 0,
    } = {}
  ) {
    const safeDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
    const safeSpeed = Math.max(0, Number.isFinite(speed) ? speed : CONFIG.BASE_SPEED);
    const safeElapsed = Math.max(0, Number.isFinite(runElapsed) ? runElapsed : 0);
    const dz = safeSpeed * safeDt;

    if (pteroFireCooldown > 0) {
      pteroFireCooldown -= safeDt;
    }

    for (let i = activeEntries.length - 1; i >= 0; i -= 1) {
      const entry = activeEntries[i];
      entry.prevZ = entry.z;
      entry.z += dz;

      if (entry.hitFlash > 0) {
        entry.hitFlash = Math.max(0, entry.hitFlash - safeDt * 7.5);
        setEntryFlash(entry, entry.hitFlash);
      }

      if (entry.z > CONFIG.DESPAWN_Z) {
        releaseEntry(entry);
        const lastIdx = activeEntries.length - 1;
        if (i !== lastIdx) {
          activeEntries[i] = activeEntries[lastIdx];
        }
        activeEntries.pop();
      } else {
        entry.mesh.position.z = entry.z;
        if (entry.type === 'boulder') {
          entry.x = Math.sin(safeElapsed * CONFIG.BOULDER_SWAY_SPEED + entry.swayPhase) * CONFIG.LANE_WIDTH;
          entry.lane = Math.max(-1, Math.min(1, Math.round(entry.x / CONFIG.LANE_WIDTH)));
          entry.mesh.position.x = entry.x;
          entry.model.spinMesh.rotation.x += safeDt * 6.5;
        } else if (entry.type === 'lava') {
          entry.model.updateAnimation(safeElapsed);
        } else if (entry.type === 'pterosaur') {
          entry.model.updateAnimation(safeElapsed + entry.phaseOffset);
          // Occasional Raiden-style fireball from approaching pterosaurs
          if (
            weapons &&
            !bossActive &&
            !entry.hasFired &&
            pteroFireCooldown <= 0 &&
            entry.z > -76 &&
            entry.z < -36 &&
            waveCount >= 3
          ) {
            entry.hasFired = true;
            pteroFireCooldown = biomeId === 'night' ? 1.45 : 2.2;
            weapons.fireEnemyBullet({
              x: entry.x,
              yPos: 1.08,
              z: entry.z + 1.2,
              vz: Math.max(CONFIG.ENEMY_BULLET_SPEED, safeSpeed * 1.18),
              color: 0xff1e42,
              size: 0.56,
            });
          }
        }
      }
    }

    // Update floating Mario ? blocks
    for (let i = activeQBlocks.length - 1; i >= 0; i -= 1) {
      const qb = activeQBlocks[i];
      qb.z += dz;
      if (qb.bounceTimer > 0) {
        qb.bounceTimer = Math.max(0, qb.bounceTimer - safeDt);
        const t = qb.bounceTimer / 0.24;
        qb.model.setBounce(Math.sin(t * Math.PI) * 0.55);
      } else {
        qb.model.setBounce(0);
      }
      if (qb.z > CONFIG.DESPAWN_Z) {
        releaseQBlock(qb);
        const lastIdx = activeQBlocks.length - 1;
        if (i !== lastIdx) activeQBlocks[i] = activeQBlocks[lastIdx];
        activeQBlocks.pop();
      } else {
        qb.mesh.position.z = qb.z;
      }
    }

    // Update overhead Raiden Supply Drones (non-lethal shootable bonus carriers)
    for (let i = activeDrones.length - 1; i >= 0; i -= 1) {
      const dr = activeDrones[i];
      dr.z += dz * 0.78;
      if (dr.hitFlash > 0) {
        dr.hitFlash = Math.max(0, dr.hitFlash - safeDt * 7.5);
      }
      if (dr.z > CONFIG.DESPAWN_Z) {
        releaseDrone(dr);
        const lastIdx = activeDrones.length - 1;
        if (i !== lastIdx) activeDrones[i] = activeDrones[lastIdx];
        activeDrones.pop();
      } else {
        dr.y = CONFIG.DRONE_Y + Math.sin(safeElapsed * 3.4 + dr.id) * 0.18;
        dr.mesh.position.set(dr.x, dr.y, dr.z);
        dr.model.updateAnimation(safeElapsed, dr.hitFlash);
      }
    }

    // Update Jump Ramps & Boost Pads
    for (let i = activeRamps.length - 1; i >= 0; i -= 1) {
      const r = activeRamps[i];
      r.z += dz;
      if (r.z > CONFIG.DESPAWN_Z) {
        r.mesh.visible = false;
        rampPool.push(r);
        const last = activeRamps.length - 1;
        if (i !== last) activeRamps[i] = activeRamps[last];
        activeRamps.pop();
      } else {
        r.mesh.position.z = r.z;
      }
    }

    for (let i = activeBoosts.length - 1; i >= 0; i -= 1) {
      const p = activeBoosts[i];
      p.z += dz;
      if (p.z > CONFIG.DESPAWN_Z) {
        p.mesh.visible = false;
        boostPool.push(p);
        const last = activeBoosts.length - 1;
        if (i !== last) activeBoosts[i] = activeBoosts[last];
        activeBoosts.pop();
      } else {
        p.mesh.position.z = p.z;
      }
    }

    distanceSinceLastWave += dz;
    if (waveCount === 0 || distanceSinceLastWave >= nextWaveGap) {
      spawnWave(safeElapsed, collectibles, bossActive, feverActive, { biomeId, shieldChanceBonus });
      distanceSinceLastWave = 0;
      const baseGap = computeWaveGap(safeSpeed, bossActive);
      nextWaveGap = meteorActive ? baseGap * 1.4 : baseGap;
    }
  }

  function removeActiveAt(idx) {
    const entry = activeEntries[idx];
    const info = {
      id: entry.id,
      type: entry.type,
      x: entry.x,
      y: entry.type === 'pterosaur' ? entry.y : 0.9,
      z: entry.z,
      colorHex: destroyColorForType(entry.type),
    };
    releaseEntry(entry);
    const lastIdx = activeEntries.length - 1;
    if (idx !== lastIdx) {
      activeEntries[idx] = activeEntries[lastIdx];
    }
    activeEntries.pop();
    return info;
  }

  function smashById(id) {
    for (let i = activeEntries.length - 1; i >= 0; i -= 1) {
      if (activeEntries[i].id === id) {
        return removeActiveAt(i);
      }
    }
    return null;
  }

  function damageById(id, dmg = 1) {
    for (let i = activeEntries.length - 1; i >= 0; i -= 1) {
      const entry = activeEntries[i];
      if (entry.id !== id) continue;
      entry.hp -= Math.max(0, dmg);
      entry.hitFlash = 1.0;
      setEntryFlash(entry, 1.0);
      if (entry.hp <= 0) {
        const info = removeActiveAt(i);
        return { hit: true, destroyed: true, ...info };
      }
      return {
        hit: true,
        destroyed: false,
        id: entry.id,
        type: entry.type,
        x: entry.x,
        y: entry.type === 'pterosaur' ? entry.y : 0.9,
        z: entry.z,
        colorHex: destroyColorForType(entry.type),
      };
    }
    return { hit: false, destroyed: false };
  }

  function bumpQuestionBlock(id) {
    for (let i = 0; i < activeQBlocks.length; i += 1) {
      const qb = activeQBlocks[i];
      if (qb.id === id && !qb.used) {
        qb.used = true;
        qb.bounceTimer = 0.24;
        qb.model.setUsed(true);
        return { bumped: true, x: qb.x, y: qb.y, z: qb.z };
      }
    }
    return { bumped: false };
  }

  function setNightGlow(factor = 0) {
    nightGlowFactor = Math.max(0, Math.min(1, factor));
    for (let i = 0; i < allPteros.length; i += 1) {
      allPteros[i].setNightGlow?.(nightGlowFactor);
    }
  }

  function getActive() {
    const result = new Array(activeEntries.length);
    for (let i = 0; i < activeEntries.length; i += 1) {
      result[i] = activeEntries[i].api;
    }
    return result;
  }

  function getQuestionBlocks() {
    const result = new Array(activeQBlocks.length);
    for (let i = 0; i < activeQBlocks.length; i += 1) {
      result[i] = activeQBlocks[i].api;
    }
    return result;
  }

  function damageDroneById(id, dmg = 1) {
    for (let i = activeDrones.length - 1; i >= 0; i -= 1) {
      const dr = activeDrones[i];
      if (dr.id !== id) continue;
      dr.hp -= Math.max(0, dmg);
      dr.hitFlash = 1.0;
      dr.model.updateAnimation(0, 1.0);
      if (dr.hp <= 0) {
        const info = {
          hit: true,
          destroyed: true,
          id: dr.id,
          lane: dr.lane,
          x: dr.x,
          y: dr.y,
          z: dr.z,
        };
        releaseDrone(dr);
        const lastIdx = activeDrones.length - 1;
        if (i !== lastIdx) activeDrones[i] = activeDrones[lastIdx];
        activeDrones.pop();
        return info;
      }
      return {
        hit: true,
        destroyed: false,
        id: dr.id,
        lane: dr.lane,
        x: dr.x,
        y: dr.y,
        z: dr.z,
      };
    }
    return { hit: false, destroyed: false };
  }

  function getDrones() {
    const result = new Array(activeDrones.length);
    for (let i = 0; i < activeDrones.length; i += 1) {
      result[i] = activeDrones[i].api;
    }
    return result;
  }

  function clearAllLethal() {
    const removed = [];
    for (let i = activeEntries.length - 1; i >= 0; i -= 1) {
      removed.push(removeActiveAt(i));
    }
    return removed;
  }

  function getRamps() {
    return activeRamps.map((r) => r.api);
  }

  function getBoostPads() {
    return activeBoosts.map((p) => p.api);
  }

  function reset() {
    for (let i = activeEntries.length - 1; i >= 0; i -= 1) {
      releaseEntry(activeEntries[i]);
    }
    activeEntries.length = 0;
    for (let i = activeQBlocks.length - 1; i >= 0; i -= 1) {
      releaseQBlock(activeQBlocks[i]);
    }
    activeQBlocks.length = 0;
    for (let i = activeDrones.length - 1; i >= 0; i -= 1) {
      releaseDrone(activeDrones[i]);
    }
    activeDrones.length = 0;
    for (let i = activeRamps.length - 1; i >= 0; i -= 1) {
      activeRamps[i].mesh.visible = false;
      rampPool.push(activeRamps[i]);
    }
    activeRamps.length = 0;
    for (let i = activeBoosts.length - 1; i >= 0; i -= 1) {
      activeBoosts[i].mesh.visible = false;
      boostPool.push(activeBoosts[i]);
    }
    activeBoosts.length = 0;
    nextId = 1;
    waveCount = 0;
    pterosaurSpawnedThisRun = false;
    distanceSinceLastWave = 0;
    nextWaveGap = 0;
    lastPowerUpWave = 0;
    lastQBlockWave = 0;
    lastDroneWave = 0;
    lastTerrainWave = 0;
    pteroFireCooldown = 1.8;
  }

  return {
    update,
    smashById,
    clearAllLethal,
    damageById,
    damageDroneById,
    bumpQuestionBlock,
    setNightGlow,
    getActive,
    getQuestionBlocks,
    getDrones,
    getRamps,
    getBoostPads,
    reset,
  };
}
