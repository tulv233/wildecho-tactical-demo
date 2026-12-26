// Creature roster, recruitment, progression, evolution, and party helpers for Wildbound demo.
// Framework-agnostic ES module: import { CREATURE_DEFS, createStarterParty, ... } from './creatures.js'

export const CREATURE_DEFS = [
  {
    id: 'emberfox', name: '焰尾狐', element: 'fire', elementName: '火', color: '#ff7b4d', icon: '🦊',
    role: '灼烧/区域', rarity: 'common', baseHp: 82, basePower: 18, baseArmor: 6, move: 4,
    desc: '尾焰会顺着风向蔓延，能烧毁挡路的藤蔓。',
    explore: { label: '焚烧藤蔓', action: 'burn-vines', hint: '清除荆棘，打开隐秘小径' },
    skills: [
      { id: 'cinder-bolt', name: '余烬弹', cost: 2, range: 5, power: 22, type: 'damage', tags: ['fire'] },
      { id: 'wildfire', name: '野火圈', cost: 3, range: 3, power: 14, type: 'aoe', radius: 1, tags: ['fire', 'burn'] },
      { id: 'scorch-path', name: '焚径', cost: 2, range: 4, power: 8, type: 'terrain', terrain: 'fire', tags: ['fire', 'zone'] }
    ],
    evolveAt: 5, evolvesTo: 'sunmane',
  },
  {
    id: 'ripplefin', name: '涟鳍兽', element: 'water', elementName: '水', color: '#47b8ff', icon: '🐟',
    role: '远程/导流', rarity: 'common', baseHp: 76, basePower: 16, baseArmor: 5, move: 5,
    desc: '背鳍能汇聚水汽，制造积水与短暂的水道。',
    explore: { label: '引水渡河', action: 'flood-channel', hint: '填平浅沟，创造渡河踏点' },
    skills: [
      { id: 'jet-spear', name: '水矛', cost: 2, range: 6, power: 20, type: 'damage', tags: ['water'] },
      { id: 'tidal-pool', name: '潮汐池', cost: 3, range: 4, power: 0, type: 'terrain', terrain: 'water', radius: 1, tags: ['water', 'wet'] },
      { id: 'undertow', name: '暗流', cost: 2, range: 4, power: 10, type: 'push', push: 1, tags: ['water', 'control'] }
    ],
    evolveAt: 5, evolvesTo: 'tidewyrm',
  },
  {
    id: 'sparkmole', name: '电弧鼹', element: 'lightning', elementName: '雷', color: '#ffe066', icon: '🐹',
    role: '麻痹/连锁', rarity: 'common', baseHp: 68, basePower: 21, baseArmor: 4, move: 4,
    desc: '钻进古老地脉后浑身带电，能启动失灵的遗迹机关。',
    explore: { label: '激活机关', action: 'power-ruin', hint: '给断路的符文柱供能' },
    skills: [
      { id: 'arc-bite', name: '电弧咬', cost: 2, range: 4, power: 21, type: 'damage', tags: ['lightning', 'stun'] },
      { id: 'chain-surge', name: '链式涌流', cost: 3, range: 5, power: 16, type: 'chain', jumps: 2, tags: ['lightning'] },
      { id: 'ground-current', name: '地脉电场', cost: 2, range: 3, power: 9, type: 'terrain', terrain: 'charged', radius: 1, tags: ['lightning', 'zone'] }
    ],
    evolveAt: 5, evolvesTo: 'thunderback',
  },
  {
    id: 'frosthare', name: '霜绒兔', element: 'ice', elementName: '冰', color: '#9de7ff', icon: '🐇',
    role: '控制/冻结', rarity: 'uncommon', baseHp: 72, basePower: 17, baseArmor: 5, move: 6,
    desc: '耳尖凝着寒霜，可以把河面冻成通路。',
    explore: { label: '冻结河面', action: 'freeze-river', hint: '让队伍从侧翼穿过深水' },
    skills: [
      { id: 'ice-shard', name: '冰棱', cost: 2, range: 5, power: 19, type: 'damage', tags: ['ice'] },
      { id: 'frost-ring', name: '霜环', cost: 3, range: 3, power: 11, type: 'aoe', radius: 1, tags: ['ice', 'root'] },
      { id: 'ice-bridge', name: '冰桥', cost: 2, range: 4, power: 0, type: 'terrain', terrain: 'ice', tags: ['ice', 'path'] }
    ],
    evolveAt: 5, evolvesTo: 'winterstag',
  },
  {
    id: 'mossram', name: '苔角羊', element: 'rock', elementName: '岩', color: '#b7a18b', icon: '🐏',
    role: '护盾/掩体', rarity: 'common', baseHp: 112, basePower: 13, baseArmor: 12, move: 3,
    desc: '角上长着坚硬苔岩，能推开巨石并筑起掩体。',
    explore: { label: '移开巨石', action: 'move-boulder', hint: '清理坍塌处，寻找安全捷径' },
    skills: [
      { id: 'ram', name: '岩角冲撞', cost: 2, range: 1, power: 24, type: 'push', push: 1, tags: ['rock', 'control'] },
      { id: 'stonewall', name: '石墙', cost: 3, range: 3, power: 0, type: 'cover', armor: 16, turns: 2, tags: ['rock', 'cover'] },
      { id: 'guarding-roar', name: '守护咆哮', cost: 2, range: 2, power: 0, type: 'buff', armor: 8, turns: 2, tags: ['rock', 'buff'] }
    ],
    evolveAt: 5, evolvesTo: 'granitehorn',
  },
  {
    id: 'galeowl', name: '逐风鸮', element: 'wind', elementName: '风', color: '#d6c5ff', icon: '🦉',
    role: '位移/支援', rarity: 'uncommon', baseHp: 64, basePower: 16, baseArmor: 4, move: 7,
    desc: '翼下藏着旋流，能把敌人吹下高台，也能带伙伴跨过沟壑。',
    explore: { label: '滑翔越沟', action: 'glide-gap', hint: '越过断桥和深沟' },
    skills: [
      { id: 'gust-claw', name: '疾风爪', cost: 2, range: 4, power: 18, type: 'push', push: 2, tags: ['wind', 'control'] },
      { id: 'updraft', name: '上升气流', cost: 2, range: 3, power: 0, type: 'buff', move: 2, turns: 2, tags: ['wind', 'buff'] },
      { id: 'cyclone', name: '旋风场', cost: 3, range: 4, power: 13, type: 'aoe', radius: 1, push: 1, tags: ['wind', 'control'] }
    ],
    evolveAt: 5, evolvesTo: 'skyraven',
  },
  // Evolutions keep the same identity but gain an enhanced signature.
  { id: 'sunmane', name: '日鬃狐王', element: 'fire', elementName: '火', color: '#ff9857', icon: '🦁', role: '灼烧/区域', rarity: 'rare', baseHp: 108, basePower: 27, baseArmor: 9, move: 5, desc: '焰尾狐的进化形态，日炎会灼穿护甲。', explore: { label: '焚烧藤蔓', action: 'burn-vines', hint: '清除大型荆棘' }, skills: [], evolveAt: null },
  { id: 'tidewyrm', name: '潮汐龙鳗', element: 'water', elementName: '水', color: '#52d8ff', icon: '🐉', role: '远程/导流', rarity: 'rare', baseHp: 98, basePower: 25, baseArmor: 8, move: 6, desc: '涟鳍兽的进化形态，可让整片浅滩涨潮。', explore: { label: '引水渡河', action: 'flood-channel', hint: '跨越宽阔河道' }, skills: [], evolveAt: null },
  { id: 'thunderback', name: '雷甲鼹王', element: 'lightning', elementName: '雷', color: '#ffe98a', icon: '🦔', role: '麻痹/连锁', rarity: 'rare', baseHp: 92, basePower: 29, baseArmor: 8, move: 5, desc: '电弧鼹的进化形态，背甲储存着雷暴。', explore: { label: '激活机关', action: 'power-ruin', hint: '远程启动遗迹核心' }, skills: [], evolveAt: null },
  { id: 'winterstag', name: '冬角鹿', element: 'ice', elementName: '冰', color: '#b8f1ff', icon: '🦌', role: '控制/冻结', rarity: 'rare', baseHp: 100, basePower: 24, baseArmor: 8, move: 7, desc: '霜绒兔的进化形态，足迹会留下永久冰脊。', explore: { label: '冻结河面', action: 'freeze-river', hint: '冻结深水与瀑布' }, skills: [], evolveAt: null },
  { id: 'granitehorn', name: '花岗角王', element: 'rock', elementName: '岩', color: '#c4aa92', icon: '🦬', role: '护盾/掩体', rarity: 'rare', baseHp: 148, basePower: 19, baseArmor: 17, move: 4, desc: '苔角羊的进化形态，冲锋可震塌脆弱墙面。', explore: { label: '移开巨石', action: 'move-boulder', hint: '震开遗迹坍塌墙' }, skills: [], evolveAt: null },
  { id: 'skyraven', name: '苍穹鸮', element: 'wind', elementName: '风', color: '#e5dbff', icon: '🦅', role: '位移/支援', rarity: 'rare', baseHp: 86, basePower: 24, baseArmor: 7, move: 9, desc: '逐风鸮的进化形态，可以短暂载人飞越深渊。', explore: { label: '滑翔越沟', action: 'glide-gap', hint: '飞越遗迹外墙' }, skills: [], evolveAt: null }
];

