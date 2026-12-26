// V0.2 environment and element reactions. Pure state helpers for the Three.js scene.
// Terrain cell keys use `x,y` and remain serializable between battle and exploration.
export const ELEMENT_REACTIONS = Object.freeze({
  waterLightning: { id: 'conductive-chain', label: '导电连锁', elements: ['water', 'lightning'] },
  fireVegetation: { id: 'burning-zone', label: '燃烧区域', elements: ['fire', 'vegetation'] },
  iceWater: { id: 'frozen-bridge', label: '冻结河面', elements: ['ice', 'water'] },
  windPush: { id: 'gust-push', label: '风压击退', elements: ['wind'] },
  rockCover: { id: 'rock-cover', label: '岩石掩体', elements: ['rock'] },
});

const clone = (value) => JSON.parse(JSON.stringify(value));
const key = (x, y) => `${Math.round(x)},${Math.round(y)}`;
const parseKey = (cell) => cell.split(',').map(Number);
const unique = (items) => [...new Set(items)];
const cellsInRadius = (x, y, radius = 0) => {
  const cells = [];
  for (let dx = -radius; dx <= radius; dx += 1) {
    for (let dy = -radius; dy <= radius; dy += 1) {
      if (Math.abs(dx) + Math.abs(dy) <= radius) cells.push(key(x + dx, y + dy));
    }
  }
  return cells;
};

export function createElementState(terrain = {}) {
  return {
    width: terrain.width || 10,
    height: terrain.height || 8,
    blocked: unique(terrain.blocked || []),
    water: unique(terrain.water || []),
    burning: unique(terrain.burning || []),
    frozen: unique(terrain.frozen || []),
    cover: unique(terrain.cover || []),
    vegetation: unique(terrain.vegetation || []),
    wet: unique(terrain.wet || []),
    fireTurns: { ...(terrain.fireTurns || {}) },
    frozenTurns: { ...(terrain.frozenTurns || {}) },
  };
}

export function normalizeElementState(state) {
  const next = clone(state || {});
  next.terrain = createElementState(next.terrain || next);
  return next;
}

function pushLog(state, message) {
  state.logs = state.logs || [];
  state.logs.push(message);
  if (state.logs.length > 12) state.logs.shift();
}

function unitsAt(state, cell) {
  return (state.units || []).filter((unit) => unit.alive !== false && unit.hp > 0 && key(unit.pos?.x ?? unit.x, unit.pos?.y ?? unit.y) === cell);
}

function addStatus(unit, status) {
  unit.status = unique([...(unit.status || []), status]);
}

function damage(unit, amount, status) {
  unit.hp = Math.max(0, (unit.hp ?? unit.maxHp ?? 100) - amount);
  if (unit.hp <= 0) unit.alive = false;
  if (status) addStatus(unit, status);
}

function applyWater(state, action, events) {
  const t = state.terrain;
  const cells = cellsInRadius(action.x, action.y, action.radius ?? 1);
  t.water = unique([...t.water, ...cells]);
  t.wet = unique([...t.wet, ...cells]);
  cells.forEach((cell) => unitsAt(state, cell).forEach((unit) => addStatus(unit, 'wet')));
  events.push({ type: 'water', cells, message: '积水蔓延，湿润区域形成。' });
}

function applyLightning(state, action, events) {
  const t = state.terrain;
  const origin = key(action.x, action.y);
  const wetCells = t.water.filter((cell) => {
    const [x, y] = parseKey(cell);
    return Math.abs(x - action.x) + Math.abs(y - action.y) <= (action.range ?? 4);
  });
  const targets = unique([...wetCells, origin]);
  let hits = 0;
  targets.forEach((cell) => unitsAt(state, cell).forEach((unit) => {
    damage(unit, action.damage ?? 24, 'stunned');
    hits += 1;
  }));
  // If no unit is standing in the water, still energize the nearest enemy in range.
  if (!hits && state.units) {
    const candidates = state.units.filter((unit) => unit.team === 'enemy' && unit.hp > 0).sort((a, b) => {
      const da = Math.abs((a.pos?.x ?? a.x) - action.x) + Math.abs((a.pos?.y ?? a.y) - action.y);
      const db = Math.abs((b.pos?.x ?? b.x) - action.x) + Math.abs((b.pos?.y ?? b.y) - action.y);
      return da - db;
    });
    const target = candidates[0];
    if (target && Math.abs((target.pos?.x ?? target.x) - action.x) + Math.abs((target.pos?.y ?? target.y) - action.y) <= (action.range ?? 4)) {
      damage(target, action.damage ?? 24, 'stunned'); hits += 1;
    }
  }
  events.push({ type: 'conductive-chain', cells: targets, hits, message: `雷电沿积水传导${hits ? `，命中 ${hits} 个单位` : ''}。` });
}

