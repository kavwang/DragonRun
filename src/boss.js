import { CONFIG, laneToX } from './config.js';
import { createBossModel } from './voxelModels.js';

export function createBossManager(scene, textures) {
  const model = createBossModel(textures);
  model.group.visible = false;
  scene.add(model.group);

  let state = 'INACTIVE'; // 'INACTIVE' | 'ENTERING' | 'FIGHTING' | 'RETREATING'
  let tier = 0;
  let hp = 0;
  let maxHp = CONFIG.BOSS_BASE_HP;
  let x = 0;
  let y = 3.2;
  let z = -95;
  let targetLane = 0;
  let elapsed = 0;
  let fightTimer = 0;
  let fireCooldown = 1.6;
  let patternIndex = 0;
  let hitFlash = 0;

  function spawn(nextTier) {
    tier = Math.max(1, Math.floor(nextTier));
    maxHp = CONFIG.BOSS_BASE_HP + (tier - 1) * CONFIG.BOSS_HP_SCALE;
    hp = maxHp;
    state = 'ENTERING';
    x = 0;
    y = 4.6;
    z = -95;
    targetLane = 0;
    elapsed = 0;
    fightTimer = 0;
    fireCooldown = 1.5;
    patternIndex = 0;
    hitFlash = 0;
    model.group.position.set(x, y, z);
    model.group.visible = true;
  }

  function isActive() {
    return state !== 'INACTIVE';
  }

  function isFighting() {
    return state === 'FIGHTING';
  }

  function damage(amount) {
    if (state !== 'FIGHTING') {
      return { defeated: false, hp, maxHp, x, y, z };
    }
    hp = Math.max(0, hp - Math.max(0, amount));
    hitFlash = 1.0;
    if (hp <= 0) {
      state = 'INACTIVE';
      model.group.visible = false;
      return { defeated: true, hp: 0, maxHp, x, y, z, tier };
    }
    return { defeated: false, hp, maxHp, x, y, z, tier };
  }

  function firePattern(weapons, playerLane) {
    const pattern = patternIndex % 3;
    patternIndex += 1;
    const baseSpeed = CONFIG.ENEMY_BULLET_SPEED + Math.min(10, (tier - 1) * 2.5);

    if (pattern === 0) {
      // Twin-lane salvo (always leaves 1 safe lane)
      const safeLane = [-1, 0, 1][Math.floor(Math.random() * 3)];
      for (const lane of [-1, 0, 1]) {
        if (lane === safeLane) continue;
        weapons.fireEnemyBullet({
          x: laneToX(lane),
          yPos: 1.05,
          z: z + 2.4,
          vz: baseSpeed,
          color: 0xf43f5e,
          size: 0.56,
        });
      }
      return;
    }

    if (pattern === 1) {
      // Low sweep wave across all 3 lanes (jump over!)
      for (const lane of [-1, 0, 1]) {
        weapons.fireEnemyBullet({
          x: laneToX(lane),
          yPos: 0.78,
          z: z + 2.4,
          vz: baseSpeed * 0.92,
          color: 0xfacc15,
          size: 0.52,
        });
      }
      return;
    }

    // Aimed heavy double orb down player's current lane (switch lane!)
    const aimX = laneToX(playerLane);
    weapons.fireEnemyBullet({
      x: aimX,
      yPos: 1.15,
      z: z + 2.6,
      vz: baseSpeed * 1.12,
      color: 0xf97316,
      size: 0.72,
    });
  }

  function update(dt, { weapons, playerLane = 0 } = {}) {
    if (state === 'INACTIVE') {
      return;
    }
    const safeDt = Math.max(0, Math.min(dt, 0.05));
    elapsed += safeDt;
    if (hitFlash > 0) {
      hitFlash = Math.max(0, hitFlash - safeDt * 6.0);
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
      } else {
        // Patrol smoothly across lanes
        const desiredX = Math.sin(elapsed * 0.95) * CONFIG.LANE_WIDTH * 0.95;
        x += (desiredX - x) * (1 - Math.exp(-4.0 * safeDt));
        y = 2.55 + Math.sin(elapsed * 2.1) * 0.35;

        fireCooldown -= safeDt;
        if (fireCooldown <= 0 && weapons) {
          firePattern(weapons, playerLane);
          fireCooldown = Math.max(1.05, 1.55 - (tier - 1) * 0.12);
        }
      }
    } else if (state === 'RETREATING') {
      z -= 28 * safeDt;
      y += 6 * safeDt;
      if (z < -115) {
        state = 'INACTIVE';
        model.group.visible = false;
        return;
      }
    }

    model.group.position.set(x, y, z);
    model.updateAnimation(elapsed, hitFlash);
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
    return Object.freeze({
      active: state !== 'INACTIVE',
      state,
      tier,
      name: `👑 雷電翼龍王 Lv.${tier}`,
      hp,
      maxHp,
    });
  }

  function reset() {
    state = 'INACTIVE';
    tier = 0;
    hp = 0;
    maxHp = CONFIG.BOSS_BASE_HP;
    x = 0;
    y = 3.2;
    z = -95;
    elapsed = 0;
    fightTimer = 0;
    fireCooldown = 1.5;
    hitFlash = 0;
    model.group.visible = false;
  }

  function dispose() {
    reset();
    if (model.group.parent) {
      model.group.parent.remove(model.group);
    }
  }

  return {
    spawn,
    isActive,
    isFighting,
    damage,
    update,
    getHitbox,
    getStatus,
    reset,
    dispose,
  };
}
