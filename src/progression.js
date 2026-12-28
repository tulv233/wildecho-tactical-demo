// Lightweight creature build system. It is intentionally data-driven so the
// exploration and battle controllers can opt into upgrades without sharing
// combat implementation details.

export const UPGRADE_OPTIONS = Object.freeze([
  { id: 'vitality', name: '茂盛生命', icon: '♥', description: '最大生命值 +14，并立即恢复 14 点生命。', maxStacks: 2, effects: { maxHp: 14, hp: 14 } },
  { id: 'ferocity', name: '锐爪', icon: '⚔', description: '攻击力 +4。', maxStacks: 3, effects: { atk: 4 } },
  { id: 'stonehide', name: '岩壳', icon: '◆', description: '获得 8 点护甲，降低受到的伤害。', maxStacks: 2, effects: { armor: 8 } },
  { id: 'swiftstep', name: '迅捷步', icon: '➤', description: '移动力 +1。', maxStacks: 2, effects: { move: 1 } },
  { id: 'elemental_focus', name: '元素专注', icon: '✦', description: '元素技能伤害 +5。', maxStacks: 2, effects: { elementPower: 5 } },
  { id: 'conductive_scales', name: '导电鳞片', icon: 'ϟ', description: '雷击连锁伤害 +8。', maxStacks: 2, types: ['雷'], effects: { chainDamage: 8 } },
  { id: 'ember_bloom', name: '余烬花冠', icon: '♨', description: '火焰区域持续时间 +1 回合。', maxStacks: 2, types: ['火'], effects: { fireTurns: 1 } },
  { id: 'frost_lock', name: '霜锁', icon: '❄', description: '冰系控制持续时间 +1 回合。', maxStacks: 2, types: ['冰'], effects: { controlTurns: 1 } },
  { id: 'gust_force', name: '裂风', icon: '≋', description: '风系击退距离 +1 格。', maxStacks: 2, types: ['风'], effects: { push: 1 } },
  { id: 'bastion_builder', name: '筑垒', icon: '⬟', description: '岩系掩体额外承受 1 次攻击。', maxStacks: 2, types: ['岩'], effects: { coverCharges: 1 } },
  { id: 'efficient_cast', name: '节能施法', icon: '◌', description: '技能行动点消耗 -1，最低为 1。', maxStacks: 1, effects: { skillCost: -1 } },
  { id: 'second_wind', name: '回春气息', icon: '✚', description: '治疗与护盾效果 +10。', maxStacks: 2, types: ['火', '水', '稀有'], effects: { supportPower: 10 } },
  { id: 'thick_fur', name: '厚实皮毛', icon: '⬢', description: '受到的伤害额外减少 8%。', maxStacks: 2, effects: { damageReduction: 0.08 } },
  { id: 'field_sense', name: '远望', icon: '⌁', description: '技能射程 +1 格。', maxStacks: 1, effects: { range: 1 } },
  { id: 'bonded_instinct', name: '猛击', icon: '☼', description: '普通攻击伤害 +8。', maxStacks: 2, effects: { basicPower: 8 } },
]);

