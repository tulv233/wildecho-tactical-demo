import { createCreatureAvatar, updateCreatureAvatar } from './creatureWorld.js';

/* In-place spatial tactical battle. Coordinates are integer x,z cells in [-8..8]x[-6..6]. */
export function createTacticalBattle({ THREE, scene, world, player, party = [], enemies = [], positions = {}, initialAP = 4, onEnd = () => {}, onLog = () => {}, onState = () => {}, field = null, heightAt = () => 0, levelId = 'default' } = {}) {
  if (!THREE || !scene) throw new Error('createTacticalBattle requires THREE and scene');
  const battleGroup = new THREE.Group(); battleGroup.name = 'inPlaceBattle'; scene.add(battleGroup);
  const state = { active:true, turn:'player', round:1, ap:initialAP, maxAP:initialAP, selected:null, units:[], terrain:new Map(), logs:[], result:null, levelId };
  const bounds = { minX:-8, maxX:8, minZ:-6, maxZ:6 };
  const visuals = new Set();
  const colors = { 火:'#ff7b61', 水:'#63c9ff', 雷:'#ffe272', 冰:'#9be7ff', 岩:'#c5a477', 风:'#b5f4df', 敌:'#d67d6a' };
  const posKey = (x,z) => `${Math.round(x)},${Math.round(z)}`;
  const cell = pos => ({ x:Math.round(pos?.x ?? 0), z:Math.round(pos?.z ?? 0) });
  const inBounds = (x,z) => x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
  const terrainAt = (x,z) => field?.get?.(x,z) || state.terrain.get(posKey(x,z))?.state || '';
  const walkable = (x,z,ignoreUnit = null) => {
    if (!inBounds(x,z)) return false;
    if (field?.walk && !field.walk(x,z)) return false;
    const t = terrainAt(x,z); if (['river','block','rock','vine','gap'].includes(t)) return false;
    return !state.units.some(u => u !== ignoreUnit && u.hp > 0 && cell(u.mesh.position).x === x && cell(u.mesh.position).z === z);
  };
  const mat = color => new THREE.MeshStandardMaterial({ color, emissive:color, emissiveIntensity:.16, roughness:.76 });
  const actor = (data, team, at) => {
    const d = { ...data, id:String(data.id || `${team}-${state.units.length + 1}`), hp:Number(data.hp ?? 100), maxHp:Number(data.maxHp ?? data.hp ?? 100) };
    const mesh = createCreatureAvatar(THREE, d, { recruited:team === 'player', wild:team === 'enemy', scale:team === 'player' ? .82 : .9 });
    mesh.name = `battle-${d.id}`; mesh.userData.battleUnitId = d.id; mesh.rotation.y = Math.PI; mesh.position.set(at.x, Number(heightAt(at.x,at.z)) || 0, at.z); battleGroup.add(mesh);
    const unit = { ...d, team, ref:d, mesh, hp:d.hp, maxHp:d.maxHp, used:new Set(), stunned:0, cover:false, facing:team === 'enemy' ? {x:0,z:1} : {x:0,z:-1}, movePath:[], anim:0 };
    return unit;
  };
  const normalize = (items, team, used = new Set()) => (items || []).map((d,i) => { const base=String(d.id || `${team}-${i+1}`); let id=base,n=2; while(used.has(id)) id=`${base}-${n++}`; used.add(id); return {...d,id}; });
  const origin = cell(player?.position || {x:0,z:0});
  const playerPos = i => positions.party?.[i] || { x:origin.x + (i - 1) * 1.7, z:origin.z + 2 };
  const enemyPos = i => positions.enemies?.[i] || { x:origin.x + 4 + i * 2, z:origin.z - 2 - i };
  const usedIds = new Set();
  for (const [i,d] of normalize(party,'player',usedIds).entries()) state.units.push(actor(d,'player',cell(playerPos(i))));
  for (const [i,d] of normalize(enemies,'enemy',usedIds).entries()) state.units.push(actor(d,'enemy',cell(enemyPos(i))));
  state.selected = state.units.find(u => u.team === 'player') || state.units[0] || null;

  const log = text => { state.logs.push(text); if (state.logs.length > 30) state.logs.shift(); onLog(text); onState(state); };
  const clearVisuals = () => { for (const m of visuals) m.removeFromParent?.(); visuals.clear(); };
  const drawCell = (x,z,color,opacity=.35,size=.42) => { const ring = new THREE.Mesh(new THREE.RingGeometry(size,size+.06,4), new THREE.MeshBasicMaterial({ color, transparent:true, opacity, side:THREE.DoubleSide })); ring.rotation.x = -Math.PI/2; ring.position.set(x, (Number(heightAt(x,z)) || 0) + .05, z); battleGroup.add(ring); visuals.add(ring); };
  const reachable = (unit, max = 4) => {
    const start = cell(unit.mesh.position), out = new Map([[posKey(start.x,start.z), { x:start.x,z:start.z,d:0 }]]), queue = [start];
    while (queue.length) { const p = queue.shift(), d = out.get(posKey(p.x,p.z)).d; if (d >= max) continue;
      for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) { const x=p.x+dx,z=p.z+dz,k=posKey(x,z); if (out.has(k) || !walkable(x,z,unit)) continue; out.set(k,{x,z,d:d+1}); queue.push({x,z}); }
    } return out;
  };
  function preview(unit = state.selected) { clearVisuals(); if (!unit) return []; const cells = [...reachable(unit).values()]; cells.forEach(p => drawCell(p.x,p.z,p.d ? '#8ef0be' : '#fff2a3',.48,.38)); return cells; }
  function previewSkill(skill) { clearVisuals(); const u = state.selected; if (!u) return []; const s = normalizeSkill(skill,u); const out=[]; for (let x=bounds.minX;x<=bounds.maxX;x++) for (let z=bounds.minZ;z<=bounds.maxZ;z++) { const d=Math.abs(x-cell(u.mesh.position).x)+Math.abs(z-cell(u.mesh.position).z); const targetTeam = (s.id==='heal'||s.id==='shield') ? 'player' : 'enemy'; if (d <= s.range && ((targetTeam==='player' && targetUnitAt({x,z},'player')) || targetTeam==='enemy' || s.id==='cast' || s.id==='dash' || s.id==='quake') && (!field?.blocked || !field.blocked(cell(u.mesh.position),{x,z}))) { out.push({x,z}); drawCell(x,z,colors[s.element] || '#ff8f8f',.48,.32); } } return out; }
  const distance = (a,b) => Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
  const lineBlocked = (a,b) => field?.blocked?.({x:a.x,z:a.z},{x:b.x,z:b.z}) || false;
  const nearest = (team, from) => state.units.filter(u => u.team === team && u.hp > 0).sort((a,b) => distance(cell(a.mesh.position),from)-distance(cell(b.mesh.position),from))[0];
  function normalizeSkill(raw,u) { const s = Array.isArray(raw) ? { name:raw[0], cost:raw[2], damage:u.ref.atk } : { ...(raw || {}) }; s.id = s.id || (s.element ? 'cast' : 'basic'); s.cost = Number(s.cost ?? 1); s.range = Number(s.range ?? (s.id === 'basic' ? 1 : 4)); s.damage = Number(s.damage ?? u.ref.atk ?? 20); return s; }
  function targetFor(skill,pos,u) { let p = pos && {x:Math.round(pos.x),z:Math.round(pos.z)}; if(!p && (skill.id==='heal'||skill.id==='shield')) p=cell(u.mesh.position); if (!p && skill.targetId) { const t=state.units.find(x=>x.id===skill.targetId); if(t)p=cell(t.mesh.position); } if (!p) { const t=nearest('enemy',cell(u.mesh.position)); if(t)p=cell(t.mesh.position); } return p; }
  function targetUnitAt(p, team = null) { return state.units.find(u => u.hp > 0 && cell(u.mesh.position).x === p.x && cell(u.mesh.position).z === p.z && (!team || u.team === team)); }
  function flank(attacker,target) { const a=cell(attacker.mesh.position), t=cell(target.mesh.position); return Math.abs(a.x-t.x) >= Math.abs(a.z-t.z) || a.z < t.z; }
  function damagePreview(u,target,skill,base = skill.damage) { let damage=Math.max(0,base); const elem=skill.element; if (elem && target.ref.weak === elem) damage*=2; if (target.ref.armor && !flank(u,target)) damage*=.2; const ah=Number(heightAt(cell(u.mesh.position).x,cell(u.mesh.position).z))||0, th=Number(heightAt(cell(target.mesh.position).x,cell(target.mesh.position).z))||0; if(ah>th)damage*=1.25; else if(ah<th)damage*=.85; return Math.max(0,Math.round(damage)); }
  function check(rawSkill,pos) {
    const u=state.selected; if(!u||!state.active)return {ok:false,text:'没有可行动的伙伴',damage:0}; if(!rawSkill) { const p=pos&&cell(pos), cells=reachable(u); return p&&cells.has(posKey(p.x,p.z))?{ok:true,text:'可移动 1 AP',damage:0}:{ok:false,text:'超出移动范围或地形不可通行',damage:0}; }
    const s=normalizeSkill(rawSkill,u); if(s.id!=='basic'&&u.used.has(s.id))return {ok:false,text:'本回合该技能已使用',damage:0}; if(state.ap<s.cost)return {ok:false,text:'行动点不足',damage:0}; const p=targetFor(s,pos,u); if(!p||!inBounds(p.x,p.z))return {ok:false,text:'目标不在战斗范围内',damage:0}; const d=distance(cell(u.mesh.position),p); if(d>s.range)return {ok:false,text:'目标超出技能范围',damage:0}; if(lineBlocked(cell(u.mesh.position),p)&&s.id!=='heal'&&s.id!=='shield')return {ok:false,text:'被岩石掩体遮挡',damage:0}; if(s.id==='basic'&&!targetUnitAt(p,'enemy'))return {ok:false,text:'普攻需要敌人目标',damage:0}; if(s.id==='blast'&&!targetUnitAt(p,'enemy'))return {ok:false,text:'闪击需要敌人目标',damage:0}; if(s.id==='cast'&&s.element==='岩'&&terrainAt(p.x,p.z)!=='rock'&&targetUnitAt(p))return {ok:false,text:'岩系需要空地或岩石格',damage:0}; const target=targetUnitAt(p,'enemy'); const base=target?damagePreview(u,target,s):s.damage; const reaction=field?.react&&s.element ? (field.react(s.element,cell(u.mesh.position),p,state.units.filter(x=>x.team==='enemy'&&x.hp>0).map(x=>({id:x.id,x:cell(x.mesh.position).x,z:cell(x.mesh.position).z})),true)||{}) : {}; const extra=(reaction.hits||[]).reduce((sum,h)=>sum+Number(h.damage||0),0); const dmg=Math.round(base+extra); return {ok:true,text:target?`预计造成 ${dmg} 伤害`:'可施放',damage:dmg,target};
  }
  function setWorldPosition(u,x,z) { u.mesh.position.set(x, Number(heightAt(x,z)) || 0, z); u.facing = {x:0,z:u.team==='enemy'?1:1}; }
  function moveTo(pos) { const u=state.selected,p=pos&&cell(pos); if(!u||!p||distance(cell(u.mesh.position),p)===0)return false; const result=check(null,p); if(!result.ok||state.ap<1)return false; const path=reachable(u).get(posKey(p.x,p.z)); if(!path)return false; setWorldPosition(u,p.x,p.z); u.facing={x:0,z:1}; state.ap--; u.movePath=[p]; u.mesh.userData.state='move'; setTimeout(()=>{if(u.mesh?.userData)u.mesh.userData.state='idle';},220); log(`${u.name} 移动到 ${p.x},${p.z}`); preview(u); return true; }
  function animateAttack(u) { if (!u?.mesh) return; u.mesh.userData.state='attack'; setTimeout(()=>{ if(u.mesh?.userData)u.mesh.userData.state='idle'; },180); }
  function applyHit(target,damage,source) { target.hp=Math.max(0,target.hp-damage); target.mesh.userData.state='hit'; if(target.hp<=0){target.mesh.visible=false; log(`${target.name} 倒下了`);} else log(`${source} 对 ${target.name} 造成 ${damage} 伤害`); }
  function useSkill(rawSkill,pos) {
    const u=state.selected,s=normalizeSkill(rawSkill,u), result=check(s,pos); if(!result.ok)return false; animateAttack(u); const p=targetFor(s,pos,u); state.ap-=s.cost; if(s.id!=='basic')u.used.add(s.id);
    if(s.id==='dash'){ setWorldPosition(u,p.x,p.z); u.mesh.userData.state='move'; setTimeout(()=>{if(u.mesh?.userData)u.mesh.userData.state='idle';},220); log(`${u.name} 快速移动`); onState(state); return true; }
    if(s.id==='heal'||s.id==='shield'){ const friend=targetUnitAt(p,'player') || u; friend.hp=Math.min(friend.maxHp,friend.hp+(s.id==='heal'?40:35)); if(s.id==='shield')friend.cover=true; log(`${u.name} ${s.id==='heal'?'恢复生命':'获得护盾'}：${friend.name}`); onState(state); return true; }
    if(s.id==='quake'){ for(const t of state.units.filter(x=>x.team==='enemy'&&x.hp>0&&distance(cell(x.mesh.position),p)<=2))applyHit(t,damagePreview(u,t,s),s.name||'震地'); }
    else { const target=targetUnitAt(p,'enemy'); if(target){applyHit(target,damagePreview(u,target,s),s.name||s.element||'攻击');} }
    const elem=s.element; if(elem==='冰'){ const iceTarget=targetUnitAt(p,'enemy'); if(iceTarget)iceTarget.stunned=1; } if(elem&&field?.react){ const hits=field.react(elem,cell(u.mesh.position),p,state.units.filter(x=>x.team==='enemy'&&x.hp>0).map(x=>({id:x.id,x:cell(x.mesh.position).x,z:cell(x.mesh.position).z})),false)?.hits || []; for(const h of hits){const t=state.units.find(x=>x.id===h.id&&x.hp>0); if(!t)continue; if(h.x!==undefined&&h.z!==undefined){ const q=cell(h); if(walkable(q.x,q.z,t))setWorldPosition(t,q.x,q.z); } if(h.damage)applyHit(t,h.damage,`${s.element}反应`); if(h.stun)t.stunned=1; } }
    if(s.id==='blast'&&elem==='雷'){ const t=targetUnitAt(p,'enemy'); if(t)applyHit(t,damagePreview(u,t,{...s,damage:s.damage}),s.name||'闪击'); }
    onState(state); checkVictory(); return true;
  }
  function checkVictory(){ if(!state.units.some(u=>u.team==='enemy'&&u.hp>0)) finish(true); else if(!state.units.some(u=>u.team==='player'&&u.hp>0)) finish(false); }
  function enemyAction(enemy) { if(enemy.stunned){enemy.stunned--;return;} const target=nearest('player',cell(enemy.mesh.position)); if(!target)return; const ep=cell(enemy.mesh.position), tp=cell(target.mesh.position), d=distance(ep,tp); const range=Number(enemy.ref.range||1); if(d<=range&&!lineBlocked(ep,tp)){ const s={id:'enemy',damage:Number(enemy.ref.atk||18),range}; applyHit(target,damagePreview(enemy,target,s),enemy.name||'敌人'); return; } const candidates=[...reachable(enemy,2).values()].sort((a,b)=>distance(a,tp)-distance(b,tp)); if(candidates.length){ const q=candidates[0]; setWorldPosition(enemy,q.x,q.z); enemy.mesh.userData.state='move'; setTimeout(()=>{if(enemy.mesh?.userData)enemy.mesh.userData.state='idle';},220); } }
  function endTurn(){ if(!state.active||state.turn!=='player')return false; state.turn='enemy'; for(const e of state.units.filter(x=>x.team==='enemy'&&x.hp>0))enemyAction(e); if(field?.tick)field.tick(); for(const u of state.units.filter(x=>x.hp>0)){ const t=terrainAt(cell(u.mesh.position).x,cell(u.mesh.position).z); if(t==='fire'){applyHit(u,3,'燃烧');} } for(const u of state.units)u.used.clear(); checkVictory(); if(!state.active)return true; state.turn='player';state.round++;state.ap=state.maxAP;onState(state);preview(state.selected);return true; }
  function clearRock(pos){ const p=cell(pos); if(field?.set) field.set(p.x,p.z,''); state.terrain.delete(posKey(p.x,p.z)); onState(state); return true; }
  function update(dt=.016){ for(const u of state.units){ if(u.mesh.userData?.isCreatureActor)updateCreatureAvatar(u.mesh,performance.now()/1000,dt); if(u.mesh.userData.state==='hit')u.anim+=dt; if(u.mesh.userData.state==='attack'){u.anim=(u.anim||0)+dt;u.mesh.rotation.z=Math.sin(u.anim*28)*.08;} else if(u.mesh.userData.state!=='hit')u.mesh.rotation.z*=.86; } }
  function finish(won){ if(!state.active)return false; state.active=false;state.result={won,round:state.round,levelId};clearVisuals();for(const u of state.units)u.mesh.removeFromParent();battleGroup.removeFromParent();onEnd(won,state);return true; }
  function select(id){
    const unit = state.units.find(u => u.id === id && u.team === 'player' && u.hp > 0);
    if (!unit || state.turn !== 'player') return false;
    state.selected = unit;
    preview(unit);
    onState(state);
    return true;
  }
  function resetLevel(config = {}) {
    clearVisuals(); state.terrain.clear(); for(const u of state.units)u.mesh.removeFromParent(); state.units.length=0; if(!battleGroup.parent)scene.add(battleGroup);
    const posSet=config.positions||positions, pSet=config.party||party, eSet=config.enemies||enemies, used=new Set();
    const pp=normalize(pSet,'player',used), ee=normalize(eSet,'enemy',used);
    const pAt=i=>posSet.party?.[i]||{x:origin.x+(i-1)*1.7,z:origin.z+2}, eAt=i=>posSet.enemies?.[i]||{x:origin.x+4+i*2,z:origin.z-2-i};
    for(const [i,d] of pp.entries())state.units.push(actor(d,'player',cell(pAt(i)))); for(const [i,d] of ee.entries())state.units.push(actor(d,'enemy',cell(eAt(i))));
    state.active=true;state.turn='player';state.round=1;state.maxAP=Number(config.initialAP??initialAP)||4;state.ap=state.maxAP;state.result=null;state.selected=state.units.find(u=>u.team==='player')||state.units[0]||null;preview(state.selected);onState(state);return state;
  }
  preview(state.selected); onState(state);
  return { state, select, preview, previewSkill, check, moveTo, useSkill, endTurn, update, finish, resetLevel, loadLevel:resetLevel, setPresetParty:preset=>resetLevel({party:preset}), clearRock, setTerrain:(pos,value)=>{ const p=cell(pos); state.terrain.set(posKey(p.x,p.z),{state:value}); if(field?.set)field.set(p.x,p.z,value); onState(state); } };
}
