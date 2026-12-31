import * as THREE from 'three';
import { CONFIG } from './config.js';
import { boxesOverlap } from './collision.js';
import { createEnemyBulletModel, createMissileModel, createBombShockwaveModel } from './voxelModels.js';

const PLAYER_POOL_SIZE = 72;
const ENEMY_POOL_SIZE = 42;
const MISSILE_POOL_SIZE = 16;

export function canWeaponDamageObstacle(weaponType, weaponLevel, obsType) {
  if (obsType === 'pterosaur') return true;
  if (obsType === 'cactus') return weaponType === 'vulcan';
  if (obsType === 'pipe') return weaponType === 'laser' && (weaponLevel || 1) >= 2;
  return false;
}

export function createWeaponSystem(scene, textures) {
  const group = new THREE.Group();
  scene.add(group);

  const vulcanGeo = new THREE.BoxGeometry(0.32, 0.32, 0.72);
  const laserGeo = new THREE.BoxGeometry(0.28, 0.30, 3.2);

  const playerPool = [];
  const enemyPool = [];
  const missilePool = [];
  const activePlayer = [];
  const activeEnemy = [];
  const activeMissiles = [];

  const shockwave = createBombShockwaveModel();
  group.add(shockwave.mesh);
  let shockwaveTimer = 0;

  const bulletBoxScratch = {
    minX: 0,
    maxX: 0,
    minY: 0,
    maxY: 0,
    minZ: 0,
    maxZ: 0,
  };
  const targetBoxScratch = {
    minX: 0,
    maxX: 0,
    minY: 0,
    maxY: 0,
    minZ: 0,
    maxZ: 0,
  };

  for (let i = 0; i < PLAYER_POOL_SIZE; i += 1) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const mesh = new THREE.Mesh(vulcanGeo, mat);
    mesh.visible = false;
    group.add(mesh);
    playerPool.push({
      mesh,
      mat,
      type: 'vulcan',
      weaponLevel: 1,
      x: 0,
      y: 1.0,
      z: 0,
      prevZ: 0,
      vx: 0,
      vz: -CONFIG.PLAYER_BULLET_SPEED,
      damage: 1,
      pierce: false,
      halfW: 0.38,
      halfH: 0.85,
      halfD: 0.45,
      hitIds: new Set(),
      age: 0,
      maxAge: 2.0,
    });
  }

  for (let i = 0; i < ENEMY_POOL_SIZE; i += 1) {
    const model = createEnemyBulletModel(textures);
    model.group.visible = false;
    group.add(model.group);
    enemyPool.push({
      model,
      mesh: model.group,
      x: 0,
      y: 1.1,
      z: -40,
      prevZ: -40,
      vx: 0,
      vz: CONFIG.ENEMY_BULLET_SPEED,
      size: 0.52,
      age: 0,
      maxAge: 5.5,
    });
  }

  for (let i = 0; i < MISSILE_POOL_SIZE; i += 1) {
    const mesh = createMissileModel();
    mesh.visible = false;
    group.add(mesh);
    missilePool.push({
      mesh,
      x: 0,
      y: 1.2,
      z: 0,
      vx: 0,
      vy: 0,
      vz: -36,
      age: 0,
      maxAge: 3.0,
    });
  }

  function releasePlayerBullet(idx) {
    const b = activePlayer[idx];
    b.mesh.visible = false;
    b.hitIds.clear();
    playerPool.push(b);
    const last = activePlayer.length - 1;
    if (idx !== last) activePlayer[idx] = activePlayer[last];
    activePlayer.pop();
  }

  function releaseEnemyBullet(idx) {
    const b = activeEnemy[idx];
    b.mesh.visible = false;
    enemyPool.push(b);
    const last = activeEnemy.length - 1;
    if (idx !== last) activeEnemy[idx] = activeEnemy[last];
    activeEnemy.pop();
  }

  function spawnPlayerShot({
    x,
    y,
    z,
    vx = 0,
    vz = -CONFIG.PLAYER_BULLET_SPEED,
    type = 'vulcan',
    weaponLevel = 1,
    damage = 1,
    pierce = false,
    scaleX = 1,
    scaleY = 1,
    scaleZ = 1,
    color = 0xf97316,
    halfW = 0.4,
    halfH = 0.85,
    halfD = 0.48,
  }) {
    if (playerPool.length === 0) {
      return;
    }
    const b = playerPool.pop();
    b.type = type;
    b.weaponLevel = weaponLevel;
    b.x = x;
    b.y = y;
    b.z = z;
    b.prevZ = z;
    b.vx = vx;
    b.vz = vz;
    b.damage = damage;
    b.pierce = pierce;
    b.halfW = halfW;
    b.halfH = halfH;
    b.halfD = halfD;
    b.hitIds.clear();
    b.age = 0;
    b.maxAge = 2.0;

    b.mesh.geometry = type === 'laser' ? laserGeo : vulcanGeo;
    b.mat.color.setHex(color);
    b.mesh.position.set(x, y, z);
    b.mesh.scale.set(scaleX, scaleY, scaleZ);
    b.mesh.rotation.y = vx !== 0 ? Math.atan2(-vx, -vz) : 0;
    b.mesh.visible = true;
    activePlayer.push(b);
  }

  function firePlayerWeapon({
    x = 0,
    y = 0,
    z = CONFIG.PLAYER_Z,
    weaponType = 'vulcan',
    weaponLevel = 1,
    isDucking = false,
    megaScale = 1,
  } = {}) {
    const lv = Math.max(1, Math.min(CONFIG.WEAPON_MAX_LEVEL, Math.floor(weaponLevel)));
    const muzzleY = y + (isDucking ? 0.62 : 1.08) * Math.min(1.45, megaScale);
    const muzzleZ = z - 1.05 * Math.min(1.45, megaScale);

    if (weaponType === 'laser') {
      if (lv === 1) {
        spawnPlayerShot({
          x,
          y: muzzleY,
          z: muzzleZ,
          type: 'laser',
          weaponLevel: 1,
          damage: 2,
          pierce: true,
          scaleX: 1.0,
          scaleY: 1.0,
          scaleZ: 1.0,
          color: 0x38bdf8,
          halfW: 0.45,
          halfH: 1.05,
          halfD: 1.5,
        });
      } else if (lv === 2) {
        spawnPlayerShot({
          x,
          y: muzzleY,
          z: muzzleZ,
          type: 'laser',
          weaponLevel: 2,
          damage: 3,
          pierce: true,
          scaleX: 1.75,
          scaleY: 1.35,
          scaleZ: 1.15,
          color: 0x7dd3fc,
          halfW: 0.62,
          halfH: 1.15,
          halfD: 1.7,
        });
      } else {
        spawnPlayerShot({
          x,
          y: muzzleY,
          z: muzzleZ,
          type: 'laser',
          weaponLevel: 3,
          damage: 2.5,
          pierce: true,
          scaleX: 1.45,
          scaleY: 1.25,
          scaleZ: 1.15,
          color: 0xe0f2fe,
          halfW: 0.56,
          halfH: 1.15,
          halfD: 1.7,
        });
        spawnPlayerShot({
          x: x - 0.72,
          y: muzzleY,
          z: muzzleZ,
          vx: -3.2,
          type: 'laser',
          weaponLevel: 3,
          damage: 2.5,
          pierce: true,
          scaleX: 1.05,
          scaleY: 1.05,
          scaleZ: 1.0,
          color: 0x38bdf8,
          halfW: 0.46,
          halfH: 1.05,
          halfD: 1.5,
        });
        spawnPlayerShot({
          x: x + 0.72,
          y: muzzleY,
          z: muzzleZ,
          vx: 3.2,
          type: 'laser',
          weaponLevel: 3,
          damage: 2.5,
          pierce: true,
          scaleX: 1.05,
          scaleY: 1.05,
          scaleZ: 1.0,
          color: 0x38bdf8,
          halfW: 0.46,
          halfH: 1.05,
          halfD: 1.5,
        });
      }
      return 0x38bdf8;
    }

    // Red Vulcan spread cannon
    if (lv === 1) {
      spawnPlayerShot({
        x,
        y: muzzleY,
        z: muzzleZ,
        type: 'vulcan',
        weaponLevel: 1,
        damage: 1,
        pierce: false,
        scaleX: 1.05,
        scaleY: 1.05,
        scaleZ: 1.1,
        color: 0xf97316,
      });
    } else if (lv === 2) {
      spawnPlayerShot({
        x: x - 0.42,
        y: muzzleY,
        z: muzzleZ,
        type: 'vulcan',
        weaponLevel: 2,
        damage: 1,
        pierce: false,
        scaleX: 1.0,
        scaleY: 1.0,
        scaleZ: 1.1,
        color: 0xf97316,
      });
      spawnPlayerShot({
        x: x + 0.42,
        y: muzzleY,
        z: muzzleZ,
        type: 'vulcan',
        weaponLevel: 2,
        damage: 1,
        pierce: false,
        scaleX: 1.0,
        scaleY: 1.0,
        scaleZ: 1.1,
        color: 0xfb923c,
      });
    } else {
      spawnPlayerShot({
        x,
        y: muzzleY,
        z: muzzleZ,
        type: 'vulcan',
        weaponLevel: 3,
        damage: 1.25,
        pierce: false,
        scaleX: 1.25,
        scaleY: 1.2,
        scaleZ: 1.25,
        color: 0xfef08a,
      });
      spawnPlayerShot({
        x: x - 0.45,
        y: muzzleY,
        z: muzzleZ,
        vx: -10.5,
        type: 'vulcan',
        weaponLevel: 3,
        damage: 1,
        pierce: false,
        scaleX: 1.0,
        scaleY: 1.0,
        scaleZ: 1.05,
        color: 0xef4444,
      });
      spawnPlayerShot({
        x: x + 0.45,
        y: muzzleY,
        z: muzzleZ,
        vx: 10.5,
        type: 'vulcan',
        weaponLevel: 3,
        damage: 1,
        pierce: false,
        scaleX: 1.0,
        scaleY: 1.0,
        scaleZ: 1.05,
        color: 0xef4444,
      });
    }
    return 0xf97316;
  }

  function fireEnemyBullet({
    x = 0,
    y = 1.15,
    yPos,
    z = -40,
    vx = 0,
    vz = CONFIG.ENEMY_BULLET_SPEED,
    color = 0xff1e42,
    size = 0.54,
  } = {}) {
    if (enemyPool.length === 0) {
      return false;
    }
    const finalY = yPos !== undefined ? yPos : y;
    const b = enemyPool.pop();
    b.x = x;
    b.y = finalY;
    b.z = z;
    b.prevZ = z;
    b.vx = vx;
    b.vz = vz;
    b.size = size;
    b.age = 0;
    b.maxAge = 5.5;

    b.model.setColor(color);
    b.mesh.position.set(x, finalY, z);
    b.model.coreGroup.scale.setScalar(size / 0.52);
    b.model.groundRing.position.y = 0.05 - finalY;
    b.mesh.visible = true;
    activeEnemy.push(b);
    return true;
  }

  function fireHomingMissiles({ x = 0, y = 0, z = CONFIG.PLAYER_Z } = {}) {
    let fired = 0;
    for (const side of [-1, 1]) {
      if (missilePool.length === 0) break;
      const m = missilePool.pop();
      m.x = x + side * 0.9;
      m.y = y + 1.35;
      m.z = z - 0.6;
      m.vx = side * 12;
      m.vy = 4.5;
      m.vz = -28;
      m.age = 0;
      m.maxAge = 2.8;
      m.mesh.position.set(m.x, m.y, m.z);
      m.mesh.visible = true;
      activeMissiles.push(m);
      fired += 1;
    }
    return fired > 0;
  }

  function triggerBombShockwave(x = 0, z = CONFIG.PLAYER_Z) {
    shockwave.mesh.position.set(x, 0.45, z);
    shockwave.mesh.scale.setScalar(1);
    shockwave.mat.opacity = 0.92;
    shockwave.mesh.visible = true;
    shockwaveTimer = 0.65;
  }

  function update(
    dt,
    {
      obstacles = [],
      drones = [],
      boss = null,
      playerBox = null,
      canCrushBullets = false,
      onHitObstacle,
      onDeflectObstacle,
      onHitDrone,
      onHitBoss,
      onBulletHitPlayer,
      onBulletCrushed,
    } = {}
  ) {
    const safeDt = Math.max(0, Math.min(dt, 0.05));
    const bossActive = boss && boss.isFighting?.();
    const bossBox = bossActive ? boss.getHitbox(targetBoxScratch) : null;

    // Update player bullets
    for (let i = activePlayer.length - 1; i >= 0; i -= 1) {
      const b = activePlayer[i];
      b.age += safeDt;
      b.prevZ = b.z;
      b.x += b.vx * safeDt;
      b.z += b.vz * safeDt;

      if (b.age >= b.maxAge || b.z < CONFIG.SPAWN_Z - 14 || Math.abs(b.x) > 14) {
        releasePlayerBullet(i);
        continue;
      }

      b.mesh.position.set(b.x, b.y, b.z);
      if (b.type === 'vulcan') {
        b.mesh.rotation.z += safeDt * 12;
      }

      bulletBoxScratch.minX = b.x - b.halfW;
      bulletBoxScratch.maxX = b.x + b.halfW;
      bulletBoxScratch.minY = b.y - b.halfH;
      bulletBoxScratch.maxY = b.y + b.halfH;
      bulletBoxScratch.minZ = Math.min(b.prevZ, b.z) - b.halfD;
      bulletBoxScratch.maxZ = Math.max(b.prevZ, b.z) + b.halfD;

      let consumed = false;

      // 1. Check Boss hit (destructible target)
      if (bossActive && bossBox && !b.hitIds.has('BOSS')) {
        if (boxesOverlap(bulletBoxScratch, bossBox)) {
          b.hitIds.add('BOSS');
          onHitBoss?.(b.damage, { x: b.x, y: b.y, z: b.z });
          if (!b.pierce) {
            consumed = true;
          }
        }
      }

      // 2. Check overhead Raiden Supply Drones (destructible bonus target)
      if (!consumed && drones.length > 0) {
        const prevMaxY = bulletBoxScratch.maxY;
        // Allow shots to reach overhead supply drones cleanly
        bulletBoxScratch.maxY = Math.max(prevMaxY, CONFIG.DRONE_Y + 0.9);
        for (let d = 0; d < drones.length; d += 1) {
          const drone = drones[d];
          if (!drone || b.hitIds.has(`DRONE_${drone.id}`)) {
            continue;
          }
          drone.getHitbox(targetBoxScratch);
          if (boxesOverlap(bulletBoxScratch, targetBoxScratch)) {
            b.hitIds.add(`DRONE_${drone.id}`);
            onHitDrone?.(drone, b.damage, { x: b.x, y: drone.y, z: b.z });
            if (!b.pierce) {
              consumed = true;
              break;
            }
          }
        }
        bulletBoxScratch.maxY = prevMaxY;
      }

      // 3. Weapon-vs-Obstacle matchup (skip flat lava floor cracks)
      if (!consumed) {
        for (let j = 0; j < obstacles.length; j += 1) {
          const obs = obstacles[j];
          if (!obs || obs.type === 'lava' || b.hitIds.has(obs.id)) {
            continue;
          }
          obs.getHitbox(targetBoxScratch);
          if (boxesOverlap(bulletBoxScratch, targetBoxScratch)) {
            b.hitIds.add(obs.id);
            const hitInfo = { x: b.x, y: b.y, z: b.z, type: b.type, level: b.weaponLevel };
            if (canWeaponDamageObstacle(b.type, b.weaponLevel, obs.type)) {
              onHitObstacle?.(obs, b.damage, hitInfo);
            } else {
              onDeflectObstacle?.(obs, hitInfo);
            }
            if (!b.pierce) {
              consumed = true;
              break;
            }
          }
        }
      }

      if (consumed) {
        releasePlayerBullet(i);
      }
    }

    // Update homing missiles (lock onto Boss or nearest Supply Drone)
    for (let i = activeMissiles.length - 1; i >= 0; i -= 1) {
      const m = activeMissiles[i];
      m.age += safeDt;
      if (m.age >= m.maxAge || m.z < CONFIG.SPAWN_Z - 12) {
        m.mesh.visible = false;
        missilePool.push(m);
        const last = activeMissiles.length - 1;
        if (i !== last) activeMissiles[i] = activeMissiles[last];
        activeMissiles.pop();
        continue;
      }

      // Acquire nearest target
      let tx = m.x;
      let ty = m.y;
      let tz = m.z - 25;
      let targetKind = null;
      let targetDrone = null;

      if (bossActive && bossBox) {
        tx = (bossBox.minX + bossBox.maxX) * 0.5;
        ty = (bossBox.minY + bossBox.maxY) * 0.5;
        tz = (bossBox.minZ + bossBox.maxZ) * 0.5;
        targetKind = 'boss';
      } else if (drones.length > 0) {
        let bestDist = Infinity;
        for (let d = 0; d < drones.length; d += 1) {
          const dr = drones[d];
          const dist = Math.hypot(dr.x - m.x, dr.z - m.z);
          if (dist < bestDist) {
            bestDist = dist;
            tx = dr.x;
            ty = dr.y;
            tz = dr.z;
            targetDrone = dr;
            targetKind = 'drone';
          }
        }
      }

      const dx = tx - m.x;
      const dy = ty - m.y;
      const dz = tz - m.z;
      const len = Math.max(0.01, Math.hypot(dx, dy, dz));
      const speed = 50;
      const turn = 1 - Math.exp(-7.5 * safeDt);
      m.vx += ((dx / len) * speed - m.vx) * turn;
      m.vy += ((dy / len) * speed - m.vy) * turn;
      m.vz += ((dz / len) * speed - m.vz) * turn;

      m.x += m.vx * safeDt;
      m.y += m.vy * safeDt;
      m.z += m.vz * safeDt;
      m.mesh.position.set(m.x, m.y, m.z);
      m.mesh.rotation.y = Math.atan2(-m.vx, -m.vz);

      bulletBoxScratch.minX = m.x - 0.65;
      bulletBoxScratch.maxX = m.x + 0.65;
      bulletBoxScratch.minY = m.y - 0.65;
      bulletBoxScratch.maxY = m.y + 0.65;
      bulletBoxScratch.minZ = m.z - 0.9;
      bulletBoxScratch.maxZ = m.z + 0.9;

      let hit = false;
      if (targetKind === 'boss' && bossBox && boxesOverlap(bulletBoxScratch, bossBox)) {
        onHitBoss?.(CONFIG.HOMING_DAMAGE, { x: m.x, y: m.y, z: m.z });
        hit = true;
      } else if (targetKind === 'drone' && targetDrone) {
        targetDrone.getHitbox(targetBoxScratch);
        if (boxesOverlap(bulletBoxScratch, targetBoxScratch)) {
          onHitDrone?.(targetDrone, CONFIG.HOMING_DAMAGE, { x: m.x, y: m.y, z: m.z });
          hit = true;
        }
      }

      if (hit) {
        m.mesh.visible = false;
        missilePool.push(m);
        const last = activeMissiles.length - 1;
        if (i !== last) activeMissiles[i] = activeMissiles[last];
        activeMissiles.pop();
      }
    }

    // Update Mega Bomb 3D shockwave ring
    if (shockwaveTimer > 0) {
      shockwaveTimer = Math.max(0, shockwaveTimer - safeDt);
      const t = 1 - shockwaveTimer / 0.65;
      shockwave.mesh.scale.setScalar(1 + t * 38);
      shockwave.mat.opacity = Math.max(0, (1 - t) * 0.9);
      if (shockwaveTimer <= 0) {
        shockwave.mesh.visible = false;
      }
    }

    // Update enemy spiky hazard fireballs
    for (let i = activeEnemy.length - 1; i >= 0; i -= 1) {
      const b = activeEnemy[i];
      b.age += safeDt;
      b.prevZ = b.z;
      b.x += b.vx * safeDt;
      b.z += b.vz * safeDt;

      if (b.age >= b.maxAge || b.z > CONFIG.DESPAWN_Z) {
        releaseEnemyBullet(i);
        continue;
      }

      b.mesh.position.set(b.x, b.y, b.z);
      b.model.coreGroup.rotation.x += safeDt * 7.5;
      b.model.coreGroup.rotation.y += safeDt * 6.0;
      const pulse = 1.0 + Math.sin(b.age * 16) * 0.14;
      b.model.coreGroup.scale.setScalar((b.size / 0.52) * pulse);
      b.model.groundRing.position.y = 0.05 - b.y;
      const ringPulse = 0.9 + Math.sin(b.age * 18) * 0.18;
      b.model.groundRing.scale.setScalar(ringPulse);

      if (playerBox) {
        const half = b.size * 0.44;
        bulletBoxScratch.minX = b.x - half;
        bulletBoxScratch.maxX = b.x + half;
        bulletBoxScratch.minY = b.y - half;
        bulletBoxScratch.maxY = b.y + half;
        bulletBoxScratch.minZ = Math.min(b.prevZ, b.z) - half;
        bulletBoxScratch.maxZ = Math.max(b.prevZ, b.z) + half;

        if (boxesOverlap(bulletBoxScratch, playerBox)) {
          const info = { x: b.x, y: b.y, z: b.z };
          releaseEnemyBullet(i);
          if (canCrushBullets) {
            onBulletCrushed?.(info);
          } else {
            onBulletHitPlayer?.(info);
          }
        }
      }
    }
  }

  function clearEnemyBullets() {
    for (let i = activeEnemy.length - 1; i >= 0; i -= 1) {
      releaseEnemyBullet(i);
    }
  }

  function getCounts() {
    return Object.freeze({
      player: activePlayer.length,
      enemy: activeEnemy.length,
      missiles: activeMissiles.length,
    });
  }

  function getActiveVisuals() {
    const playerShots = activePlayer.map((b) => ({
      x: b.x,
      y: b.y,
      z: b.z,
      type: b.type,
      color: b.mat.color.getHex(),
    }));
    const enemyShots = activeEnemy.map((b) => ({
      x: b.x,
      y: b.y,
      z: b.z,
      size: b.size,
    }));
    const missiles = activeMissiles.map((m) => ({
      x: m.x,
      y: m.y,
      z: m.z,
    }));
    const sw =
      shockwaveTimer > 0
        ? {
            x: shockwave.mesh.position.x,
            z: shockwave.mesh.position.z,
            radius: shockwave.mesh.scale.x,
            opacity: shockwave.mat.opacity,
          }
        : null;
    return { playerShots, enemyShots, missiles, shockwave: sw };
  }

  function reset() {
    for (let i = activePlayer.length - 1; i >= 0; i -= 1) {
      releasePlayerBullet(i);
    }
    for (let i = activeMissiles.length - 1; i >= 0; i -= 1) {
      activeMissiles[i].mesh.visible = false;
      missilePool.push(activeMissiles[i]);
    }
    activeMissiles.length = 0;
    shockwaveTimer = 0;
    shockwave.mesh.visible = false;
    clearEnemyBullets();
  }

  function dispose() {
    reset();
    for (let i = 0; i < playerPool.length; i += 1) {
      playerPool[i].mat.dispose();
    }
    vulcanGeo.dispose();
    laserGeo.dispose();
    if (group.parent) {
      group.parent.remove(group);
    }
  }

  return {
    firePlayerWeapon,
    fireEnemyBullet,
    fireHomingMissiles,
    triggerBombShockwave,
    update,
    clearEnemyBullets,
    getCounts,
    getActiveVisuals,
    reset,
    dispose,
  };
}