// Evolution is a separate table so a UI can preview it before applying the
// level-up choice. The resulting id is descriptive data, not a hard dependency
// on the creature catalog in game.js.
export const EVOLUTION_RULES = Object.freeze([
  { from: 'emberling', to: 'emberfox', level: 3, name: '焰灵', type: '火', description: '焰芽进化为焰灵，点燃半径增加 1 格。', stat: { hp: 18, atk: 5 } },
  { from: 'brookit', to: 'brookwarden', level: 3, name: '溪潮守望', type: '水', description: '溪角进化为溪潮守望，积水半径增加 1 格。', stat: { hp: 20, atk: 4 } },
  { from: 'voltkit', to: 'voltlynx', level: 3, name: '雷跃兽', type: '雷', description: '闪尾进化为雷跃兽，连锁传导额外造成 12 点伤害。', stat: { hp: 14, atk: 6 } },
  { from: 'frosthorn', to: 'glacihorn', level: 3, name: '霜冠兽', type: '冰', description: '霜角进化为霜冠兽，冻结敌人额外持续 1 回合。', stat: { hp: 18, atk: 5 } },
  { from: 'mossback', to: 'stonebloom', level: 3, name: '石花背', type: '岩', description: '苔背进化为石花背，入战时全队获得 15 点护盾。', stat: { hp: 26, atk: 3 } },
  { from: 'galeowl', to: 'stormowl', level: 3, name: '风暴鸮', type: '风', description: '风鸮进化为风暴鸮，击退距离增加 1 格。', stat: { hp: 12, atk: 7 } },
  { from: 'thunderhart', to: 'stormcrown', level: 3, name: '天霆鹿', type: '雷', description: '霆枝鹿进化为天霆鹿，连锁传导额外造成 12 点伤害。', stat: { hp: 16, atk: 5 } },
  { from: 'moonhare', to: 'moonstag', level: 3, name: '月冠茸', type: '稀有', description: '月茸进化为月冠茸，生命上限 +22，攻击力 +6。', stat: { hp: 22, atk: 6 } },
]);

const byId = new Map(UPGRADE_OPTIONS.map((upgrade) => [upgrade.id, upgrade]));
const evolutionFor = (creature) => EVOLUTION_RULES.find((rule) => rule.from === creature?.id && Number(creature.level || 1) >= rule.level && creature.evolved !== true) || null;
const creatureType = creature => creature?.type || creature?.element || '';
const ownedStacks = (creature, id) => Number(creature?.build?.[id] || 0);
const normaliseRng = rng => typeof rng === 'function' ? rng : Math.random;

function compatible(creature, upgrade) {
  if (upgrade.types && !upgrade.types.includes(creatureType(creature))) return false;
  if (upgrade.id === 'efficient_cast') {
    return creature.skills?.some(skill => Number(skill.cost ?? skill.ap ?? skill[2]) >= 2);
  }
  return true;
}

export function drawUpgradeChoices(creature = {}, count = 3, rng = Math.random, previous = []) {
  const random = normaliseRng(rng);
  const pool = UPGRADE_OPTIONS.filter(upgrade => compatible(creature, upgrade)
    && ownedStacks(creature, upgrade.id) < upgrade.maxStacks);
  const recent = new Set(previous.map(item => item.id));
  const fresh = pool.filter(item => !recent.has(item.id));
  const repeats = pool.filter(item => recent.has(item.id));
  const choices = [];
  while (choices.length < count && (fresh.length || repeats.length)) {
    const source = fresh.length ? fresh : repeats;
    const index = Math.min(source.length - 1, Math.floor(Math.max(0, random()) * source.length));
    choices.push(source.splice(index, 1)[0]);
  }
  return choices;
}

export function applyUpgrade(creature, upgradeOrId) {
  if (!creature) return { ok: false, reason: 'missing-creature' };
  const upgrade = byId.get(typeof upgradeOrId === 'string' ? upgradeOrId : upgradeOrId?.id);
  if (!upgrade) return { ok: false, reason: 'unknown-upgrade' };
  if (!compatible(creature, upgrade)) return { ok: false, reason: 'wrong-type', upgrade };
  const count = ownedStacks(creature, upgrade.id);
  if (count >= (upgrade.maxStacks || 1)) return { ok: false, reason: 'upgrade-maxed', upgrade };
  if (!creature.build || typeof creature.build !== 'object') creature.build = {};
  creature.build[upgrade.id] = count + 1;
  creature.bonuses = { ...(creature.bonuses || {}) };
  for (const [key, value] of Object.entries(upgrade.effects || {})) creature.bonuses[key] = Number(creature.bonuses[key] || 0) + Number(value || 0);
  if (upgrade.effects?.maxHp) creature.maxHp = Number(creature.maxHp || creature.hp || 100) + upgrade.effects.maxHp;
  if (upgrade.effects?.hp) creature.hp = Math.min(Number(creature.maxHp || 100), Number(creature.hp || 0) + upgrade.effects.hp);
  if (upgrade.effects?.atk) creature.atk = Number(creature.atk || 0) + upgrade.effects.atk;
  return { ok: true, upgrade, stacks: creature.build[upgrade.id], creature };
}

