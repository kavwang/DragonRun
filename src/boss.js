import * as THREE from 'three';
import { CONFIG, laneToX } from './config.js';
import {
  createBossModel,
  createTurtleBossModel,
  createEnderBossModel,
  createMagmaBossModel,
} from './voxelModels.js';
import { boxesOverlap } from './collision.js';
import { runRandom } from './rng.js';

const BOSS_DEFS = [
  { id: 'ptero', label: '👑 雷電翼龍王' },
  { id: 'turtle', label: '🐢 庫巴裝甲巨龜' },
  { id: 'ender', label: '🐉 終界雷射魔龍' },
  { id: 'magma', label: '🔥 熔岩地獄魔龍' },
];

export function createBossManager(scene, textures) {
  const models = [
    createBossModel(textures),
    createTurtleBossModel(),
    createEnderBossModel(),
    createMagmaBossModel(),
  ];
  for (const m of models) {
    m.group.visible = false;
    scene.add(m.group);
  }

  // Reusable telegraphed lane laser beams (Ender & Magma bosses)
  const beamGroup = new THREE.Group();
  scene.add(beamGroup);
  const beamWarnGeo = new THREE.BoxGeometry(1.4, 0.06, 40);
  const beamBoltGeo = new THREE.BoxGeometry(1.25, 2.2, 40);
  const beams = [-1, 0, 1].map((lane) => {
    const warnMat = new THREE.MeshBasicMaterial({
      color: 0xd946ef,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const boltMat = new THREE.MeshBasicMaterial({
      color: 0xf5d0fe,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const warnMesh = new THREE.Mesh(beamWarnGeo, warnMat);
    warnMesh.position.set(laneToX(lane), 0.06, -14);
    warnMesh.visible = false;
    const boltMesh = new THREE.Mesh(beamBoltGeo, boltMat);
    boltMesh.position.set(laneToX(lane), 1.15, -14);
    boltMesh.visible = false;
    beamGroup.add(warnMesh, boltMesh);
    return {
      lane,
      warnMesh,
      warnMat,
      boltMesh,
      boltMat,
      phase: 'IDLE', // 'IDLE' | 'WARN' | 'FIRE'
      timer: 0,
    };
  });

  const beamBoxScratch = {
    minX: 0,
    maxX: 0,
    minY: 0,
    maxY: 0,
    minZ: -34,
    maxZ: 6,
  };

  // Reusable telegraphed Jump/Duck full-width sweep attacks
  const sweepGeo = new THREE.BoxGeometry(9.2, 0.88, 0.85);
  const sweepWarnGeo = new THREE.BoxGeometry(9.2, 0.14, 0.55);
  const sweeps = [
    {
      kind: 'lowWave',
      y: 0.52,
      minY: 0,
      maxY: 1.05,
      colorHex: 0xf97316,
      mesh: new THREE.Mesh(
        sweepGeo,
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9, depthWrite: false })
      ),
      warnMesh: new THREE.Mesh(
        sweepWarnGeo,
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.65, depthWrite: false })
      ),
      phase: 'IDLE', // 'IDLE' | 'WARN' | 'TRAVEL'
      timer: 0,
      z: -32,
      speed: 26,
    },
    {
      kind: 'highSweep',
      y: 1.78,
      minY: 1.18,
      maxY: 2.35,
      colorHex: 0x22d3ee,
      mesh: new THREE.Mesh(
        sweepGeo,
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.88, depthWrite: false })
      ),
      warnMesh: new THREE.Mesh(
        sweepWarnGeo,
        new THREE.MeshBasicMaterial({ color: 0xf0abfc, transparent: true, opacity: 0.65, depthWrite: false })
      ),
      phase: 'IDLE',
      timer: 0,
      z: -32,
      speed: 28,
    },
  ];
  for (const sw of sweeps) {
    sw.mesh.visible = false;
    sw.warnMesh.visible = false;
    beamGroup.add(sw.mesh, sw.warnMesh);
  }

  let state = 'INACTIVE'; // 'INACTIVE' | 'ENTERING' | 'FIGHTING' | 'RETREATING'
  let tier = 0;
  let variantIndex = 0;
  let hp = 0;
  let maxHp = CONFIG.BOSS_BASE_HP;
  let x = 0;
  let y = 3.2;
  let z = -95;
  let elapsed = 0;
  let fightTimer = 0;
  let fireCooldown = 1.6;
  let patternIndex = 0;
  let hitFlash = 0;
  let critFlash = 0;

  function activeModel() {
    return models[variantIndex];
  }

  function clearBeams() {
    for (const b of beams) {
      b.phase = 'IDLE';
      b.timer = 0;
      b.warnMesh.visible = false;
      b.boltMesh.visible = false;
    }
    for (const sw of sweeps) {
      sw.phase = 'IDLE';
      sw.timer = 0;
      sw.mesh.visible = false;
      sw.warnMesh.visible = false;
    }
  }

  function triggerSweep(kind) {
    const sw = sweeps.find((item) => item.kind === kind);
    if (!sw || sw.phase !== 'IDLE') return false;
    sw.phase = 'WARN';
    sw.timer = 0.95;
    sw.z = z + 2.2;
    sw.speed = 25 + tier * 2;
    sw.mesh.visible = false;
    sw.warnMesh.position.set(0, sw.y, sw.z);
    sw.warnMesh.visible = true;
    return true;
  }

  function triggerLaneLaser(lane, colorHex = 0xd946ef) {
    const b = beams.find((item) => item.lane === lane);
    if (!b || b.phase !== 'IDLE') return false;
    b.phase = 'WARN';
    b.timer = 1.0;
    b.warnMat.color.setHex(colorHex);
    b.boltMat.color.setHex(colorHex === 0xd946ef ? 0xf5d0fe : 0xfed7aa);
    b.warnMesh.visible = true;
    b.boltMesh.visible = false;
    return true;
  }

  function spawn(nextTier) {
    tier = Math.max(1, Math.floor(nextTier));
    variantIndex = (tier - 1) % BOSS_DEFS.length;
    maxHp = CONFIG.BOSS_BASE_HP + (tier - 1) * CONFIG.BOSS_HP_SCALE;
    hp = maxHp;
    state = 'ENTERING';
    x = 0;
    y = 4.6;
    z = -95;
    elapsed = 0;
    fightTimer = 0;
    fireCooldown = 1.5;
    patternIndex = 0;
    hitFlash = 0;
    critFlash = 0;
    clearBeams();

    for (let i = 0; i < models.length; i += 1) {
      models[i].group.visible = i === variantIndex;
    }
    activeModel().group.position.set(x, y, z);
  }

  function isActive() {
    return state !== 'INACTIVE';
  }

  function isFighting() {
    return state === 'FIGHTING';
  }

  function damage(amount, hitPos = null) {
    if (state !== 'FIGHTING') {
      return { defeated: false, crit: false, finalDmg: 0, hp, maxHp, x, y, z };
    }
    const isCrit = Boolean(hitPos && Math.abs(hitPos.x - x) <= 1.25);
    const baseDmg = Math.max(0, amount);
    const finalDmg = isCrit ? baseDmg * 2.0 : baseDmg;
    hp = Math.max(0, hp - finalDmg);
    hitFlash = 1.0;
    if (isCrit) {
      critFlash = 1.0;
    }
    if (hp <= 0) {
      state = 'INACTIVE';
      activeModel().group.visible = false;
      clearBeams();
      return { defeated: true, crit: isCrit, finalDmg, hp: 0, maxHp, x, y, z, tier };
    }
    return { defeated: false, crit: isCrit, finalDmg, hp, maxHp, x, y, z, tier };
  }

  function firePattern(weapons, playerLane, onLaserFire, onBossAttackWarn) {
    const def = BOSS_DEFS[variantIndex];
    const pattern = patternIndex % 4;
    patternIndex += 1;
    const baseSpeed = CONFIG.ENEMY_BULLET_SPEED + Math.min(10, (tier - 1) * 2.2);

    if (pattern === 3) {
      const kind = runRandom() < 0.5 ? 'lowWave' : 'highSweep';
      if (triggerSweep(kind)) {
        onBossAttackWarn?.(kind);
        return;
      }
    }

    if (def.id === 'turtle') {
      // Bowser-style armored turtle: rolling ground fire + wide mortar orbs + low shockwave
      if (pattern === 0) {
        if (triggerSweep('lowWave')) {
          onBossAttackWarn?.('lowWave');
        }
      } else if (pattern === 1) {
        const safe = [-1, 0, 1][Math.floor(runRandom() * 3)];
        for (const lane of [-1, 0, 1]) {
          if (lane === safe) continue;
          weapons.fireEnemyBullet({
            x: laneToX(lane),
            yPos: 1.1,
            z: z + 2.4,
            vz: baseSpeed * 1.08,
            color: 0xd90429,
            size: 0.68,
          });
        }
      } else {
        weapons.fireEnemyBullet({
          x: laneToX(playerLane),
          yPos: 1.05,
          z: z + 2.6,
          vz: baseSpeed * 1.16,
          color: 0xff1e42,
          size: 0.80,
        });
      }
      return;
    }

    if (def.id === 'ender' || def.id === 'magma') {
      const beamColor = def.id === 'ender' ? 0xd946ef : 0xf97316;
      if (pattern === 0) {
        // Telegraphed plasma laser beam down player's lane!
        triggerLaneLaser(playerLane, beamColor);
        onLaserFire?.();
      } else if (pattern === 1) {
        // Double telegraphed beams leaving 1 clear safe lane!
        const safe = [-1, 0, 1][Math.floor(runRandom() * 3)];
        for (const lane of [-1, 0, 1]) {
          if (lane !== safe) triggerLaneLaser(lane, beamColor);
        }
        onLaserFire?.();
      } else {
        if (triggerSweep('highSweep')) {
          onBossAttackWarn?.('highSweep');
        } else {
          const safe = [-1, 0, 1][Math.floor(runRandom() * 3)];
          for (const lane of [-1, 0, 1]) {
            if (lane === safe) continue;
            weapons.fireEnemyBullet({
              x: laneToX(lane),
              yPos: 1.05,
              z: z + 2.4,
              vz: baseSpeed * 1.12,
              color: 0xff1e42,
              size: 0.60,
            });
          }
        }
      }
      return;
    }

    // Pterosaur King classic patterns + duckable highSweep
    if (pattern === 0) {
      const safeLane = [-1, 0, 1][Math.floor(runRandom() * 3)];
      for (const lane of [-1, 0, 1]) {
        if (lane === safeLane) continue;
        weapons.fireEnemyBullet({
          x: laneToX(lane),
          yPos: 1.05,
          z: z + 2.4,
          vz: baseSpeed,
          color: 0xff1e42,
          size: 0.62,
        });
      }
    } else if (pattern === 1) {
      if (triggerSweep('highSweep')) {
        onBossAttackWarn?.('highSweep');
      } else {
        for (const lane of [-1, 0, 1]) {
          weapons.fireEnemyBullet({
            x: laneToX(lane),
            yPos: 0.80,
            z: z + 2.4,
            vz: baseSpeed * 0.92,
            color: 0xff3b1f,
            size: 0.56,
          });
        }
      }
    } else {
      weapons.fireEnemyBullet({
        x: laneToX(playerLane),
        yPos: 1.15,
        z: z + 2.6,
        vz: baseSpeed * 1.12,
        color: 0xd90429,
        size: 0.78,
      });
    }
  }

  function update(dt, { weapons, playerLane = 0, onLaserFire, onBossAttackWarn, onBossRetreat } = {}) {
    const safeDt = Math.max(0, Math.min(dt, 0.05));

    // Advance beam warnings & fires
    for (const b of beams) {
      if (b.phase === 'IDLE') continue;
      b.timer -= safeDt;
      if (b.phase === 'WARN') {
        b.warnMat.opacity = 0.25 + Math.abs(Math.sin(elapsed * 20)) * 0.55;
        if (b.timer <= 0) {
          b.phase = 'FIRE';
          b.timer = 0.55;
          b.warnMesh.visible = false;
          b.boltMesh.visible = true;
          onLaserFire?.('fire');
        }
      } else if (b.phase === 'FIRE') {
        b.boltMesh.scale.x = 0.8 + Math.sin(elapsed * 45) * 0.22;
        if (b.timer <= 0) {
          b.phase = 'IDLE';
          b.boltMesh.visible = false;
          b.boltMesh.scale.x = 1;
        }
      }
    }

    // Advance jump/duck sweep bars
    for (const sw of sweeps) {
      if (sw.phase === 'IDLE') continue;
      if (sw.phase === 'WARN') {
        sw.timer -= safeDt;
        sw.z = z + 2.2;
        sw.warnMesh.position.set(0, sw.y, sw.z);
        sw.warnMesh.material.opacity = 0.25 + Math.abs(Math.sin(elapsed * 22)) * 0.65;
        if (sw.timer <= 0) {
          sw.phase = 'TRAVEL';
          sw.warnMesh.visible = false;
          sw.mesh.position.set(0, sw.y, sw.z);
          sw.mesh.visible = true;
          onLaserFire?.('fire');
        }
      } else if (sw.phase === 'TRAVEL') {
        sw.z += sw.speed * safeDt;
        sw.mesh.position.set(0, sw.y, sw.z);
        if (sw.z > CONFIG.DESPAWN_Z) {
          sw.phase = 'IDLE';
          sw.mesh.visible = false;
        }
      }
    }

    if (state === 'INACTIVE') {
      return;
    }
    elapsed += safeDt;
    if (hitFlash > 0) {
      hitFlash = Math.max(0, hitFlash - safeDt * 6.0);
    }
    if (critFlash > 0) {
      critFlash = Math.max(0, critFlash - safeDt * 5.0);
    }

    if (state === 'ENTERING') {
      z += (CONFIG.BOSS_FIGHT_Z - z) * (1 - Math.exp(-2.8 * safeDt));
      y += (2.55 - y) * (1 - Math.exp(-2.8 * safeDt));
      if (Math.abs(z - CONFIG.BOSS_FIGHT_Z) < 0.8) {
        z = CONFIG.BOSS_FIGHT_Z;
        state = 'FIGHTING';
      }
    } else if (state === 'FIGHTING') {
      fightTimer += safeDt;
      if (fightTimer >= CONFIG.BOSS_MAX_DURATION_SEC) {
        state = 'RETREATING';
        clearBeams();
      } else {
        const desiredX = Math.sin(elapsed * 0.95) * CONFIG.LANE_WIDTH * 0.95;
        x += (desiredX - x) * (1 - Math.exp(-4.0 * safeDt));
        y = 2.55 + Math.sin(elapsed * 2.1) * 0.35;

        fireCooldown -= safeDt;
        if (fireCooldown <= 0 && weapons) {
          firePattern(weapons, playerLane, () => onLaserFire?.('warn'), onBossAttackWarn);
          fireCooldown = Math.max(1.25, 1.85 - (tier - 1) * 0.1);
        }
      }
    } else if (state === 'RETREATING') {
      z -= 28 * safeDt;
      y += 6 * safeDt;
      if (z < -115) {
        state = 'INACTIVE';
        activeModel().group.visible = false;
        clearBeams();
        onBossRetreat?.();
        return;
      }
    }

    activeModel().group.position.set(x, y, z);
    activeModel().updateAnimation(elapsed, hitFlash);
  }

  function checkAttackHit(playerBox) {
    if (!playerBox) return null;
    for (const b of beams) {
      if (b.phase !== 'FIRE') continue;
      const cx = laneToX(b.lane);
      beamBoxScratch.minX = cx - 0.6;
      beamBoxScratch.maxX = cx + 0.6;
      beamBoxScratch.minY = 0;
      beamBoxScratch.maxY = 2.3;
      beamBoxScratch.minZ = -34;
      beamBoxScratch.maxZ = 6;
      if (boxesOverlap(playerBox, beamBoxScratch)) {
        return { x: cx, y: 1.0, z: CONFIG.PLAYER_Z, attackType: 'beam' };
      }
    }
    for (const sw of sweeps) {
      if (sw.phase !== 'TRAVEL') continue;
      beamBoxScratch.minX = -4.6;
      beamBoxScratch.maxX = 4.6;
      beamBoxScratch.minY = sw.minY;
      beamBoxScratch.maxY = sw.maxY;
      beamBoxScratch.minZ = sw.z - 0.55;
      beamBoxScratch.maxZ = sw.z + 0.55;
      if (boxesOverlap(playerBox, beamBoxScratch)) {
        return { x: 0, y: sw.y, z: sw.z, attackType: sw.kind };
      }
    }
    return null;
  }

  function checkBeamHit(playerBox) {
    return checkAttackHit(playerBox);
  }

  function getHitbox(outBox = {}) {
    outBox.minX = x - 2.65;
    outBox.maxX = x + 2.65;
    outBox.minY = y - 1.3;
    outBox.maxY = y + 1.8;
    outBox.minZ = z - 2.1;
    outBox.maxZ = z + 2.4;
    return outBox;
  }

  function getStatus() {
    const def = BOSS_DEFS[variantIndex];
    return Object.freeze({
      active: state !== 'INACTIVE',
      state,
      id: def.id,
      tier,
      name: `${def.label} Lv.${tier}`,
      hp,
      maxHp,
    });
  }

  function getVisualState() {
    const def = BOSS_DEFS[variantIndex];
    const activeBeams = [];
    for (const b of beams) {
      if (b.phase !== 'IDLE') {
        activeBeams.push({
          lane: b.lane,
          x: laneToX(b.lane),
          phase: b.phase,
          color: b.warnMat.color.getHex(),
        });
      }
    }
    const activeSweeps = [];
    for (const sw of sweeps) {
      if (sw.phase !== 'IDLE') {
        activeSweeps.push({
          kind: sw.kind,
          phase: sw.phase,
          y: sw.y,
          z: sw.z,
          color: sw.colorHex,
        });
      }
    }
    return {
      active: state !== 'INACTIVE',
      id: def.id,
      x,
      y,
      z,
      hitFlash,
      critFlash,
      beams: activeBeams,
      sweeps: activeSweeps,
    };
  }

  function reset() {
    state = 'INACTIVE';
    tier = 0;
    variantIndex = 0;
    hp = 0;
    maxHp = CONFIG.BOSS_BASE_HP;
    x = 0;
    y = 3.2;
    z = -95;
    elapsed = 0;
    fightTimer = 0;
    fireCooldown = 1.5;
    hitFlash = 0;
    critFlash = 0;
    clearBeams();
    for (const m of models) {
      m.group.visible = false;
    }
  }

  function dispose() {
    reset();
    for (const m of models) {
      if (m.group.parent) m.group.parent.remove(m.group);
    }
    if (beamGroup.parent) beamGroup.parent.remove(beamGroup);
    beamWarnGeo.dispose();
    beamBoltGeo.dispose();
    sweepGeo.dispose();
    sweepWarnGeo.dispose();
  }

  return {
    spawn,
    isActive,
    isFighting,
    damage,
    update,
    checkAttackHit,
    checkBeamHit,
    clearBeams,
    getHitbox,
    getStatus,
    getVisualState,
    reset,
    dispose,
  };
}
