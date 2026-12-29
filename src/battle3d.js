import {createField} from './elements.js';
import {tracks,matchesTrack} from './wildTracks.js';
import {bend,strike} from './thunderBend.js';
import {connectDial,captive} from './courtRules.js';
import { createCreatureAvatar, updateCreatureAvatar } from './creatureWorld.js';
import { movePP, bondBonuses } from './encounters.js';
const colors = { 火:'#ff7b61', 水:'#63c9ff', 雷:'#ffe272', 冰:'#9be7ff', 岩:'#c5a477', 风:'#b5f4df' };
const directions = [[1,0],[-1,0],[0,1],[0,-1]];
const cell = p => ({ x:Math.round(p.x), z:Math.round(p.z) });
const key = p => p.x + ',' + p.z;
const at = u => cell(u.mesh.position);
const distance = (a,b) => Math.abs(a.x-b.x) + Math.abs(a.z-b.z);
const wet = t => t === 'water' || t === 'river';
// Support skills share the same target flow so every creature can have a
// familiar four-slot loadout without special-casing the UI.
const support = s => ['heal','shield','tideguard','stoneguard','moonheal'].includes(s.id) || s.role === 'support' || s.effect === 'heal' || s.effect === 'shield';
const no = text => ({ok:false, text, damage:0, hits:[]});
const fireDamage = 8;
// Positions are world coordinates. The combat rectangle follows the encounter,
// while the shared field, scenery and exploration player stay in place.
export function createTacticalBattle({
  THREE, scene, player, party = [], enemies = [], positions = {}, initialAP = 4,
  onEnd = () => {}, onLog = () => {}, onState = () => {}, field = null,
  heightAt = () => 0, levelId = 'default', seals = []
} = {}) {
  if (!THREE || !scene) throw new Error('createTacticalBattle requires THREE and scene');
  const battleGroup = new THREE.Group();
  battleGroup.name = 'inPlaceBattle';
  const state = {
    active:true, turn:'player', round:1, ap:initialAP, maxAP:initialAP, selected:null,
    units:[], terrain:new Map(), logs:[], result:null, levelId, bounds:{},
    preview:{mode:'move',cells:[],skill:null,check:null}, feedback:null, feedbackHistory:[], threats:[]
  };
  const bounds = state.bounds;
  const inBounds = (x,z) => x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
  const terrainAt = (x,z) => field?.get?.(x,z) ?? state.terrain.get(key({x,z}))?.state ?? '';
  const height = p => Number(heightAt(p.x,p.z)) || 0;
  // Facing is part of the tactical state. A defender's front is the cone in
  // front of its last movement or attack direction, so flanking an armored
  // target is a real positional choice instead of a hard-coded world side.
  const face = (u,p) => {
    if (!u || !p) return;
    const dx=p.x-at(u).x, dz=p.z-at(u).z, length=Math.hypot(dx,dz);
    if (length>.01) {
      u.facing={x:dx/length,z:dz/length};
      // Rotate the creature avatar itself so it visibly faces its movement
      // or action target. Keep the wedge's world-facing marker in sync.
      const yaw=Math.atan2(u.facing.x,u.facing.z);
      if (u.avatar) u.avatar.rotation.y=yaw;
      if (u.frontMarker) u.frontMarker.rotation.y=yaw;
    }
  };
  const frontFacing = (defender,attacker) => {
    const f=defender?.facing||{x:0,z:1};
    const dx=at(attacker).x-at(defender).x, dz=at(attacker).z-at(defender).z, length=Math.hypot(dx,dz);
    return length>.01 && (dx/length)*f.x+(dz/length)*f.z>=.7;
  };
  // Armored enemies expose a small ground wedge so the front cone is readable
  // in the shared 3D scene. The marker rotates with the tactical facing and
  // does not add another targeting rule.
  const facingWedge = (d, mesh) => {
    if (!d.armor) return null;
    const shape = new THREE.Shape();
    shape.moveTo(-.3, 0); shape.lineTo(.3, 0); shape.lineTo(0, -.72); shape.closePath();
    const marker = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({
      color:'#ffad78', transparent:true, opacity:.58, depthWrite:false, side:THREE.DoubleSide
    }));
    marker.rotation.set(-Math.PI/2,0,0,'YXZ');
    marker.position.y=.055;
    mesh.add(marker);
    return marker;
  };
  const burning = p => terrainAt(p.x,p.z) === 'fire';
  const living = team => state.units.filter(u => u.hp > 0 && (!team || u.team === team));
  const unitAt = (p,team) => state.units.find(u => u.hp>0 && (!team || u.team===team) && !distance(at(u),p));
  const blocked = (a,b) => !!field?.blocked?.(a,b);
  const walkable = p => inBounds(p.x,p.z) && !unitAt(p) &&
    !(levelId==='final' && p.x===captive.x && p.z===captive.z) &&
    !(field?.stray && p.x===field.stray.x && p.z===field.stray.z) &&
    (field?.walk?.(p.x,p.z) ?? !['river','block','vine','rock','gap'].includes(terrainAt(p.x,p.z)));
  // Elemental consequences are kept as small records so the UI, AI and
  // encounter logic all read the same state. `stunned` stays as a compatibility
  // alias for existing encounter data and tests.
  const statusTurns = (u, id) => Number(u?.statuses?.[id]?.turns || 0);
  const hasStatus = (u, id) => statusTurns(u, id) > 0;
  function setStatus(u, id, turns=1, extra={}) {
    if (!u || turns <= 0) return;
    u.statuses ||= {};
    const previous = u.statuses[id]?.turns || 0;
    u.statuses[id] = { turns:Math.max(previous, Math.round(turns)), ...extra };
    if (id === 'stunned' || id === 'paralyzed') {
      u.stunned = Math.max(u.stunned || 0, Math.round(turns));
      u.statuses.stunned = { turns:u.stunned, source:extra.source || id };
      u.statuses.paralyzed = { turns:u.stunned, source:extra.source || id };
    }
  }
  function clearStatus(u, id) {
    if (!u?.statuses) return;
    delete u.statuses[id];
    if (id === 'stunned' || id === 'paralyzed') {
      delete u.statuses.stunned;
      delete u.statuses.paralyzed;
      u.stunned = 0;
    }
  }
  function statusWords(u) {
    const labels = { wet:'潮湿', burning:'灼烧', stunned:'麻痹', paralyzed:'麻痹', frozen:'冻结', offBalance:'失衡', breached:'破甲', exposed:'暴露' };
    const words=[], seen=new Set();
    for (const [id, value] of Object.entries(u?.statuses || {})) {
      if (!value?.turns || seen.has(id)) continue;
      if (id==='paralyzed' && seen.has('stunned')) continue;
      seen.add(id); words.push(`${labels[id] || id}${value.turns>1 ? value.turns : ''}`);
    }
    return words;
  }
  const canAct = u => state.active && state.turn==='player' && u?.team==='player' && u.hp>0 && !u.stunned && !hasStatus(u,'frozen');
  function log(text) {
    state.logs.push(text);
    if (state.logs.length > 30) state.logs.shift();
    onLog(text);
  }
  // Range markers share GPU resources across turns. Short-lived pulses use
  // their own fading material, disposed on expiration or level transition.
  const markers = [], pulses = [], resources = new Map();
  let circuit = null;
  function shared(id, make) {
    if (!resources.has(id)) resources.set(id, make());
    return resources.get(id);
  }
  function ring(p, color, pulse=false) {
    const geometry = shared(pulse?'pulse':'tile', () => pulse ?
      new THREE.RingGeometry(.45,.56,24) : new THREE.RingGeometry(.08,.52,4,1,Math.PI/4));
    const material = () => new THREE.MeshBasicMaterial({
      color,transparent:true,opacity:pulse ? .95 : .23,depthWrite:false,side:THREE.DoubleSide
    });
    // The old movement preview was a hairline outline. A nearly filled
    // diamond keeps the exact cell grid while making reachable space readable
    // against bright grass, water and fire on both desktop and mobile.
    const mesh = new THREE.Mesh(geometry, pulse ? material() : shared(color,material));
    mesh.rotation.x = -Math.PI/2;
    mesh.position.set(p.x,height(p)+(pulse ? .14 : .08),p.z);
    mesh.userData.sharedGeometry = pulse;
    battleGroup.add(mesh);
    if (pulse) pulses.push(mesh);
    else markers.push(mesh);
  }
  function clearVisuals() {
    for (const marker of markers) marker.removeFromParent();
    markers.length = 0;
    if (circuit) circuit.visible=false;
  }
  function cleanup() {
    clearVisuals();
    for (const m of pulses) { m.removeFromParent(); if(!m.userData.sharedGeometry)m.geometry?.dispose(); m.material.dispose(); }
    pulses.length = 0;
    for (const r of resources.values()) r.dispose();
    resources.clear();
    if (circuit) {
      circuit.removeFromParent();
      circuit.geometry.dispose();
      circuit.material.dispose();
      circuit=null;
    }
    const disposable = new Set();
    for (const u of state.units) {
      u.mesh.removeFromParent();
      u.mesh.traverse(child => {
        if (child.geometry) disposable.add(child.geometry);
        if (child.material) disposable.add(child.material);
      });
    }
    for (const r of disposable) r.dispose();
    battleGroup.removeFromParent();
  }
  function feedback(data) {
    state.feedback = {...data,at:Date.now()};
    state.feedbackHistory.push(state.feedback);
    if (state.feedbackHistory.length > 24) state.feedbackHistory.shift();
    if (data.pos) ring(data.pos, data.color || '#ffffff', true);
  }
  // Short, readable low-poly spell cues keep the in-place battle grounded in
  // the shared 3D scene. They are deliberately lightweight and disposable so
  // the effect layer never becomes a second combat system.
  function spellGeometry(s) {
    const type=s?.element;
    if (type==='雷') return new THREE.OctahedronGeometry(.24,0);
    if (type==='冰') return new THREE.IcosahedronGeometry(.27,0);
    if (type==='岩') return new THREE.DodecahedronGeometry(.28,0);
    if (type==='风') return new THREE.TorusGeometry(.3,.055,6,16);
    if (type==='火') return new THREE.ConeGeometry(.22,.58,6);
    if (type==='水') return new THREE.SphereGeometry(.2,10,7);
    return new THREE.SphereGeometry(.25,8,6);
  }
  function spellMaterial(color) {
    return new THREE.MeshBasicMaterial({color:color||'#ffffff',transparent:true,opacity:.92,depthWrite:false});
  }
  function spellBurst(pos,s,color,scale=1) {
    if (!pos) return;
    const mesh=new THREE.Mesh(spellGeometry(s),spellMaterial(color));
    mesh.position.set(pos.x,height(pos)+.32,pos.z);
    if (s?.element==='风') mesh.rotation.x=Math.PI/2;
    mesh.scale.setScalar(scale);
    mesh.userData={kind:'burst',life:0,maxLife:.62,baseScale:scale};
    battleGroup.add(mesh);pulses.push(mesh);
    // A thin expanding ring sells impact and elemental pressure in the shared
    // 3D space. It is deliberately low opacity so it never becomes a flat HUD.
    const halo=new THREE.Mesh(new THREE.RingGeometry(.26,.34,20),spellMaterial(color));
    halo.rotation.x=-Math.PI/2;
    halo.position.set(pos.x,height(pos)+.12,pos.z);
    halo.scale.setScalar(scale);
    halo.userData={kind:'shockRing',life:0,maxLife:.58,baseScale:scale};
    battleGroup.add(halo);pulses.push(halo);
    // Element accents stay in the shared scene and fade within one beat. The
    // silhouettes are intentionally simple, while their motion tells the
    // player what changed without another card or banner.
    const element=s?.element;
    if (element==='火' || element==='冰' || element==='岩' || element==='水') {
      const count=element==='水'?5:4;
      for(let i=0;i<count;i++){
        const a=(i/count)*Math.PI*2+.35;
        const radius=element==='水'?.12:.16;
        const geo=element==='火'?new THREE.ConeGeometry(.045,.3,5):
          element==='冰'?new THREE.ConeGeometry(.055,.34,5):
          element==='岩'?new THREE.DodecahedronGeometry(.07,0):
          new THREE.IcosahedronGeometry(.065,0);
        const accent=new THREE.Mesh(geo,spellMaterial(color));
        accent.position.set(pos.x+Math.cos(a)*radius,height(pos)+.2+Math.random()*.08,pos.z+Math.sin(a)*radius);
        accent.rotation.set(Math.random()*1.4,Math.random()*1.4,Math.random()*1.4);
        accent.userData={kind:element==='火'?'ember':element==='冰'?'shard':element==='岩'?'debris':'droplet',life:0,maxLife:.52+Math.random()*.16,baseScale:scale,drift:new THREE.Vector3(Math.cos(a)*.35,.55+Math.random()*.35,Math.sin(a)*.35)};
        battleGroup.add(accent);pulses.push(accent);
      }
    }
    if (element==='雷') {
      const pts=[];
      for(let i=0;i<4;i++){
        const y=.1+i*.22, x=(i%2?.08:-.08)*(i+1), z=(i%2?-.07:.07)*(i+1);
        pts.push(x,y,z,x+.12*(i%2?1:-1),y+.13,z-.08);
      }
      const bolt=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#fffbe0',transparent:true,opacity:.98,depthWrite:false}));
      bolt.geometry.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
      bolt.position.set(pos.x,height(pos)+.2,pos.z);bolt.scale.setScalar(scale*1.1);
      bolt.userData={kind:'lightning',life:0,maxLife:.28,baseScale:1};
      battleGroup.add(bolt);pulses.push(bolt);
    }
    if (element==='风') {
      const gust=new THREE.Mesh(new THREE.TorusGeometry(.3,.028,6,18),spellMaterial(color));
      gust.rotation.set(Math.PI/2,.35,0);gust.position.set(pos.x,height(pos)+.24,pos.z);
      gust.userData={kind:'gust',life:0,maxLife:.48,baseScale:scale*1.1};
      battleGroup.add(gust);pulses.push(gust);
    }
  }
  function spellBeam(from,to,s,color) {
    if (!from||!to) return;
    const a=new THREE.Vector3(from.x,height(from)+.45,from.z), b=new THREE.Vector3(to.x,height(to)+.38,to.z);
    const delta=new THREE.Vector3().subVectors(b,a), length=delta.length();
    if (!length) return spellBurst(to,s,color,1.15);
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(.065,.12,length,6),spellMaterial(color));
    mesh.position.copy(a).add(b).multiplyScalar(.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    mesh.userData={kind:'beam',life:0,maxLife:.34,baseScale:1};
    battleGroup.add(mesh);pulses.push(mesh);
    spellBurst(to,s,color,1.05);
  }
  // Terrain changes deserve a world-space cue of their own. These short
  // pulses sit on the affected cells and fade quickly, so they teach the
  // player where the new rule lives without turning the battlefield into a
  // permanent overlay.
  function terrainPulse(pos,color,scale=.72) {
    if (!pos) return;
    const mesh=new THREE.Mesh(new THREE.RingGeometry(.16,.25,18),spellMaterial(color));
    mesh.rotation.x=-Math.PI/2;
    mesh.position.set(pos.x,height(pos)+.095,pos.z);
    mesh.scale.setScalar(scale);
    mesh.userData={kind:'terrainPulse',life:0,maxLife:.82,baseScale:scale};
    battleGroup.add(mesh);pulses.push(mesh);
  }
  function spellVisual(u,s,pos) {
    const color=colors[s?.element] || (support(s)?'#8ef0be':'#fff2a3');
    const from=at(u), to=pos && cell(pos);
    if (!to) return;
    if (s?.id==='dash') return spellBeam(from,to,{element:'风'},color);
    if (s?.id==='quake' || s?.id==='frostfield' || s?.id==='bridge') return spellBurst(to,s,color,1.35);
    if (support(s)) return spellBeam(from,to,s,color);
    if (distance(from,to)>1) return spellBeam(from,to,s,color);
    spellBurst(to,s,color,1.18);
  }
  // Trace the flood fill back to adjacent water cells. A single line mesh
  // follows bends in the stream, even when no enemy stands on that bend.
  function showCircuit(cells) {
    if (!cells?.length) {
      if (circuit) circuit.visible=false;
      return;
    }
    if (!circuit) {
      const capacity=(bounds.maxX-bounds.minX+1)*(bounds.maxZ-bounds.minZ+1);
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(capacity*18),3));
      circuit=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:'#fff699',depthWrite:false}));
      circuit.name='water-circuit';
      circuit.frustumCulled=false;
      battleGroup.add(circuit);
    }
    const positions=circuit.geometry.attributes.position, visited=new Map();
    let n=0;
    const point=(p,dx=0,dz=0)=>positions.setXYZ(n++,p.x+dx,height(p)+.16,p.z+dz);
    for (const p of cells) {
      const prev=directions.map(([dx,dz])=>visited.get(key({x:p.x+dx,z:p.z+dz}))).find(Boolean);
      visited.set(key(p),p);
      if (!prev) {
        point(p,-.16,0); point(p,.16,0);
        point(p,0,-.16); point(p,0,.16);
        continue;
      }
      const dx=prev.x-p.x, dz=prev.z-p.z;
      const a=[dx*.4+dz*.11,dz*.4-dx*.11], b=[dx*.6-dz*.11,dz*.6+dx*.11];
      point(p); point(p,...a); point(p,...a); point(p,...b); point(p,...b); point(prev);
    }
    positions.needsUpdate=true;
    circuit.geometry.setDrawRange(0,n);
    circuit.visible=true;
  }
  function reactionVisual(s, origin, reaction) {
    if (!origin) return;
    const color = colors[s?.element] || '#ffffff';
    if (s?.element === '雷') {
      if (circuit?.visible && reaction.conduction?.length) {
        const flash=circuit.clone();
        flash.geometry=circuit.geometry.clone();
        flash.material=new THREE.LineBasicMaterial({color:'#ffffff',transparent:true,depthWrite:false});
        flash.userData={kind:'circuit',life:0,maxLife:.6};
        battleGroup.add(flash);
        pulses.push(flash);
      }
      for (const hit of reaction.hits) spellBurst(cell(hit),s,color,.95);
    } else if (s?.element === '冰') {
      for (const hit of reaction.hits) spellBurst(cell(hit), s, color, .88);
    } else if (s?.element === '风') {
      for (const hit of reaction.hits) spellBeam(cell(origin), cell(hit), s, color);
      const impact=reaction.impact;
      if (impact) {
        const wall=impact.kind==='wall';
        const first=pulses.length;
        const delay=distance(origin,reaction.hits[0])/12;
        spellBurst(impact,{element:'岩'},wall?'#ffc16a':'#ff8861',impact.breaks?1.4:.86);
        terrainPulse(impact,'#fff3c0',1.18);
        for (const effect of pulses.slice(first)) {
          effect.userData.life=-delay;
          effect.visible=!delay;
        }
      }
    }
    if (['水','火','冰','岩','风'].includes(s?.element)) {
      // The field returns the exact footprint that was written. Limit the
      // cue count for wide-area skills while preserving the actual changed
      // cells at the front of the reaction result.
      for (const changed of (reaction.cells || []).slice(0,14)) {
        const p=cell(changed);
        terrainPulse(p,changed.value==='fire'?colors.火:color,s.element==='岩' ? .92 : .66);
      }
      for (const cloud of (reaction.mist || []).slice(0,8)) terrainPulse(cell(cloud),'#d8f7ff',.52);
    }
  }
  function actor(data,team,position) {
    const d = {...data, hp:Number(data.hp ?? 100), maxHp:Number(data.maxHp ?? data.hp ?? 100)};
    const base = String(d.id || team);
    let n = 1;
    d.id = base;
    while (state.units.some(u => u.id===d.id)) d.id=base+'-'+(++n);
    let p = cell(Array.isArray(position) ? {x:position[0],z:position.at(-1)} : position);
    if (!walkable(p)) {
      // Earlier encounters may have left a rock where a new unit would spawn.
      const free = [];
      for (let x=bounds.minX;x<=bounds.maxX;x++) for (let z=bounds.minZ;z<=bounds.maxZ;z++)
        if (walkable({x,z})) free.push({x,z});
      p = free.sort((a,b) => distance(a,p)-distance(b,p))[0] || p;
    }
    // Keep the logical root on the destination cell as the child animates.
    const mesh = new THREE.Group();
    const model = d.wildSpecies || (team==='enemy' ? {...d,type:'敌'} : d);
    const avatar = createCreatureAvatar(THREE,model,{recruited:team==='player',wild:team==='enemy',scale:d.storm?1.18:team==='player' ? .82 : .9});
    mesh.add(avatar);
    mesh.name='battle-'+d.id;
    mesh.userData.battleUnitId=d.id;
    mesh.position.set(p.x,height(p),p.z);
    mesh.visible=d.hp>0;
    const frontMarker=facingWedge(d,mesh);
    battleGroup.add(mesh);
    // Keep PP local to the battle unit. The owning creature is synced only on
    // a successful encounter, so a retry restores the pre-battle loadout.
    const bonuses={...d.bonuses};
    if (team==='player') {
      for (const [name,amount] of Object.entries(bondBonuses(d)))
        bonuses[name]=(bonuses[name]||0)+amount;
    }
    state.units.push({...d,team,ref:d,mesh,avatar,bonuses,pp:{...(d.pp||{})},used:new Set(),stunned:0,immune:false,
      statuses:{},
      cover:false,shield:0,facing:{x:0,z:1},frontMarker,movePath:[],anim:0});
  }
  function animate(u,action) {
    u.anim=0;
    u.avatar.userData.state=action;
    u.mesh.userData.state=action;
    if (action==='hit') u.avatar.userData.hitTime=0;
    if (action==='attack') u.avatar.userData.attackTime=0;
  }
  function reposition(u,path) {
    if (!path.length) return;
    const p=path.at(-1);
    face(u,p);
    u.movePath=[at(u),...path];
    u.mesh.position.set(p.x,height(p),p.z);
    u.travel=0;
    animate(u,'move');
    updateTravel(u,0);
  }
  function updateTravel(u,dt) {
    if (!u.movePath.length) return;
    u.travel+=dt*12;
    const i=Math.floor(u.travel), t=u.travel-i;
    const a=u.movePath[i], b=u.movePath[i+1], offset=u.avatar.position;
    if (!b) {
      u.movePath=[];
      offset.x=offset.y=offset.z=0;
      if (u.avatar.userData.state==='move') animate(u,'idle');
      return;
    }
    offset.x=a.x+(b.x-a.x)*t-u.mesh.position.x;
    offset.z=a.z+(b.z-a.z)*t-u.mesh.position.z;
    offset.y=height(a)+(height(b)-height(a))*t-u.mesh.position.y;
  }
  function update(dt=.016) {
    const now=performance.now()/1000;
    for (const u of living()) {
      u.anim+=dt;
      updateCreatureAvatar(u.avatar,now,dt);
      updateTravel(u,dt);
      if (u.charge) {
        const {parts,coat}=u.avatar.userData;
        const exposed=hasStatus(u,'breached');
        // A point-blank ram has no travel cells. Follow through with the
        // upper body only, never displacing the collision root or its ring.
        if (u.ramTime!=null) {
          const t=u.ramTime+=dt;
          if (t>=.32) delete u.ramTime;
          else if (t>0) {
            const drive=t<.1?t/.1:Math.pow(1-(t-.1)/.22,2);
            parts.model.position.z=drive*.45;
            parts.model.rotation.x+=drive*.18;
            coat.charge.value+=drive;
          }
        }
        const ready=(u.heading && !u.stunned) || u.ramTime<.1;
        if (u.frontMarker) u.frontMarker.visible=!exposed;
        const tilt=exposed?-1.12:ready?.39:0;
        u.crownTilt=(u.crownTilt||0)+(tilt-(u.crownTilt||0))*(1-Math.exp(-10*dt));
        parts.head.userData.crescents?.forEach((horn,i)=>{
          horn.rotation.z=(i?1:-1)*u.crownTilt;
        });
        parts.head.rotation.x+=ready?.29:exposed?.42:0;
        if (ready) coat.charge.value+=.55+.4*Math.sin(now*7);
      }
      const ring=u.avatar?.userData?.ring;
      if (ring?.material?.color && u.avatar.userData.state!=='hit') {
        const statusColor=u.stunned ? '#b8f1ff' : hasStatus(u,'frozen') ? '#9be7ff' : hasStatus(u,'burning') ? '#ff8b55' : u.shield>0 ? '#9be7ff' : (u.team==='enemy' ? '#ff4255' : colors[u.type] || '#8ef0be');
        ring.material.color.set(statusColor);
        ring.scale.setScalar(u.stunned ? 1.16 : hasStatus(u,'frozen') ? 1.12 : hasStatus(u,'burning') ? 1.1 : u.shield>0 ? 1.08 : 1);
      }
      if (u.avatar.userData.state==='attack' && u.anim>=.28) animate(u,'idle');
      u.mesh.userData.state=u.avatar.userData.state;
    }
    for (let i=pulses.length-1;i>=0;i--) {
      const m=pulses[i], data=m.userData||{};
      data.life=(data.life||0)+dt;
      if (data.life<0) continue;
      m.visible=true;
      const progress=Math.min(1,data.life/(data.maxLife||.42));
      m.material.opacity=Math.max(0,.92*(1-progress));
      if(data.kind==='circuit') m.material.opacity*=.8+.2*Math.cos(progress*36);
      else if(data.kind==='beam') m.scale.set(1,1,1+progress*.18);
      else if(data.kind==='shockRing') { m.scale.setScalar((data.baseScale||1)*(1+progress*2.1));m.rotation.z+=dt*1.4; }
      else if(data.kind==='terrainPulse') { m.scale.setScalar((data.baseScale||1)*(1+progress*1.65));m.rotation.z+=dt*1.6; }
      else if(data.kind==='lightning') { m.material.opacity*=.55+.45*Math.sin(progress*38);m.scale.setScalar((data.baseScale||1)*(1-progress*.2)); }
      else if(data.kind==='gust') { m.scale.setScalar((data.baseScale||1)*(1+progress*1.8));m.rotation.z+=dt*4.2; }
      else m.scale.setScalar((data.baseScale||1)*(1+progress*.72));
      if (data.drift) {
        m.position.x+=data.drift.x*dt;
        m.position.y+=data.drift.y*dt;
        m.position.z+=data.drift.z*dt;
        m.rotation.x+=dt*(data.kind==='droplet'?2.2:3.1);
        m.rotation.z+=dt*(data.kind==='shard'?-2.1:1.6);
      }
      if (progress>=1) { m.removeFromParent(); if(!data.sharedGeometry)m.geometry.dispose(); m.material.dispose(); pulses.splice(i,1); }
    }
  }
  function moveRange(u) {
    if (hasStatus(u,'frozen') || u.stunned) return 0;
    const p=at(u);
    const tile=terrainAt(p.x,p.z);
    // The ground under a unit is part of the tactical decision.  Wading
    // through a pool or standing in a burning patch costs momentum, while
    // ice and a raised plank/ledge create a short, readable advantage.  The
    // path itself still uses one action point, so this remains compatible
    // with the existing move order while making surfaces change the turn.
    const surface = tile==='water' ? -1 : tile==='fire' ? -1 : 0;
    const highGround = height(p)>.05 ? 1 : 0;
    const bonus=u.type==='风'?1:u.type==='冰' && tile==='ice'?2:0;
    return Math.max(2,4+(u.bonuses.move||0)+bonus+surface+highGround);
  }
  // Breadth first search records actual paths so crossing a fire cell has
  // the same cost on the preview, the animation and the resolved action.
  function reachable(u,max=moveRange(u)) {
    const start={...at(u),d:0,path:[],fires:0}, queue=[start], out=new Map([[key(start),start]]);
    for (let i=0;i<queue.length;i++) {
      const from=queue[i];
      if (from.d>=max) continue;
      for (const [dx,dz] of directions) {
        const p={x:from.x+dx,z:from.z+dz}, prev=out.get(key(p));
        const fires=from.fires+Number(burning(p));
        if (prev && (prev.d<from.d+1 || prev.fires<=fires)) continue;
        if (!walkable(p)) continue;
        const node={...p,d:from.d+1,path:[...from.path,p],fires};
        out.set(key(p),node);
        queue.push(node);
      }
    }
    return out;
  }
  const walkPlan=(u,point)=>movementPlan(u,point.path,1,true);
  function preview(u=state.selected) {
    clearVisuals();
    const cells=[];
    if (canAct(u)) for (const p of reachable(u).values()) {
      const plan=p.d?walkPlan(u,p):{cost:0};
      if (plan.cost>state.ap || (p.d && distance(plan.pos,p))) continue;
      cells.push({...p,cost:plan.cost,track:plan.track});
      ring(p,!p.d?'#fff2a3':p.fires?'#ff8f63':plan.track?'#ffc640':'#8ef0be');
    }
    state.preview={mode:'move',cells,skill:null,check:null};
    return cells;
  }
  function normalizeSkill(raw,u) {
    const s=Array.isArray(raw)?{name:raw[0],cost:raw[2]}:{...raw};
    s.id ||= s.element?'cast':'basic';
    s.key ||= s.id;
    s.cost=Number(s.cost ?? 1);
    const elements={cast:u.type,blast:'雷',skybolt:'雷',bridge:'冰',emberburst:'火',frostfield:'冰',voltmark:'雷',gustpull:'风',quake:'岩',dash:null,
      shield:null,heal:null,tideguard:null,stoneguard:null,moonheal:null,basic:null};
    if (s.element == null && Object.hasOwn(elements,s.id)) s.element=elements[s.id];
    if (s.id==='basic') s.element=null;
    s.role ||= support(s) ? 'support' : 'attack';
    s.range=Number(s.range ?? ({basic:1,skybolt:7,dash:6,quake:5,bridge:4,emberburst:7,frostfield:6,gustpull:7,voltmark:7}[s.id] ?? 4));
    s.damage=Number(s.damage ?? u.atk ?? 20);
    s.maxPP=Number(s.maxPP ?? movePP(s.key));
    s.pp=u.pp[s.key] ?? s.maxPP;
    return s;
  }
  function targetFor(s,pos,u) {
    if (pos) return cell(pos);
    const options=living(support(s)?'player':'enemy');
    const chosen=options.find(t=>t.id===s.targetId);
    if (chosen) return at(chosen);
    if (support(s)) return at(u);
    const nearest=options.sort((a,b)=>distance(at(a),at(u))-distance(at(b),at(u)))[0];
    return nearest ? at(nearest) : null;
  }
  // A seal occupies a coordinate independently of its terrain. Only the
  // targeted cell counts for attacks, never splash damage or conduction.
  function matchesSeal(seal,p,s) {
    return !seal.active && !distance(seal,p) && (!s ||
      (s.element===seal.element && !support(s) && s.id!=='bridge' && s.id!=='dash'));
  }
  function invalid(u,s,p) {
    if (!canAct(u)) return '没有可行动的伙伴';
    // AP limits how much a creature can do this turn. PP is the long-term
    // familiar move resource, so a move may be used again in the same turn
    // when the player can still afford it.
    if (s.id!=='basic' && s.pp <= 0) return '招式 PP 已耗尽';
    if (state.ap<s.cost) return '行动点不足';
    if (!p || !inBounds(p.x,p.z)) return '目标不在战斗范围内';
    // High ground opens a little extra reach. This is deliberately calculated
    // from the same height function used by damage so the preview and result
    // agree when a unit climbs the mossy ledge.
    const heightReach = height(at(u)) > height(p) ? 1 : 0;
    if (distance(at(u),p)>s.range + heightReach) return '目标超出技能范围';
    if (support(s)) return unitAt(p,'player') ? '' : '请选择存活的伙伴';
    // Lightning comes from above. A bank, fog or a wall can hide a target
    // without protecting the ground underneath it.
    if (s.id==='skybolt') return state.pendingBolt?'天引已锁定落点':'';
    if (s.key!=='updraft' && blocked(at(u),p)) {
      if (field?.blocker?.(at(u),p) || !field?.obscured?.(at(u),p)) return '被掩体遮挡';
      // Gusts can shift a cloud. Other ranged attacks need a clear line,
      // exactly like enemy fire. Melee and indirect conduction still work.
      if (s.element!=='风') return '蒸雾遮挡视线';
    }
    const tile=terrainAt(p.x,p.z);
    if (s.id==='dash') return walkable(p)?'':'冲刺落点不可通行';
    if (s.element==='风' && !distance(at(u),p)) return '请指定风向';
    if (state.seals.some(seal=>matchesSeal(seal,p,s))) return '';
    if ((s.id==='quake' || s.id==='frostfield') && !living('enemy').some(t=>distance(at(t),p)<=2)) return '范围内没有敌人';
    if (s.id==='bridge' && field?.cells instanceof Map) {
      let found=false;
      for (const [tile,value] of field.cells) {
        if (!wet(value)) continue;
        const [x,z]=tile.split(',').map(Number);
        if (inBounds(x,z) && Math.hypot(x-p.x,z-p.z)<=3.25) { found=true; break; }
      }
      if (!found) return '附近没有可冻结的水面';
    }
    if (s.id==='basic' && !unitAt(p,'enemy')) return '普攻需要敌人目标';
    if (s.id==='voltmark' && !unitAt(p,'enemy')) return '请选择要标记的敌人';
    if (s.element==='雷' && !unitAt(p,'enemy') && !wet(tile)) return '请选择敌人或水面';
    // A rock attack may target an occupied enemy cell for quake damage. Only
    // the terrain resolver needs to reject a genuinely blocked tile here.
    if (s.id==='cast' && s.element==='岩' && tile!=='rock' && field?.walk && !field.walk(p.x,p.z)) return '岩系需要空地或岩石格';
    return '';
  }
  function previewSkill(skill) {
    clearVisuals();
    const u=state.selected;
    const s=canAct(u) ? normalizeSkill(skill,u) : null;
    const cells=[];
    if (s) {
      for (let x=bounds.minX;x<=bounds.maxX;x++) for (let z=bounds.minZ;z<=bounds.maxZ;z++) {
        const p={x,z};
        if (invalid(u,s,p)) continue;
        cells.push(p);
        ring(p,colors[s.element] || (support(s)?'#8ef0be':'#ff8f8f'));
      }
    }
    state.preview={mode:'skill',cells,skill:s,check:null};
    return cells;
  }
  function directDamage(u,t,s) {
    const a=at(u), b=at(t), tile=terrainAt(b.x,b.z);
    const notes=[];
    let damage=s.damage;
    // Only matching direct attacks get the bonus. Terrain damage is shared
    // by native and borrowed moves, independent of the caster's affinity.
    if (u.team==='player' && s.element && s.element===u.type && damage>0) {
      damage*=1.2;
      notes.push('同系加成 ×1.2');
    }
    if (u.team==='player' && damage>0) {
      const bonus=u.type==='火' && tile==='fire'?8:wet(tile)?({水:6,雷:8}[u.type]||0):0;
      if (bonus) { damage+=bonus; notes.push('被动 +'+bonus); }
      if (u.bondMethod==='挑战' && distance(a,b)===1) {
        damage*=1.25; notes.push('勇斗 · 贴身 +25%');
      }
    }
    if (s.key==='starfall' && !living(t.team).some(other=>other!==t && distance(at(other),b)<=2)) {
      damage*=1.5; notes.push('孤立 +50%');
    }
    const affinity=s.id==='quake'?'岩':s.element;
    if (affinity && t.weak===affinity) { damage*=2; notes.push('效果拔群 ×2'); }
    else if (affinity && t.resist===affinity) { damage*=.5; notes.push('效果减弱 ×0.5'); }
    if (t.armor===true) {
      if (hasStatus(t,'breached')) notes.push('正甲失效');
      else if (frontFacing(t,u)) { damage*=.2; notes.push('正面减伤 80% · 移至侧后破甲'); }
      else notes.push('侧后破甲');
    }
    if (hasStatus(t,'offBalance')) { damage*=1.15; notes.push('失衡 +15%'); }
    if (hasStatus(t,'exposed')) { damage*=1.5; notes.push('消耗暴露 +50%'); }
    // Forest cover changes the outcome without creating an invisible wall.
    // Hard blockers still reject the shot. Vegetation and rock edges only
    // soften ranged damage, so a player can choose between concealment and a
    // clear firing lane in the same 3D space.
    const cover=field?.softCover?.(a,b);
    if (cover && Number(s.range ?? 1)>1 && distance(a,b)>1) {
      damage*=1-cover.reduction;
      notes.push((cover.kind==='vegetation'?'植被掩护':'岩边掩护')+' −'+Math.round(cover.reduction*100)+'%');
    }
    const delta=height(a)-height(b);
    if (delta>0) { damage*=1.25; notes.push('高地 +25%'); }
    if (delta<0) { damage*=.85; notes.push('低地 −15%'); }
    return {damage:Math.max(0,Math.round(damage)),notes};
  }
  function reduced(t,raw) {
    const armor=(t.bonuses.armor||0)+(t.team==='player' && t.type==='岩'?4:0);
    return Math.max(0,Math.round((raw-armor)*(1-(t.bonuses.damageReduction||0))));
  }
  function applyHit(t,raw,source,guarded=0,fall=false) {
    const incoming=fall?t.hp:reduced(t,raw)-guarded, absorbed=fall?0:Math.min(t.shield,incoming);
    t.shield-=absorbed;
    t.cover=t.shield>0;
    const damage=incoming-absorbed;
    t.hp=Math.max(0,t.hp-damage);
    animate(t,'hit');
    if (!t.hp) t.mesh.visible=false;
    const text=source+'命中'+t.name+'，造成 '+damage+' 伤害'+(guarded?'，邻伴守护抵挡 '+guarded:'')+(absorbed?'，护盾吸收 '+absorbed:'')+(t.hp?'':'，已击倒');
    log(text);
    feedback({kind:!t.hp?'defeat':!damage && absorbed?'shield':'hit',text,damage,absorbed,
      unitId:t.id,targetId:t.id,pos:at(t),guarded,color:!t.hp?'#ff6f83':absorbed?'#9be7ff':'#fff2a3'});
  }
  function refreshTerrainStatuses(u) {
    if (!u || u.hp<=0) return;
    const p=at(u), tile=terrainAt(p.x,p.z);
    if (wet(tile)) {
      setStatus(u,'wet',2,{source:'water'});
      clearStatus(u,'burning');
    } else if (tile==='fire') {
      setStatus(u,'burning',2,{source:'fire'});
      clearStatus(u,'wet');
    }
  }
  function tickStatuses() {
    for (const u of state.units) {
      if (!u.statuses) continue;
      for (const [id, status] of Object.entries(u.statuses)) {
        if (id==='stunned' || id==='paralyzed') continue;
        status.turns--;
        if (status.turns<=0) delete u.statuses[id];
      }
      if (u.stunned>0) {
        u.statuses.stunned={turns:u.stunned,source:u.statuses.stunned?.source||'control'};
        u.statuses.paralyzed={turns:u.stunned,source:u.statuses.paralyzed?.source||'雷'};
      } else {
        delete u.statuses.stunned;
        delete u.statuses.paralyzed;
      }
      refreshTerrainStatuses(u);
    }
  }
  function reactionFor(u,s,p,previewOnly) {
    if (!s.element || !field?.react) return {text:'',hits:[]};
    const point=t=>({id:t.id,...at(t)});
    const bridgeOnly=s.id==='bridge';
    const occupied=living().map(point);
    if (levelId==='final') occupied.push(captive);
    if (field?.stray) occupied.push(field.stray);
    const options={...u.bonuses, evolved:u.evolved && s.element===u.type, occupied, inBounds, skillId:s.id, skillKey:s.key, bridgeOnly, fireDamage,
      heightAt,
      allowFall:s.element==='风' && (s.id==='cast' || s.id==='gustpull' || s.key==='gustpull')};
    const reaction=field.react(s.element,at(u),p,bridgeOnly?[]:living('enemy').map(point),previewOnly,options);
    if((levelId==='final'||field.waterCourt)&&reaction)connectDial(field,s.element,p,reaction,previewOnly);
    return reaction || {text:'',hits:[]};
  }
  // Resolve every potential hit against the same snapshot before modifying a
  // tile. This prevents a water cast from gaining its own wet-terrain bonus.
  function planSkill(u,s,p) {
    const reason=invalid(u,s,p);
    if (reason) return no(reason);
    const target=unitAt(p,support(s)?'player':'enemy');
    const result={ok:true,pos:p,target,targetId:target?.id || null,damage:0,hits:[],reaction:null,cost:s.cost};
    if (s.id==='skybolt') {
      const lock={position:p,damage:s.damage};
      const forecast=forecastBolt(lock);
      return {...result,lock,hits:forecast.hits,reaction:forecast,text:'回合末落雷 · 锁定地面'};
    }
    if (support(s)) {
      const heal=['heal','moonheal'].includes(s.id) || s.effect==='heal';
      const base=heal?(s.id==='moonheal'?48:40):(s.id==='stoneguard'?48:(s.id==='tideguard'?38:35));
      const power=base+(u.bonuses.supportPower||0);
      const teamShield=s.id==='shield' && u.type==='稀有';
      const benefits=(teamShield?living('player'):[target]).map(friend=>({
        id:friend.id, amount:Math.max(0,heal?Math.min(power,friend.maxHp-friend.hp):power-friend.shield)
      }));
      const amount=benefits.find(b=>b.id===target.id).amount;
      const extinguish=s.id==='moonheal' && burning(p);
      const cleanse=s.id==='moonheal' && (extinguish || hasStatus(target,'burning'));
      const text=teamShield
        ? '全队护盾 · '+benefits.map(b=>state.units.find(t=>t.id===b.id).name+' +'+b.amount).join(' / ')
        : target.name+(heal?' 恢复生命 +':' 护盾 +')+amount+(cleanse?' · 清除灼烧':'')+(extinguish?' · 扑灭脚下火焰':'');
      return {...result,amount,benefits,heal,cleanse,extinguish,text};
    }
    if (s.id==='dash') {
      const dash=movementPlan(u,[p],s.cost);
      if (u.id==='thunderhart' && wet(terrainAt(p.x,p.z)) && u.shield<20) {
        dash.charge=20-u.shield;
        dash.text+=' · 踏电护盾 +'+dash.charge;
      }
      return dash;
    }
    const reaction=reactionFor(u,s,p,true);
    if (field?.waterCourt && s.element==='风' && terrainAt(p.x,p.z)==='rock' && !reaction.roll) return no(reaction.text);
    result.reaction=reaction;
    const notes=[];
    for (const t of living('enemy')) {
      const start=at(t);
      const direct=s.id==='quake' ? distance(start,p)<=2 : s.id!=='bridge' && target===t;
      const extra=s.id==='bridge'?null:reaction.hits?.find(h=>h.id===t.id);
      if (!direct && !extra) continue;
      const hit=direct?directDamage(u,t,s):{damage:0,notes:[]};
      if (direct) notes.push(...hit.notes);
      const destination=extra && Number.isFinite(extra.x) && Number.isFinite(extra.z) ? cell(extra) : start;
      const moved=distance(destination,start)>0 && (walkable(destination) || extra?.fall);
      const raw=hit.damage+(extra?.damage||0);
      const damage=extra?.fall?t.hp:Math.max(0,reduced(t,raw)-t.shield);
      if(extra?.fall) notes.push('断崖坠落');
      const stun=extra?.stun && !t.immune && !t.stunned ?
        1+(s.element==='冰'?(u.bonuses.controlTurns||0)+Number(!!u.evolved && u.type==='冰'):0) : 0;
      if (moved) notes.push((s.id==='gustpull'?'牵引至':'击退至')+' ('+destination.x+', '+destination.z+')');
      if (direct && s.id==='voltmark') notes.push('暴露至回合结束');
      if (stun) notes.push('控制 '+stun+' 回合');
      else if (extra?.stun) notes.push('抵抗连续控制');
      const hitRecord={id:t.id,...(moved?destination:start),from:start,raw,damage,stun,moved,direct,
        lethal:damage>=t.hp,
        statuses:s.element==='冰' ? ['frozen'] : s.element==='雷' ? ['paralyzed'] : []};
      if (extra?.fall) hitRecord.fall=true;
      if (extra?.impactDamage) hitRecord.impactDamage=extra.impactDamage;
      result.hits.push(hitRecord);
      result.damage+=damage;
    }
    const parts=[];
    const kills=result.hits.filter(h=>h.lethal).length;
    if (kills) parts.push('可击倒 '+kills+' 个目标');
    if (result.hits.length) parts.push('命中 '+result.hits.length+' 个目标，预计造成 '+result.damage+' 伤害');
    parts.push(...new Set(notes));
    if (reaction.text) parts.push(reaction.text);
    result.text=parts.join(' · ') || '可施放';
    return result;
  }
  function movementPlan(u,path,cost,walking=false) {
    // Simulate each actual footfall, including fire before activation. A dash
    // supplies only its landing cell. Stop immediately at the final seal.
    const seals=[];
    const remaining=state.seals.filter(seal=>!seal.active);
    let fires=0, damage=0;
    for (let i=0;i<path.length;i++) {
      if (burning(path[i])) {
        fires++;
        damage=Math.max(0,reduced(u,fireDamage)*fires-u.shield);
        if (damage>=u.hp) { path=path.slice(0,i+1); break; }
      }
      for (const seal of remaining)
        if (matchesSeal(seal,path[i])) seals.push({...seal});
      if (seals.length && seals.length===remaining.length) { path=path.slice(0,i+1); break; }
    }
    // Only ordinary movement gets a free step. Check the actual endpoint
    // after resolving lethal fire and seals, never the requested destination.
    const pos=path.at(-1);
    const track=walking && u.track && !u.used.has('track') && matchesTrack(u.track,field,pos)
      ? tracks[u.track].name : undefined;
    if (track) cost=0;
    return {ok:true,path,pos,cost,track,damage:0,hits:[],selfDamage:damage,seals,
      text:(track?track+' · ':'')+'移动 '+path.length+' 格 · '+cost+' AP'+(fires?' · 穿过火区，预计受伤 '+damage:'')};
  }
  function check(rawSkill,pos) {
    const u=state.selected;
    let result;
    if (!canAct(u)) result=no('没有可行动的伙伴');
    else if (!rawSkill) {
      const point=pos && reachable(u).get(key(cell(pos)));
      result=point?.d ? walkPlan(u,point) : no('超出移动范围或地形不可通行');
      if (result.cost>state.ap) result=no('行动点不足');
    } else {
      const s=normalizeSkill(rawSkill,u);
      result=planSkill(u,s,targetFor(s,pos,u));
      if (result.ok && !result.path && !result.lock)
        result.seals=state.seals.filter(seal=>matchesSeal(seal,result.pos,s)).map(seal=>({...seal}));
    }
    result.seals??=[];
    result.sealsWon=result.seals.length>0 && result.seals.length===state.seals.filter(seal=>!seal.active).length;
    if (result.seals.length) {
      const names=result.seals.map(seal=>seal.element+'印').join('、');
      result.text='点亮'+names+(result.sealsWon?' · 全部点亮，即刻获胜':'')+' · '+result.text;
    }
    if (result.ok) {
      const charger=living('enemy').find(t=>t.heading&&!t.stunned);
      if (charger) result.chargeLine=traceCharge(charger,result);
    }
    const {target,...summary}=result;
    showCircuit(result.reaction?.conduction);
    state.preview.check=summary;
    return result;
  }
  function travel(u,path) {
    const taken=[], start=u.mesh.position.clone();
    for (const p of path) {
      taken.push(p);
      u.mesh.position.set(p.x,height(p),p.z);
      refreshTerrainStatuses(u);
      if (!burning(p)) continue;
      applyHit(u,fireDamage,'燃烧');
      if (u.hp<=0) break;
    }
    if (u.hp>0) {
      u.mesh.position.copy(start);
      reposition(u,taken);
    }
  }
  function resolveAction(result,notify=true) {
    for (const seal of state.seals) {
      if (seal.active || !result.seals.some(next=>next.element===seal.element && !distance(seal,next))) continue;
      seal.active=true;
      const text='点亮了'+seal.element+'印';
      log(text);
      feedback({kind:'seal',element:seal.element,text,pos:cell(seal),color:colors[seal.element]});
    }
    if (result.sealsWon) {
      state.sealsWon=true;
      return finish(true);
    }
    if(notify)refresh();
  }
  function moveTo(pos) {
    const u=state.selected, result=check(null,pos);
    if (!result.ok) return false;
    state.ap-=result.cost;
    if (result.track) {
      u.used.add('track');
      for (const step of result.path) terrainPulse(step,'#ffda69');
      spellBurst(result.pos,{element:u.type},'#ffe595',.8);
    }
    travel(u,result.path);
    if (u.hp>0) log(u.name+' '+result.text);
    resolveAction(result);
    return true;
  }
  function useSkill(rawSkill,pos) {
    const u=state.selected;
    if (!canAct(u) || !rawSkill) return false;
    const s=normalizeSkill(rawSkill,u), result=check(s,pos);
    if (!result.ok) return false;
    const p=result.pos;
    face(u,p);
    state.ap-=s.cost;
    if (s.id!=='basic') u.pp[s.key || s.id]=Math.max(0,(u.pp[s.key || s.id] ?? s.maxPP)-1);
    if (s.id!=='basic') u.used.add(s.key || s.id);
    animate(u,'attack');
    if (result.lock) {
      state.pendingBolt=result.lock;
      log(u.name+' · 天引蓄势');
      resolveAction(result);
      return true;
    }
    spellVisual(u,s,p);
    if (s.id==='dash') {
      travel(u,result.path);
      if(result.charge){u.shield+=result.charge;u.cover=true;}
      log(u.name+' 快速移动');
    } else if (support(s)) {
      if (result.extinguish) {
        const base=field?.fireUnderlay?.get(key(p)) || '';
        field?.set?.(p.x,p.z,base);
        state.terrain.delete(key(p));
      }
      for (const benefit of result.benefits) {
        const friend=state.units.find(t=>t.id===benefit.id);
        if (result.heal) friend.hp=Math.min(friend.maxHp,friend.hp+benefit.amount);
        else { friend.shield+=benefit.amount; friend.cover=friend.shield>0; }
        if (result.cleanse) clearStatus(friend,'burning');
        if (friend!==result.target) spellVisual(u,s,at(friend));
        feedback({kind:s.id,text:result.text,unitId:friend.id,amount:benefit.amount,pos:at(friend),color:result.heal?'#8ef0be':'#9be7ff'});
      }
      log(result.text);
    } else {
      const reaction=reactionFor(u,s,p,false);
      if (reaction.text) {
        reactionVisual(s,p,reaction);
        const hits=reaction.hits||[];
        const chainCount=s.element==='雷'?hits.length:0;
        const fireDamage=s.element==='风'?hits.reduce((sum,h)=>sum+h.damage-(h.dropDamage||0)-(h.impactDamage||0),0):0;
        feedback({kind:'reaction',element:s.element,reaction:s.element,text:reaction.text,
          hits,chainCount,fireDamage,pos:p,color:colors[s.element]});
        log(reaction.text);
      }
      // Terrain reactions can affect units even when the move itself has no
      // direct hit, such as a water cast under an enemy or a fire patch placed
      // beneath a guarded target.
      for (const unit of living()) refreshTerrainStatuses(unit);
      for (const hit of result.hits) {
        const t=state.units.find(x=>x.id===hit.id);
        // Falling into a gap removes a unit regardless of its HP or shield.
        // One damage event matches the same lethal total shown in the plan.
        if (hit.moved && !hit.fall) {
          // A slide crosses real cells. Animate each one instead of covering
          // any distance in a single frame-length step.
          const dx=hit.x-hit.from.x,dz=hit.z-hit.from.z;
          const steps=Math.max(Math.abs(dx),Math.abs(dz));
          reposition(t,Array.from({length:steps},(_,i)=>({
            x:hit.from.x+dx*(i+1)/steps,z:hit.from.z+dz*(i+1)/steps
          })));
        }
        if (hit.moved && t.heading) {
          const pos=at(t);
          face(t,{x:pos.x+t.heading.x,z:pos.z+t.heading.z});
        }
        if (hit.fall) {
          applyHit(t,t.hp,'坠入断崖',0,true);
          log(t.name+' 被风推下断崖');
          feedback({kind:'fall',text:t.name+' 被推下断崖',unitId:t.id,pos:hit.from,color:'#ff8f63'});
        } else if (hit.raw) applyHit(t,hit.raw,s.name || s.element || '普攻');
        if (hit.direct) {
          clearStatus(t,'exposed');
          if (t.hp && s.id==='voltmark') setStatus(t,'exposed',1);
        }
        if (hit.stun && t.hp) {
          setStatus(t,'stunned',hit.stun,{source:s.element||s.name});
          if (s.element==='雷') setStatus(t,'paralyzed',hit.stun,{source:'雷'});
        }
        if (t.hp && s.element==='冰' && hit.stun) setStatus(t,'frozen',hit.stun,{source:'冰'});
        if (t.hp && s.element==='风' && (hit.moved || hit.impactDamage)) setStatus(t,'offBalance',1,{source:'风'});
        refreshTerrainStatuses(t);
        if (hit.moved) feedback({kind:'knockback',text:t.name+' 被推到 ('+hit.x+', '+hit.z+')',
          unitId:t.id,pos:cell(hit),from:hit.from,color:colors.风});
      }
    }
    resolveAction(result);
    return true;
  }
  function stormIntent(enemy) {
    const party=living('player');
    if (enemy.lock?.round!==state.round) {
      const chosen=party[(state.round-1)%party.length];
      enemy.lock={round:state.round,position:at(chosen)};
    }
    return forecastBolt(enemy.lock,enemy);
  }
  function forecastBolt({position,damage},enemy) {
    const bolt=strike(field,position,inBounds);
    const hits=living().filter(t=>bolt.cells.some(p=>distance(at(t),p)===0)).map(t=>{
      const raw=enemy?(t.team==='enemy'?70:enemy.atk):damage;
      return {id:t.id,...at(t),raw,ally:t.team==='player',damage:Math.max(0,reduced(t,raw)-t.shield)};
    });
    return {...bolt,hits:bolt.blooms===2?[]:hits,kind:'storm',enemyId:enemy?.id,position};
  }
  function discharge(intent) {
    const p=intent.position;
    const bolt=strike(field,p,inBounds,false);
    const text=bolt.text||'落雷';
    feedback({kind:'bolt',pos:p,cells:bolt.cells,text,color:colors.雷,
      chainCount:bolt.conduction.length?intent.hits.filter(h=>!h.ally).length:0});
    log(text);
    if(bolt.blooms===2)return;
    for(const hit of intent.hits)applyHit(state.units.find(u=>u.id===hit.id),hit.raw,'落雷');
    if(field?.waterCourt)connectDial(field,'雷',p,{conduction:bolt.conduction},false);
  }
  // Lock a direction once, before the player acts. A pushed attacker keeps its
  // heading. The actual lane is traced again after each change on the board.
  function lockCharge(enemy) {
    if (!enemy.charge || enemy.chargeRound===state.round) return;
    enemy.chargeRound=state.round;
    enemy.heading=null;
    if (state.round%2===0 || enemy.stunned) return;
    const from=at(enemy);
    const target=living('player').map(at).filter(p=>
      (p.x===from.x || p.z===from.z) && distance(from,p)<=enemy.charge &&
      !blocked(from,p)).sort((a,b)=>distance(from,a)-distance(from,b))[0];
    if (target) {
      enemy.heading={x:Math.sign(target.x-from.x),z:Math.sign(target.z-from.z)};
      face(enemy,target);
    }
  }

  // Evaluate the same charge for the committed turn and the hovered action.
  // Local snapshots let a shield, a KO, a push or a new wall change the
  // outcome without rolling back live units or advancing any terrain timers.
  function traceCharge(enemy,plan) {
    const delta=new Map((plan?.reaction?.cells||[]).map(p=>[key(p),p.value]));
    if (plan?.extinguish) delta.set(key(plan.pos),field.fireUnderlay.get(key(plan.pos))||'');
    const floor=p=>delta.get(key(p))??terrainAt(p.x,p.z);
    // A delayed bolt resolves first. Only rebuild its circuit for a cast
    // that actually changes the ground, on a disposable view of the floor.
    const bolt=plan?.lock||state.pendingBolt;
    let blast;
    if (bolt) {
      const pending=state.seals.filter(seal=>!seal.active && !plan?.seals.some(s=>!distance(s,seal)));
      if (pending.length===1 && matchesSeal(pending[0],bolt.position,{element:'雷',id:'skybolt'})) return null;
      const board=delta.size?createField():field;
      if (delta.size) {
        for (let x=bounds.minX;x<=bounds.maxX;x++)
          for (let z=bounds.minZ;z<=bounds.maxZ;z++) board.set(x,z,floor({x,z}));
      }
      blast=strike(board,bolt.position,inBounds);
    }
    const units=living().map(u=>{
      const hit=!plan?.lock && plan?.hits.find(h=>h.id===u.id);
      const move=u===state.selected && plan?.path;
      const benefit=plan?.benefits?.find(b=>b.id===u.id)?.amount||0;
      let hp=u.hp-(move?plan.selfDamage:hit?.damage||0)+(plan?.heal?benefit:0);
      const fire=move?plan.path.filter(burning).length*reduced(u,fireDamage):0;
      let shield=Math.max(0,u.shield-fire-(hit?.raw?reduced(u,hit.raw):0))+
        (plan?.heal?0:benefit)+(move?plan.charge||0:0);
      const pos=move?plan.pos:hit?.moved?cell(hit):at(u);
      if (blast?.cells.some(p=>!distance(pos,p))) {
        const shock=reduced(u,bolt.damage);
        hp-=Math.max(0,shock-shield);
        shield=Math.max(0,shield-shock);
      }
      return {u,hp,shield,pos,stun:hit?.stun};
    }).filter(v=>v.hp>0);
    const self=units.find(v=>v.u===enemy);
    if (!self || self.stun || plan?.sealsWon || !units.some(v=>v.u.team==='player')) return null;
    const from=self.pos,dir=enemy.heading;
    const path=[],cells=[];
    const line={kind:'charge',enemyId:enemy.id,from,path,cells,damage:0,selfDamage:0,
      outcome:'miss',slide:0};
    const hurt=raw=>{
      const incoming=reduced(enemy,raw);
      const damage=Math.max(0,incoming-self.shield);
      self.shield=Math.max(0,self.shield-incoming);
      self.hp-=damage;
      line.selfDamage+=damage;
    };
    for (let i=1;i<=enemy.charge+1;i++) {
      if (i>enemy.charge && floor(path.at(-1))!=='ice') break;
      const p={x:from.x+dir.x*i,z:from.z+dir.z*i};
      if (!inBounds(p.x,p.z) || levelId==='final'&&!distance(p,captive) ||
          field?.stray&&!distance(p,field.stray)) break;
      const tile=floor(p);
      if (tile==='river') break;
      if (i>enemy.charge) line.slide++;
      cells.push(p);
      const victim=units.find(v=>!distance(p,v.pos));
      if (victim) {
        const raw=enemy.atk*2;
        const incoming=reduced(victim.u,raw);
        const guarded=victim.u.team==='player' && units.some(v=>v.u.team==='player' &&
          v.u.bondMethod==='救助' && distance(p,v.pos)===1)?Math.min(incoming,8):0;
        const damage=Math.max(0,incoming-guarded-victim.shield);
        Object.assign(line,{outcome:'hit',targetId:victim.u.id,raw,guarded,damage,
          friendly:victim.u.team==='enemy'});
        break;
      }
      if (tile==='gap') {
        line.outcome='fall';
        line.selfDamage+=self.hp;
        break;
      }
      if (['rock','block','vine'].includes(tile)) {
        line.outcome='crash';
        line.recoil=enemy.atk*2;
        hurt(line.recoil);
        line.lethal=self.hp<=0;
        break;
      }
      path.push(p);
      if (tile==='fire') hurt(fireDamage);
      if (self.hp<=0) {line.outcome='burn';break;}
    }
    line.position=cells.at(-1)||from;
    return line;
  }

  function chargeVisual({path,position,outcome}) {
    function atStep(step,draw) {
      const first=pulses.length;
      draw();
      for (const m of pulses.slice(first)) {
        m.userData.life=-step/12;
        m.visible=!step;
      }
    }
    path.forEach((p,i)=>atStep(i+1,()=>{
      const tile=terrainAt(p.x,p.z);
      const water=wet(tile);
      const color=water?'#affbff':tile==='fire'?'#ff773a':'#ffda8c';
      terrainPulse(p,color,.55);
      spellBurst(p,{element:water?'水':tile==='fire'?'火':'岩'},color,.38);
    }));
    const collision=outcome==='crash'||outcome==='hit';
    atStep(path.length+(collision?1:0),()=>{
      const crash=outcome==='crash';
      spellBurst(position,{element:crash?'岩':'风'},crash?'#ffbd54':'#ff7857',1.35);
      terrainPulse(position,'#fff6bf',1.32);
    });
  }
  function resolveCharge(enemy,line) {
    const {path,position:p,outcome}=line;
    face(enemy,p);
    if (path.length) travel(enemy,path);
    else {
      // If the player ended the turn during a push, finish that motion
      // before playing a stationary impact at the new origin.
      enemy.movePath=[];
      enemy.avatar.position.set(0,0,0);
      animate(enemy,'idle');
    }
    if (outcome==='crash'||outcome==='hit') enemy.ramTime=-path.length/12;
    if (enemy.hp>0) {
      if (outcome==='hit') {
        const victim=state.units.find(t=>t.id===line.targetId);
        applyHit(victim,line.raw,line.friendly?'冲锋误撞':'破阵冲锋',line.guarded);
      } else if (outcome==='fall') {
        applyHit(enemy,enemy.hp,'冲锋坠崖',0,true);
      } else {
        if (outcome==='crash') {
          field?.wearCover?.(p.x,p.z);
          applyHit(enemy,line.recoil,'撞墙');
        }
        if (enemy.hp>0) {
          // One tick elapses at the end of this enemy phase.
          setStatus(enemy,'breached',2);
          log(enemy.name+(outcome==='crash'?' 撞墙':' 扑空')+' · 下回合正甲失效');
        }
      }
    }
    feedback({kind:'charge',unitId:enemy.id,from:line.from,pos:p,outcome,
      color:line.friendly?'#ffc556':'#ff7452',text:'破阵冲锋'});
    chargeVisual(line);
  }
  function threat(enemy) {
    if (enemy.heading && !enemy.stunned) return traceCharge(enemy);
    if (enemy.storm && !enemy.stunned && living('player').length) return stormIntent(enemy);
    const a=at(enemy), baseRange=Number(enemy.range||1);
    const targets=living('player').sort((t,v)=>distance(a,at(t))-distance(a,at(v)));
    const rangeFor=t=>baseRange+(height(a)>height(at(t))?1:0);
    const target=targets.find(t=>distance(a,at(t))<=rangeFor(t) && !blocked(a,at(t))) || targets[0];
    const range=target?rangeFor(target):baseRange;
    const info={enemyId:enemy.id,range,targetId:target?.id||null,damage:0,kind:'idle',blocked:false};
    if (!target) return info;
    const escape=!enemy.stunned && seekWater(enemy);
    if (escape) return {...info,kind:'escape',targetId:null,position:cell(escape),path:escape.path,distance:escape.d};
    const b=at(target), d=distance(a,b);
    const obstructed=blocked(a,b);
    const kind=enemy.stunned?'stunned':d>range?'approach':obstructed?'blocked':'attack';
    const raw=directDamage(enemy,target,{damage:Number(enemy.atk??18),range}).damage;
    const incoming=kind==='attack'?reduced(target,raw):0;
    const guarded=targets.some(u=>u.bondMethod==='救助' && distance(at(u),b)===1)?Math.min(incoming,8):0;
    const damage=Math.max(0,incoming-guarded-target.shield);
    return {...info,kind,raw,damage,guarded,blocked:obstructed,distance:d,position:b};
  }
  function updateThreats() {
    living('enemy').forEach(lockCharge);
    state.threats=living('enemy').map(threat).filter(Boolean);
    if(state.pendingBolt)state.threats.unshift(forecastBolt(state.pendingBolt));
  }
  // Only water reachable this turn is worth giving up an attack for.
  // Forecast and execution use the same safe route around rocks and units.
  function seekWater(enemy) {
    if (!hasStatus(enemy,'burning') && !burning(at(enemy))) return null;
    return [...reachable(enemy,2).values()]
      .filter(node=>node.d && wet(terrainAt(node.x,node.z)) &&
        reduced(enemy,fireDamage)*node.fires < enemy.hp+enemy.shield)
      .sort((a,b)=>a.fires-b.fires || a.d-b.d)[0];
  }
  function enemyAction(enemy) {
    if (enemy.stunned) {
      enemy.stunned--;
      if (enemy.stunned) {
        enemy.statuses.stunned={turns:enemy.stunned,source:enemy.statuses.stunned?.source||'control'};
        enemy.statuses.paralyzed={turns:enemy.stunned,source:enemy.statuses.paralyzed?.source||'雷'};
      } else {
        clearStatus(enemy,'stunned');
      }
      enemy.immune=!enemy.stunned;
      log(enemy.name+' 受控，本回合无法行动');
      return;
    }
    enemy.immune=false;
    const intent=threat(enemy);
    if (intent.kind==='charge') return resolveCharge(enemy,intent);
    if (intent.kind==='storm') {
      const p=intent.position;
      face(enemy,p);
      animate(enemy,'attack');
      discharge(intent);
      return;
    }
    if (intent.kind==='escape') {
      travel(enemy,intent.path);
      const text=enemy.name+' 躲入水面，扑灭了灼烧';
      log(text);
      feedback({kind:'escape',unitId:enemy.id,pos:at(enemy),text,color:colors.水});
      return;
    }
    const target=state.units.find(u=>u.id===intent.targetId);
    if (!target) return;
    const a=at(enemy), b=at(target);
    if (intent.kind==='attack') {
      face(enemy,b);
      animate(enemy,'attack');
      applyHit(target,intent.raw,enemy.name || '敌人',intent.guarded);
      return;
    }
    if (intent.kind==='blocked' && field?.hitCover?.(a,b)) {
      animate(enemy,'attack');
      const text=enemy.name+' 的攻击被岩墙挡下';
      feedback({kind:'cover',unitId:enemy.id,pos:a,text,color:colors.岩});
      log(text);
      return;
    }
    // Choose an accessible firing position using the entire connected area,
    // then follow only the first two steps. This allows detours around walls.
    const cells=[...reachable(enemy,Infinity).values()].filter(c=>c.d);
    const heroes=living('player').map(at);
    const aims=cells.filter(c=>heroes.some(p=>distance(c,p)<=intent.range && !blocked(c,p)));
    const candidates=aims.length?aims:cells;
    const score=c=>c.d+c.fires*4+(aims.length?0:distance(c,b)*2);
    candidates.sort((p,q)=>score(p)-score(q) || distance(p,b)-distance(q,b));
    const next=candidates[0];
    if (next && (aims.length || distance(next,b)<intent.distance || burning(a))) {
      travel(enemy,next.path.slice(0,2));
    }
  }
  function refresh() {
    if (levelId==='thunderbend' && field.bend.freed) return finish(true);
    if (!living('enemy').length) return finish(true);
    if (!living('player').length) return finish(false);
    if (!canAct(state.selected)) state.selected=living('player').find(canAct) || living('player')[0];
    updateThreats();
    preview();
    onState(state);
  }
  function shareFood() {
    const allies=living('player');
    for (const giver of allies) {
      if (giver.bondMethod!=='喂养') continue;
      for (const ally of allies) {
        if (distance(at(giver),at(ally))!==1 || !(ally.hp<ally.maxHp)) continue;
        const amount=Math.min(8,ally.maxHp-ally.hp);
        ally.hp+=amount;
        const text=giver.name+' 分享果实，'+ally.name+' 恢复生命 +'+amount;
        log(text);
        feedback({kind:'heal',text,unitId:ally.id,sourceId:giver.id,amount,pos:at(ally),color:'#8ef0be'});
      }
    }
  }
  function endTurn() {
    if (!state.active || state.turn!=='player') return false;
    state.turn='enemy';
    if(state.pendingBolt){
      const {position}=state.pendingBolt;
      discharge(forecastBolt(state.pendingBolt));
      state.pendingBolt=null;
      // Conduction may operate a bridge. The combat seal still needs a
      // direct strike. Do not give a defeated enemy its scheduled action.
      const seals=state.seals.filter(seal=>matchesSeal(seal,position,{element:'雷',id:'skybolt'}));
      const sealsWon=seals.length>0&&seals.length===state.seals.filter(s=>!s.active).length;
      if(seals.length)resolveAction({seals,sealsWon},false);
      if(!state.active)return true;
      if(!living('enemy').length||!living('player').length||levelId==='thunderbend'&&field.bend.freed){
        refresh();return true;
      }
    }
    for (const enemy of living('enemy')) if (enemy.hp>0 && living('player').length) enemyAction(enemy);
    if (levelId==='thunderbend' && field.bend.freed) {finish(true);return true;}
    for (const u of living()) if (burning(at(u))) applyHit(u,fireDamage,'燃烧');
    shareFood();
    // Let active flames consume adjacent brush between turns.  The same field
    // object is shared with exploration, so a player who ignites a thicket and
    // leaves the fight will see the changed route when they return.
    const fireBefore = field?.burning?.length || 0;
    field?.tick?.({spread:true});
    const fireAfter = field?.burning?.length || 0;
    if (fireAfter > fireBefore) log(`火势蔓延至 ${fireAfter - fireBefore} 格植被`);
    tickStatuses();
    for (const u of state.units) u.used.clear();
    state.turn='player';
    if (living('enemy').length && living('player').length) {
      state.round++;
      state.ap=state.maxAP;
    }
    refresh();
    return true;
  }
  function select(id) {
    const unit=state.units.find(u=>u.id===id);
    if (!canAct(unit)) return false;
    state.selected=unit;
    preview();
    onState(state);
    return true;
  }
  function setTerrain(pos,value) {
    if (!pos || !state.active) return false;
    const p=cell(pos);
    if (!inBounds(p.x,p.z)) return false;
    if (value) state.terrain.set(key(p),{state:value});
    else state.terrain.delete(key(p));
    field?.set?.(p.x,p.z,value);
    updateThreats();
    preview();
    onState(state);
    return true;
  }
  function clearRock(pos) {
    if (!pos) return false;
    const p=cell(pos);
    return terrainAt(p.x,p.z)==='rock' && setTerrain(p,'');
  }
  function finish(won) {
    if (!state.active) return false;
    state.active=false;
    state.result={won,round:state.round,levelId:state.levelId};
    state.pendingBolt=null;
    state.threats=[];
    state.preview={mode:'move',cells:[],skill:null,check:null};
    feedback({kind:won?'victory':'defeat',text:won?'战斗胜利':'队伍已退出战斗',color:won?'#8ef0be':'#ff6f83'});
    cleanup();
    onEnd(won,state);
    return true;
  }
  function resetLevel(config={}) {
    if (battleGroup.parent) cleanup();
    scene.add(battleGroup);
    state.terrain.clear();
    state.units.length=0;
    state.logs.length=0;
    const origin=levelId==='thunderbend'?bend:levelId==='final'?{x:11,z:5}:cell(player?.position || {x:0,z:0});
    Object.assign(bounds,{minX:origin.x-8,maxX:origin.x+8,minZ:origin.z-6,maxZ:origin.z+6});
    const preset=config.positions||positions;
    const allies=config.party||party, foes=config.enemies||enemies;
    if (config.field) field=config.field;
    if (config.heightAt) heightAt=config.heightAt;
    const ap=Number(config.initialAP??initialAP);
    Object.assign(state,{active:true,pendingBolt:null,turn:'player',round:1,maxAP:ap,ap,result:null,levelId:config.levelId??levelId,
      seals:(config.seals??seals).map(seal=>({...seal,active:!!seal.active})),sealsWon:false,
      feedback:null,feedbackHistory:[]});
    allies.forEach((d,i)=>actor(d,'player',preset.party?.[i] || {x:origin.x+i*2-allies.length+1,z:origin.z+2}));
    foes.forEach((d,i)=>actor(d,'enemy',preset.enemies?.[i] || {x:origin.x+i*2-foes.length+1,z:origin.z-2-(i%2)}));
    for (const rock of living('player').filter(u=>u.type==='岩' && u.evolved)) {
      for (const friend of living('player')) if (friend!==rock) {
        friend.shield=15;
        friend.cover=true;
      }
    }
    // Face the nearest opposing unit at the start of the encounter. This
    // gives every partner a readable battle stance before the first order.
    for (const unit of state.units) {
      const target=state.units.filter(other=>other.team!==unit.team && other.hp>0)
        .sort((a,b)=>distance(at(unit),at(a))-distance(at(unit),at(b)))[0];
      if (target) face(unit,at(target));
    }
    state.selected=living('player')[0] || null;
    updateThreats();
    preview();
    onState(state);
    return state;
  }
  resetLevel();
  return {state,select,preview,previewSkill,check,moveTo,useSkill,endTurn,update,finish,resetLevel,
    loadLevel:resetLevel,setPresetParty:preset=>resetLevel({party:preset}),clearRock,setTerrain,
    getPreview:()=>state.preview,getFeedback:()=>state.feedback,getFeedbackHistory:()=>state.feedbackHistory,
    getThreats:()=>state.threats};
}

