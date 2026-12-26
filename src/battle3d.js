/* Lightweight in-place 3D tactical battle controller for Wildecho V0.2.
 * No separate arena is created. Units are Three.js groups placed in the existing scene.
 */
export function createTacticalBattle({THREE, scene, world, player, party, enemies, onLog=()=>{}, onState=()=>{}, onEnd=()=>{}}){
  const battleGroup = new THREE.Group(); battleGroup.name='inPlaceBattle'; scene.add(battleGroup);
  const state={active:true,turn:'player',round:1,ap:3,selected:null,units:[],terrain:new Map(),logs:[]};
  const colors={火:'#ff7b61',水:'#63c9ff',雷:'#ffe272',冰:'#9be7ff',岩:'#c5a477',风:'#b5f4df',敌:'#d67d6a'};
  const material=(c,em=0)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:em,roughness:.75});
  function actor(data,team,pos){
    const g=new THREE.Group(); g.name=`battle-${data.id}`; g.userData.battleUnitId=data.id;
    const body=new THREE.Mesh(new THREE.IcosahedronGeometry(team==='player'?.62:.7,1),material(data.color||colors[data.type]||colors.敌,.18)); body.castShadow=true; body.position.y=.8; g.add(body);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(team==='player'?.86:1,.06,8,24),new THREE.MeshBasicMaterial({color:team==='player'?'#8ef0be':'#ff8f8f',transparent:true,opacity:.85})); ring.rotation.x=-Math.PI/2; ring.position.y=.05; g.add(ring);
    const label=new THREE.Sprite(new THREE.SpriteMaterial({map:labelTexture(`${data.icon||'◆'} ${data.name}`),transparent:true,depthTest:false})); label.scale.set(2.5,.55,1); label.position.y=2.25; g.add(label);
    g.position.copy(pos); battleGroup.add(g); return {id:data.id,name:data.name,type:data.type||'敌',team,ref:data,mesh:g,hp:100,maxHp:100,ap:0,stunned:0,cover:false};
  }
  function labelTexture(text){const c=document.createElement('canvas');c.width=512;c.height=96;const x=c.getContext('2d');x.font='bold 32px sans-serif';x.fillStyle='rgba(6,18,20,.9)';if(typeof x.roundRect==='function'){x.beginPath();x.roundRect(4,4,504,88,20);x.fill()}else{x.fillRect(4,4,504,88)}x.fillStyle='#eaf7ef';x.textAlign='center';x.fillText(text,256,59);const t=new THREE.CanvasTexture(c);t.needsUpdate=true;return t}
  function line(a,b,color='#8ef0be'){const geom=new THREE.BufferGeometry().setFromPoints([a.clone().setY(.06),b.clone().setY(.06)]);const m=new THREE.Line(geom,new THREE.LineBasicMaterial({color,transparent:true,opacity:.7}));battleGroup.add(m);return m}
  function log(text){state.logs.push(text);onLog(text);onState(state)}
  function clearPreview(){for(const o of [...battleGroup.children])if(o.userData.preview)o.removeFromParent()}
  function preview(unit,range=4,color='#8ef0be'){clearPreview();for(let x=-range;x<=range;x++)for(let z=-range;z<=range;z++){if(Math.abs(x)+Math.abs(z)>range)continue;const ring=new THREE.Mesh(new THREE.RingGeometry(.38,.42,4),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.42,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(unit.mesh.position.x+x, .055, unit.mesh.position.z+z);ring.userData.preview=true;battleGroup.add(ring)}}
  function previewSkill(skill){const u=state.selected;if(!u)return;clearPreview();const range=skill?.range||7;for(const e of state.units.filter(x=>x.team==='enemy'&&x.hp>0)){if(u.mesh.position.distanceTo(e.mesh.position)<=range){const ring=new THREE.Mesh(new THREE.RingGeometry(.55,.64,16),new THREE.MeshBasicMaterial({color:colors[skill?.element]||'#ff8f8f',transparent:true,opacity:.7,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.copy(e.mesh.position).setY(.07);ring.userData.preview=true;battleGroup.add(ring)}}}
  const basePos=player?.position?.clone()||new THREE.Vector3();
  party.forEach((c,i)=>state.units.push(actor(c,'player',basePos.clone().add(new THREE.Vector3((i-1)*1.7,0,1.8)) )));
  enemies.forEach((e,i)=>state.units.push(actor(e,'enemy',basePos.clone().add(new THREE.Vector3(5+i*2,0,-3-i*1.7)) )));
  state.selected=state.units.find(u=>u.team==='player')||state.units[0];preview(state.selected);
  function select(id){const u=state.units.find(x=>x.id===id&&x.hp>0);if(!u)return false;state.selected=u;preview(u);onState(state);return true}
  function moveTo(pos){const u=state.selected;if(!u||u.team!=='player'||state.turn!=='player'||state.ap<1)return false;if(u.mesh.position.distanceTo(pos)>5)return false;u.mesh.position.x=pos.x;u.mesh.position.z=pos.z;state.ap--;log(`${u.name} 移动到新位置`);return true}
  function nearestEnemy(u){return state.units.filter(x=>x.team==='enemy'&&x.hp>0).sort((a,b)=>a.mesh.position.distanceTo(u.mesh.position)-b.mesh.position.distanceTo(u.mesh.position))[0]}
  function useSkill(skill){const u=state.selected;skill=normalizeSkill(skill,u);if(!u||u.team!=='player'||state.turn!=='player')return false;const cost=skill.cost||1;if(state.ap<cost)return false;const target=skill.targetId?state.units.find(x=>x.id===skill.targetId):nearestEnemy(u);if(!target)return false;const dist=u.mesh.position.distanceTo(target.mesh.position);if(dist>(skill.range||7))return false;state.ap-=cost;
    const elem=skill.element||u.type; let damage=skill.damage||u.ref.atk||20; const tile=state.terrain.get(`${Math.round(target.mesh.position.x)},${Math.round(target.mesh.position.z)}`);
    if(elem==='雷'){
      if(tile?.state==='water')damage+=28;
      const chain=state.units.filter(x=>x.team==='enemy'&&x.hp>0&&[...state.terrain.entries()].some(([k,v])=>v.state==='water'&&Math.abs(x.mesh.position.x-Number(k.split(',')[0]))<2.2&&Math.abs(x.mesh.position.z-Number(k.split(',')[1]))<2.2));
      chain.forEach(x=>{if(x!==target){x.hp=Math.max(0,x.hp+0-(skill.chainDamage||18));x.stunned=1;flash(x)}});
      if(tile?.state==='water'||chain.length){target.stunned=1;log(`积水导电，雷击传导至 ${Math.max(1,chain.length+1)} 个目标！`)}
    }
    if(elem==='火'){setTerrain(target.mesh.position,'fire');log('植被燃烧，形成持续伤害区域。')}
    if(elem==='水'){setTerrain(target.mesh.position,'water');log('潮涌在目标脚下制造积水。')}
    if(elem==='冰'&&tile?.state==='water'){setTerrain(target.mesh.position,'ice');log('积水冻结，河面变成可通行道路。')}
    if(elem==='风'){const dir=target.mesh.position.clone().sub(u.mesh.position).setY(0).normalize();target.mesh.position.add(dir.multiplyScalar(skill.push||2));log(`${target.name} 被风压推开。`)}
    if(elem==='岩'){u.cover=true;setTerrain(u.mesh.position,'rock');createCover(u.mesh.position);log(`${u.name} 建起岩石掩体，降低远程伤害。`)}
    target.hp=Math.max(0,target.hp-damage);flash(target);log(`${u.name} 使用 ${skill.name||elem}，造成 ${damage} 伤害。`);if(target.hp<=0){target.mesh.visible=false;log(`${target.name} 倒下。`)}if(state.units.filter(x=>x.team==='enemy'&&x.hp>0).length===0){finish(true);return true}onState(state);return true}
  function normalizeSkill(skill,u){if(Array.isArray(skill)){return {name:skill[0],icon:skill[1],cost:Number(skill[2])||1,description:skill[3],element:u?.type,damage:u?.ref?.atk||20,range:7}}return skill||{cost:1,element:u?.type,damage:u?.ref?.atk||20,range:7};}
  function flash(u){const ring=new THREE.Mesh(new THREE.RingGeometry(.9,1.15,24),new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.85,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.copy(u.mesh.position).setY(.12);battleGroup.add(ring);setTimeout(()=>ring.removeFromParent(),220)}
  function setTerrain(pos,value){const key=`${Math.round(pos.x)},${Math.round(pos.z)}`;state.terrain.set(key,{state:value,at:Date.now()});const col=value==='water'?'#63c9ff':value==='fire'?'#ff7b61':'#9be7ff';const patch=new THREE.Mesh(new THREE.CircleGeometry(1.35,16),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.35}));patch.rotation.x=-Math.PI/2;patch.position.set(Math.round(pos.x),.04,Math.round(pos.z));patch.userData.terrainKey=key;battleGroup.add(patch);onState(state)}
  function createCover(pos){const m=new THREE.Mesh(new THREE.DodecahedronGeometry(.75,0),material('#a98761'));m.position.set(pos.x,.65,pos.z);m.userData.cover=true;m.castShadow=true;battleGroup.add(m)}
  function terrainTick(u){const key=`${Math.round(u.mesh.position.x)},${Math.round(u.mesh.position.z)}`;const tile=state.terrain.get(key);if(tile?.state==='fire'&&u.hp>0){u.hp=Math.max(0,u.hp-6);flash(u);log(`${u.name} 受到燃烧区域伤害。`);if(u.hp===0)u.mesh.visible=false}}
  function enemyTurn(){state.turn='enemy';for(const e of state.units.filter(x=>x.team==='enemy'&&x.hp>0)){terrainTick(e);if(e.hp<=0)continue;if(e.stunned){e.stunned=0;log(`${e.name} 从冰冻中恢复。`);continue}const target=state.units.filter(x=>x.team==='player'&&x.hp>0).sort((a,b)=>a.mesh.position.distanceTo(e.mesh.position)-b.mesh.position.distanceTo(e.mesh.position))[0];if(!target)break;const d=e.mesh.position.distanceTo(target.mesh.position);if(d>5){e.mesh.position.x+=(target.mesh.position.x-e.mesh.position.x)*.18;e.mesh.position.z+=(target.mesh.position.z-e.mesh.position.z)*.18;log(`${e.name} 向 ${target.name} 逼近。`)}else{const dmg=target.cover?Math.max(4,(e.ref.atk||18)-8):(e.ref.atk||18);target.hp=Math.max(0,target.hp-dmg);flash(target);log(`${e.name} 攻击 ${target.name}，造成 ${dmg} 伤害。`);if(target.hp<=0){target.mesh.visible=false;log(`${target.name} 失去战斗能力。`)}}}if(state.units.filter(x=>x.team==='enemy'&&x.hp>0).length===0)return finish(true);for(const p of state.units.filter(x=>x.team==='player'&&x.hp>0))terrainTick(p);if(state.units.filter(x=>x.team==='player'&&x.hp>0).length===0)return finish(false);state.turn='player';state.round++;state.ap=3;onState(state)}
  function endTurn(){if(state.turn!=='player')return;enemyTurn()}
  function finish(won){state.active=false;clearPreview();for(const u of state.units)u.mesh.removeFromParent();battleGroup.removeFromParent();onEnd(won,state);}
  return {state,select,preview,previewSkill,moveTo,useSkill,endTurn,finish,setTerrain};
}