const byId = new Map(CREATURE_DEFS.map(c => [c.id, c]));
const clone = value => JSON.parse(JSON.stringify(value));

export function getCreatureDef(id) { return byId.get(id) || null; }

export function createCreature(id, overrides = {}) {
  const def = getCreatureDef(id) || CREATURE_DEFS[0];
  const level = overrides.level || 1;
  const exp = overrides.exp || 0;
  const baseDef = def.skills && def.skills.length ? def : CREATURE_DEFS.find(c => c.evolvesTo === def.id);
  const skills = (baseDef?.skills || []).map(clone);
  return {
    uid: overrides.uid || `${id}-${Math.random().toString(36).slice(2, 8)}`,
    species: id, name: overrides.name || def.name, level, exp,
    maxHp: Math.round(def.baseHp + (level - 1) * def.baseHp * 0.13),
    hp: overrides.hp ?? Math.round(def.baseHp + (level - 1) * def.baseHp * 0.13),
    power: Math.round(def.basePower + (level - 1) * 2.4),
    armor: Math.round(def.baseArmor + (level - 1) * 1.1),
    move: def.move, element: def.element, elementName: def.elementName,
    role: def.role, color: def.color, icon: def.icon, rarity: def.rarity,
    desc: def.desc, explore: clone(def.explore), skills,
    evolved: def.rarity === 'rare',
  };
}

