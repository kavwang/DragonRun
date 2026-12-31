import { CONFIG } from './config.js';
import { runRandom } from './rng.js';

const MISSION_POOL = [
  { id: 'qblock', metric: 'qblock', title: '頂撞 2 個問號磚塊', target: 2, reward: 12 },
  { id: 'drone', metric: 'drone', title: '擊落 1 架補給機', target: 1, reward: 14 },
  { id: 'gems', metric: 'gems', title: '收集 12 顆寶石', target: 12, reward: 15 },
  { id: 'combo', metric: 'combo', title: '達成 x5 連擊', target: 5, reward: 16, isMax: true },
  { id: 'destroy', metric: 'destroy', title: '用武器擊破 4 個障礙', target: 4, reward: 15 },
  { id: 'ramp', metric: 'ramp', title: '飛越 2 次方塊跳台', target: 2, reward: 12 },
  { id: 'boss', metric: 'boss', title: '擊破 1 隻生態系 Boss', target: 1, reward: 25 },
  { id: 'bomb', metric: 'bomb', title: '引爆 1 顆雷電核彈', target: 1, reward: 10 },
];

function defaultUpgrades() {
  const out = {};
  for (const u of CONFIG.UPGRADES) {
    out[u.id] = 0;
  }
  return out;
}

function defaultSave() {
  return {
    totalGems: 0,
    unlockedSkins: ['classic'],
    selectedSkin: 'classic',
    upgrades: defaultUpgrades(),
    completedMissionCount: 0,
    dailyBest: { date: '', score: 0 },
  };
}

function clampUpgradeLevel(def, raw) {
  if (raw === true) return 1;
  if (raw === false || raw === undefined || raw === null) return 0;
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(def.maxLevel || 1, n);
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

    const upgrades = defaultUpgrades();
    const rawUpg = parsed.upgrades || {};
    for (const def of CONFIG.UPGRADES) {
      upgrades[def.id] = clampUpgradeLevel(def, rawUpg[def.id]);
    }
    // Migrate legacy extraBomb boolean -> bombCapacity level >= 1
    if (rawUpg.extraBomb === true && upgrades.bombCapacity < 1) {
      upgrades.bombCapacity = 1;
    }

    const completedMissionCount = Number.isFinite(parsed.completedMissionCount)
      ? Math.max(0, Math.floor(parsed.completedMissionCount))
      : 0;
    const dailyBest = {
      date: typeof parsed.dailyBest?.date === 'string' ? parsed.dailyBest.date : '',
      score: Number.isFinite(parsed.dailyBest?.score)
        ? Math.max(0, Math.floor(parsed.dailyBest.score))
        : 0,
    };
    return { totalGems, unlockedSkins, selectedSkin, upgrades, completedMissionCount, dailyBest };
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
      const j = Math.floor(runRandom() * (i + 1));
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

  function spendGems(amount = 0) {
    const cost = Math.max(0, Math.floor(amount));
    if (save.totalGems < cost) {
      return { ok: false, remaining: save.totalGems, needed: cost - save.totalGems };
    }
    save.totalGems -= cost;
    persistSave(save);
    return { ok: true, remaining: save.totalGems };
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

  function getUpgradeLevel(id) {
    const def = CONFIG.UPGRADES.find((u) => u.id === id);
    if (!def) return 0;
    return clampUpgradeLevel(def, save.upgrades[id]);
  }

  function getUpgradeNextCost(id) {
    const def = CONFIG.UPGRADES.find((u) => u.id === id);
    if (!def) return null;
    const lv = getUpgradeLevel(id);
    if (lv >= def.maxLevel) return null;
    return def.costs?.[lv] ?? def.cost ?? null;
  }

  function buyUpgrade(upgradeId) {
    const upg = CONFIG.UPGRADES.find((u) => u.id === upgradeId);
    if (!upg) return { ok: false, reason: 'invalid' };
    const lv = getUpgradeLevel(upgradeId);
    if (lv >= upg.maxLevel) return { ok: false, reason: 'maxed' };
    const nextCost = getUpgradeNextCost(upgradeId);
    if (nextCost === null || save.totalGems < nextCost) {
      return { ok: false, reason: 'gems', needed: (nextCost ?? 0) - save.totalGems };
    }
    save.totalGems -= nextCost;
    save.upgrades[upgradeId] = lv + 1;
    persistSave(save);
    return { ok: true, upgrade: upg, level: lv + 1 };
  }

  function getActiveSkin() {
    return CONFIG.SKINS.find((s) => s.id === save.selectedSkin) || CONFIG.SKINS[0];
  }

  function hasUpgrade(id) {
    return getUpgradeLevel(id) > 0;
  }

  function getDailyBest(dateKey) {
    if (!dateKey || save.dailyBest.date !== dateKey) {
      return 0;
    }
    return save.dailyBest.score;
  }

  function updateDailyBest(dateKey, score) {
    if (!dateKey) return 0;
    const s = Math.max(0, Math.floor(Number.isFinite(score) ? score : 0));
    if (save.dailyBest.date !== dateKey || s > save.dailyBest.score) {
      save.dailyBest = { date: dateKey, score: s };
      persistSave(save);
    }
    return save.dailyBest.score;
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
      dailyBest: Object.freeze({ ...save.dailyBest }),
      missions: Object.freeze(getMissions()),
    });
  }

  startRunMissions();

  return {
    startRunMissions,
    recordEvent,
    addGems,
    spendGems,
    buyOrEquipSkin,
    buyUpgrade,
    getUpgradeLevel,
    getUpgradeNextCost,
    getActiveSkin,
    hasUpgrade,
    getDailyBest,
    updateDailyBest,
    getMissions,
    getState,
  };
}
