// V0.3 field state for the in-place tactical battle. Coordinates are integer x,z cells.
const BLOCKED = new Set(['river', 'block', 'rock', 'vine', 'gap']);
const COVER = new Set(['rock', 'block', 'vine']);
const key = (x, z) => `${Math.round(x)},${Math.round(z)}`;
const coords = cell => cell.split(',').map(Number);
const point = pos => ({ x: Math.round(pos.x), z: Math.round(pos.z) });
const onWater = value => value === 'water' || value === 'river';
const flammable = value => ['', 'grass', 'vegetation', 'vine', 'fire'].includes(value);
const anywhere = () => true;
const radiusCells = (center, radius, inBounds) => {
  const cells = [];
  for (let x = center.x - radius; x <= center.x + radius; x++) {
    for (let z = center.z - radius; z <= center.z + radius; z++) {
      if (inBounds(x, z) && Math.hypot(x - center.x, z - center.z) <= radius + 0.25) cells.push(key(x, z));
    }
  }
  return cells;
};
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

// Trace identical cells when firing in either direction, in near-to-far order.
function ray(a, b) {
  const start = point(a), end = point(b);
  if (start.x > end.x || (start.x === end.x && start.z > end.z)) {
    return bresenham(end, start).slice(0, -1).reverse();
  }
  return bresenham(start, end).slice(0, -1);
}

