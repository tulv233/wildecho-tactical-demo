// Turn-based tactical battle core for the forest companion demo.
// The renderer can use this module without knowing anything about DOM or CSS.

export const ELEMENTS = Object.freeze({
  fire: { label: '火', color: '#ff7043' },
  water: { label: '水', color: '#42a5f5' },
  lightning: { label: '雷', color: '#ffd54f' },
  ice: { label: '冰', color: '#80deea' },
  rock: { label: '岩', color: '#a1887f' },
  wind: { label: '风', color: '#81d4a3' },
});

export const SKILLS = Object.freeze({
  ember: { id: 'ember', name: '余烬喷吐', element: 'fire', ap: 2, range: 4, damage: 22, target: 'unit', description: '灼烧目标与脚下草地' },
  spark: { id: 'spark', name: '潮雷', element: 'lightning', ap: 2, range: 4, damage: 19, target: 'unit', description: '湿润目标会被麻痹并传导伤害' },
  splash: { id: 'splash', name: '潮汐涌动', element: 'water', ap: 2, range: 3, damage: 10, target: 'cell', aoe: 1, description: '制造积水，给目标附加湿润' },
  frost: { id: 'frost', name: '霜环', element: 'ice', ap: 2, range: 3, damage: 14, target: 'cell', aoe: 1, description: '冻结积水与单位' },
  boulder: { id: 'boulder', name: '岩壁', element: 'rock', ap: 2, range: 3, damage: 8, target: 'cell', aoe: 0, createsCover: true, description: '制造一格掩体' },
  gust: { id: 'gust', name: '裂风推', element: 'wind', ap: 2, range: 4, damage: 12, target: 'unit', push: 2, description: '将敌人推开两格' },
  bite: { id: 'bite', name: '野性撕咬', element: 'rock', ap: 2, range: 1, damage: 18, target: 'unit', description: '近身攻击' },
});

const clone = (value) => JSON.parse(JSON.stringify(value));
const key = (x, y) => `${x},${y}`;
const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function createUnit(data) {
  return {
    id: data.id,
    name: data.name,
    team: data.team || 'player',
    species: data.species || data.name,
    element: data.element || 'rock',
    level: data.level || 1,
    xp: data.xp || 0,
    hp: data.hp || data.maxHp || 100,
    maxHp: data.maxHp || 100,
    ap: data.ap ?? 6,
    maxAp: data.maxAp ?? 6,
    move: data.move ?? 4,
    pos: { x: data.x ?? data.pos?.x ?? 0, y: data.y ?? data.pos?.y ?? 0 },
    skills: data.skills || ['bite'],
    status: data.status || [],
    icon: data.icon || '◆',
    alive: data.alive !== false,
  };
}

export function createBattleState({ playerUnits, enemyUnits, terrain = {} } = {}) {
  const players = (playerUnits || [
    createUnit({ id: 'emberfox', name: '焰尾狐', species: '焰尾狐', element: 'fire', icon: '🦊', x: 1, y: 4, maxHp: 96, skills: ['ember', 'gust'] }),
    createUnit({ id: 'brookfin', name: '溪鳍兽', species: '溪鳍兽', element: 'water', icon: '🐟', x: 2, y: 5, maxHp: 88, skills: ['splash', 'spark'] }),
  ]).map(createUnit);
  const enemies = (enemyUnits || [
    createUnit({ id: 'ruinling', name: '遗迹爪牙', team: 'enemy', element: 'rock', icon: '👹', x: 7, y: 3, maxHp: 80, skills: ['bite'] }),
    createUnit({ id: 'mirebat', name: '沼影蝠', team: 'enemy', element: 'wind', icon: '🦇', x: 8, y: 5, maxHp: 64, skills: ['gust'] }),
  ]).map(createUnit);
  return {
    phase: 'player',
    round: 1,
    activeUnitId: players[0]?.id || null,
    units: [...players, ...enemies],
    terrain: {
      width: terrain.width || 10,
      height: terrain.height || 8,
      blocked: terrain.blocked || ['4,2', '4,3', '5,2'],
      water: terrain.water || ['3,3', '3,4', '3,5'],
      burning: terrain.burning || [],
      frozen: terrain.frozen || [],
      cover: terrain.cover || [],
    },
    logs: ['敌人占据了遗迹入口。组合元素，找到突破口！'],
    winner: null,
    lastAction: null,
  };
}

