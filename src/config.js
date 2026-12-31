function deepFreeze(obj) {
  Object.freeze(obj);
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (val !== null && typeof val === 'object' && !Object.isFrozen(val)) {
      deepFreeze(val);
    }
  }
  return obj;
}

export const CONFIG = deepFreeze({
  // Lanes & track geometry
  LANE_COUNT: 3,
  LANE_MIN: -1,
  LANE_MAX: 1,
  LANE_WIDTH: 3.0,
  TRACK_WIDTH: 10.2,
  TRACK_SEGMENT_LENGTH: 24,
  TRACK_SEGMENT_COUNT: 8,

  // World Z boundaries
  PLAYER_Z: 0,
  SPAWN_Z: -110,
  DESPAWN_Z: 18,

  // Speed & scoring
  BASE_SPEED: 16,
  MAX_SPEED: 40,
  SPEED_ACCEL: 0.45,
  SCORE_RATE: 2.5,
  STORAGE_KEY: 'dragonrun_high_score_v1',
  MUTED_STORAGE_KEY: 'dragonrun_muted_v1',
  SAVE_STORAGE_KEY: 'dragonrun_save_v1',
  TOUCH_MODE_STORAGE_KEY: 'dragonrun_touch_mode_v1',
  RT_STORAGE_KEY: 'dragonrun_rt_v1',

  // Unlockable Dino Skins & Perks
  SKINS: [
    { id: 'classic', name: '經典暴龍', cost: 0, desc: '均衡全能型經典方塊暴龍', perk: '均衡手感', emoji: '🦖' },
    { id: 'ender', name: '終界魔龍', cost: 40, desc: '開局直接裝備 🔵 藍雷射 Lv.1', perk: '開局藍雷射', emoji: '🐉' },
    { id: 'frost', name: '冰霜飛龍', cost: 60, desc: '開局自帶 🛡️ 鑽石護盾', perk: '開局護盾', emoji: '❄️' },
    { id: 'golden', name: '黃金戰機龍', cost: 90, desc: '寶石分數 +50% 並自帶微幅吸金', perk: '寶石加成＋吸金', emoji: '👑' },
  ],

  // Permanent Upgrades (multi-level Lv.1-5 + single unlock perks)
  UPGRADES: [
    { id: 'magnetMastery', name: '磁鐵增幅', maxLevel: 5, costs: [25, 45, 70, 100, 140], desc: '每級 +1.6s 持續時間與 +3 吸附範圍', emoji: '🧲' },
    { id: 'shieldBlessing', name: '護盾祝福', maxLevel: 5, costs: [30, 50, 75, 110, 150], desc: '每級 +5% 護盾機率與 +0.3s 破盾無敵', emoji: '🛡️' },
    { id: 'powerDuration', name: '道具延時', maxLevel: 5, costs: [25, 45, 70, 105, 145], desc: '每級 +15% 金蘋果/巨無霸/衝刺/飛彈時間', emoji: '⏳' },
    { id: 'bombCapacity', name: '核彈擴容', maxLevel: 5, costs: [35, 60, 90, 125, 170], desc: '提升開局核彈、攜帶上限與 Boss 傷害', emoji: '💣' },
    { id: 'doubleJump', name: '空中二段跳', maxLevel: 1, costs: [50], cost: 50, desc: '空中可再跳一次，輕鬆閃避複合彈幕', emoji: '🪽' },
    { id: 'homingUnlock', name: '雷電追蹤飛彈', maxLevel: 1, costs: [70], cost: 70, desc: '常駐自動發射雙聯追蹤飛彈鎖定 Boss 與補給機', emoji: '🚀' },
  ],

  // Gem revive costs per run
  REVIVE_COSTS: [15, 35, 70],
  REVIVE_INVULN_SEC: 2.6,

  // 3D Terrain & Dynamic Events
  RAMP_LAUNCH_VY: 22.8,
  BOOST_DURATION_SEC: 2.2,
  BOOST_SPEED_MULT: 1.32,
  BOOST_SCORE: 60,
  BOULDER_SWAY_SPEED: 1.8,
  FEVER_DURATION_SEC: 8.0,
  FEVER_MAX: 100,
  METEOR_DURATION_SEC: 7.5,
  METEOR_WARN_SEC: 1.15,
  METEOR_SCORE_INTERVAL: 380,

  // Weapon Evolution
  HOMING_INTERVAL: 0.95,
  HOMING_DAMAGE: 2.5,
  HOMING_TEMP_DURATION_SEC: 12.0,
  BOMB_MAX: 5,
  BOMB_BOSS_DAMAGE: 18,
  BOMB_CLEAR_SCORE: 40,

  // Progression, gems, combos & power-ups
  BIOME_SCORE_STEP: 500,
  MILESTONE_STEP: 100,
  GEM_SCORE: 25,
  NEAR_MISS_SCORE: 40,
  SMASH_SCORE: 60,
  COMBO_MAX: 12,
  COMBO_DECAY_SEC: 5.0,
  APPLE_DURATION_SEC: 6.0,
  APPLE_SPEED_MULT: 1.25,
  MAGNET_DURATION_SEC: 8.0,
  MAGNET_RANGE: 19.0,
  INVULN_AFTER_SHIELD_SEC: 1.1,
  INVULN_AFTER_APPLE_SEC: 0.6,

  // Mario mechanics
  MEGA_DURATION_SEC: 7.0,
  MEGA_SCALE: 1.85,
  INVULN_AFTER_MEGA_SEC: 0.7,
  QUESTION_BLOCK_Y: 2.75,
  CRUSH_SCORE: 80,
  QBLOCK_COIN_BONUS: 5,

  // Raiden weapon & enemy mechanics
  VULCAN_FIRE_INTERVAL: 0.22,
  LASER_FIRE_INTERVAL: 0.30,
  PLAYER_BULLET_SPEED: 78,
  ENEMY_BULLET_SPEED: 30,
  WEAPON_MAX_LEVEL: 3,
  CAPSULE_FLIP_SEC: 1.8,
  MAX_POWER_BONUS: 150,
  OBSTACLE_HP: {
    cactus: 2,
    pipe: 4,
    pterosaur: 2,
  },
  DESTROY_SCORE: {
    cactus: 35,
    pipe: 60,
    pterosaur: 50,
  },

  // Raiden Pterosaur King Boss & Supply Drone
  BOSS_SCORE_STEP: 500,
  BOSS_BASE_HP: 42,
  BOSS_HP_SCALE: 14,
  BOSS_REWARD_SCORE: 500,
  BOSS_MAX_DURATION_SEC: 38,
  BOSS_FIGHT_Z: -34,
  DRONE_HP: 3,
  DRONE_SCORE: 100,
  DRONE_Y: 3.15,

  // Jump, gravity & lane responsiveness
  JUMP_VELOCITY: 16.5,
  GRAVITY: 44.0,
  FAST_FALL_GRAVITY_MULT: 2.3,
  LANE_SWITCH_SPEED: 18.0,
  JUMP_BUFFER_SEC: 0.12,
  RESTART_GUARD_MS: 200,
  HINT_DURATION_MS: 3500,

  // Forgiving inner AABB hitboxes (world units)
  HITBOX: {
    DINO_STANDING: { halfWidth: 0.48, height: 1.95, halfDepth: 0.58 },
    DINO_DUCKING: { halfWidth: 0.52, height: 0.95, halfDepth: 0.72 },
    CACTUS_SMALL: { halfWidth: 0.42, minY: 0, maxY: 1.35, halfDepth: 0.42 },
    CACTUS_TALL: { halfWidth: 0.45, minY: 0, maxY: 1.95, halfDepth: 0.45 },
    CACTUS_CLUSTER: { halfWidth: 0.72, minY: 0, maxY: 1.75, halfDepth: 0.48 },
    PTEROSAUR: { halfWidth: 0.80, minY: 1.25, maxY: 2.05, halfDepth: 0.55 },
    PIPE: { halfWidth: 0.56, minY: 0, maxY: 1.72, halfDepth: 0.56 },
    QUESTION_BLOCK: { halfWidth: 0.65, halfHeight: 0.65, halfDepth: 0.65 },
    DRONE: { halfWidth: 1.05, halfHeight: 0.72, halfDepth: 1.05 },
    RAMP: { halfWidth: 0.95, minY: 0, maxY: 1.25, halfDepth: 1.6 },
    BOOST_PAD: { halfWidth: 0.95, minY: 0, maxY: 0.65, halfDepth: 1.5 },
    BOULDER: { halfWidth: 0.68, minY: 0, maxY: 1.45, halfDepth: 0.68 },
    LAVA_CRACK: { halfWidth: 1.05, minY: 0, maxY: 0.45, halfDepth: 1.55 },
    GEM: { halfWidth: 0.72, halfHeight: 0.72, halfDepth: 0.78 },
    POWERUP: { halfWidth: 0.82, halfHeight: 0.82, halfDepth: 0.85 },
  },

  // Camera presets
  CAMERA_PRESETS: [
    {
      id: 'chase',
      label: '追尾視角',
      offsetX: 0,
      offsetY: 4.4,
      offsetZ: 8.2,
      lookY: 1.35,
      lookZ: -12,
      followX: 0.45,
      followY: 0.25,
      lookX: 0.35,
      lookYFactor: 0.2,
      firstPerson: false,
    },
    {
      id: 'action',
      label: '動感低角',
      offsetX: 0,
      offsetY: 2.75,
      offsetZ: 5.7,
      lookY: 1.2,
      lookZ: -16,
      followX: 0.65,
      followY: 0.35,
      lookX: 0.55,
      lookYFactor: 0.25,
      firstPerson: false,
    },
    {
      id: 'side',
      label: '經典側面 2.5D',
      offsetX: 11.2,
      offsetY: 4.1,
      offsetZ: 4.0,
      lookY: 1.15,
      lookZ: -7.5,
      followX: 0.2,
      followY: 0.2,
      lookX: 0.2,
      lookYFactor: 0.15,
      firstPerson: false,
    },
    {
      id: 'firstPerson',
      label: '第一人稱',
      offsetX: 0,
      offsetY: 1.85,
      offsetZ: -0.95,
      lookY: 1.55,
      lookZ: -18,
      followX: 1.0,
      followY: 1.0,
      lookX: 0.9,
      lookYFactor: 1.0,
      firstPerson: true,
    },
  ],

  // Third-person chase camera defaults & unlocked orbit bounds
  CAMERA: {
    FOV: 58,
    FOV_MIN: 58,
    FOV_MAX: 72,
    FOV_DASH_BONUS: 6,
    NEAR: 0.1,
    FAR: 180,
    OFFSET_Y: 4.4,
    OFFSET_Z: 8.2,
    FOLLOW_X_FACTOR: 0.45,
    FOLLOW_Y_FACTOR: 0.25,
    LOOK_X_FACTOR: 0.35,
    LOOK_Y: 1.35,
    LOOK_Y_FACTOR: 0.2,
    LOOK_Z: -12,
    SMOOTH_RATE: 10.0,
    ORBIT_YAW_LIMIT: 2.6,
    ORBIT_PITCH_MIN: -0.25,
    ORBIT_PITCH_MAX: 0.85,
    ZOOM_MIN: 0.6,
    ZOOM_MAX: 1.85,
    MIN_HEIGHT: 0.9,
  },

  // Lighting, fog & voxel palette
  COLORS: {
    SKY: 0x9ad4ff,
    FOG_NEAR: 55,
    FOG_FAR: 135,
    HEMI_SKY: 0xdff4ff,
    HEMI_GROUND: 0xc29b61,
    SUN_LIGHT: 0xfff6e5,
    TRACK_CURB: 0x8b6b43,
    TRACK_DIVIDER: 0xe7d3a8,
    DESERT_BANK: 0xd9b372,
    DINO_EYE: 0x111827,
    DINO_CLAW: 0xe5e7eb,
    CLOUD: 0xffffff,
  },
});

export function laneToX(lane) {
  const clamped = Math.max(CONFIG.LANE_MIN, Math.min(CONFIG.LANE_MAX, Math.round(lane)));
  const x = clamped * CONFIG.LANE_WIDTH;
  return x === 0 ? 0 : x;
}
