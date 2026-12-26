// V0.3 field state for the in-place tactical battle. Coordinates are integer x,z cells.
const BLOCKED = new Set(['river', 'block', 'rock', 'vine', 'gap']);
const COVER = new Set(['rock', 'block', 'vine']);
const key = (x, z) => `${Math.round(x)},${Math.round(z)}`;
const coords = (value) => {
  if (typeof value === 'string') return value.split(',').map(Number);
  return [Math.round(value?.x || 0), Math.round(value?.z || 0)];
};
const unique = (values) => [...new Set(values)];
const distance = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));
const radiusCells = (center, radius) => {
  const cells = [];
  for (let x = center.x - radius; x <= center.x + radius; x += 1) {
    for (let z = center.z - radius; z <= center.z + radius; z += 1) {
      if (Math.hypot(x - center.x, z - center.z) <= radius + 0.25) cells.push(key(x, z));
    }
  }
  return cells;
};
const positions = (units) => units.map((unit) => ({ unit, x: Math.round(unit.x), z: Math.round(unit.z) }));
const bresenham = (a, b) => {
  let x0 = a.x; let z0 = a.z; const x1 = b.x; const z1 = b.z;
  const cells = [];
  const dx = Math.abs(x1 - x0); const dz = Math.abs(z1 - z0);
  const sx = x0 < x1 ? 1 : -1; const sz = z0 < z1 ? 1 : -1;
  let err = dx - dz;
  while (!(x0 === x1 && z0 === z1)) {
    const e2 = 2 * err;
    if (e2 > -dz) { err -= dz; x0 += sx; }
    if (e2 < dx) { err += dx; z0 += sz; }
    cells.push(key(x0, z0));
  }
  return cells;
};

