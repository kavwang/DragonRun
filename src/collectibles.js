import * as THREE from 'three';
import { CONFIG, laneToX } from './config.js';
import {
  createGemModel,
  createPowerUpModel,
  createMegaMushroomModel,
  createRaidenCapsuleModel,
  createPickupBeacon,
} from './voxelModels.js';
import { boxesOverlap } from './collision.js';

const POWERUP_KINDS = ['apple', 'shield', 'magnet', 'mushroom', 'raiden'];

const BEACON_COLORS = {
  apple: 0xfacc15,
  shield: 0x38bdf8,
  magnet: 0xa855f7,
  mushroom: 0x4ade80,
  raiden: 0xfacc15,
};

export function createCollectibleManager(scene, textures) {
  const group = new THREE.Group();
  scene.add(group);

  const gemPool = [];
  const powerUpPools = {
    apple: [],
    shield: [],
    magnet: [],
    mushroom: [],
    raiden: [],
  };
  const activeEntries = [];
  const itemBoxScratch = {
    minX: 0,
    maxX: 0,
    minY: 0,
    maxY: 0,
    minZ: 0,
    maxZ: 0,
  };

  let nextId = 1;

  function createPooledGem() {
    const mesh = createGemModel(textures);
    mesh.visible = false;
    group.add(mesh);
    return {
      id: 0,
      category: 'gem',
      kind: 'gem',
      weaponType: null,
      lane: 0,
      x: 0,
      baseY: 1.0,
      y: 1.0,
      z: CONFIG.SPAWN_Z,
      phase: 0,
      flipTimer: 0,
      magnetized: false,
      mesh,
      spinMesh: mesh.userData.spinTarget ?? mesh,
      groundRing: mesh.userData.groundRing ?? null,
      beacon: null,
      model: null,
    };
  }

  function createPooledPowerUp(kind) {
    const wrapper = new THREE.Group();
    let inner;
    let model = null;
    if (kind === 'mushroom') {
      inner = createMegaMushroomModel(textures);
    } else if (kind === 'raiden') {
      model = createRaidenCapsuleModel();
      inner = model.group;
    } else {
      inner = createPowerUpModel(kind);
    }
    inner.scale.multiplyScalar(1.18);
    wrapper.add(inner);

    const beacon = createPickupBeacon(BEACON_COLORS[kind] ?? 0x2dd4bf);
    wrapper.add(beacon.group);

    wrapper.visible = false;
    group.add(wrapper);
    return {
      id: 0,
      category: 'powerup',
      kind,
      weaponType: kind === 'raiden' ? 'vulcan' : null,
      lane: 0,
      x: 0,
      baseY: 1.35,
      y: 1.35,
      z: CONFIG.SPAWN_Z,
      phase: 0,
      flipTimer: 0,
      magnetized: false,
      mesh: wrapper,
      spinMesh: inner,
      groundRing: beacon.groundRing,
      beacon,
      model,
    };
  }

  for (let i = 0; i < 36; i += 1) {
    gemPool.push(createPooledGem());
  }
  for (const kind of POWERUP_KINDS) {
    for (let i = 0; i < 3; i += 1) {
      powerUpPools[kind].push(createPooledPowerUp(kind));
    }
  }

  function releaseEntry(entry) {
    entry.mesh.visible = false;
    entry.magnetized = false;
    if (entry.category === 'gem') {
      gemPool.push(entry);
    } else {
      powerUpPools[entry.kind].push(entry);
    }
  }

  function spawnGem(lane, y = 1.0, z = CONFIG.SPAWN_Z) {
    const entry = gemPool.length > 0 ? gemPool.pop() : createPooledGem();
    entry.id = nextId;
    nextId += 1;
    entry.lane = lane;
    entry.x = laneToX(lane);
    entry.baseY = y;
    entry.y = y;
    entry.z = z;
    entry.phase = Math.random() * Math.PI * 2;
    entry.flipTimer = 0;
    entry.magnetized = false;
    entry.mesh.position.set(entry.x, entry.y, entry.z);
    if (entry.groundRing) {
      entry.groundRing.position.y = 0.05 - entry.y;
    }
    entry.mesh.visible = true;
    activeEntries.push(entry);
    return entry;
  }

  function spawnGemArc(lane, centerZ, peakY = 2.95) {
    const offsets = [-3.2, 0, 3.2];
    const heights = [Math.max(1.5, peakY - 0.85), peakY, Math.max(1.5, peakY - 0.85)];
    for (let i = 0; i < offsets.length; i += 1) {
      spawnGem(lane, heights[i], centerZ + offsets[i]);
    }
  }

  function spawnGemLine(lane, centerZ, y = 0.72, count = 3, spacing = 2.5) {
    const startOffset = -((count - 1) * spacing) * 0.5;
    for (let i = 0; i < count; i += 1) {
      spawnGem(lane, y, centerZ + startOffset + i * spacing);
    }
  }

  function spawnPowerUp(kind, lane, z = CONFIG.SPAWN_Z, { initialWeaponType = null } = {}) {
    const safeKind = POWERUP_KINDS.includes(kind)
      ? kind
      : POWERUP_KINDS[Math.floor(Math.random() * POWERUP_KINDS.length)];
    const pool = powerUpPools[safeKind];
    const entry = pool.length > 0 ? pool.pop() : createPooledPowerUp(safeKind);
    entry.id = nextId;
    nextId += 1;
    entry.lane = lane;
    entry.x = laneToX(lane);
    entry.baseY = 1.35;
    entry.y = 1.35;
    entry.z = z;
    entry.phase = Math.random() * Math.PI * 2;
    entry.flipTimer = 0;
    entry.magnetized = false;
    if (safeKind === 'raiden') {
      entry.weaponType = initialWeaponType || (Math.random() < 0.5 ? 'vulcan' : 'laser');
      entry.model?.setWeaponType?.(entry.weaponType);
      entry.beacon?.setColor?.(entry.weaponType === 'laser' ? 0x38bdf8 : 0xfacc15);
    } else {
      entry.weaponType = null;
    }
    entry.mesh.position.set(entry.x, entry.y, entry.z);
    if (entry.groundRing) {
      entry.groundRing.position.y = 0.05 - entry.y;
    }
    entry.mesh.visible = true;
    activeEntries.push(entry);
    return entry;
  }

  function spawnRaidenCapsule(lane, z = CONFIG.SPAWN_Z, initialWeaponType = null) {
    return spawnPowerUp('raiden', lane, z, { initialWeaponType });
  }

  function spawnMushroom(lane, z = CONFIG.SPAWN_Z) {
    return spawnPowerUp('mushroom', lane, z);
  }

  function update(
    dt,
    speed,
    runElapsed,
    playerState,
    playerBox,
    { magnetActive = false, magnetRange = CONFIG.MAGNET_RANGE } = {}
  ) {
    const safeDt = Math.max(0, Math.min(dt, 0.05));
    const dz = Math.max(0, speed) * safeDt;
    const collectedGems = [];
    const collectedPowerUps = [];

    const px = playerState ? playerState.x : 0;
    const py = (playerState ? playerState.y : 0) + (playerState?.isDucking ? 0.5 : 1.0);
    const pz = CONFIG.PLAYER_Z;

    for (let i = activeEntries.length - 1; i >= 0; i -= 1) {
      const entry = activeEntries[i];
      entry.z += dz;

      // Flip Raiden weapon capsule between vulcan & laser
      if (entry.kind === 'raiden') {
        entry.flipTimer += safeDt;
        if (entry.flipTimer >= CONFIG.CAPSULE_FLIP_SEC) {
          entry.flipTimer = 0;
          entry.weaponType = entry.weaponType === 'vulcan' ? 'laser' : 'vulcan';
          entry.model?.setWeaponType?.(entry.weaponType);
          entry.beacon?.setColor?.(entry.weaponType === 'laser' ? 0x38bdf8 : 0xfacc15);
        }
      }

      // Magnet pulls nearby gems smoothly toward the dinosaur
      if (entry.category === 'gem' && magnetActive) {
        const dist = Math.hypot(px - entry.x, py - entry.y, pz - entry.z);
        if (dist < magnetRange && entry.z < CONFIG.PLAYER_Z + 4) {
          entry.magnetized = true;
          const pullRate = 1 - Math.exp(-12 * safeDt);
          entry.x += (px - entry.x) * pullRate;
          entry.baseY += (py - entry.baseY) * pullRate;
          entry.z += (pz - entry.z) * (pullRate * 0.65);
        }
      }

      if (entry.z > CONFIG.DESPAWN_Z) {
        releaseEntry(entry);
        const lastIdx = activeEntries.length - 1;
        if (i !== lastIdx) activeEntries[i] = activeEntries[lastIdx];
        activeEntries.pop();
        continue;
      }

      const bob = Math.sin(runElapsed * 3.8 + entry.phase) * 0.14;
      entry.y = entry.baseY + bob;
      entry.mesh.position.set(entry.x, entry.y, entry.z);
      entry.spinMesh.rotation.y = runElapsed * (entry.category === 'gem' ? 2.8 : 2.1) + entry.phase;
      if (entry.groundRing) {
        entry.groundRing.position.y = 0.05 - entry.y;
      }

      const spec = entry.category === 'gem' ? CONFIG.HITBOX.GEM : CONFIG.HITBOX.POWERUP;
      itemBoxScratch.minX = entry.x - spec.halfWidth;
      itemBoxScratch.maxX = entry.x + spec.halfWidth;
      itemBoxScratch.minY = entry.y - spec.halfHeight;
      itemBoxScratch.maxY = entry.y + spec.halfHeight;
      itemBoxScratch.minZ = entry.z - spec.halfDepth;
      itemBoxScratch.maxZ = entry.z + spec.halfDepth;

      if (playerBox && boxesOverlap(playerBox, itemBoxScratch)) {
        const info = {
          id: entry.id,
          kind: entry.kind,
          weaponType: entry.weaponType,
          x: entry.x,
          y: entry.y,
          z: entry.z,
        };
        if (entry.category === 'gem') {
          collectedGems.push(info);
        } else {
          collectedPowerUps.push(info);
        }
        releaseEntry(entry);
        const lastIdx = activeEntries.length - 1;
        if (i !== lastIdx) activeEntries[i] = activeEntries[lastIdx];
        activeEntries.pop();
      }
    }

    return { gems: collectedGems, powerUps: collectedPowerUps };
  }

  function getActive() {
    return activeEntries.map((e) =>
      Object.freeze({
        id: e.id,
        category: e.category,
        kind: e.kind,
        weaponType: e.weaponType,
        lane: e.lane,
        x: e.x,
        y: e.y,
        z: e.z,
      })
    );
  }

  function reset() {
    for (let i = activeEntries.length - 1; i >= 0; i -= 1) {
      releaseEntry(activeEntries[i]);
    }
    activeEntries.length = 0;
    nextId = 1;
  }

  function dispose() {
    reset();
    if (group.parent) {
      group.parent.remove(group);
    }
  }

  return {
    spawnGem,
    spawnGemArc,
    spawnGemLine,
    spawnPowerUp,
    spawnRaidenCapsule,
    spawnMushroom,
    update,
    getActive,
    reset,
    dispose,
  };
}