export function getUnit(state, id) { return state.units.find((u) => u.id === id); }
export function getLivingUnits(state, team) { return state.units.filter((u) => u.team === team && u.alive && u.hp > 0); }
export function getSkill(skillId) { return SKILLS[skillId]; }
export function distance(a, b) { return manhattan(a.pos || a, b.pos || b); }

function log(state, message) {
  state.logs.push(message);
  if (state.logs.length > 60) state.logs.splice(0, state.logs.length - 60);
}

function markDead(unit, state) {
  if (unit.hp <= 0 && unit.alive) {
    unit.hp = 0;
    unit.alive = false;
    unit.status = [];
    log(state, `${unit.name} 倒下了`);
  }
}

const ELEMENT_ADVANTAGE = Object.freeze({
  fire: 'ice', water: 'fire', lightning: 'water', ice: 'wind', rock: 'lightning', wind: 'fire',
});

function applyDamage(state, target, amount, source, reason = '') {
  const cover = state.terrain.cover.includes(key(target.pos.x, target.pos.y));
  const strongAgainst = ELEMENT_ADVANTAGE[reason] === target.element;
  const weakAgainst = ELEMENT_ADVANTAGE[target.element] === reason;
  const multiplier = strongAgainst ? 1.35 : (weakAgainst ? 0.8 : 1);
  const finalDamage = Math.max(1, Math.round(amount * multiplier * (cover ? 0.65 : 1)));
  target.hp -= finalDamage;
  const advantageText = strongAgainst ? '（克制）' : (weakAgainst ? '（抵抗）' : '');
  log(state, `${source.name} 对 ${target.name} 造成 ${finalDamage} 点${reason ? ` ${reason}` : ''}伤害${advantageText}`);
  markDead(target, state);
  return finalDamage;
}

function addStatus(target, status, turns = 1) {
  const found = target.status.find((s) => s.id === status);
  if (found) found.turns = Math.max(found.turns, turns);
  else target.status.push({ id: status, turns });
}

function hasStatus(target, status) { return target.status.some((s) => s.id === status); }

function removeStatus(target, status) { target.status = target.status.filter((s) => s.id !== status); }

function cellsInRadius(center, radius) {
  const cells = [];
  for (let dx = -radius; dx <= radius; dx += 1) {
    for (let dy = -radius; dy <= radius; dy += 1) {
      if (Math.abs(dx) + Math.abs(dy) <= radius) cells.push({ x: center.x + dx, y: center.y + dy });
    }
  }
  return cells;
}

function pushTarget(state, source, target, amount) {
  const dx = Math.sign(target.pos.x - source.pos.x) || 1;
  const dy = Math.sign(target.pos.y - source.pos.y);
  let moved = 0;
  for (let i = 0; i < amount; i += 1) {
    const next = { x: target.pos.x + dx, y: target.pos.y + dy };
    if (!isWalkable(state, next) || state.units.some((u) => u.alive && u.id !== target.id && u.pos.x === next.x && u.pos.y === next.y)) break;
    target.pos = next;
    moved += 1;
  }
  if (moved) log(state, `${target.name} 被推开 ${moved} 格`);
  if (target.pos.y <= 0 || target.pos.x < 0 || target.pos.x >= state.terrain.width) {
    applyDamage(state, target, 12, source, '坠落');
  }
}

export function isWalkable(state, pos) {
  if (pos.x < 0 || pos.y < 0 || pos.x >= state.terrain.width || pos.y >= state.terrain.height) return false;
  return !state.terrain.blocked.includes(key(pos.x, pos.y));
}