export function createStarterParty() {
  return [createCreature('emberfox', { level: 2, name: '焰焰' }), createCreature('mossram', { level: 1, name: '苔苔' })];
}

export function nextLevelExp(level) { return 30 + (level - 1) * 18; }

export function grantExperience(creature, amount) {
  const result = { ...creature, skills: clone(creature.skills), explore: clone(creature.explore) };
  result.exp += amount;
  const levelUps = [];
  while (result.level < 10 && result.exp >= nextLevelExp(result.level)) {
    result.exp -= nextLevelExp(result.level);
    result.level += 1;
    result.maxHp = Math.round(result.maxHp * 1.13);
    result.hp = result.maxHp;
    result.power = Math.round(result.power + 2.4);
    result.armor = Math.round(result.armor + 1.1);
    levelUps.push(result.level);
    const def = getCreatureDef(result.species);
    if (def && def.evolveAt && result.level >= def.evolveAt) {
      const evolved = evolveCreature(result);
      Object.assign(result, evolved);
      levelUps.push(`evolved:${result.name}`);
      break;
    }
  }
  return { creature: result, levelUps };
}

export function evolveCreature(creature) {
  const def = getCreatureDef(creature.species);
  if (!def?.evolvesTo) return creature;
  const next = getCreatureDef(def.evolvesTo);
  if (!next) return creature;
  const upgraded = createCreature(next.id, { uid: creature.uid, name: next.name, level: creature.level, exp: creature.exp, hp: creature.hp });
  upgraded.hp = upgraded.maxHp;
  return upgraded;
}

export function recruitCreature(id, level = 1) { return createCreature(id, { level }); }

export function addToParty(party, creature) {
  if (party.some(p => p.uid === creature.uid)) return { party, added: false, reason: 'already-in-party' };
  if (party.length >= 3) return { party, added: false, reason: 'party-full' };
  return { party: [...party, creature], added: true };
}

export function removeFromParty(party, uid) {
  if (party.length <= 1) return { party, removed: false, reason: 'need-one-active' };
  return { party: party.filter(p => p.uid !== uid), removed: true };
}

export function getAvailableExplorationActions(party) {
  return [...new Map(party.map(p => [p.explore.action, { ...p.explore, creature: p.name, element: p.element }])).values()];
}


// Adapter for src/battle.js createUnit. Keeps the creature module independent while
// making the roster immediately playable in the tactical battle renderer.
const BATTLE_SKILLS = { fire: ['ember'], water: ['splash'], lightning: ['spark'], ice: ['frost'], rock: ['boulder'], wind: ['gust'] };
export function toBattleUnit(creature, x = 1, y = 1, team = 'player') {
  return {
    id: creature.uid, name: creature.name, species: creature.species, team,
    element: creature.element, icon: creature.icon, level: creature.level,
    maxHp: creature.maxHp, hp: creature.hp, move: creature.move, x, y,
    skills: BATTLE_SKILLS[creature.element] || ['bite']
  };
}
export function serializeParty(party) { return JSON.stringify(party); }
export function deserializeParty(serialized) {
  try { const parsed = JSON.parse(serialized); return Array.isArray(parsed) ? parsed : createStarterParty(); }
  catch { return createStarterParty(); }
}

export const ELEMENT_INFO = {
  fire: { name: '火', strongAgainst: ['ice'], weakAgainst: ['water'], combo: '点燃' },
  water: { name: '水', strongAgainst: ['fire'], weakAgainst: ['lightning'], combo: '导电' },
  lightning: { name: '雷', strongAgainst: ['water'], weakAgainst: ['rock'], combo: '麻痹' },
  ice: { name: '冰', strongAgainst: ['wind'], weakAgainst: ['fire'], combo: '冻结' },
  rock: { name: '岩', strongAgainst: ['lightning'], weakAgainst: ['water'], combo: '掩体' },
  wind: { name: '风', strongAgainst: ['rock'], weakAgainst: ['ice'], combo: '击退' }
};

export default { CREATURE_DEFS, createCreature, createStarterParty, grantExperience, recruitCreature, addToParty, removeFromParty, getAvailableExplorationActions, ELEMENT_INFO };


