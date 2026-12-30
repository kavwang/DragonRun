import * as THREE from 'three';
import { CONFIG } from './config.js';
import { boxesOverlap } from './collision.js';

const PLAYER_POOL_SIZE = 72;
const ENEMY_POOL_SIZE = 42;

export function createWeaponSystem(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const vulcanGeo = new THREE.BoxGeometry(0.32, 0.32, 0.72);
  const laserGeo = new THREE.BoxGeometry(0.28, 0.30, 3.2);
  const enemyGeo = new THREE.BoxGeometry(1, 1, 1);

  const playerPool = [];
  const enemyPool = [];
  const activePlayer = [];
  const activeEnemy = [];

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
    const mat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    const mesh = new THREE.Mesh(enemyGeo, mat);
    mesh.visible = false;
    group.add(mesh);
    enemyPool.push({
      mesh,
      mat,
      x: 0,
      y: 1.1,
      z: -40,
      prevZ: -40,
      vx: 0,
      vz: CONFIG.ENEMY_BULLET_SPEED,
      size: 0.46,
      age: 0,
      maxAge: 5.5,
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
        // Lv.3 triple piercing plasma beams
        spawnPlayerShot({
          x,
          y: muzzleY,
          z: muzzleZ,
          type: 'laser',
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
    y = 1.2,
    yPos,
    z = -40,
    vx = 0,
    vz = CONFIG.ENEMY_BULLET_SPEED,
    color = 0xf43f5e,
    size = 0.46,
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

    b.mat.color.setHex(color);
    b.mesh.position.set(x, finalY, z);
    b.mesh.scale.setScalar(size);
    b.mesh.rotation.set(0.4, 0.4, 0);
    b.mesh.visible = true;
    activeEnemy.push(b);
    return true;
  }

  function update(
    dt,
    {
      obstacles = [],
      boss = null,
      playerBox = null,
      canCrushBullets = false,
      onHitObstacle,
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

      // Check Boss hit first
      if (bossActive && bossBox && !b.hitIds.has('BOSS')) {
        if (boxesOverlap(bulletBoxScratch, bossBox)) {
          b.hitIds.add('BOSS');
          onHitBoss?.(b.damage, { x: b.x, y: b.y, z: b.z });
          if (!b.pierce) {
            consumed = true;
          }
        }
      }

      // Check active destructible obstacles
      if (!consumed) {
        for (let j = 0; j < obstacles.length; j += 1) {
          const obs = obstacles[j];
          if (!obs || b.hitIds.has(obs.id)) {
            continue;
          }
          obs.getHitbox(targetBoxScratch);
          if (boxesOverlap(bulletBoxScratch, targetBoxScratch)) {
            b.hitIds.add(obs.id);
            onHitObstacle?.(obs, b.damage, { x: b.x, y: b.y, z: b.z });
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

    // Update enemy bullets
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
      b.mesh.rotation.x += safeDt * 7.5;
      b.mesh.rotation.y += safeDt * 6.0;

      if (playerBox) {
        const half = b.size * 0.42;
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
    });
  }

  function reset() {
    for (let i = activePlayer.length - 1; i >= 0; i -= 1) {
      releasePlayerBullet(i);
    }
    clearEnemyBullets();
  }

  function dispose() {
    reset();
    for (let i = 0; i < playerPool.length; i += 1) {
      playerPool[i].mat.dispose();
    }
    for (let i = 0; i < enemyPool.length; i += 1) {
      enemyPool[i].mat.dispose();
    }
    vulcanGeo.dispose();
    laserGeo.dispose();
    enemyGeo.dispose();
    if (group.parent) {
      group.parent.remove(group);
    }
  }

  return {
    firePlayerWeapon,
    fireEnemyBullet,
    update,
    clearEnemyBullets,
    getCounts,
    reset,
    dispose,
  };
}