export function createField(seed = {}) {
  const field = {
    cells: new Map(),
    fireTurns: new Map(),
    fireUnderlay: new Map(),
    // Vapour sits above the floor. Floods below it still conduct, ice is
    // still solid and moving a cloud never rewrites either surface.
    mistTurns: new Map(),
    mist(x,z) { return this.mistTurns.get(key(x,z)) || 0; },
    obscured(a,b) {
      if (!this.mistTurns.size) return false;
      const start=point(a), end=point(b);
      if (Math.abs(start.x-end.x)+Math.abs(start.z-end.z)<=1) return false;
      return !!(this.mist(start.x,start.z) || this.mist(end.x,end.z) ||
        ray(start,end).some(cell => this.mistTurns.has(cell)));
    },
    covers: new Map(),
    version: 0,
    get(x, z) { return this.cells.get(key(x, z)) || ''; },
    remaining(x, z) { return this.fireTurns.get(key(x, z)) || 0; },
    durability(x, z) { return this.covers.get(key(x, z))?.charges || 0; },
    set(x, z, value = '') {
      const cell = key(x, z), previous = this.get(x, z);
      if (previous === value) return previous;
      if (value) this.cells.set(cell, value);
      else this.cells.delete(cell);
      this.covers.delete(cell);
      if (value === 'fire') {
        this.fireUnderlay.set(cell, previous === 'vine' ? '' : previous);
        this.fireTurns.set(cell, 3);
      } else {
        this.fireTurns.delete(cell);
        this.fireUnderlay.delete(cell);
      }
      this.version++;
      return value;
    },
    walk(x, z) { return !BLOCKED.has(this.get(x, z)); },
    blocker(a, b) { return ray(a, b).find(cell => COVER.has(this.cells.get(cell))); },
    // Vegetation is a readable soft-cover layer. It does not stop a shot,
    // but it rewards using the forest edge and disappears from the equation
    // when the tile is burning or becomes water/ice.
    softCover(a, b) {
      const target = point(b), tile = this.get(target.x, target.z);
      if (tile === 'vegetation') return { kind: 'vegetation', reduction: .2 };
      // A unit hugging the side of a rock can still be protected from a
      // diagonal line. Hard cover is handled by blocker(), this is only the
      // exposed edge bonus for close positioning.
      for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        if (this.get(target.x+dx,target.z+dz) === 'rock') return { kind: 'rock-edge', reduction: .1 };
      }
      return null;
    },
    blocked(a, b) { return this.obscured(a,b) || !!this.blocker(a, b); },
    hitCover(a, b) {
      if (this.obscured(a,b)) return false;
      // Permanent scenery can shield a player-built barricade behind it.
      const cell = this.blocker(a, b);
      return cell ? this.wearCover(...coords(cell)) : false;
    },
    // Physical impacts use the same charges, even when mist blocks sight.
    wearCover(x,z) {
      const cover=this.covers.get(key(x,z));
      if (!cover) return false;
      if (--cover.charges === 0) this.set(x,z,cover.base);
      else this.version++;
      return true;
    },
    reset(nextSeed = {}) {
      this.cells.clear();
      this.fireTurns.clear();
      this.fireUnderlay.clear();
      this.mistTurns.clear();
      this.waterCourt=false;
      this.stray=null;
      this.covers.clear();
      return this.inherit(nextSeed);
    },
    inherit(previous) {
      if (previous?.waterCourt) this.waterCourt=true;
      if (previous?.stray) this.stray=previous.stray;
      for (const [cell,turns] of previous?.mistTurns || []) this.mistTurns.set(cell,turns);
      const source = previous?.cells instanceof Map ? previous.cells : Object.entries(previous || {});
      for (const [cell, value] of source) {
        if (!value) continue;
        this.set(...coords(cell), value);
        if (value === 'fire') {
          this.fireTurns.set(cell, previous.fireTurns?.get(cell) ?? 3);
          this.fireUnderlay.set(cell, previous.fireUnderlay?.get(cell) ?? '');
        }
        const cover = previous.covers?.get(cell);
        if (cover) this.covers.set(cell, { ...cover });
        else this.covers.delete(cell);
      }
      this.version++;
      return this;
    },
    tick(options = {}) {
      for (const [cell,turns] of this.mistTurns) {
        if (turns<=1) this.mistTurns.delete(cell);
        else this.mistTurns.set(cell,turns-1);
        this.version++;
      }
      // Fire is a world state, so it should be able to consume the brush that
      // surrounds it between turns.  The spread is intentionally opt-in for
      // callers that only want a timer tick (save previews and unit tests),
      // while the live battle loop enables it below.  We snapshot sources
      // first so one flame cannot leap across an entire forest in one tick.
      const spread = options.spread === true;
      const nextFire = [];
      if (spread) {
        for (const [cell, turns] of this.fireTurns) {
          if (turns <= 1) continue;
          const [x, z] = coords(cell);
          for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
            const next = key(nx, nz), value = this.get(nx, nz);
            if (['grass', 'vegetation', 'vine'].includes(value) && !this.fireTurns.has(next)) {
              nextFire.push([nx, nz]);
            }
          }
        }
      }
      for (const [cell, turns] of this.fireTurns) {
        if (turns <= 1) this.set(...coords(cell), this.fireUnderlay.get(cell) || '');
        else {
          this.fireTurns.set(cell, turns - 1);
          this.version++;
        }
      }
      for (const [x, z] of nextFire) {
        // A newly ignited tile starts with a shorter fuse.  This creates a
        // readable advancing front and leaves enough time to counter it with
        // water or by moving around the burning patch.
        if (this.get(x, z) !== 'fire') this.set(x, z, 'fire');
        this.fireTurns.set(key(x, z), Math.max(this.fireTurns.get(key(x, z)) || 0, 2));
      }
      return this;
    },
  };
  field.reset(seed);

  field.react = function react(element, a, b, units = [], preview = false, options = {}) {
    const { inBounds = anywhere, occupied = [], evolved = false } = options;
    const caster = point(a), target = point(b), origin = key(target.x, target.z);
    if (!inBounds(target.x, target.z)) return { hits: [], cells: [], conduction: [], text: '目标超出范围。' };
    const enemies = units.map(unit => ({ id: unit.id, ...point(unit) }));
    const taken = new Set([...occupied, ...enemies, caster].map(u => key(u.x, u.z)));
    const area = radius => radiusCells(target, radius, inBounds);
    const move = options.skillKey || options.skillId;
    const terrain = cell => field.cells.get(cell) || '';
    const footprint = [], conduction = [];
    const write = (cell, value, turns = 3) => {
      const [x,z] = coords(cell);
      footprint.push({x,z,value});
      if (preview) return;
      field.set(x,z,value);
      if (value === 'fire' && turns > field.fireTurns.get(cell)) {
        field.fireTurns.set(cell, turns);
        field.version++;
      }
    };
    const affected = (cells, damage) => enemies.filter(u => cells.has(key(u.x, u.z)))
      .map(u => ({ ...u, damage, stun: true }));
    let hits = [], text = '', impact, slide = 0;
    const mist = new Map();
    // A direct fire strike on a pool boils its surface. Dousing existing
    // flames also raises a smaller bank of steam at every extinguished cell.
    function steam(cell,radius) {
      const [x,z]=coords(cell);
      for (const id of radiusCells({x,z},radius,inBounds)) {
        const [u,v]=coords(id);
        if (!COVER.has(terrain(id)) && !field.blocker({x,z},{x:u,z:v})) mist.set(id,3);
      }
    }
    if (element === '水') {
      const wet = area(2 + Number(evolved) + Number(move === 'springecho')).filter(cell => ['', 'grass', 'vegetation', 'fire'].includes(terrain(cell)));
      if (field.waterCourt) for (const cell of wet) if (terrain(cell)==='fire') steam(cell,1);
      for (const cell of wet) write(cell, 'water');
      text = wet.length ? `制造 ${wet.length} 格积水，浇灭范围内的火焰。` : '附近没有可以蓄水的地面。';
    } else if (element === '雷') {
      const connected = new Set();
      if (onWater(terrain(origin))) connected.add(origin);
      // A Set iterator visits additions in insertion order, without duplicate cells.
      for (const cell of connected) {
        const [x, z] = coords(cell);
        // Record only the actual water circuit, before adding any dry bank
        // hit by an upgraded storm net. The order starts at the target.
        conduction.push({x,z});
        for (const [nx, nz] of [[x+1,z], [x-1,z], [x,z+1], [x,z-1]]) {
          const next = key(nx, nz);
          if (inBounds(nx, nz) && onWater(terrain(next))) connected.add(next);
        }
      }
      // The net reaches one tile past the bank. The fringe can't conduct
      // across dry land into another pond, so extend only the original set.
      if (move === 'stormnet') {
        for (const cell of [...connected]) {
          const [x,z] = coords(cell);
          for (const [nx,nz] of [[x+1,z], [x-1,z], [x,z+1], [x,z-1]]) {
            if (inBounds(nx,nz) && field.walk(nx,nz)) connected.add(key(nx,nz));
          }
        }
      }
      const damage = 30 + (options.chainDamage || 0) + (evolved ? 12 : 0);
      hits = affected(connected, damage);
      text = connected.size ? `水面传导，${hits.length} 个敌人各受 ${damage} 点额外伤害并麻痹。` : '目标脚下无水，无法传导。';
    } else if (element === '冰') {
      const cells = area(move === 'frostfield' ? 2 : 3), frozen = cells.filter(cell => onWater(terrain(cell)));
      if (!options.bridgeOnly) hits = affected(new Set(cells), 18);
      if (move === 'iceburst') {
        for (const hit of hits) if (field.get(hit.x,hit.z) === 'ice') hit.damage += 18;
      }
      for (const cell of frozen) write(cell, 'ice');
      text = frozen.length ? `冻结 ${frozen.length} 格水面，形成通路。` : '附近没有水面。';
      if (hits.length) text += `冻住 ${hits.length} 个敌人。`;
    } else if (element === '火' && field.waterCourt && onWater(terrain(origin))) {
      steam(origin,2+Number(evolved));
      text='水面升起浓雾，遮挡视线。';
    } else if (element === '火') {
      const turns = 3 + (options.fireTurns || 0);
      const footprint = new Set(area((move === 'emberburst' ? 2 : 1) + Number(evolved)));
      if (move === 'emberstream') {
        for (const cell of ray(caster,target)) if (inBounds(...coords(cell))) footprint.add(cell);
      }
      const burning = [...footprint].filter(cell => flammable(terrain(cell)));
      for (const cell of burning) write(cell, 'fire', turns);
      text = burning.length ? `点燃 ${burning.length} 格地面，持续 ${turns} 回合。` : '附近没有可点燃的地面。';
    } else if (element === '风') {
      const dx = target.x - caster.x, dz = target.z - caster.z;
      if (!dx && !dz) return { hits: [], cells: [], conduction, text: '请指定风向。' };
      const pull = move === 'gustpull';
      const direction = pull ? -1 : 1;
      const sx = Math.abs(dx) >= Math.abs(dz) ? direction*Math.sign(dx) : 0;
      const sz = sx ? 0 : direction*Math.sign(dz);
      const power = 2 + (options.push || 0) + (evolved ? 1 : 0);
      const victim = enemies.find(u => key(u.x, u.z) === origin);
      if (field.waterCourt && terrain(origin)==='rock') {
        // Even a conjured wall can become a stepping stone. Keep its charges
        // on dry land and reveal the original floor when it leaves a tile.
        if (field.blocker(caster,target)) return {hits,conduction,cells:[],text:'风路被挡住了。'};
        const wall = field.covers.get(origin);
        const to = {...target};
        let bridge=false;
        for (let n=0;n<power;n++) {
          const x=to.x+sx, z=to.z+sz, next=key(x,z);
          if (!inBounds(x,z) || taken.has(next) || COVER.has(terrain(next))) break;
          to.x=x; to.z=z;
          if (['gap','river'].includes(terrain(next))) { bridge=true; break; }
        }
        const end=key(to.x,to.z);
        if (end===origin) return {hits,conduction,cells:[],text:'岩石被挡住了。'};
        const base=terrain(end)==='fire'?field.fireUnderlay.get(end):terrain(end);
        write(origin,wall?.base ?? '');
        write(end,bridge?'ford':'rock');
        if (!preview && !bridge) field.covers.set(end,{base,charges:wall?.charges ?? 2});
        return {hits,cells:footprint,conduction,roll:{from:target,to,bridge},
          text:bridge?'落石垫出一块踏脚石。':'滚石移位，改变掩护。'};
      }
      if (field.mistTurns.has(origin)) {
        // Translate from a snapshot. A wall arrests part of the cloud, and
        // moving it never refreshes the duration remaining in that cloud.
        const source=area(2).filter(cell=>field.mistTurns.has(cell));
        for (const cell of source) {
          let [x,z]=coords(cell);
          for (let n=0;n<power;n++) {
            if (!inBounds(x+sx,z+sz) || COVER.has(terrain(key(x+sx,z+sz)))) break;
            x+=sx; z+=sz;
          }
          const dest=key(x,z);
          mist.set(dest,Math.max(mist.get(dest)||0,field.mistTurns.get(cell)));
        }
        if (!preview) for (const cell of source) field.mistTurns.delete(cell);
        text='蒸雾随风转移。';
      }
      const path = [origin];
      let { x, z } = target;
      let fall = false, dropDamage = 0;
      let struck;
      if (victim) {
        // Entering ice carries the body up to two more cells, but only
        // while the last footfall is frozen. Stop at the first obstruction.
        for (let step = 0; step < power + 2; step++) {
          if (step >= power && field.get(x,z) !== 'ice') break;
          const nx = x + sx, nz = z + sz;
          // Only a visible gap is fatal. The edge of the camera's encounter
          // rectangle must never act as an invisible cliff.
          if (!inBounds(nx, nz)) break;
          if (options.allowFall && field.get(nx, nz) === 'gap') {
            fall = true;
            x = nx;
            z = nz;
            path.push(key(x, z));
            break;
          }
          const next = key(nx,nz);
          if (!field.walk(nx,nz) || taken.has(next)) {
            struck = enemies.find(u=>u.x===nx && u.z===nz);
            if (struck || ['rock','block'].includes(terrain(next))) {
              const wall = field.covers.get(next);
              impact = {x:nx,z:nz,kind:struck?'enemy':'wall',breaks:wall?.charges===1};
              // Apply wear only on commit. Rock must still block fire
              // spread this cast, even if this is its final charge.
            }
            break;
          }
          if (options.heightAt) {
            const drop = options.heightAt(x,z) - options.heightAt(nx,nz);
            if (drop >= .3) dropDamage += Math.round(drop * 40);
          }
          x = nx;
          z = nz;
          path.push(key(x, z));
        }
      }

      slide = Math.max(0,path.length-1-power);
      // Compute the entire flame trail before writing it. A pushed enemy can
      // cross several burning tiles, but receives a single burst per gust.
      const flames = new Set();
      let carryingFire = false;
      for (const cell of pull ? [] : [key(caster.x, caster.z), ...ray(caster, target)]) {
        const value = terrain(cell);
        if (!flammable(value)) carryingFire = false;
        else if (value === 'fire') carryingFire = true;
      }
      for (let step = 0; step <= Math.max(4, power); step++) {
        const px = target.x + sx * step, pz = target.z + sz * step;
        if (!inBounds(px, pz)) break;
        const cell = key(px, pz), value = terrain(cell);
        if (!field.walk(px, pz)) break;
        if (!flammable(value)) carryingFire = false;
        else if (value === 'fire') carryingFire = true;
        if (carryingFire) flames.add(cell);
      }
      if (victim) {
        const hit = { id: victim.id, x, z,
          damage: fall ? 0 : dropDamage + (path.some(cell => flames.has(cell)) ? 35 : 0),
          stun: false };
        if (fall) hit.fall = true;
        else if (dropDamage) hit.dropDamage = dropDamage;
        if (impact) {
          hit.impactDamage = struck ? 12 : 18;
          hit.damage += hit.impactDamage;
        }
        hits.push(hit);
      }
      for (const enemy of enemies) {
        if (enemy === victim) continue;
        const burning = flames.has(key(enemy.x, enemy.z));
        if (!burning && enemy !== struck) continue;
        const hit = {...enemy,damage:burning ? 35 : 0,stun:false};
        if (enemy === struck) {
          hit.impactDamage = 12;
          hit.damage += hit.impactDamage;
        }
        hits.push(hit);
      }
      for (const cell of flames) write(cell, 'fire');
      if (victim) text = path.length > 1 ? `${pull?'拉近':'击退'} ${path.length - 1} 格。` : impact?'':'目标无法继续移动。';
      if (slide) text += `冰面滑行 ${slide} 格。`;
      if (impact) {
        text += struck ? '相撞，双方各 +12。' : '撞墙 +18。';
        const cell=key(impact.x,impact.z), wall=field.covers.get(cell);
        if (impact.breaks) {
          write(cell,wall.base);
          text += '掩体碎裂。';
        } else if (wall && !preview) {
          wall.charges--;
          field.version++;
        }
      }
      if (dropDamage && !fall) text += `跌落 +${dropDamage}。`;
      if (flames.size) text += `火势顺风蔓延，波及 ${hits.filter(h => h.damage > (h.dropDamage || 0)+(h.impactDamage || 0)).length} 个敌人。`;
      if (!text) text = '风向上没有敌人或火源。';
    } else if (element === '岩' && options.skillId === 'quake') {
      if (move === 'faultring') {
        for (const unit of enemies) {
          let dx = unit.x-target.x, dz = unit.z-target.z;
          if (Math.abs(dx)+Math.abs(dz)>2) continue;
          if (!dx && !dz) { dx=unit.x-caster.x; dz=unit.z-caster.z; }
          const sx = Math.abs(dx)>=Math.abs(dz) ? Math.sign(dx) : 0;
          const x = unit.x+sx, z = unit.z+(sx ? 0 : Math.sign(dz));
          if (!inBounds(x,z) || !field.walk(x,z) || taken.has(key(x,z))) continue;
          taken.add(key(x,z));
          hits.push({ id:unit.id, x,z, damage:field.get(x,z)==='fire' ? (options.fireDamage ?? 8) : 0, stun:false });
        }
        text = hits.length ? `震开 ${hits.length} 个敌人。` : '敌人背后有阻挡。';
      }
    } else if (element === '岩') {
      const old = terrain(origin);
      if (old === 'rock') {
        write(origin, field.covers.get(origin)?.base || '');
        text = '岩石障碍被移开。';
      } else if (!taken.has(origin) && field.walk(target.x, target.z)) {
        const charges = 1 + (options.coverCharges || 0);
        const base = old === 'fire' ? field.fireUnderlay.get(origin) : old;
        write(origin, 'rock');
        if (!preview) field.covers.set(origin, { charges, base });
        text = (old === 'fire' ? '扑灭火焰。' : '') + `岩石掩体可挡下 ${charges} 次远程攻击。`;
      } else text = '这里无法建立掩体。';
    } else text = '没有发生元素反应。';
    const result={hits,text,cells:footprint,conduction};
    if (impact) result.impact=impact;
    if (slide) result.slide=slide;
    if (mist.size) {
      result.mist=[];
      for (const [cell,turns] of mist) {
        const [x,z]=coords(cell);
        result.mist.push({x,z});
        if (!preview) field.mistTurns.set(cell,Math.max(turns,field.mist(x,z)));
      }
      if (!preview) field.version++;
      if (element==='水') result.text+='升起蒸雾。';
    }
    return result;
  };
  return field;
}