export function createField(seed = {}) {
  const field = {
    cells: new Map(),
    fireTurns: new Map(),
    fireUnderlay: new Map(),
    version: 0,
    get(x, z) { return this.cells.get(key(x, z)) || ''; },
    set(x, z, value = '') {
      const cell = key(x, z); const next = value || '';
      const previous = this.cells.get(cell) || '';
      if (previous === next) return previous;
      if (!next) this.cells.delete(cell); else this.cells.set(cell, next);
      if (next === 'fire') {
        if (previous !== 'fire') {
          this.fireUnderlay.set(cell, previous === 'vine' ? '' : (previous || 'grass'));
          this.fireTurns.set(cell, 3);
        }
      } else {
        this.fireTurns.delete(cell); this.fireUnderlay.delete(cell);
      }
      this.version += 1;
      return next;
    },
    walk(x, z) {
      return !BLOCKED.has(this.get(x, z));
    },
    blocked(a, b) {
      const start = { x: Math.round(a.x), z: Math.round(a.z) };
      const end = { x: Math.round(b.x), z: Math.round(b.z) };
      const cells = bresenham(start, end);
      cells.pop();
      return cells.some((cell) => COVER.has(this.cells.get(cell) || ''));
    },
    reset(nextSeed = {}) {
      this.cells.clear(); this.fireTurns.clear(); this.fireUnderlay.clear();
      for (const [cell, value] of Object.entries(nextSeed || {})) if (value) this.cells.set(cell, value);
      this.version += 1;
      return this;
    },
    inherit(previous) {
      const source = previous?.cells instanceof Map ? previous.cells : new Map(Object.entries(previous || {}));
      for (const [cell, value] of source) if (value) this.cells.set(cell, value);
      this.version += 1;
      return this;
    },
    tick() {
      let changed = false;
      for (const [cell, turns] of [...this.fireTurns.entries()]) {
        const remaining = turns - 1;
        if (remaining > 0) this.fireTurns.set(cell, remaining);
        else {
          const [x, z] = cell.split(',').map(Number);
          const underlay = this.fireUnderlay.has(cell) ? this.fireUnderlay.get(cell) : 'grass';
          this.fireTurns.delete(cell); this.fireUnderlay.delete(cell);
          if (this.cells.get(cell) === 'fire') {
            if (underlay) this.cells.set(cell, underlay);
            else this.cells.delete(cell);
          }
        }
        changed = true;
      }
      if (changed) this.version += 1;
      return this;
    },
  };
  field.reset(seed);

  const setCell = (x, z, value, preview) => {
    if (preview) return;
    const cell = key(x, z); const old = field.get(x, z);
    if (value === 'fire' && old !== 'fire') field.fireUnderlay.set(cell, old === 'vine' ? '' : (old || 'grass'));
    field.set(x, z, value);
    if (value === 'fire') field.fireTurns.set(cell, 3);
  };
  const hitsForCells = (cells, units, damage = 0, stun = false) => {
    const cellsSet = new Set(cells); const hits = [];
    for (const { unit, x, z } of positions(units)) {
      if (!cellsSet.has(key(x, z))) continue;
      hits.push({ id: unit.id, damage, stun: Boolean(stun), x, z });
    }
    return hits;
  };
  const occupied = (units) => new Set(positions(units).map(({ x, z }) => key(x, z)));

  field.react = function react(element, a, b, units = [], preview = false) {
    const caster = { x: Math.round(a.x), z: Math.round(a.z) };
    const target = { x: Math.round(b.x), z: Math.round(b.z) };
    const allUnits = Array.isArray(units) ? units : [];
    const write = (x, z, value) => setCell(x, z, value, preview);
    let hits = []; let text = '';
    if (element === '水') {
      const cells = radiusCells(target, 2);
      for (const cell of cells) {
        const [x, z] = coords(cell); const old = field.get(x, z);
        if (old === 'fire' || old === 'vine' || old === 'grass' || old === 'vegetation' || old === '') write(x, z, 'water');
      }
      text = '积水铺开，火焰和藤蔓被水势压制。';
    } else if (element === '雷') {
      const origin = key(target.x, target.z);
      const isWater = (cell) => ['water', 'river'].includes(field.cells.get(cell) || '');
      const connected = new Set(); const queue = [origin];
      while (queue.length) {
        const cell = queue.shift(); if (connected.has(cell) || !isWater(cell)) continue;
        connected.add(cell); const [x, z] = coords(cell);
        for (const next of [key(x + 1, z), key(x - 1, z), key(x, z + 1), key(x, z - 1)]) if (!connected.has(next)) queue.push(next);
      }
      if (connected.size) {
        hits = hitsForCells([...connected], allUnits, 30, true);
        text = `雷电沿连通积水传导，${hits.length} 个单位被麻痹。`;
      } else text = '雷光落地，但目标附近没有连通积水。';
    } else if (element === '冰') {
      const cells = radiusCells(target, 3);
      const frozen = cells.filter((cell) => ['water', 'river'].includes(field.cells.get(cell) || ''));
      for (const cell of frozen) { const [x, z] = coords(cell); write(x, z, 'ice'); }
      hits = hitsForCells(cells, allUnits, 18, true);
      text = frozen.length ? '冰霜冻结河面，形成新的通路。' : '冰霜命中旱地，短暂冻结目标。';
    } else if (element === '火') {
      const cells = radiusCells(target, 1);
      for (const cell of cells) {
        const [x, z] = coords(cell); const old = field.get(x, z);
        if (old === 'vegetation' || old === 'grass' || old === 'vine' || old === '' || old === 'fire') write(x, z, 'fire');
      }
      text = '火焰点燃植被，燃烧区域将持续影响单位。';
    } else if (element === '风') {
      const dx = target.x - caster.x; const dz = target.z - caster.z;
      const horizontal = Math.abs(dx) >= Math.abs(dz); const sx = horizontal ? Math.sign(dx || 1) : 0; const sz = horizontal ? 0 : Math.sign(dz || 1);
      const occupiedCells = occupied(allUnits); const targetUnit = allUnits.find((unit) => key(unit.x, unit.z) === key(target.x, target.z));
      let nx = target.x; let nz = target.z;
      if (targetUnit) {
        for (let step = 0; step < 2; step += 1) {
          const px = nx + sx; const pz = nz + sz; const cell = key(px, pz);
          if (!field.walk(px, pz) || occupiedCells.has(cell)) break;
          nx = px; nz = pz;
        }
        hits.push({ id: targetUnit.id, damage: 0, stun: false, x: nx, z: nz });
      }
      const firePath = [];
      for (let step = 0; step <= 4; step += 1) {
        const px = target.x + sx * step; const pz = target.z + sz * step; const cell = key(px, pz);
        // Wind-driven flame stops at solid terrain instead of overwriting a rock,
        // river, vine, or other impassable cell.
        if (step > 0 && !field.walk(px, pz)) break;
        if (field.get(px, pz) === 'fire' || (step === 0 && field.get(caster.x, caster.z) === 'fire')) firePath.push(cell);
        if (firePath.length) {
          write(px, pz, 'fire');
          for (const { unit, x, z } of positions(allUnits)) {
            if (x !== px || z !== pz) continue;
            const existing = hits.find((hit) => hit.id === unit.id);
            if (existing) existing.damage = Math.max(existing.damage || 0, 35);
            else hits.push({ id: unit.id, damage: 35, stun: false, x, z });
          }
        }
      }
      if (targetUnit && firePath.includes(key(nx, nz))) {
        const existing = hits.find((hit) => hit.id === targetUnit.id);
        if (existing) existing.damage = Math.max(existing.damage || 0, 35);
      }
      text = firePath.length ? '风压推动目标，火势沿风向扩散。' : '风压推动目标两格。';
    } else if (element === '岩') {
      const old = field.get(target.x, target.z);
      if (old === 'rock') { if (!preview) field.set(target.x, target.z, ''); text = '岩石障碍被移开。'; }
      else if (field.walk(target.x, target.z)) { write(target.x, target.z, 'rock'); text = '岩石掩体在空地升起，阻挡远程射线。'; }
      else text = '这里无法建立掩体。';
    } else text = '没有发生元素反应。';
    return { hits, text };
  };
  return field;
}