function applyFire(state, action, events) {
  const t = state.terrain;
  const cells = cellsInRadius(action.x, action.y, action.radius ?? 1);
  const vegetation = cells.filter((cell) => t.vegetation.includes(cell) || action.vegetation === true);
  t.burning = unique([...t.burning, ...cells]);
  vegetation.forEach((cell) => { t.fireTurns[cell] = action.duration ?? 3; });
  cells.forEach((cell) => unitsAt(state, cell).forEach((unit) => damage(unit, action.damage ?? 16, 'burning')));
  events.push({ type: 'burning-zone', cells, message: '植被被点燃，燃烧区域会持续伤害经过的单位。' });
}

function applyIce(state, action, events) {
  const t = state.terrain;
  const cells = cellsInRadius(action.x, action.y, action.radius ?? 1);
  const waterCells = cells.filter((cell) => t.water.includes(cell));
  t.frozen = unique([...t.frozen, ...waterCells]);
  t.water = t.water.filter((cell) => !waterCells.includes(cell));
  waterCells.forEach((cell) => { t.frozenTurns[cell] = action.duration ?? 4; });
  waterCells.forEach((cell) => unitsAt(state, cell).forEach((unit) => addStatus(unit, 'frozen')));
  events.push({ type: 'frozen-bridge', cells: waterCells, message: waterCells.length ? '河面结冰，形成可通行的道路。' : '冰霜扩散，但附近没有可冻结的水面。' });
}

function applyWind(state, action, events) {
  const target = (state.units || []).find((unit) => unit.id === action.targetId && unit.hp > 0);
  if (!target) return;
  const dx = Math.sign(action.dx ?? 1); const dy = Math.sign(action.dy ?? 0); const steps = action.push ?? 2;
  const from = key(target.pos?.x ?? target.x, target.pos?.y ?? target.y);
  let x = target.pos?.x ?? target.x; let y = target.pos?.y ?? target.y;
  const originalX = x; const originalY = y;
  for (let i = 0; i < steps; i += 1) {
    const nx = x + dx; const ny = y + dy; const cell = key(nx, ny);
    if (state.terrain.blocked.includes(cell) || state.terrain.cover.includes(cell)) break;
    x = nx; y = ny;
  }
  if (target.pos) { target.pos.x = x; target.pos.y = y; } else { target.x = x; target.y = y; }
  if (x !== originalX || y !== originalY) addStatus(target, 'displaced');
  events.push({ type: 'gust-push', from, to: key(x, y), message: `${target.name || '目标'} 被风推开。` });
}

function applyRock(state, action, events) {
  const t = state.terrain;
  const cells = cellsInRadius(action.x, action.y, action.radius ?? 0);
  t.cover = unique([...t.cover, ...cells]);
  events.push({ type: 'rock-cover', cells, message: '岩石掩体拔地而起，可阻挡远程攻击。' });
}

export function applyElementReaction(battleState, action) {
  const state = normalizeElementState(battleState);
  const events = [];
  const element = action.element;
  if (element === 'water') applyWater(state, action, events);
  else if (element === 'lightning' || element === '雷') applyLightning(state, action, events);
  else if (element === 'fire') applyFire(state, action, events);
  else if (element === 'ice') applyIce(state, action, events);
  else if (element === 'wind') applyWind(state, action, events);
  else if (element === 'rock') applyRock(state, action, events);
  state.lastElementAction = { element, action: clone(action), events: clone(events) };
  events.forEach((event) => pushLog(state, event.message));
  return { state, events };
}

export const useElementOnBattle = applyElementReaction;

export function tickEnvironment(battleState) {
  const state = normalizeElementState(battleState);
  const t = state.terrain;
  const events = [];
  Object.entries(t.fireTurns).forEach(([cell, turns]) => {
    unitsAt(state, cell).forEach((unit) => damage(unit, 8, 'burning'));
    t.fireTurns[cell] = turns - 1;
    if (t.fireTurns[cell] <= 0) { delete t.fireTurns[cell]; t.burning = t.burning.filter((c) => c !== cell); }
  });
  Object.entries(t.frozenTurns).forEach(([cell, turns]) => {
    t.frozenTurns[cell] = turns - 1;
    if (t.frozenTurns[cell] <= 0) { delete t.frozenTurns[cell]; t.frozen = t.frozen.filter((c) => c !== cell); t.water = unique([...t.water, cell]); }
  });
  (state.units || []).forEach((unit) => {
    const cell = key(unit.pos?.x ?? unit.x, unit.pos?.y ?? unit.y);
    if (t.burning.includes(cell)) damage(unit, 8, 'burning');
    if (!t.frozen.includes(cell)) unit.status = (unit.status || []).filter((status) => status !== 'frozen');
  });
  if (events.length) events.forEach((event) => pushLog(state, event.message));
  return { state, events };
}

export function canTraverse(terrain, x, y) {
  const t = createElementState(terrain);
  const cell = key(x, y);
  return !t.blocked.includes(cell) && (!t.water.includes(cell) || t.frozen.includes(cell));
}

export function getElementSummary(terrain) {
  const t = createElementState(terrain);
  return {
    waterCells: t.water.length,
    burningCells: t.burning.length,
    frozenCells: t.frozen.length,
    coverCells: t.cover.length,
    wetCells: t.wet.length,
    canCrossRiver: t.frozen.length > 0,
  };
}

export function cellKey(x, y) { return key(x, y); }