// The exploration scene can use its original lists or the same coordinate
// dictionary as createField. Derive lists from the field so timers, reactions
// and destroyed barricades never leave stale tiles behind.
const lists = { water: 'water', frozen: 'ice', burning: 'fire', cover: 'rock', vegetation: 'vegetation' };
export function createElementState(seed = {}) {
  const cells = {};
  for (const [type, values] of Object.entries(seed || {})) {
    if (Array.isArray(values)) {
      for (const cell of values) cells[cell] = lists[type] || type;
    } else if (type.includes(',')) cells[type] = values;
  }
  const field = createField(cells);
  for (const [name, type] of Object.entries(lists)) {
    Object.defineProperty(field, name, {
      enumerable: true,
      get() { return [...field.cells].filter(([, value]) => value === type).map(([cell]) => cell); },
      set(cells) {
        const next = new Set(cells);
        for (const cell of field[name]) if (!next.has(cell)) field.set(...coords(cell), '');
        for (const cell of next) field.set(...coords(cell), type);
      },
    });
  }
  return field;
}

export function resetElementState(seed = {}) {
  return createElementState(seed);
}

export function inheritElementState(previous, seed = {}) {
  return createElementState(seed).inherit(previous?.cells instanceof Map ? previous : createElementState(previous));
}

export function canTraverse(terrain, x, z) {
  if (terrain?.walk) return terrain.walk(Math.round(x), Math.round(z));
  const cell = key(x, z);
  return !['block', 'river', 'rock', 'cover', 'vine', 'gap'].some(type => (terrain?.[type] || []).includes(cell));
}

