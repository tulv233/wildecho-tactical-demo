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

function mat(THREE, color, emissive = false, intensity = .14) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: .67, metalness: .035, emissive: emissive ? color : '#000000', emissiveIntensity: emissive ? intensity : 0 });
  // A small clear coat catches the warm rim light from the ruin and gives the
  // creatures a painted, collectible-figure finish without using textures.
  material.clearcoat = .22;
  material.clearcoatRoughness = .28;
  return material;
}
function part(THREE, geometry, material, x, y, z, parent) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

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
  // Bodies stay matte in the forest shade. Emissive colour is reserved for
  // small elemental accents, so silhouettes remain readable over the terrain.
  const base = mat(THREE, color, false);
  const dark = mat(THREE, hostile ? '#292535' : '#13293c');
  const trim = mat(THREE, speciesAccent, true, .18);
  const cream = mat(THREE, '#fff0ca', false);
  const glow = new THREE.MeshBasicMaterial({ color: hostile ? '#ff4255' : profile.accent });
  const shapes = {
    ball: new THREE.IcosahedronGeometry(1, 1),
    plate: new THREE.DodecahedronGeometry(1, 0),
    tip: new THREE.ConeGeometry(1, 2, 5),
    gem: new THREE.OctahedronGeometry(1),
    slab: new THREE.BoxGeometry(2, 2, 2)
  };
  function add(shape, material, x,y,z, sx,sy,sz, parent=model) {
    const mesh = part(THREE, shapes[shape], material, x,y,z,parent);
    mesh.scale.set(sx,sy,sz);
    return mesh;
  }
  const legs=[], ears=[], wings=[], tailParts=[], eyes=[], paws=[];
  const fxMeshes=[];
  const sides = [-1,1];
  const armor = hostile && !!creature.armor;
  const ranged = hostile && creature.range > 1;
  const wide = armor || type === '岩';
  const body = add(hostile ? 'plate' : 'ball',base, 0,.78,0, wide ? .71:.51,.56,wide ? .64:.54);
  for (const s of sides) {
    legs.push(add(hostile?'slab':'plate',hostile?dark:base, s*(wide ? .32:.23),.21,.08, wide ? .23:.17,.22,.23));
  }
  const head = new THREE.Group();
  head.position.set(0, wide ? 1.25 : 1.37, wide ? .35 : .16);
  model.add(head);
  if (hostile) {
    // A dark visor and pointed red eyes identify hostiles even without colour cues.
    add('slab', dark, 0,0,0, .44,.27,.34, head);
    add('plate', base, 0,.24,-.03, .55,.28,.45, head);
    for (const s of sides) {
      add('slab',glow, s*.19,.02,.35, .14,.043,.03,head).rotation.z=s*.29;
      if (armor) {
        add('plate',dark, s*.64,.89,0, .27,.44,.48);
        add('slab',base, s*.65,.84,.4, .21,.38,.11);
        add('tip',cream, s*.48,.34,-.03, .15,.33,.15,head).rotation.z=-s*.62;
      } else if (!ranged) {
        add('tip',cream, s*.32,-.31,.31, .09,.21,.09,head).rotation.x=Math.PI;
        add('tip',dark, s*.46,.94,-.2, .17,.46,.17).rotation.z=-s*.5;
      }
    }
    if (ranged) {
      add('tip',dark,0,.5,-.08,.56,.44,.56,head).rotation.x=-.23;
      add('slab',dark,.58,.8,.24,.048,.78,.048);
      add('gem',glow,.58,1.7,.24,.16,.28,.16);
    }
    add('gem',glow,0,.71,.55,.15,.23,.12);
  } else {
    const fox = type === '火', owl = type === '风', hare = type === '稀有';
    const water = type === '水', volt = type === '雷', frost = type === '冰';
    const glint = new THREE.MeshBasicMaterial({color:'#ffffff'});
    const cheeks = mat(THREE, water ? '#3576b8' : frost ? '#5e97dc' : volt ? '#be7031' : hare ? '#fa72a8' : '#ffd78d',true);
    // Keep the eyes legible from above as well as in the camp close-up.
    head.rotation.x = -.18;
    add(wide?'plate':'ball',base, 0,0,0, owl ? .65 : wide ? .67 : .59,wide ? .47 : .53,.5,head);
    if (!wide) add('ball',cream, 0,.78,.31, .37,.45,.27);
    if (fox || hare) add('ball',cream,0,-.15,.41,.25,.145,.117,head);
    for (const s of sides) {
      if (owl) add('ball',cream, s*.23,.01,.31, .29,.305,.19,head);
      const eye = add('ball',dark,s*.225,.042,owl ? .5 : wide ? .399 : .45,owl ? .127 : .093,owl ? .158 : wide ? .084 : .126,.072,head);
      eye.userData.open = eye.scale.y;
      // The highlight inherits the blink so it never floats outside a closed eye.
      add('plate',glint,-.23,.34,.85,.34,.28,.22,eye);
      eyes.push(eye);
      if (!owl && !wide) {
        const mark = add(volt || frost ? 'gem' : 'ball',cheeks,s*.33,-.092,.386,.087,.04,.035,head);
        mark.rotation.y=s*.6;
        mark.rotation.z=s*(volt ? -.59 : .13);
      }
      if (!owl && !volt) {
        const paw=add(wide ? 'plate' : 'ball',wide ? trim : base,s*(wide ? .55 : .4),.78,wide ? .3 : .32,.15,wide ? .18 : .23,.16);
        paws.push(paw);
      }
      if (volt) {
        // Twin tuning forks swing with the ears, tipped with charged dew.
        const feeler = add('slab',dark,s*.36,.44,0,.032,.26,.032,head);
        feeler.rotation.z=feeler.userData.rest=-s*.57;
        ears.push(feeler);
        add('ball',dark,s*.51,.13,-.035,.17,.18,.135,head);
        add('gem',trim,s*.56,.14,.07,.1,.135,.059,head);
        add('ball',dark,0,1,0,4.2,.51,4.2,feeler);
        add('ball',glow,0,1,2,3.2,.39,3.2,feeler);
        continue;
      }
      const spread = water ? 1.85 : owl ? .96 : wide ? 1.43 : .38;
      const ear = add(hare || wide ? 'ball' : water || frost ? 'gem' : 'tip',water || owl || wide ? trim : base, s*(wide || water ? .54 : .37),hare ? .64 : wide || water ? .17 : .43,-.04, wide ? .135 : .22,hare ? .52 : wide ? .18 : .38,.16,head);
      ear.rotation.z = ear.userData.rest = -s*spread;
      ears.push(ear);
      if (fox || hare) add(hare?'ball':'tip',cream,0,0,.48,.61,.76,.64,ear);
    }
    add('gem',owl ? mat(THREE,'#f49e37',true) : dark, 0,-.093,fox || hare ? .538 : wide ? .44 : .498, .085,owl ? .14:.059,.081,head);
    switch(type) {
      case '火':
        tailParts.push(add('ball',trim,0,.92,-.61,.32,.35,.54));
        add('tip',trim,0,1.21,-.95,.25,.42,.26).rotation.x=-.53;
        // A split flame tail gives 焰芽 its fox-like silhouette even when the
        // model is viewed from behind during exploration.
        for (const s of [-1,1]) {
          const flame=add('tip',s<0?cream:trim,s*.16,1.15,-.78,.16,.32,.15,crown);
          flame.rotation.set(-.55,s*.18,0); tailParts.push(flame);
        }
        for (const s of sides) add('tip',trim,s*.43,1.27,-.61,.29,.67,.3,crown).rotation.z=-s*.56;
        break;
      case '水':
        add('ball',glow,0,.48,.21,.116,.2,.116,head);
        add('gem',mat(THREE,'#2999c9'),0,.58,.18,.16,.28,.13,head);
        add('ball',trim,0,.67,.28,.087,.13,.09,head);
        for (const s of sides) {
          tailParts.push(add('gem',trim,s*.21,.82,-.65,.25,.39,.19));
          add('gem',trim,s*.52,1.32,-.27,.18,.68,.28,crown).rotation.z=-s*.5;
        }
        // Small orbiting droplets make the water companion read as animated,
        // rather than a blue body with static crystals.
        for (const s of [-1,1]) {
          const bubble=add('gem',glow,s*.42,.72,-.72,.09,.12,.09,crown);
          bubble.userData.waterBubble=true; bubble.userData.phase=s>0?Math.PI:0;
          tailParts.push(bubble);
        }
        break;
      case '雷':
        add('slab',dark,0,.95,-.55,.075,.32,.074).rotation.x=-.63;
        tailParts.push(add('gem',glow,0,1.35,-.8,.2,.4,.21));
        for (const s of sides) {
          add('ball',dark,s*.43,.78,.12,.2,.33,.29).rotation.z=s*.45;
          add('gem',trim,s*.5,.83,.39,.085,.17,.06).rotation.z=s*.45;
          add('tip',trim,s*.48,1.46,-.32,.23,.69,.22,crown).rotation.z=-s*.48;
        }
        // The tail is a clear lightning fork, with a warm core so it remains
        // visible against both grass and the blue river.
        const fork=add('tip',trim,0,1.34,-.86,.16,.42,.18,crown);
        fork.rotation.x=-.72; tailParts.push(fork);
        break;
      case '冰':
        add('gem',trim,0,.53,.27,.15,.34,.16,head);
        for (const s of sides) {
          add('gem',mat(THREE,'#638bde',true),s*.42,.19,-.14,.105,.43,.115,head).rotation.z=-s*.61;
          add('gem',trim,s*.3,.87,.34,.24,.21,.18).rotation.z=s*.44;
          add('gem',trim,s*.31,1.91,.25,.13,.49,.15,crown).rotation.z=-s*.44;
          add('gem',glow,s*.51,1.87,.22,.082,.29,.11,crown).rotation.z=-s*.86;
        }
        break;
      case '岩': {
        const moss = mat(THREE,'#548c58');
        add('plate',moss,0,1.05,-.31,.77,.74,.66);
        add('gem',mat(THREE,'#ff9866'),0,1.8,-.35,.17,.26,.17);
        for (const s of sides) {
          add('plate',trim,s*.16,1.72,-.31,.22,.11,.16).rotation.z=s*.43;
          add('gem',cream,s*.46,1.6,-.36,.27,.61,.32,crown).rotation.z=-s*.55;
          // Mossback's short horn tips sell the 苔角羊 profile without
          // changing its readable rock armour body.
          const horn=add('tip',trim,s*.34,2.04,-.2,.14,.35,.14,crown);
          horn.rotation.z=-s*.38; horn.rotation.x=-.18;
        }
        break;
      }
      case '风':
        for (const s of sides) {
          const wing = new THREE.Group();
          model.add(wing);
          wing.position.set(s*.36,1.08,-.02);
          wings.push(wing);
          add('gem',base,s*.32,0,0,.49,.18,.34,wing);
          add('gem',trim,s*.31,.02,-.22,.39,.15,.24,wing);
          add('gem',trim,s*.56,1.39,-.45,.52,.13,.26,crown).rotation.z=s*.57;
        }
        break;
      case '稀有':
        add('ball',cream,0,.65,-.54,.29,.29,.29);
        for (const s of sides) add('gem',trim,s*.29,2.05,.32,.13,.42,.13,crown).rotation.z=-s*.62;
        break;
    }
  }
  const badge = add('gem',glow,0,hostile?2.35:2.15,.27,.1,.15,.1);
  badge.userData.baseY = badge.position.y;
  badge.visible = hostile || !!options.wild;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.7*scale,.038*scale,5,hostile?4:24),
    new THREE.MeshBasicMaterial({color:hostile?'#ff4255':(style.ring || color),transparent:true,opacity:.48}));
  ring.rotation.x=-Math.PI/2;
  ring.position.y=.04;
  root.add(ring);
  // Leave the face and silhouette unobstructed during evolution.
  const aura = new THREE.Mesh(new THREE.RingGeometry(.72*scale,.91*scale,24),
    new THREE.MeshBasicMaterial({color:'#5fd6cc',transparent:true,opacity:.10,depthWrite:false}));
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
  const groundGlow = new THREE.Mesh(new THREE.CircleGeometry(.82*scale,24),new THREE.MeshBasicMaterial({color:style.ring || color,transparent:true,opacity:.045,depthWrite:false,side:THREE.DoubleSide}));
  groundGlow.rotation.x=-Math.PI/2;groundGlow.position.y=.035;root.add(groundGlow);
  const hp = creature.hp ?? creature.baseHp ?? 100;
  root.userData = {
    creatureId:creature.id, creatureName:creature.name, type:creature.type || creature.element || type,
    isCreatureActor:true, hostile, state:'idle', home:options.home?.clone?.() || root.position.clone(),
    hp, maxHp:creature.maxHp ?? creature.baseHp ?? hp, recruited:!!options.recruited,
    wild:!hostile && !!options.wild, trust:options.trust || 0, interactionCount:0,
    bob:Math.random()*Math.PI*2, idleTime:0, hitTime:0, happyTime:0,
    profile, passive:profile.passive, passiveLabel:profile.passiveLabel, baseModelScale:scale,
    speciesStyle:style,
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
  u.bob += dt * (moving ? 8 : ability ? 6.2 : behavior==='restless' ? 4.7 : behavior==='steady' ? 1.9 : 3);
  u.idleTime = u.state === 'idle' ? u.idleTime+dt : 0;
  const wave = Math.sin(u.bob);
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
  const blink = u.idleTime>0 && (u.idleTime % 4.8)>4.62;
  model.position.y = wings.length ? .13+.088*wave : Math.abs(stride)*.07;
  if (ability) model.position.y += Math.abs(Math.sin((u.abilityTime || 0) * 8)) * .12;
  head.rotation.y = Math.sin(u.bob*.68)*.085;
  head.rotation.x = (u.hostile ? 0 : -.18) + wave*(behavior==='steady' ? .1 : .045);
  head.rotation.z = wave*(behavior==='curious' ? .18 : happy ? .13 : 0);
  legs[0].rotation.x = stride*.41;
  legs[1].rotation.x = -stride*.41;
  wings.forEach((wing,i) => wing.rotation.z = (i ? 1 : -1)*Math.sin(u.bob*2.6)*(happy ? .95 : .55));
  ears.forEach((ear,i)=>{
    const twitch = behavior==='restless' ? Math.sin(u.bob*3+i)*.12 : behavior==='dreamy' ? Math.sin(u.bob+i)*.19 : wave*.046;
    ear.rotation.z = ear.userData.rest + (i ? 1 : -1)*(twitch+(happy ? .16 : 0));
  });
  paws.forEach((paw,i)=>{
    const lift = happy && i===1 ? .48 + wave*.1 : 0;
    paw.position.y = .78+lift;
    paw.rotation.z = (i ? 1 : -1)*(.42+lift*2);
    paw.rotation.x = (i ? 1 : -1)*stride*.62;
  });
  eyes.forEach(eye => eye.scale.y = blink ? .015 : eye.userData.open);
  tailParts.forEach((tail,i) => tail.rotation.z = Math.sin(u.bob*1.4+i)*.25);
  // Tiny species-specific idle cues keep the companions alive without adding
  // another animation system. They are deliberately subtle in battle and
  // become more obvious during the happy camp interaction.
  tailParts.forEach(tail => {
    if (tail.userData.waterBubble) {
      const phase=tail.userData.phase||0;
      tail.position.y=.72+Math.sin(u.bob*1.8+phase)*.08;
      tail.position.x+=Math.cos(u.bob*1.35+phase)*.012;
      tail.rotation.y+=dt*1.5;
    }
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
    aura.material.opacity = .08 + (u.evolutionStage===3 ? .05 : .025) * (wave+1);
  }
  if (fxMeshes?.length) {
    const fxPulse=.64+.36*Math.sin(u.bob*1.45);
    fxMeshes.forEach((m,i)=>{
      const phase=(m.userData.phase||0)+u.bob*.08;
      const radius=.72+i*.045;
      m.position.x=Math.cos(phase)*radius;
      m.position.z=Math.sin(phase)*radius;
      m.position.y=m.userData.baseY+Math.sin(u.bob*1.9+phase)*.12;
      m.rotation.x+=dt*(1.5+i*.25);m.rotation.y+=dt*(1.9+i*.18);
      m.scale.setScalar(.72+fxPulse*.3);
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
    model.position.z = -Math.sin(u.hitTime*14)*.13;
    if (u.hitTime >= .22) { u.state='idle'; u.hitTime=0; }
  } else if (u.state === 'attack') {
    u.attackTime = (u.attackTime || 0)+dt;
    const lunge = Math.sin(Math.min(1,u.attackTime/.18)*Math.PI);
    model.rotation.x = lunge*.19;
    model.position.z = lunge*.14;
    if (u.attackTime >= .18) u.state='idle';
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
  const spacing = options.spacing || 1.5;
  const sn = Math.sin(player.rotation.y), cs = Math.cos(player.rotation.y);
  followers.forEach((actor,i) => {
    if (!actor?.userData?.isCreatureActor) return;
    const side = followers.length===1 ? spacing : (i - (followers.length-1)/2)*spacing;
    const behind = spacing * (followers.length===1 ? .1 : followers.length===3 && i===1 ? 1.45 : 1);
    const dx = player.position.x + cs*side - sn*behind - actor.position.x;
    const dz = player.position.z - sn*side - cs*behind - actor.position.z;
    const d = Math.hypot(dx,dz);
    if (d > .1) {
      const step = d>10 ? 1 : Math.min(1,dt*6,(options.speed || 6.4)*dt/d);
      actor.position.x += dx*step;
      actor.position.z += dz*step;
      actor.rotation.y = Math.atan2(dx,dz);
    } else {
      const yaw = player.rotation.y-actor.rotation.y;
      actor.rotation.y += Math.atan2(Math.sin(yaw),Math.cos(yaw))*Math.min(1,dt*5);
    }
    if (options.heightAt) actor.position.y = options.heightAt(actor.position.x,actor.position.z);
    const u = actor.userData;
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

export function updateWildlife(actors = [], elapsed, dt = .016, bounds = null) {
  actors.forEach(actor => {
    const u = actor?.userData;
    if (!u?.wild || u.recruited || !u.wander || !actor.visible) return;
    const w = u.wander;
    if (u.state==='idle' || u.state==='move') {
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
  actor.userData.wild = false; actor.userData.recruited = true; actor.userData.state = 'idle';
  if (world && actor.parent !== world) world.add(actor);
  followers.push(actor);
  return { followers, recruited: true, creatureId: actor.userData.creatureId };
}

// Boots touch local y=0. The hood, face and boots point toward +Z.
export function createRanger(THREE, options = {}) {
  const root = new THREE.Group();
  root.name = 'ranger';
  const warm = mat(THREE, '#ffbb43', true);
  const cloak = mat(THREE, '#a14e32');
  const leather = mat(THREE, '#67422d');
  const dark = mat(THREE, '#282336');
  const skin = mat(THREE, '#ffd5a6');
  const tunic = mat(THREE, '#257062');
  const legs = [];
  for (const s of [-1,1]) {
    const leg = new THREE.Group();
    leg.position.set(s*.15,.59,0);
    root.add(leg);
    legs.push(leg);
    part(THREE,new THREE.CylinderGeometry(.105,.11,.5,6),dark,0,-.24,0,leg);
    part(THREE,new THREE.BoxGeometry(.235,.2,.35),leather,0,-.49,.06,leg);
    part(THREE,new THREE.CylinderGeometry(.12,.10,.45,6),tunic,s*.326,.88,0,root).rotation.z=s*.19;
    part(THREE,new THREE.IcosahedronGeometry(.105,1),leather,s*.37,.65,.02,root);
    part(THREE,new THREE.ConeGeometry(.093,.33,5),skin,s*.4,1.48,.078,root).rotation.z=-s*1.15;
    part(THREE,new THREE.SphereGeometry(.04,6,4),dark,s*.108,1.455,.422,root).scale.y=1.35;
  }
  part(THREE,new THREE.CylinderGeometry(.26,.36,.64,7),tunic,0,.817,0,root);
  part(THREE,new THREE.CylinderGeometry(.323,.332,.11,7),leather,0,.75,0,root);
  const cape = part(THREE,new THREE.CylinderGeometry(.27,.53,.72,7),cloak,0,.89,-.21,root);
  cape.scale.z=.46;
  cape.rotation.x=.28;
  part(THREE,new THREE.BoxGeometry(.48,.46,.22),leather,0,.89,-.43,root);
  part(THREE,new THREE.CylinderGeometry(.1,.1,.61,7),warm,0,1.08,-.47,root).rotation.z=Math.PI/2;
  part(THREE,new THREE.IcosahedronGeometry(.415,1),warm,0,1.16,.016,root).scale.y=.45;
  part(THREE,new THREE.OctahedronGeometry(.092),tunic,0,1.165,.43,root);
  const hood = part(THREE,new THREE.IcosahedronGeometry(.42,1),warm,0,1.485,-.02,root);
  part(THREE,new THREE.ConeGeometry(.24,.49,6),warm,0,1.635,-.29,root).rotation.x=-.92;
  const face = part(THREE,new THREE.IcosahedronGeometry(.3,1),skin,0,1.43,.209,root);
  face.scale.set(1,.91,.84);
  part(THREE,new THREE.IcosahedronGeometry(.35,1),warm,0,1.63,.217,root).scale.set(1.06,.42,.75);
  root.userData={isRanger:true,state:'idle',height:1.9,forward:'+Z',parts:{leftLeg:legs[0],rightLeg:legs[1],cape,hood}};
  if (options.position) root.position.copy(options.position);
  return root;
}




