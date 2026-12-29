import { shapeCompanion, shapeSentry } from './rangerCompanions.js';
import { dress } from './creatureCoat.js';
import { EVOLUTION_RULES } from './progression.js';

const TYPE_COLOR = {火:'#ff7b61',水:'#63c9ff',雷:'#ffe272',冰:'#9be7ff',岩:'#c5a477',风:'#b5f4df',稀有:'#e7b8ff',敌:'#ad5764'};
const TYPE_ALIAS = {fire:'火',water:'水',lightning:'雷',ice:'冰',rock:'岩',wind:'风',enemy:'敌'};
// Species accents keep the silhouettes readable at the tactical camera's
// distance. The body colours stay friendly and bright, while the accents are
// reserved for horns, tails, rings and the small interaction badge.
const SPECIES_STYLE = {
  emberling: { body:'#f36f55', accent:'#ffd16a', ring:'#ff9b62' },
  emberfox: { body:'#f36f55', accent:'#ffe08a', ring:'#ff9b62' },
  brookit: { body:'#55bde8', accent:'#b7f3ff', ring:'#72e5ff' },
  brookwarden: { body:'#4eaed8', accent:'#d5fbff', ring:'#72e5ff' },
  voltkit: { body:'#f2c94c', accent:'#fff7a5', ring:'#ffe272' },
  voltlynx: { body:'#e7ba36', accent:'#fff7a5', ring:'#ffe272' },
  frosthorn: { body:'#8fcfe0', accent:'#e8fbff', ring:'#bcecff' },
  frostmane: { body:'#79bfd7', accent:'#f0ffff', ring:'#bcecff' },
  mossback: { body:'#aa8966', accent:'#dce9ae', ring:'#c4a678' },
  stonebloom: { body:'#a68160', accent:'#e8f2bb', ring:'#c4a678' },
  galeowl: { body:'#9ac6b8', accent:'#e9fff6', ring:'#b5f4df' },
  stormwing: { body:'#83b8ae', accent:'#f0fff8', ring:'#b5f4df' },
  moonhare: { body:'#c9b5de', accent:'#ffe9ff', ring:'#e7b8ff' }
};
export const MAX_PARTY_SIZE = 3;
const traits = {
  emberling: ['#ffd16a','余烬亲和','攻击燃烧区域内的目标时伤害 +8','warm','它在草丛间寻找干枝，尾巴上冒出星火。','它可以烧掉挡路的藤蔓。'],
  brookit: ['#b7f3ff','潮涌','攻击湿地上的目标时伤害 +6','curious','它低下头，用角上的露水画出一圈涟漪。','它能制造积水，也能帮助队伍渡河。'],
  voltkit: ['#fff7a5','静电尾','攻击湿地上的目标时伤害 +8','restless','它的尾巴掠过水面，几道电光沿着水波跳跃。','它能激活遗迹中的雷电机关。'],
  frosthorn: ['#e1fbff','踏霜','在冰面上移动距离 +2 格','calm','它在河边轻轻跺脚，冰面上留下浅浅的蹄印。','它能把河面冻结成可通行的冰桥。'],
  mossback: ['#d8e5ae','苔壳','每次受到的伤害 -4','steady','你靠近时，它把背壳转向你，壳上的小花晃了晃。','它可以移开岩石并制造掩体。'],
  galeowl: ['#e6fff6','借风','移动距离 +1 格','playful','它乘着上升气流，轻松追上飞奔的伙伴。','它能跨越沟壑并把敌人推入危险区域。'],
  thunderhart: ['#ffdf83','踏电','冲刺落在水面时护盾补至 20 点','calm','两道金线从枝角垂到河岸。','落雷前，记得先离开水面。'],
  moonhare: ['#f2d9ff','月听','感知隐藏通道','dreamy','月茸竖起长耳，静静听着遗迹深处的回声。','它能感知遗迹里的隐藏通道。']
};
export const CREATURE_PROFILES = Object.fromEntries(EVOLUTION_RULES.map(rule => {
  const [accent, passive, passiveLabel, behavior, approach, explore] = traits[rule.from];
  return [rule.from, { type:rule.type, accent, passive, passiveLabel, behavior,
    evolution:rule.to, evolutionLabel:rule.name, evolutionLevel:rule.level,
    guide:{approach, feed:'它接受了食物，再喂一次就能建立信任。', explore} }];
}));
const enemyProfile = {type:'敌', accent:'#ff555f', guide:{}};
export const PRESET_TEAMS = {
  balanced: { label: '林间均衡', members: ['emberling', 'brookit', 'mossback'] },
  stormpath: { label: '暴雨连锁', members: ['brookit', 'voltkit', 'galeowl'] },
  frostgate: { label: '霜桥侧袭', members: ['frosthorn', 'galeowl', 'emberling'] },
  wildguard: { label: '荒野护卫', members: ['mossback', 'emberling', 'brookit'] },
  ruinrescue: { label: '遗迹营救', members: ['emberling', 'brookit', 'galeowl'] }
};