export function canMove(state, unitId, to) {
  const unit = getUnit(state, unitId);
  if (!unit || !unit.alive || state.phase !== 'player') return false;
  return manhattan(unit.pos, to) <= unit.move && isWalkable(state, to) && !state.units.some((u) => u.alive && u.id !== unit.id && u.pos.x === to.x && u.pos.y === to.y);
}

export function moveUnit(state, unitId, to) {
  const unit = getUnit(state, unitId);
  if (!canMove(state, unitId, to)) return { ok: false, reason: '无法移动到该位置', state };
  const cost = manhattan(unit.pos, to);
  if (unit.ap < cost) return { ok: false, reason: '行动点不足', state };
  unit.pos = { x: to.x, y: to.y };
  unit.ap -= cost;
  state.lastAction = { type: 'move', unitId, to: { ...to } };
  log(state, `${unit.name} 移动了 ${cost} 格`);
  return { ok: true, state };
}

function reaction(state, source, target, element, cell) {
  const wet = hasStatus(target, 'wet') || state.terrain.water.includes(key(cell.x, cell.y));
  if (element === 'lightning' && wet) {
    applyDamage(state, target, 16, source, '导电');
    addStatus(target, 'stunned', 1);
    log(state, `${target.name} 被潮雷麻痹`);
    return 'shock';
  }
  if (element === 'fire' && wet) {
    applyDamage(state, target, 12, source, '蒸汽');
    removeStatus(target, 'wet');
    log(state, '水与火发生蒸汽反应，湿润被清除');
    return 'steam';
  }
  if (element === 'ice' && wet) {
    addStatus(target, 'frozen', 1);
    state.terrain.frozen.push(key(cell.x, cell.y));
    removeStatus(target, 'wet');
    log(state, `${target.name} 被冻结`);
    return 'freeze';
  }
  if (element === 'water') addStatus(target, 'wet', 2);
  if (element === 'fire') addStatus(target, 'burning', 2);
  if (element === 'wind') addStatus(target, 'offBalance', 1);
  return null;
}

function targetsFor(state, skill, actor, target) {
  const center = target?.pos || target;
  if (!center) return [];
  const ids = new Set();
  if (skill.target === 'unit' && target?.id) ids.add(target.id);
  if (skill.aoe) {
    cellsInRadius(center, skill.aoe).forEach((cell) => state.units.forEach((u) => {
      if (u.alive && u.team !== actor.team && u.pos.x === cell.x && u.pos.y === cell.y) ids.add(u.id);
    }));
  }
  return [...ids].map((id) => getUnit(state, id));
}

export function useSkill(state, unitId, skillId, targetRef) {
  const actor = getUnit(state, unitId);
  const skill = getSkill(skillId);
  const target = typeof targetRef === 'string' ? getUnit(state, targetRef) : targetRef;
  if (!actor || !skill || !actor.alive || actor.team !== 'player') return { ok: false, reason: '无效行动', state };
  if (state.phase !== 'player') return { ok: false, reason: '当前不是玩家回合', state };
  if (!actor.skills.includes(skillId)) return { ok: false, reason: '该伙伴尚未学会此技能', state };
  if (actor.ap < skill.ap) return { ok: false, reason: '行动点不足', state };
  const targetPos = target?.pos || targetRef;
  if (!targetPos || manhattan(actor.pos, targetPos) > skill.range) return { ok: false, reason: '超出技能范围', state };
  actor.ap -= skill.ap;
  const cell = { x: targetPos.x, y: targetPos.y };
  const targets = targetsFor(state, skill, actor, target);
  targets.forEach((victim) => {
    if (skill.damage) applyDamage(state, victim, skill.damage, actor, skill.element);
    reaction(state, actor, victim, skill.element, cell);
    if (skill.push) pushTarget(state, actor, victim, skill.push);
  });
  if (skill.element === 'water' && !state.terrain.water.includes(key(cell.x, cell.y))) state.terrain.water.push(key(cell.x, cell.y));
  if (skill.element === 'fire' && !state.terrain.burning.includes(key(cell.x, cell.y))) state.terrain.burning.push(key(cell.x, cell.y));
  if (skill.createsCover && !state.terrain.cover.includes(key(cell.x, cell.y))) {
    state.terrain.cover.push(key(cell.x, cell.y));
    log(state, '岩壁升起，形成掩体');
  }
  state.lastAction = { type: 'skill', unitId, skillId, target: { ...cell } };
  if (getLivingUnits(state, 'enemy').length === 0) finishBattle(state, 'player');
  return { ok: true, state };
}

