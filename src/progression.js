import { CONFIG } from './config.js';

const MISSION_POOL = [
  { id: 'qblock', metric: 'qblock', title: '頂撞 2 個問號磚塊', target: 2, reward: 12 },
  { id: 'drone', metric: 'drone', title: '擊落 1 架補給機', target: 1, reward: 14 },
  { id: 'gems', metric: 'gems', title: '收集 12 顆寶石', target: 12, reward: 15 },
  { id: 'combo', metric: 'combo', title: '達成 x3 擦身連擊', target: 3, reward: 15, isMax: true },
  { id: 'ramp', metric: 'ramp', title: '飛越 2 次方塊跳台', target: 2, reward: 12 },
  { id: 'boss', metric: 'boss', title: '擊破 1 隻生態系 Boss', target: 1, reward: 25 },
  { id: 'bomb', metric: 'bomb', title: '引爆 1 顆雷電核彈', target: 1, reward: 10 },
];

function defaultSave() {
  return {
    totalGems: 0,
    unlockedSkins: ['classic'],
    selectedSkin: 'classic',
    upgrades: {
      doubleJump: false,
      homingUnlock: false,
      extraBomb: false,
    },
    completedMissionCount: 0,
  };
}

function loadSave() {
  const base = defaultSave();
  try {
    const raw = window.localStorage.getItem(CONFIG.SAVE_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return base;
    const totalGems = Number.isFinite(parsed.totalGems) ? Math.max(0, Math.floor(parsed.totalGems)) : 0;
    const validSkinIds = new Set(CONFIG.SKINS.map((s) => s.id));
    const unlockedSkins = Array.isArray(parsed.unlockedSkins)
      ? Array.from(new Set(['classic', ...parsed.unlockedSkins.filter((id) => validSkinIds.has(id))]))
      : ['classic'];
    const selectedSkin =
      typeof parsed.selectedSkin === 'string' && unlockedSkins.includes(parsed.selectedSkin)
        ? parsed.selectedSkin
        : 'classic';
    const upgrades = {
      doubleJump: Boolean(parsed.upgrades?.doubleJump),
      homingUnlock: Boolean(parsed.upgrades?.homingUnlock),
      extraBomb: Boolean(parsed.upgrades?.extraBomb),
    };
    const completedMissionCount = Number.isFinite(parsed.completedMissionCount)
      ? Math.max(0, Math.floor(parsed.completedMissionCount))
      : 0;
    return { totalGems, unlockedSkins, selectedSkin, upgrades, completedMissionCount };
  } catch {
    return base;
  }
}

function persistSave(save) {
  try {
    window.localStorage.setItem(CONFIG.SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export function createProgressionManager() {
  const save = loadSave();
  let missions = [];

  function startRunMissions() {
    const pool = [...MISSION_POOL];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    missions = pool.slice(0, 3).map((m) => ({
      ...m,
      progress: 0,
      completed: false,
    }));
    return getMissions();
  }

  function recordEvent(metric, value = 1) {
    const newlyCompleted = [];
    for (let i = 0; i < missions.length; i += 1) {
      const m = missions[i];
      if (m.completed || m.metric !== metric) continue;
      if (m.isMax) {
        m.progress = Math.max(m.progress, Math.floor(value));
      } else {
        m.progress += Math.max(0, Math.floor(value));
      }
      if (m.progress >= m.target) {
        m.progress = m.target;
        m.completed = true;
        save.totalGems += m.reward;
        save.completedMissionCount += 1;
        persistSave(save);
        newlyCompleted.push({ title: m.title, reward: m.reward });
      }
    }
    return newlyCompleted;
  }

  function addGems(count = 1) {
    const delta = Math.max(0, Math.floor(count));
    if (delta === 0) return save.totalGems;
    save.totalGems += delta;
    persistSave(save);
    return save.totalGems;
  }

  function buyOrEquipSkin(skinId) {
    const skin = CONFIG.SKINS.find((s) => s.id === skinId);
    if (!skin) return { ok: false, reason: 'invalid' };
    if (save.unlockedSkins.includes(skinId)) {
      save.selectedSkin = skinId;
      persistSave(save);
      return { ok: true, action: 'equip', skin };
    }
    if (save.totalGems < skin.cost) {
      return { ok: false, reason: 'gems', needed: skin.cost - save.totalGems };
    }
    save.totalGems -= skin.cost;
    save.unlockedSkins.push(skinId);
    save.selectedSkin = skinId;
    persistSave(save);
    return { ok: true, action: 'buy', skin };
  }

  function buyUpgrade(upgradeId) {
    const upg = CONFIG.UPGRADES.find((u) => u.id === upgradeId);
    if (!upg) return { ok: false, reason: 'invalid' };
    if (save.upgrades[upgradeId]) return { ok: false, reason: 'owned' };
    if (save.totalGems < upg.cost) {
      return { ok: false, reason: 'gems', needed: upg.cost - save.totalGems };
    }
    save.totalGems -= upg.cost;
    save.upgrades[upgradeId] = true;
    persistSave(save);
    return { ok: true, upgrade: upg };
  }

  function getActiveSkin() {
    return CONFIG.SKINS.find((s) => s.id === save.selectedSkin) || CONFIG.SKINS[0];
  }

  function hasUpgrade(id) {
    return Boolean(save.upgrades[id]);
  }

  function getMissions() {
    return missions.map((m) => Object.freeze({ ...m }));
  }

  function getState() {
    return Object.freeze({
      totalGems: save.totalGems,
      unlockedSkins: Object.freeze([...save.unlockedSkins]),
      selectedSkin: save.selectedSkin,
      upgrades: Object.freeze({ ...save.upgrades }),
      completedMissionCount: save.completedMissionCount,
      missions: Object.freeze(getMissions()),
    });
  }

  startRunMissions();

  return {
    startRunMissions,
    recordEvent,
    addGems,
    buyOrEquipSkin,
    buyUpgrade,
    getActiveSkin,
    hasUpgrade,
    getMissions,
    getState,
  };
}