export function getCreatureProfile(creature = {}) {
  const type = creature.type || creature.element;
  if (type === '敌' || type === 'enemy') return enemyProfile;
  return CREATURE_PROFILES[creature.id] ||
    Object.values(CREATURE_PROFILES).find(p => p.evolution === creature.id || p.type === (TYPE_ALIAS[type] || type)) ||
    CREATURE_PROFILES.mossback;
}

// Build at a consistent local scale. The root holds the gameplay position and
// ground ring. Only the inner rig bobs, so an attack never changes its cell.
export function createCreatureAvatar(THREE, creature = {}, options = {}) {
  const profile = getCreatureProfile(creature);
  const type = profile.type, hostile = type === '敌';
  const style = SPECIES_STYLE[creature.id] || SPECIES_STYLE[profile.evolution] || {};
  const color = style.body || creature.color || TYPE_COLOR[type];
  const speciesAccent = style.accent || profile.accent;
  const scale = options.scale || .78;
  const root = new THREE.Group();
  root.name = 'creature-' + (creature.id || creature.name || 'wild');
  if (options.position) root.position.copy(options.position);
  const model = new THREE.Group();
  model.scale.setScalar(scale);
  root.add(model);
  const crown = new THREE.Group();
  model.add(crown);
  const legs=[], ears=[], wings=[], tailParts=[], eyes=[], paws=[],fxMeshes=[];
  const head = new THREE.Group();
  model.add(head);
  const body = hostile ? shapeSentry(THREE,creature,model,head,legs,eyes)
    : shapeCompanion(THREE,profile.evolution==='stormcrown'?'霆':type,model,head,crown,{legs,eyes,ears,wings,tailParts});
  // The local flower stays with the creature in portraits, the field and combat.
  if(creature.markHue){
    const petal=new THREE.SphereGeometry(1,9,6)
    const pigment=new THREE.MeshStandardMaterial({color:creature.markHue,emissive:creature.markHue,emissiveIntensity:.46})
    const blossom=new THREE.Group()
    blossom.position.set(.38,.47,.38)
    blossom.rotation.set(-.32,.39,.17)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,part=new THREE.Mesh(petal,pigment)
      part.scale.set(.074,.135,.043)
      part.position.set(-.115*Math.sin(a),.115*Math.cos(a),0)
      part.rotation.z=a;blossom.add(part)
    }
    const core=new THREE.Mesh(petal,new THREE.MeshBasicMaterial({color:'#fff6b5'}))
    core.scale.setScalar(.081);core.position.z=.047;blossom.add(core);head.add(blossom)
  }
  const glow = new THREE.MeshBasicMaterial({color:hostile?'#ff4255':profile.accent});
  const badge = new THREE.Mesh(new THREE.OctahedronGeometry(1),glow);
  badge.position.set(0,hostile?1.95:2.15,.27);
  model.add(badge);
  badge.userData.baseY = badge.position.y;
  badge.visible = hostile || !!options.wild;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.7*scale,.038*scale,5,hostile?4:24),
    new THREE.MeshBasicMaterial({color:hostile?'#ff4255':(style.ring || color),transparent:true,opacity:.48}));
  ring.rotation.x=-Math.PI/2;
  ring.position.y=.04;
  root.add(ring);
  // Leave the face and silhouette unobstructed during evolution.
  const auraColor=hostile?'#ff4255':(style.ring || TYPE_COLOR[type] || profile.accent || color);
  const aura = new THREE.Mesh(new THREE.RingGeometry(.72*scale,.91*scale,24),
    new THREE.MeshBasicMaterial({color:auraColor,transparent:true,opacity:.10,depthWrite:false}));
  aura.rotation.x=-Math.PI/2;
  aura.position.y=.03;
  aura.visible=false;
  root.add(aura);
  // Element motes give each companion a readable identity at exploration
  // distance. They are tiny pieces of the same low-poly language as the
  // creature, arranged as a slow orbit instead of a flat icon or text cue.
  const fxGroup = new THREE.Group();
  fxGroup.name = 'elemental-motes';
  model.add(fxGroup);
  if (!hostile) {
    const fxColor = TYPE_COLOR[type] || speciesAccent;
    const fxGeometry = type === '风' ? new THREE.TorusGeometry(.12,.018,5,12) :
      type === '火' ? new THREE.ConeGeometry(.075,.2,5) :
      type === '岩' ? new THREE.DodecahedronGeometry(.09,0) :
      type === '雷' ? new THREE.OctahedronGeometry(.09,0) :
      new THREE.IcosahedronGeometry(.085,0);
    const fxMaterial = new THREE.MeshStandardMaterial({ color:fxColor, emissive:fxColor, emissiveIntensity:.8, roughness:.38, metalness:.04, transparent:true, opacity:.78 });
    for (let i=0;i<3;i++) {
      const mote = new THREE.Mesh(fxGeometry,fxMaterial);
      const phase = i*Math.PI*2/3;
      mote.position.set(Math.cos(phase)*(.72+i*.045),.74+(i%2)*.2,Math.sin(phase)*(.72+i*.045));
      mote.userData.phase=phase;
      mote.userData.baseY=mote.position.y;
      fxGroup.add(mote);fxMeshes.push(mote);
    }
  }
  // A very soft ground bloom makes the feet sit in the scene's cool mist and
  // helps the warm elemental colours separate from the forest floor.
  const groundGlow = new THREE.Mesh(new THREE.CircleGeometry(.82*scale,24),new THREE.MeshBasicMaterial({color:auraColor,transparent:true,opacity:.045,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  groundGlow.rotation.x=-Math.PI/2;groundGlow.position.y=.035;root.add(groundGlow);
  const hp = creature.hp ?? creature.baseHp ?? 100;
  root.userData = {
    creatureId:creature.id, creatureName:creature.name, type:creature.type || creature.element || type,
    isCreatureActor:true, hostile, state:'idle', home:options.home?.clone?.() || root.position.clone(),
    hp, maxHp:creature.maxHp ?? creature.baseHp ?? hp, recruited:!!options.recruited,
    wild:!hostile && !!options.wild, trust:options.trust || 0, interactionCount:0,
    bob:Math.random()*Math.PI*2, idleTime:0, hitTime:0, happyTime:0, attackTime:0, abilityTime:0,
    profile, passive:profile.passive, passiveLabel:profile.passiveLabel, baseModelScale:scale,
    speciesStyle:style,coat:dress(model),
    evolution:profile.evolution, evolutionLabel:profile.evolutionLabel, guide:profile.guide,
    ring, baseRingColor:ring.material.color.clone(), aura, groundGlow, profileBadge:badge, parts:{model,body,head,ears,wings,tailParts,legs,eyes,paws,badge,crown,aura,fxGroup,fxMeshes,groundGlow}
  };

  return setCreatureEvolution(root, creature.level ?? (creature.evolved || creature.id===profile.evolution ? profile.evolutionLevel : 1));
}

export function setCreatureEvolution(actor, level = 1) {
  if (!actor?.userData?.isCreatureActor) return actor;
  const u = actor.userData;
  const stage = u.hostile ? 1 : level >= 5 ? 3 : level >= u.profile.evolutionLevel ? 2 : 1;
  if (u.evolutionStage === stage) return actor;
  u.evolutionStage = stage;
  const {badge,crown,aura,model} = u.parts;
  crown.visible = stage > 1;
  crown.scale.setScalar(stage === 3 ? 1.1 : 1);
  badge.visible = u.hostile || u.wild || stage > 1;
  const badgeSize = .08 + .02*stage;
  badge.scale.set(badgeSize,1.5*badgeSize,badgeSize);
  aura.visible = !u.hostile && stage > 1;
  aura.scale.setScalar(stage === 3 ? 1.1 : 1);
  // Evolution reads at a glance in the shared 3D world. The silhouette grows,
  // its ground ring brightens, and the aura becomes stronger at the final stage.
  const baseScale = u.baseModelScale || .78;
  model.scale.setScalar(baseScale * (stage === 3 ? 1.16 : stage === 2 ? 1.07 : 1));
  u.ring.material.color.set(stage === 3 ? '#fff0a3' : stage === 2 ? u.profile.accent : u.baseRingColor);
  // Keep the evolution colour available while a hit flash temporarily turns
  // the ring white. This gives the player an immediate, readable reaction
  // without losing the creature's normal identity on the next frame.
  u.ringRestColor = u.ring.material.color.clone();
  u.ringOpacity = u.hostile ? .72 : stage === 3 ? .68 : stage === 2 ? .56 : .42;
  u.ring.material.opacity = u.ringOpacity;
  badge.userData.evolutionStage = stage;
  return actor;
}

export function updateCreatureAvatar(actor, elapsed, dt = .016) {
  if (!actor?.userData?.isCreatureActor) return;
  const u = actor.userData;
  const {model,head,wings,eyes,legs,badge,tailParts,aura,ears,paws,fxMeshes,groundGlow} = u.parts;
  const moving = u.state === 'move';
  const happy = u.state === 'happy';
  const ability = u.state === 'ability';
  const behavior = u.profile.behavior;
  const water=behavior==='curious', volt=behavior==='restless', fire=behavior==='warm';
  const rock=behavior==='steady', hare=behavior==='dreamy';
  u.bob += dt * (moving ? 8 : ability ? 6.2 : behavior==='restless' ? 4.7 : behavior==='steady' ? 1.9 : 3);
  u.idleTime = u.state === 'idle' ? u.idleTime+dt : 0;
  const wave = Math.sin(u.bob);
  // Express anticipation and impact on the visual joints only. The logical
  // root, collision cells and facing rules are all owned by the controller.
  const attack=u.state==='attack'?Math.min(1,(u.attackTime+dt)/.28):0;
  const windup=attack<.28?Math.sin(attack/.28*Math.PI):0;
  const strike=attack>.28?Math.sin((attack-.28)/.72*Math.PI):0;
  const recoil=u.state==='hit'?Math.sin(Math.PI*Math.min(1,(u.hitTime+dt)/.25)):0;
  const cast=ability?Math.sin(Math.PI*Math.min(1,(u.abilityTime+dt)/(u.abilityDuration||.9))):0;
  const idle=Math.min(1,u.idleTime*.9);
  const glance=idle*Math.pow(Math.max(0,Math.sin(u.bob*.41)),4);
  const breathe=wave*(volt?.034:rock?.012:.018);
  const stretch=breathe-.13*windup-.12*recoil+.086*cast+.08*strike;
  const size=u.baseModelScale*(u.evolutionStage===3?1.16:u.evolutionStage===2?1.07:1);
  model.scale.set(size*(1-.48*stretch),size*(1+stretch),size*(1-.17*stretch));
  u.coat.beat.value=u.bob*(fire?2.65:volt?1.79:.92);
  u.coat.hit.value=recoil*recoil;
  u.coat.charge.value=cast+strike+glance*(volt?.24:.045);
  u.finSpread=(u.finSpread||0)+((u.wading?1:0)-(u.finSpread||0))*(1-Math.exp(-6*dt));
  // A brief warm-white flash makes damage readable from the tactical camera.
  // The model still performs its existing recoil animation, so this is a
  // visual response layered on top of the same gameplay event.
  if (u.state === 'hit') {
    u.ring.material.color.set('#fff1d0');
    u.ring.material.opacity = Math.min(1, (u.ringOpacity || .6) + .34);
    if (u.aura && u.evolutionStage <= 1) {
      u.aura.visible = true;
      u.aura.material.opacity = .22;
    }
  } else {
    if (u.ringRestColor) u.ring.material.color.copy(u.ringRestColor);
    if (u.aura && u.evolutionStage <= 1) u.aura.visible = false;
  }
  const stride = moving ? Math.sin(u.bob*1.5) : 0;
  const blink = idle ? Math.max(0,1-Math.abs((u.idleTime+u.bob*.053)%4.8-4.61)/.116) : 0;
  model.position.y = wings.length ? .13+.088*wave : Math.abs(stride)*(hare||behavior==='calm'?.178:.066);
  model.position.y += cast*(rock?.035:.115)+strike*.09;
  head.rotation.y = Math.sin(u.bob*.68)*.085+glance*(fire?.68:u.hostile?.21:.34);
  head.rotation.x = (u.hostile ? .061 : -.133) + wave*(rock ? .1 : .045)+
    glance*(rock?.32:volt?-.21:water?.19:-.065)+windup*.304-(rock||u.hostile?-.154:.216)*strike+
    cast*(rock?.318:-.247)+recoil*.176;
  head.rotation.z = wave*(water ? .099 : happy ? .13 : 0)+glance*(hare?.227:.044);
  legs.forEach((leg,i)=>{
    const diagonal=legs.length===4 ? i===0 || i===3 : i%2===0;
    const front=u.hostile?i%3===0:i%2===0;
    leg.rotation.x=(diagonal ? 1 : -1)*stride*(u.hostile?.29:.49)+
      (front?-1:1)*(strike*.44+cast*(rock?.14:volt?.54:.226))+recoil*(front?.41:-.16);
    if(volt&&front)leg.rotation.z=(i?1:-1)*(strike*.32-recoil*.35);
  });
  wings.forEach((wing,i) => wing.rotation.z = (i ? 1 : -1)*(Math.sin(u.bob*2.6)*(happy ? .95 : .55)+cast*.47-strike*.52));
  ears.forEach((ear,i)=>{
    const twitch = hare ? Math.sin(u.bob+i)*.19 : wave*.046;
    ear.rotation.z = ear.userData.rest + (i ? 1 : -1)*(twitch+(happy ? .16 : 0)-recoil*.43);
    ear.rotation.x = water ? .18*Math.sin(u.bob*1.4+i*.35)+.17*u.finSpread+.22*cast : -strike*.53+.17*glance;
    ear.rotation.y = water ? (i?1:-1)*(.24-.418*u.finSpread-.29*cast) : 0;
  });
  paws.forEach((paw,i)=>{
    const lift = happy && i===1 ? .48 + wave*.1 : 0;
    paw.position.y = .78+lift;
    paw.rotation.z = (i ? 1 : -1)*(.42+lift*2);
    paw.rotation.x = (i ? 1 : -1)*stride*.62;
  });
  eyes.forEach(eye => eye.scale.y = Math.max(.015,1-.99*blink-.85*recoil-.27*strike)*eye.userData.open);
  tailParts.forEach(tail => {
    tail.rotation.y=Math.sin(u.bob*1.36)*(water?.242+.219*u.finSpread:.146);
    tail.rotation.z=Math.sin(u.bob*1.12)*(water?.29:.187);
    tail.rotation.x=(fire?.087:.148)*Math.sin(u.bob*1.52)-.37*strike+.13*cast-.25*recoil;
  });
  if (u.creatureId==='voltkit' || u.creatureId==='voltlynx') {
    const pulse=.5+.5*Math.sin(u.bob*3.4);
    u.ring.material.opacity=Math.min(1,(u.ringOpacity||.6)+pulse*.18);
  }
  if (u.creatureId==='mossback' || u.creatureId==='stonebloom') {
    // The back flower and horn crown share the same gentle sway as a grazing
    // animal, making the rock companion feel softer and more approachable.
    u.parts.crown.rotation.z=Math.sin(u.bob*.8)*.035;
  }
  badge.position.y = badge.userData.baseY + (u.evolutionStage>1 ? .3 : 0) + wave*.055;
  badge.rotation.y += dt*1.5;
  if (aura.visible) {
    aura.material.opacity = .055 + (u.evolutionStage===3 ? .06 : .03) * (wave+1) + cast*.15;
    aura.scale.setScalar((u.evolutionStage===3?1.1:1) + cast*.24 + strike*.11);
  }
  if (fxMeshes?.length) {
    const fxPulse=.64+.36*Math.sin(u.bob*1.45);
    fxMeshes.forEach((m,i)=>{
      const phase=(m.userData.phase||0)+u.bob*.08;
      const element=u.type;
      const radius=(element==='火'?.61:element==='水'?.68:element==='雷'?.74:element==='冰'?.72:.72)+i*.045;
      m.position.x=Math.cos(phase)*radius;
      m.position.z=Math.sin(phase)*radius;
      m.position.y=m.userData.baseY+Math.sin(u.bob*1.9+phase)*.12 + cast*(.1+i*.025);
      m.rotation.x+=dt*(1.5+i*.25);m.rotation.y+=dt*(1.9+i*.18);
      const flare=cast*(element==='雷'?1.1:element==='火'?1.35:.82)+strike*.4;
      m.scale.setScalar(.62+fxPulse*.28+flare);
      if (m.material?.emissiveIntensity!=null) m.material.emissiveIntensity=.56+fxPulse*.48;
    });
  }
  if (groundGlow) {
    groundGlow.material.opacity=.034+(.018*(wave+1));
    groundGlow.scale.setScalar(1+.035*wave);
  }
  u.ring.material.opacity = u.state === 'hit'
    ? Math.min(1, (u.ringOpacity || .6) + .34)
    : Math.min(1, u.ringOpacity + wave*.12);
  model.rotation.z = wave*.024;
  model.rotation.x = 0;
  model.position.z = 0;
  if (u.state === 'happy') {
    u.happyTime += dt;
    model.position.y += Math.abs(Math.sin(u.happyTime*7.85))*.32;
    if (u.happyTime >= 1.2) { u.state='idle'; u.happyTime=0; }
  } else if (u.state === 'hit') {
    u.hitTime += dt;
    model.rotation.z = Math.sin(u.hitTime*29)*.21;
    model.position.z = -recoil*.266;
    if (u.hitTime >= .25) { u.state='idle'; u.hitTime=0; }
  } else if (u.state === 'attack') {
    u.attackTime = (u.attackTime || 0)+dt;
    model.rotation.x = .165*strike-.09*windup;
    model.position.z = strike*(u.hostile?.488:.368)-.113*windup;
    if (u.attackTime >= .28) {u.state='idle';u.attackTime=0;}
  } else if (u.state === 'ability') {
    u.abilityTime = (u.abilityTime || 0) + dt;
    const pulse = .5 + .5 * Math.sin(u.abilityTime * 11);
    u.ring.material.opacity = Math.min(1, u.ringOpacity + .3 * pulse);
    u.ring.scale.setScalar(1 + .08 * pulse);
    if (u.aura) {
      u.aura.visible = true;
      u.aura.material.opacity = .10 + .10 * pulse;
      u.aura.scale.setScalar(1 + .16 * pulse);
    }
    if (u.abilityTime >= (u.abilityDuration || .9)) {
      u.state = 'idle';
      u.abilityTime = 0;
      u.ring.scale.setScalar(1);
      if (u.aura && u.evolutionStage <= 1) u.aura.visible = false;
    }
  } else {
    u.attackTime = 0;
  }
}

// Exploration actions have a short, readable world response. Callers use this
// when a companion's elemental affinity actually changes a route or interaction.
export function markCreatureAbility(actor, duration = .9) {
  if (!actor?.userData?.isCreatureActor || actor.userData.hostile) return false;
  actor.userData.state = 'ability';
  actor.userData.abilityTime = 0;
  actor.userData.abilityDuration = duration;
  return true;
}

export function updateFollowers(followers = [], player, dt = .016, options = {}) {
  if (!player) return;
  player.userData?.animate?.(dt);
  const spacing = options.spacing || 1.54;
  const sn = Math.sin(player.rotation.y), cs = Math.cos(player.rotation.y);
  followers.forEach((actor,i) => {
    if (!actor?.userData?.isCreatureActor) return;
    // Two flankers and one scout ahead leave the follow camera's centre clear.
    const rank = [[1],[1,-1],[1,-1,-1.88]][followers.length-1];
    const side = spacing*(rank?.[i] ?? i);
    const behind = spacing * ([.39,.08,-1.08][i] ?? 1);
    const slot={x:player.position.x+cs*side-sn*behind,z:player.position.z-sn*side-cs*behind};
    const goal=options.placement?.(actor,i,slot) || slot;
    const dx=goal.x-actor.position.x, dz=goal.z-actor.position.z;
    const idleYaw=goal.yaw ?? player.rotation.y;
    const d = Math.hypot(dx,dz);
    const spawned = !actor.userData.formationReady;
    if(spawned){
      actor.userData.formationReady=true;
      actor.userData.ring.visible=false;
      actor.userData.groundGlow.visible=false;
      actor.userData.parts.fxGroup.visible=false;
    }
    let desiredYaw=idleYaw;
    if (d > .1) {
      const step = spawned || d>10 ? 1 : Math.min(1,dt*6,(options.speed || 6.4)*dt/d);
      actor.position.x += dx*step;
      actor.position.z += dz*step;
      desiredYaw=Math.atan2(dx,dz);
    }
    const u = actor.userData;
    if (u.state==='ability' && u.lookAtPoint){
      const tx=u.lookAtPoint.x-actor.position.x,tz=u.lookAtPoint.z-actor.position.z;
      if(Math.hypot(tx,tz)>.05)desiredYaw=Math.atan2(tx,tz);
    } else u.lookAtPoint=null;
    const yaw=desiredYaw-actor.rotation.y, speed=u.lookAtPoint?24:d>.1?17:5;
    actor.rotation.y+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*(1-Math.exp(-speed*dt));
    if(spawned || d>10)actor.rotation.y=idleYaw;
    if (options.heightAt) actor.position.y = options.heightAt(actor.position.x,actor.position.z);
    if (u.state==='idle' || u.state==='move') u.state=d>.1 ? 'move' : 'idle';
  });
}

export function createPartyActors(THREE, world, party = [], options = {}) {
  const source = Array.isArray(party) ? party.slice(0, MAX_PARTY_SIZE) : [];
  const actors = source.map((creature, slot) => {
    const actor = createCreatureAvatar(THREE, creature, { recruited: true, scale: options.scale || .9, position: options.position?.clone?.() || new THREE.Vector3() });
    actor.userData.partySlot = slot;
    actor.userData.party = true;
    if (world) world.add(actor);
    return actor;
  });
  return actors;
}

export function getPresetParty(catalog, presetId = 'balanced') {
  const preset = PRESET_TEAMS[presetId] || PRESET_TEAMS.balanced;
  const lookup = Array.isArray(catalog) ? Object.fromEntries(catalog.map(c => [c.id, c])) : catalog || {};
  return preset.members.map(id => lookup[id]).filter(Boolean).slice(0, MAX_PARTY_SIZE).map(c => ({ ...c }));
}

export function createWildlife(THREE, world, catalog = [], options = {}) {
  const rng = options.rng || Math.random;
  const list = options.species || catalog;
  const positions = options.positions || [[5,0,10],[3,0,14],[-12,0,4],[8,0,-4]];
  return Object.values(list).slice(0,positions.length).map((creature,i) => {
    const [x,y,z] = positions[i];
    const actor = createCreatureAvatar(THREE,creature,{wild:true,scale:options.scale,position:new THREE.Vector3(x,y,z)});
    actor.userData.wander = {
      t:rng()*10, radius:options.radius ?? (.8+rng()*.6),
      speed:.45+rng()*.55, pause:.4+rng()*1.3
    };
    world?.add(actor);
    return actor;
  });
}

export function updateWildlife(actors = [], elapsed, dt = .016, bounds = null, curious = null) {
  actors.forEach(actor => {
    const u = actor?.userData;
    if (!u?.wild || u.recruited || !u.wander || !actor.visible) return;
    const w = u.wander;
    if (!u.trail && !curious?.has(actor) && (u.state==='idle' || u.state==='move')) {
      if (w.pause>0) {
        w.pause -= dt;
        u.state='idle';
      } else {
        const t = w.t;
        w.t += dt*w.speed;
        if (Math.floor(t/2) !== Math.floor(w.t/2)) w.pause=1.25;
        const dx = u.home.x + Math.sin(w.t)*w.radius - actor.position.x;
        const dz = u.home.z + Math.cos(w.t*.71)*w.radius - actor.position.z;
        const step = Math.min(1,dt*1.6);
        actor.position.x += dx*step;
        actor.position.z += dz*step;
        u.state = Math.hypot(dx,dz)>.04 ? 'move' : 'idle';
        if (u.state==='move') actor.rotation.y = Math.atan2(dx,dz);
      }
    }
    if (bounds) {
      actor.position.x=Math.max(bounds.minX,Math.min(bounds.maxX,actor.position.x));
      actor.position.z=Math.max(bounds.minZ,Math.min(bounds.maxZ,actor.position.z));
    }
    updateCreatureAvatar(actor,elapsed,dt);
  });
}

export function markCreatureHit(actor) { if (actor?.userData) { actor.userData.state = 'hit'; actor.userData.hitTime = 0; } }

export function interactWithWildCreature(actor, action = 'observe') {
  if (!actor?.userData?.wild) return { ok: false, message: '这只伙伴已经加入队伍。' };
  const u = actor.userData;
  u.interactionCount = (u.interactionCount || 0) + 1;
  if (action === 'observe') return { ok: true, action, trust: u.trust || 0, guide: u.guide, passive: u.passive, message: u.guide?.approach || '野生生物注意到了你，先观察它的行动。' };
  if (action === 'feed') {
    u.trust = Math.min(100, (u.trust || 0) + 35);
    u.state = 'happy'; u.happyTime = 0;
    return { ok: true, action, trust: u.trust, canRecruit: u.trust >= 70, guide: u.guide, passive: u.passive, message: u.trust >= 70 ? '它放下戒心，愿意成为伙伴。' : (u.guide?.feed || '它接受了食物，但还在犹豫。') };
  }
  if (action === 'challenge') { u.state = 'alert'; return { ok: true, action, trust: u.trust || 0, canRecruit: false, guide: u.guide, passive: u.passive, message: '野生生物摆出战斗姿态。' }; }
  return { ok: false, message: '未知的互动方式。' };
}

export function recruitWildCreature(actor, followers = [], world = null, options = {}) {
  if (!actor?.userData?.wild) return { followers, recruited: false };
  if (followers.length >= (options.maxPartySize || MAX_PARTY_SIZE)) return { followers, recruited: false, reason: 'party-full' };
  actor.userData.profileBadge.visible = actor.userData.evolutionStage > 1;
  actor.userData.ring.visible=false;
  actor.userData.groundGlow.visible=false;
  actor.userData.parts.fxGroup.visible=false;
  actor.userData.wild = false; actor.userData.recruited = true; actor.userData.state = 'idle';
  if (world && actor.parent !== world) world.add(actor);
  followers.push(actor);
  return { followers, recruited: true, creatureId: actor.userData.creatureId };
}

export { createRanger } from './ranger.js';