// Compatibility layer used by the exploration scene. The tactical field is
// also exposed as the small array-like state object the original demo used.
export function createElementState(seed = {}) {
  const cells = {};
  for (const [type, values] of Object.entries(seed || {})) {
    if (!Array.isArray(values)) continue;
    for (const value of values) cells[value] = type === 'vegetation' ? 'vegetation' : type;
  }
  const field = createField(cells);
  for (const type of ['water', 'frozen', 'burning', 'cover', 'vegetation']) field[type] = [];
  for (const [cell, value] of field.cells.entries()) {
    const bucket = value === 'ice' ? 'frozen' : value === 'fire' ? 'burning' : value === 'rock' ? 'cover' : value;
    if (field[bucket]) field[bucket].push(cell);
  }
  return field;
}

export function resetElementState(seed = {}) {
  return createElementState(seed);
}

export function inheritElementState(previous, seed = {}) {
  const next = createElementState(seed);
  if (previous?.cells instanceof Map) {
    for (const [cell, value] of previous.cells.entries()) next.set(...cell.split(',').map(Number), value);
  }
  for (const type of ['water', 'frozen', 'burning', 'cover', 'vegetation']) {
    next[type] = [...new Set([...(next[type] || []), ...((previous && previous[type]) || [])])];
  }
  return next;
}

export function canTraverse(terrain, x, z) {
  if (terrain?.walk) return terrain.walk(Math.round(x), Math.round(z));
  const cell = key(x, z);
  return !['water', 'river', 'rock', 'cover', 'vine', 'gap'].some(type => (terrain?.[type] || []).includes(cell));
}