export function checkEvolution(creature) {
  const rule = evolutionFor(creature);
  return rule ? { ...rule, ready: true } : null;
}

export function applyExperience(creature, amount = 0, options = {}) {
  if (!creature) return { gained: 0, levels: [], choices: [], evolution: null };
  const gained = Number.isFinite(Number(amount)) ? Math.max(0, Number(amount)) : 0;
  creature.xp = Math.max(0, Number(creature.xp) || 0) + gained;
  const levels = [];
  const threshold = Math.max(1, Number(options.threshold) || 100);
  while (creature.xp >= threshold) {
    creature.xp -= threshold;
    creature.level = Number(creature.level || 1) + 1;
    levels.push(creature.level);
    creature.maxHp = Number(creature.maxHp || creature.hp || 100) + 8;
    creature.hp = creature.maxHp;
  }
  const choices = levels.length ? drawUpgradeChoices(creature, options.choiceCount || 3, options.rng) : [];
  const evolution = checkEvolution(creature);
  return { gained, levels, choices, evolution };
}

// Camp rest restores finite move uses and HP, giving the party a meaningful
// preparation point between encounters while leaving basic attacks unlimited.
export function restoreCreatureResources(creature, movePP = () => Infinity) {
  if (!creature) return creature;
  creature.hp = Number(creature.maxHp || creature.hp || 0);
  creature.pp = { ...(creature.pp || {}) };
  for (const raw of creature.skills || []) {
    const key = Array.isArray(raw) ? (raw[4] || 'basic') : (raw.key || raw.id || 'basic');
    const max = Number(movePP(key));
    if (Number.isFinite(max)) creature.pp[key] = max;
  }
  return creature;
}

export function createProgression(options = {}) {
  const state = {
    refreshes: Math.max(0, Number(options.refreshes ?? 1)),
    refreshesUsed: 0,
    skips: 0,
    offers: [],
    history: [],
    rng: normaliseRng(options.rng),
  };
  // Several creatures can level up in the same encounter. Keep each roll
  // intact until its own dialog is resolved, even if another creature rolls.
  const pending = new Map();
  const remember = (creature, choices) => {
    pending.set(creature, choices.slice());
    state.offers = choices.slice();
    return choices;
  };
  const finish = creature => {
    pending.delete(creature);
    state.offers = pending.values().next().value?.slice() || [];
  };
  const api = {
    state,
    offer(creature, count = 3) {
      return remember(creature, drawUpgradeChoices(creature, count, state.rng));
    },
    choose(creature, upgradeOrId) {
      const id = typeof upgradeOrId === 'string' ? upgradeOrId : upgradeOrId?.id;
      const selected = pending.get(creature)?.find(choice => choice.id === id);
      if (!selected) return { ok: false, reason: 'not-offered' };
      const result = applyUpgrade(creature, selected);
      if (result.ok) {
        state.history.push({ creatureId: creature.id, upgradeId: selected.id });
        finish(creature);
      }
      return result;
    },
    refresh(creature, count = 3) {
      const current = pending.get(creature) || [];
      if (state.refreshes <= 0) return { ok: false, reason: 'no-refreshes', choices: current.slice() };
      const choices = drawUpgradeChoices(creature, count, state.rng, current);
      state.refreshes--;
      state.refreshesUsed++;
      return { ok: true, choices: remember(creature, choices), remaining: state.refreshes };
    },
    skip(creature = pending.keys().next().value) {
      state.skips++;
      finish(creature);
      return { ok: true, skipped: true };
    },
    gainXp(creature, amount, xpOptions = {}) {
      const result = applyExperience(creature, amount, { ...xpOptions, rng: xpOptions.rng || state.rng });
      if (result.choices.length) remember(creature, result.choices);
      if (result.levels.length) state.history.push({ creatureId: creature?.id, levels: result.levels.slice() });
      return result;
    },
    evolution(creature) { return checkEvolution(creature); },
  };
  return api;
}

export const getUpgradeChoices = drawUpgradeChoices;
export const evolveIfReady = checkEvolution;