function tickStatuses(state, unit) {
  if (!unit.alive) return;
  if (hasStatus(unit, 'burning')) applyDamage(state, unit, 5, unit, '灼烧');
  unit.status.forEach((s) => { s.turns -= 1; });
  unit.status = unit.status.filter((s) => s.turns > 0);
  markDead(unit, state);
}

export function endPlayerTurn(state) {
  if (state.phase !== 'player') return state;
  state.units.filter((u) => u.team === 'player').forEach((u) => { if (u.alive) { u.ap = u.maxAp; tickStatuses(state, u); } });
  state.phase = 'enemy';
  enemyTurn(state);
  if (!state.winner) {
    state.phase = 'player';
    state.round += 1;
    state.units.filter((u) => u.team === 'player').forEach((u) => { if (u.alive) u.ap = u.maxAp; });
    state.activeUnitId = getLivingUnits(state, 'player')[0]?.id || null;
    log(state, `第 ${state.round} 回合，轮到你了`);
  }
  return state;
}

export function enemyTurn(state) {
  const enemies = getLivingUnits(state, 'enemy');
  const players = getLivingUnits(state, 'player');
  enemies.forEach((enemy) => {
    if (!players.length || !enemy.alive) return;
    if (hasStatus(enemy, 'stunned') || hasStatus(enemy, 'frozen')) {
      log(state, `${enemy.name} 被控制，跳过行动`);
      return;
    }
    const target = players.slice().sort((a, b) => manhattan(enemy.pos, a.pos) - manhattan(enemy.pos, b.pos))[0];
    const skill = enemy.skills.map(getSkill).find((s) => s && manhattan(enemy.pos, target.pos) <= s.range && enemy.ap >= s.ap);
    if (skill) {
      enemy.ap -= skill.ap;
      const victims = targetsFor(state, skill, enemy, target);
      victims.forEach((victim) => { applyDamage(state, victim, skill.damage, enemy, skill.element); reaction(state, enemy, victim, skill.element, victim.pos); if (skill.push) pushTarget(state, enemy, victim, skill.push); });
      log(state, `${enemy.name} 使用 ${skill.name}`);
    } else {
      const dx = Math.sign(target.pos.x - enemy.pos.x); const dy = Math.sign(target.pos.y - enemy.pos.y);
      const next = { x: enemy.pos.x + dx, y: enemy.pos.y + dy };
      if (isWalkable(state, next)) enemy.pos = next;
      log(state, `${enemy.name} 靠近了`);
    }
    enemy.ap = enemy.maxAp;
    tickStatuses(state, enemy);
  });
  if (getLivingUnits(state, 'player').length === 0) finishBattle(state, 'enemy');
}

export function finishBattle(state, winner) {
  state.winner = winner;
  state.phase = 'finished';
  log(state, winner === 'player' ? '遗迹入口被清理！你赢得了战斗。' : '伙伴们倒下了……');
  return state;
}

export function awardExperience(state, amount = 40) {
  getLivingUnits(state, 'player').forEach((u) => {
    u.xp += amount;
    while (u.xp >= u.level * 60) {
      u.xp -= u.level * 60; u.level += 1; u.maxHp += 10; u.hp = u.maxHp; u.maxAp = Math.min(8, u.maxAp + 1); u.ap = u.maxAp;
      log(state, `${u.name} 升到了 Lv.${u.level}`);
    }
  });
  return state;
}

export function resetBattle(state) { return createBattleState({ terrain: clone(state.terrain) }); }

