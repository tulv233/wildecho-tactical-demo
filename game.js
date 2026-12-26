import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createTacticalBattle } from './src/battle3d.js';
import { createElementState, canTraverse, resetElementState, inheritElementState } from './src/elements.js';
import { createCreatureAvatar, updateCreatureAvatar, updateFollowers, createWildlife, updateWildlife, markCreatureHit } from './src/creatureWorld.js';

const creatureCatalog = {
  emberling:{id:'emberling',name:'焰芽',type:'火',icon:'🔥',color:'#ff7b61',hp:100,atk:25,explore:'烧毁藤蔓',desc:'会把枯枝化成温暖的火星。',skills:[['燎原火花','🔥',1,'对单体造成火焰伤害，并点燃地面'],['余烬护身','🛡️',2,'获得护盾'] ]},
  brookit:{id:'brookit',name:'溪角',type:'水',icon:'💧',color:'#63c9ff',hp:112,atk:21,explore:'渡过河流',desc:'角上的水晶会收集露水。',skills:[['潮涌','💧',1,'远程水击，制造积水'],['涟漪疗愈','✦',2,'恢复队友生命'] ]},
  voltkit:{id:'voltkit',name:'闪尾',type:'雷',icon:'⚡',color:'#ffe272',hp:90,atk:27,explore:'激活机关',desc:'尾巴像一枚小小的避雷针。',skills:[['电弧','⚡',1,'攻击并麻痹目标'],['导电场','⌁',2,'引爆场上的积水'] ]},
  frosthorn:{id:'frosthorn',name:'霜角',type:'冰',icon:'❄️',color:'#9be7ff',hp:104,atk:22,explore:'冻结水面',desc:'它的呼吸能让湖面结霜。',skills:[['霜咬','❄️',1,'冰冻目标一回合'],['冰桥','▱',2,'冻结地面并控制区域'] ]},
  mossback:{id:'mossback',name:'苔背',type:'岩',icon:'🪨',color:'#c5a477',hp:136,atk:18,explore:'移开岩石',desc:'背上的苔藓里藏着小花。',skills:[['岩盾','⬟',1,'制造掩体，减少伤害'],['震地','◉',2,'范围攻击并击退'] ]},
  galeowl:{id:'galeowl',name:'风鸮',type:'风',icon:'🪽',color:'#b5f4df',hp:86,atk:24,explore:'跨越沟壑',desc:'羽翼间夹着永不停歇的风。',skills:[['风刃','🪽',1,'远程攻击并击退'],['疾行','➤',1,'移动到任意相邻位置'] ]},
  moonhare:{id:'moonhare',name:'月茸',type:'稀有',icon:'🌙',color:'#e7b8ff',hp:118,atk:30,explore:'感知隐藏通道',desc:'被遗迹囚禁的稀有生物。',skills:[['月光脉冲','☾',1,'对敌人造成神秘伤害'],['星辉庇护','✧',2,'团队护盾'] ]}
};
const enemyCatalog=[{id:'mireling',name:'泥沼掠徒',icon:'👹',color:'#d67d6a',hp:82,atk:18},{id:'thornhound',name:'棘牙兽',icon:'🐺',color:'#a8d277',hp:92,atk:20},{id:'ruinwarden',name:'遗迹守卫',icon:'🗿',color:'#d6b56e',hp:125,atk:23},{id:'ironcolossus',name:'钢壳巨兽',icon:'🦏',color:'#b8a58c',hp:210,atk:17},{id:'steamcoil',name:'蒸汽线圈',icon:'🌀',color:'#d9e5b4',hp:95,atk:15},{id:'mirrorwarden',name:'镜面守卫',icon:'🔷',color:'#9fc6e8',hp:115,atk:19},{id:'vinebrute',name:'藤甲暴徒',icon:'🌿',color:'#80b870',hp:108,atk:18}];
const state={creatures:[{...creatureCatalog.emberling,level:1,xp:0},{...creatureCatalog.brookit,level:1,xp:0}],activeId:'emberling',flags:{water:false,ice:false,rock:false,wind:false,fire:false,volt:false},interacted:{},questStep:0,started:Date.now(),battle:null,won:false,currentLevel:0,levelProgress:0,completedLevels:{},runMode:'independent',levelPaths:new Set(),hiddenReward:false,elementTerrain:createElementState({vegetation:['2,8','3,8','4,8','5,8','6,8','7,8']})};
const LEVELS=[
  {id:1,title:'初遇伙伴',subtitle:'发现、喂养、救助与招募',goal:'在林地与三种生物建立关系，招募一位新伙伴。',preset:['emberling'],start:[-1,12]},
  {id:2,title:'以弱胜强',subtitle:'空间战术与伙伴分工',goal:'用移动、掩体和属性克制击败钢壳巨兽。',preset:['emberling','mossback','galeowl'],start:[3,3]},
  {id:3,title:'元素实验室',subtitle:'自由组合元素反应',goal:'完成三组实验挑战，发现水雷、冰桥与火风联动。',preset:['brookit','voltkit','frosthorn'],start:[0,0]},
  {id:4,title:'没有路的河谷',subtitle:'能力创造通路',goal:'穿过河流、断桥与岩石，找到隐藏的回响晶体。',preset:['brookit','mossback','galeowl'],start:[-4,10]},
  {id:5,title:'遗迹营救',subtitle:'综合挑战与多解法',goal:'救出月茸。你可以战斗、绕行、利用环境或交涉。',preset:['emberling','brookit','galeowl'],start:[12,7]}
];

const scene=new THREE.Scene();scene.background=new THREE.Color('#0c2524');scene.fog=new THREE.Fog('#0c2524',35,92);
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,300);camera.position.set(20,23,25);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;document.getElementById('app').prepend(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,0,0);controls.enableDamping=true;controls.enablePan=false;controls.minDistance=12;controls.maxDistance=48;controls.maxPolarAngle=Math.PI*.44;controls.minPolarAngle=.4;
scene.add(new THREE.HemisphereLight('#b6e9d4','#112421',1.25));const sun=new THREE.DirectionalLight('#fff6dc',2.2);sun.position.set(-12,22,10);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);scene.add(sun);
const world=new THREE.Group();scene.add(world);const interactables=[];const keys={};
let tacticalBattle=null; let followerActors=[]; let wildActors=[]; const terrainActors=new Map();
function mat(color,rough=.9){return new THREE.MeshStandardMaterial({color,roughness:rough});}
function box(x,y,z,sx,sy,sz,color){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;world.add(m);return m}
function cyl(x,y,z,r,h,color){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r*.82,h,9),mat(color));m.position.set(x,y,z);m.castShadow=true;world.add(m);return m}
function tree(x,z,scale=1){cyl(x,1.8*scale,z,.42*scale,3.6*scale,'#5c412f');const crown=new THREE.Mesh(new THREE.DodecahedronGeometry(2.2*scale,1),mat('#1d5d4e'));crown.position.set(x,4.1*scale,z);crown.castShadow=true;world.add(crown);const crown2=new THREE.Mesh(new THREE.DodecahedronGeometry(1.5*scale,0),mat('#2b8061'));crown2.position.set(x+.7*scale,5.0*scale,z+.2*scale);world.add(crown2)}
function beacon(x,z,color,label,id){const g=new THREE.Group();const base=new THREE.Mesh(new THREE.CylinderGeometry(1.15,.85,.35,8),mat('#223a34'));g.add(base);const orb=new THREE.Mesh(new THREE.IcosahedronGeometry(.5,1),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.5}));orb.position.y=1.05;g.add(orb);g.position.set(x,.2,z);g.userData={id,label};world.add(g);interactables.push(g);return g}
// ground, river, cliffs, cave, ruins
box(0,-.35,0,54,.7,46,'#163f35');box(-8,-.28,0,7,.15,42,'#225e58');box(-8,.01,0,5,.12,42,'#2f8ca0');
for(let i=0;i<4;i++){box(11+i*1.8,1.2,-13+i*1.8,2.7,2.4,5,'#6d7867');box(12+i*1.8,3.4,-12.4+i*1.8,2.8,1.2,4.5,'#7e8b78')}
// ruins
for(let i=0;i<4;i++){box(13,1.6,-1+i*3,2,3.2,1.3,'#806e58');box(19,1.6,-1+i*3,2,3.2,1.3,'#806e58')}box(16,1.2,4,8,2.4,1.6,'#796852');box(16,3.2,-4,8,1.5,1.4,'#655746');
// cave arch
for(let i=0;i<5;i++){cyl(-16+i*1.5,1.7,10,1.35,3.4,'#4b5149')}box(-13,2.7,10,7,1.5,2.6,'#4b5149');
for(let i=0;i<18;i++){const x=-23+Math.random()*46,z=-18+Math.random()*35;if(Math.abs(x+8)<3|| (x>10&&z<6)|| (x<-12&&z>7))continue;tree(x,z,.55+Math.random()*.4)}
// path stones
for(let i=0;i<10;i++)cyl(-1+i*1.4,0.05,8-i*1.25,.45,.12,'#718e79');
const nodes={camp:beacon(-1,12,'#8ef0be','营地','camp'),wild:beacon(7,12,'#ffd687','野生生物','wild'),river:beacon(-4,4,'#63c9ff','河岸','river'),cave:beacon(-15,8,'#cfb6ff','隐秘洞穴','cave'),ruin:beacon(16,7,'#ff9d7b','遗迹入口','ruin'),cliff:beacon(9,-12,'#b5f4df','风口崖','cliff')};

function showToast(text,gold=false){const t=document.createElement('div');t.className='toast'+(gold?' gold':'');t.textContent=text;document.getElementById('toast-layer').appendChild(t);setTimeout(()=>t.remove(),3200)}
function cloneCreature(id){return {...creatureCatalog[id],level:1,xp:0,hp:creatureCatalog[id].hp}}
function ensureLevelUI(){
  let panel=document.getElementById('level-select'); if(panel)return panel;
  panel=document.createElement('div');panel.id='level-select';panel.className='level-select';document.getElementById('app').appendChild(panel);if(!document.getElementById('level-menu-button')){const b=document.createElement('button');b.id='level-menu-button';b.className='level-menu-button';b.textContent='关卡';b.onclick=()=>showLevelSelect();document.getElementById('hud').appendChild(b)}return panel;
}
function showLevelSelect(){
  const panel=ensureLevelUI(); panel.innerHTML=`<div class="level-card"><div class="level-kicker">WILDECHO · PLAYGROUND</div><h1>选择一场小型冒险</h1><p class="level-intro">五个关卡各自讲清一种玩法。连续通关会继承伙伴和成长，独立进入会获得适合本关的预设队伍。</p><div class="level-grid">${LEVELS.map(l=>`<button class="level-choice ${state.completedLevels[l.id]?'done':''}" data-level="${l.id}"><span class="level-number">${l.id}</span><span><b>${l.title}</b><small>${l.subtitle}</small></span><em>${state.completedLevels[l.id]?'已完成':'15–20 分钟体验'}</em></button>`).join('')}</div><div class="level-foot">点击关卡即可开始。战斗中可移动、选伙伴和组合技能。</div></div>`;panel.classList.remove('hidden');panel.querySelectorAll('[data-level]').forEach(btn=>btn.onclick=()=>startLevel(Number(btn.dataset.level),false));
}
function resetLevelTerrain(keep=false){const seed={vegetation:['2,8','3,8','4,8','5,8','6,8','7,8']};state.elementTerrain=keep?inheritElementState(state.elementTerrain,seed):resetElementState(seed);for(const p of terrainActors.values())p.removeFromParent();terrainActors.clear();}
function startLevel(index,continuous=false){
  if(tacticalBattle)tacticalBattle.finish(false);
  const level=LEVELS[index-1];if(!level)return;state.currentLevel=index;state.runMode=continuous?'continuous':'independent';state.levelProgress=0;state.levelPaths=new Set();state.hiddenReward=false;state.flags={water:false,ice:false,rock:false,wind:false,fire:false,volt:false};resetLevelTerrain(continuous);
  if(!continuous){state.creatures=level.preset.map(cloneCreature);state.activeId=state.creatures[0].id;state.won=false;state.interacted={};}
  player.position.set(level.start[0],.8,level.start[1]);if(document.getElementById('level-menu-button'))document.getElementById('level-menu-button').onclick=showLevelSelect;state.started=Date.now();document.getElementById('level-select')?.classList.add('hidden');document.getElementById('modal')?.classList.add('hidden');refreshFollowerActors();updateHUD();showToast(`第 ${index} 关 · ${level.title}`,true);
  if(index===1)showToast('靠近林中的生物，先观察，再决定喂养、救助或挑战。');
  if(index===2)setTimeout(()=>startBattle('level2'),450);
  if(index===3)setTimeout(()=>startBattle('lab-1'),450);
  if(index===4)showToast('河谷没有唯一入口。河流、岩石和断桥都可以被改写。');
  if(index===5)showFinalApproach();
}
function rescueMoonhare(){
  if(state.creatures.some(c=>c.id==='moonhare'))return;
  const moon=cloneCreature('moonhare');
  if(state.creatures.length>=3){const slot=Math.max(0,state.creatures.findIndex(c=>c.id===state.activeId));state.creatures[slot]=moon;}
  else state.creatures.push(moon);
  state.activeId='moonhare';
}
function showFinalApproach(){const modal=document.getElementById('modal');modal.innerHTML=`<div class="modal-card"><div class="level-kicker">遗迹营救 · 多种入口</div><h2>你准备怎么接近遗迹？</h2><p>守卫正在巡逻。正面战斗、侧面潜入和和平交涉都会留下不同的结果。</p><div class="modal-actions"><button class="btn" id="frontApproach">正面战斗</button><button class="btn gold" id="talkApproach">尝试交涉</button><button class="btn secondary" id="sideApproach">寻找隐藏通道</button></div></div>`;modal.classList.remove('hidden');modal.querySelector('#frontApproach').onclick=()=>{modal.classList.add('hidden');startBattle('final')};modal.querySelector('#talkApproach').onclick=()=>{modal.classList.add('hidden');state.levelProgress=100;state.won=true;rescueMoonhare();refreshFollowerActors();showToast('守卫接受了你的承诺，月茸被和平放出。',true);completeLevel(5)};modal.querySelector('#sideApproach').onclick=()=>{modal.classList.add('hidden');state.levelPaths.add('hidden');state.levelProgress=65;showToast('你找到遗迹侧面的暗门，守卫数量减少。',true);startBattle('final')};}
function showLevelComplete(index){
  const modal=document.getElementById('modal'),next=index<LEVELS.length?`<button class="btn gold" id="nextLevel">继续下一关</button>`:'';
  modal.innerHTML=`<div class="modal-card"><div class="level-kicker">关卡完成</div><h2>${LEVELS[index-1].title}</h2><p>${index===1?'你用自己的方式赢得了一位新伙伴。':index===2?'钢壳巨兽的弱点藏在位置和分工里。':index===3?'元素组合改变了战场规则，而不是只增加伤害。':index===4?'你在河谷留下了一条属于自己队伍的路线。': '月茸获救了，遗迹的多种入口都被你验证。'}</p><div class="modal-actions">${next}<button class="btn secondary" id="replayLevel">重玩本关</button><button class="btn secondary" id="backLevels">选择关卡</button></div></div>`;modal.classList.remove('hidden');modal.querySelector('#nextLevel')?.addEventListener('click',()=>startLevel(index+1,true));modal.querySelector('#replayLevel').onclick=()=>startLevel(index,false);modal.querySelector('#backLevels').onclick=()=>{modal.classList.add('hidden');showLevelSelect()};
}
function completeLevel(index){if(state.completedLevels[index])return;state.completedLevels[index]=true;state.levelProgress=100;updateHUD();setTimeout(()=>showLevelComplete(index),180)}
function updateHUD(){document.getElementById('xpTotal').textContent=state.creatures.reduce((a,c)=>a+c.xp,0);document.getElementById('timer').textContent=new Date(Date.now()-state.started).toISOString().substring(14,19);const level=LEVELS[state.currentLevel-1];document.getElementById('questText').textContent=level?`第 ${level.id} 关 · ${level.goal}`:'选择一关开始体验';document.getElementById('questProgress').style.width=level?`${state.completedLevels[level.id]?100:Math.max(8,state.levelProgress||8)}%`:'0%';renderRoster()}
function renderRoster(){const el=document.getElementById('roster');el.innerHTML=state.creatures.map(c=>`<div class="creature-card ${c.id===state.activeId?'active':''}" data-id="${c.id}"><div class="creature-top"><div class="creature-icon">${c.icon}</div><div><div class="creature-name">${c.name}</div><div class="creature-type">${c.type} · ${c.explore}</div></div></div><div class="mini-bar"><span style="width:${Math.max(5,c.hp)}%;background:${c.color}"></span></div><div class="creature-level">Lv.${c.level} · ${c.xp}/100 XP</div></div>`).join('');el.querySelectorAll('.creature-card').forEach(x=>x.onclick=()=>{state.activeId=x.dataset.id;showToast(`已切换 ${creatureCatalog[x.dataset.id].name}`);renderRoster()})}
function active(){return state.creatures.find(c=>c.id===state.activeId)||state.creatures[0]}
function nearby(){const p=player.position;let best=null,dist=99;for(const o of interactables){const d=p.distanceTo(o.position);if(d<dist){best=o;dist=d}}return best&&dist<4.5?{o:best,d:dist}:null}
function interactPrompt(){const n=nearby();const el=document.getElementById('interaction');if(!n||state.battle||!state.currentLevel){el.classList.add('hidden');return}const id=n.o.userData.id;let title=n.o.userData.label||'野生伙伴',desc='按 E 互动';if(id==='wild')desc='观察、喂养、救助或挑战';if(id==='river')desc='水系制造积水，冰系冻结河面';if(id==='ruin')desc='敌人占据的遗迹，月茸正在等待';if(id==='cave')desc='岩系伙伴可以移开巨石';if(id==='cliff')desc='风系伙伴可以跨越沟壑';el.innerHTML=`<div><strong>${title}</strong><small>${desc}</small></div><button class="btn">E · 互动</button>`;el.classList.remove('hidden');el.querySelector('button').onclick=()=>interact(id,n.o)}
function showWildChoice(actor){const modal=document.getElementById('modal');const creature=creatureCatalog[actor?.userData?.creatureId]||creatureCatalog.voltkit;modal.innerHTML=`<div class="modal-card"><div class="level-kicker">初遇伙伴 · ${creature.type}</div><h2>${creature.icon} ${creature.name}</h2><p>${creature.desc} 你可以先观察它的习性，再选择建立关系的方式。</p><div class="modal-actions"><button class="btn secondary" id="observeWild">观察</button><button class="btn gold" id="feedWild">喂养</button><button class="btn secondary" id="rescueWild">救助</button><button class="btn" id="challengeWild">挑战</button></div></div>`;modal.classList.remove('hidden');modal.querySelector('#observeWild').onclick=()=>{showToast(`${creature.name} 喜欢在树影边缘活动。`);modal.classList.add('hidden')};modal.querySelector('#feedWild').onclick=()=>recruitWildFromChoice(actor,'喂养');modal.querySelector('#rescueWild').onclick=()=>recruitWildFromChoice(actor,'救助');modal.querySelector('#challengeWild').onclick=()=>{modal.classList.add('hidden');state.battle={recruitId:creature.id};startBattle('level1-wild')};}
function recruitWildFromChoice(actor,method){const creature=creatureCatalog[actor?.userData?.creatureId]||creatureCatalog.voltkit;if(state.creatures.length>=3){showToast('队伍已满三只，先在营火整理队伍。');return}if(!state.creatures.some(c=>c.id===creature.id)){state.creatures.push(cloneCreature(creature.id));state.activeId=creature.id;refreshFollowerActors();showToast(`${method}成功，${creature.name} 加入队伍！`,true);state.interacted.wild=true;state.levelProgress=100;actor.visible=false;completeLevel(1)}document.getElementById('modal').classList.add('hidden');updateHUD()}
function interact(id,object){if(id==='camp'){showCamp();return}if(id==='wild'){if(state.currentLevel===1&&object?.userData?.isCreatureActor){showWildChoice(object);return}if(state.interacted.wild){showToast('这片林地已经安静下来。');return}startBattle('wild');return}if(id==='river'){if(state.creatures.some(c=>c.type==='水'||c.type==='冰')){state.flags.water=true;state.levelPaths.add('river');state.levelProgress=Math.max(state.levelProgress,35);showToast('河面被改变了，新的路线出现。',true);if(state.currentLevel===4)completeLevel(4)}else showToast('需要水系或冰系伙伴才能改变河流。');updateHUD();return}if(id==='cave'){if(state.creatures.some(c=>c.type==='岩')){state.flags.rock=true;state.levelPaths.add('cave');state.levelProgress=Math.max(state.levelProgress,60);if(!state.hiddenReward){state.hiddenReward=true;state.creatures.forEach(c=>gainXp(c,20));showToast('苔背移开了巨石，发现隐藏的回响晶体，伙伴获得 20 XP。',true)}else showToast('洞穴已经探索过了。');if(state.currentLevel===4)completeLevel(4)}else showToast('这里的巨石纹丝不动。');return}if(id==='cliff'){if(state.creatures.some(c=>c.type==='风')){state.flags.wind=true;state.levelPaths.add('cliff');state.levelProgress=Math.max(state.levelProgress,80);showToast('风鸮带你越过沟壑，从侧面接近遗迹。',true);if(state.currentLevel===4)completeLevel(4)}else showToast('需要风系伙伴跨越沟壑。');return}if(id==='ruin'){if(state.won){showToast('遗迹已经恢复宁静。');return}startBattle(state.currentLevel===5?'final':'ruin')}}
function showCamp(){const modal=document.getElementById('modal');modal.innerHTML=`<div class="modal-card"><h2>林间营火</h2><p>在这里可以整理队伍并让伙伴升级。每只伙伴获得 25 XP，满 100 XP 后升级并提升生命值。</p><div class="modal-grid">${state.creatures.map(c=>`<div class="modal-creature"><div class="creature-icon">${c.icon}</div><b>${c.name}</b><div class="creature-type">Lv.${c.level} · ${c.xp}/100</div></div>`).join('')}</div><div class="modal-actions"><button class="btn secondary" id="closeCamp">离开</button><button class="btn gold" id="restCamp">休息并训练</button></div></div>`;modal.classList.remove('hidden');modal.querySelector('#closeCamp').onclick=()=>modal.classList.add('hidden');modal.querySelector('#restCamp').onclick=()=>{state.creatures.forEach(c=>gainXp(c,25));modal.classList.add('hidden');showToast('伙伴们在营火旁成长了。',true);updateHUD()}}
function gainXp(c,n){c.xp+=n;while(c.xp>=100){c.xp-=100;c.level++;c.hp=Math.min(100,c.hp+8);showToast(`${c.name} 升到了 Lv.${c.level}！`,true)}}

function battleParty(){return state.creatures.slice(0,3)}
function battleSkillFor(creature, index){const s=creature?.skills?.[index];if(!s)return null;let id='cast';if(index===1){id=creature.type==='水'?'heal':creature.type==='火'||creature.type==='稀有'?'shield':creature.type==='雷'?'blast':creature.type==='冰'?'bridge':creature.type==='风'?'dash':creature.type==='岩'?'quake':'support'}return {id,name:s[0],element:creature.type,cost:s[2],damage:Math.round((creature.atk||20)*(index===1?1.2:1)),range:10,push:2,targetMode:id==='heal'||id==='shield'||id==='dash'||id==='quake'&&creature.type==='岩'?'self':'enemy'}}
function addBattleLog(text){if(!state.battle)return;state.battle.logs.unshift(text);state.battle.logs=state.battle.logs.slice(0,7);renderBattle()}
function levelEnemies(kind){
  if(kind==='level2')return [{...enemyCatalog[3],id:'ironcolossus-a'},{...enemyCatalog[1],id:'thornhound-guard'}];
  if(kind==='lab-1')return [{...enemyCatalog[0],id:'water-mire'},{...enemyCatalog[1],id:'wet-thorn'}];
  if(kind==='lab-2')return [{...enemyCatalog[3],id:'steam-beast'},{...enemyCatalog[4],id:'steamcoil-a'}];
  if(kind==='lab-3')return [{...enemyCatalog[5],id:'mirrorwarden-a'},{...enemyCatalog[6],id:'vinebrute-a'}];
  if(kind==='final')return [{...enemyCatalog[2],id:'ruinwarden-final'},{...enemyCatalog[0],id:'mireling-final'},{...enemyCatalog[1],id:'thornhound-final'}];
  if(kind==='level1-wild')return [{...enemyCatalog[0],id:'jealous-mire'},{...enemyCatalog[1],id:'thornhound-wild'}];
  return [{...enemyCatalog[0],id:'mireling-wild'},{...enemyCatalog[1],id:'thornhound-wild'}];
}
function startBattle(kind){
  if(tacticalBattle)return;
  setMobileBattleMode(true); document.getElementById('interaction').classList.add('hidden'); followerActors.forEach(a=>a.visible=false);
  const party=battleParty(), foes=levelEnemies(kind), pending=state.battle||{};
  state.battle={kind,logs:[],targetId:null,recruitId:pending.recruitId||null};
  tacticalBattle=createTacticalBattle({THREE,scene,world,player,party,enemies:foes,field:state.elementTerrain,heightAt:(x,z)=>x>8?1:(z<-8?.6:0),levelId:kind,initialAP:kind==='level2'?4:3,
    onLog:text=>{if(state.battle){state.battle.logs.unshift(text);state.battle.logs=state.battle.logs.slice(0,8);}},
    onState:()=>{if(state.battle)renderBattle();},
    onEnd:(won,battleState)=>finishTacticalBattle(won,battleState)
  });
  state.battle.controller=tacticalBattle; renderBattle();
}

function renderBattle(){
  const b=state.battle, el=document.getElementById('battle'); if(!b||!tacticalBattle)return;
  const bs=tacticalBattle.state, selected=bs.selected, selectedCreature=state.creatures.find(c=>c.id===selected?.id)||state.creatures[0];
  const alive=bs.units.filter(u=>u.hp>0), enemies=bs.units.filter(u=>u.team==='enemy'&&u.hp>0);
  el.classList.remove('hidden');
  const battleTitles={level2:'以弱胜强 · 钢壳巨兽','lab-1':'实验室 A · 水雷导电','lab-2':'实验室 B · 冰桥与火风','lab-3':'实验室 C · 掩体走廊',final:'遗迹营救 · 综合遭遇','level1-wild':'初遇伙伴 · 林地挑战'};
  el.innerHTML=`<div class="battle-head"><div><div class="battle-title">${battleTitles[b.kind]||'林间遭遇 · 原地战术'}</div><div class="battle-sub">战斗发生在当前森林场景，点击 3D 单位选择，点击地面移动。${b.kind==='level2'?'钢壳巨兽正面防御很高，先找位置。':b.kind.startsWith('lab')?'试试不同元素组合，不必照固定顺序。':'自由选择伙伴和路线。'}</div></div><div class="battle-round">回合 ${bs.round} · ${bs.turn==='player'?'玩家行动':'敌方行动'}</div></div><div class="battle-content"><div class="battle-side"><div class="side-panel"><div class="panel-title">行动点 AP · ${bs.ap}</div><div class="ap-row">${[0,1,2,3].map(i=>`<div class="ap-pip ${i<bs.ap?'on':''}"></div>`).join('')}</div><div class="battle-note">当前伙伴：${selected?.name||'—'}<br>己方 ${alive.filter(u=>u.team==='player').length}/${battleParty().length} · 敌人 ${enemies.length}</div></div><div class="side-panel"><div class="panel-title">伙伴</div><div class="battle-party">${battleParty().map(c=>`<button class="battle-creature ${c.id===selected?.id?'active':''}" data-creature="${c.id}">${c.icon} ${c.name}</button>`).join('')}</div></div><div class="side-panel"><div class="panel-title">技能 · 点击后以最近敌人为目标</div><div class="skill-list">${(selectedCreature?.skills||[]).map((s,i)=>{const sk=battleSkillFor(selectedCreature,i);return `<button class="skill ${bs.ap<sk.cost||bs.turn!=='player'?'disabled':''}" data-skill="${i}"><div class="skill-icon">${s[1]}</div><div><div class="skill-name">${s[0]}</div><div class="skill-meta">${s[2]} AP · ${s[3]}</div></div></button>`}).join('')}</div></div><div class="side-panel battle-log"><div class="panel-title">战况</div>${b.logs.map(x=>`<div class="log-line">${x}</div>`).join('')||'<span style="color:#78968c">点击伙伴或技能开始行动。</span>'}</div></div></div><div class="battle-footer"><button class="btn secondary" id="endTurn" ${bs.turn!=='player'?'disabled':''}>结束回合</button><button class="btn" id="retreat">撤退</button></div>`;
  el.querySelectorAll('[data-creature]').forEach(btn=>btn.onclick=()=>{tacticalBattle.select(btn.dataset.creature);renderBattle()});
  el.querySelectorAll('[data-skill]').forEach(btn=>{btn.onpointerenter=()=>tacticalBattle.previewSkill(battleSkillFor(selectedCreature,Number(btn.dataset.skill)));btn.onclick=()=>{const sk=battleSkillFor(selectedCreature,Number(btn.dataset.skill));if(tacticalBattle.useSkill({...sk,targetId:b.targetId}))renderBattle()}});
  el.querySelector('#endTurn').onclick=()=>tacticalBattle.endTurn();
  el.querySelector('#retreat').onclick=()=>tacticalBattle.finish(false);
  updateHUD();
}
function persistBattleTerrain(bs){
  if(!bs?.terrain)return;
  for(const [cell,tile] of bs.terrain.entries()){
    const [x,z]=cell.split(',').map(Number); const arr=tile.state==='water'?'water':tile.state==='ice'?'frozen':tile.state==='fire'?'burning':tile.state==='rock'?'cover':null;
    if(arr){state.elementTerrain[arr]=Array.from(new Set([...(state.elementTerrain[arr]||[]),cell]));drawTerrainCell(x,z,tile.state)}
    if(tile.state==='water')state.flags.water=true;if(tile.state==='ice')state.flags.ice=true;if(tile.state==='fire')state.flags.fire=true;if(tile.state==='rock')state.flags.rock=true;
  }
  // Element reactions write directly to the shared field. Mirror every
  // changed cell back into the exploration scene so the battlefield remains
  // altered after the encounter ends.
  if(state.elementTerrain?.cells instanceof Map){
    for(const [cell,type] of state.elementTerrain.cells.entries()){
      if(!['water','ice','fire','rock'].includes(type))continue;
      const [x,z]=cell.split(',').map(Number); drawTerrainCell(x,z,type);
      if(type==='water')state.flags.water=true;if(type==='ice')state.flags.ice=true;if(type==='fire')state.flags.fire=true;if(type==='rock')state.flags.rock=true;
    }
  }
}
function drawTerrainCell(x,z,type){const key=`${Math.round(x)},${Math.round(z)}`;if(terrainActors.has(key))return;const color=type==='water'?'#63c9ff':type==='fire'?'#ff7b61':type==='ice'?'#9be7ff':'#a98761';const patch=new THREE.Mesh(new THREE.CircleGeometry(1.35,16),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.35}));patch.rotation.x=-Math.PI/2;patch.position.set(Math.round(x),.045,Math.round(z));patch.userData.terrain=true;world.add(patch);terrainActors.set(key,patch)}
function finishTacticalBattle(won,bs){
  persistBattleTerrain(bs); const battle=state.battle||{}; const kind=battle.kind; tacticalBattle=null; state.battle=null; followerActors.forEach(a=>a.visible=true); setMobileBattleMode(false); document.getElementById('battle').classList.add('hidden');
  if(!won){state.creatures.forEach(c=>c.hp=c.maxHp||c.hp||100);showToast('队伍撤退了，可以重新挑战本关。');updateHUD();return;}
  battleParty().forEach(c=>gainXp(c,kind?.startsWith('lab')?25:35));
  if(kind==='level1-wild'){const id=battle.recruitId||'voltkit';if(state.creatures.length<3&&!state.creatures.some(c=>c.id===id)){state.creatures.push(cloneCreature(id));showToast(`${creatureCatalog[id].name} 愿意加入队伍！`,true);refreshFollowerActors()}state.interacted.wild=true;state.levelProgress=100;completeLevel(1);}
  else if(kind==='level2'){state.levelProgress=100;completeLevel(2);}
  else if(kind?.startsWith('lab-')){const stage=Number(kind.slice(4));state.levelProgress=stage*33;if(stage<3){showToast(`实验 ${stage} 完成，下一组实验开始。`,true);setTimeout(()=>startBattle(`lab-${stage+1}`),500)}else completeLevel(3);}
  else if(kind==='final'){state.won=true;state.levelProgress=100;rescueMoonhare();refreshFollowerActors();completeLevel(5);}
  else if(kind==='ruin'){state.won=true;completeLevel(state.currentLevel||5);}
  updateHUD();
}


const player=new THREE.Mesh(new THREE.CapsuleGeometry(.55,1.1,6,12),mat('#f2c77e'));player.position.set(-1,.8,12);player.castShadow=true;world.add(player);const playerRing=new THREE.Mesh(new THREE.TorusGeometry(.75,.05,8,24),new THREE.MeshBasicMaterial({color:'#8ef0be'}));playerRing.rotation.x=-Math.PI/2;playerRing.position.y=-.35;player.add(playerRing);
function refreshFollowerActors(){
  const wanted=state.creatures.slice(0,3);
  const existing=new Map(followerActors.map(a=>[a.userData.creatureId,a]));
  followerActors=[];
  wanted.forEach((c,i)=>{let actor=existing.get(c.id);if(!actor){actor=createCreatureAvatar(THREE,c,{recruited:true,position:player.position.clone().add(new THREE.Vector3((i-1)*1.4,0,2))});world.add(actor)}actor.userData.recruited=true;actor.userData.wild=false;actor.visible=!tacticalBattle;followerActors.push(actor)});
}
function initWildlife(){
  wildActors=createWildlife(THREE,world,[creatureCatalog.voltkit,creatureCatalog.frosthorn,creatureCatalog.mossback,creatureCatalog.galeowl],{positions:[[7,.2,12],[4,.2,14],[-12,.2,5],[8,.2,-4]]});
  wildActors.forEach(a=>{a.userData.id='wild';a.userData.label='野生伙伴';interactables.push(a)});
}
refreshFollowerActors(); initWildlife();
function setMobileBattleMode(on){document.getElementById('mobile-controls')?.classList.toggle('battle-mode',on)}
window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys[k]=true;if(k==='l'&&!e.repeat&&!state.battle){showLevelSelect();return}if(!e.repeat&&!state.battle&&state.currentLevel&&['w','a','s','d'].includes(k)){const step={w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]}[k];player.position.x+=step[0]*.72;player.position.z+=step[1]*.72;player.position.x=Math.max(-24,Math.min(24,player.position.x));player.position.z=Math.max(-18,Math.min(18,player.position.z));}if(k==='e'){const n=nearby();if(n)interact(n.o.userData.id,n.o)}});window.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;renderer.setSize(innerWidth,innerHeight)});
const joystick=document.getElementById('joystick'), joystickStick=document.getElementById('joystick-stick');let joystickPointer=null;let joystickAxes={x:0,y:0};
function resetJoystick(){joystickPointer=null;joystickAxes={x:0,y:0};joystickStick.style.transform='translate(0,0)';keys.a=keys.d=keys.w=keys.s=false}

function updateJoystick(ev){if(joystickPointer!==ev.pointerId)return;ev.preventDefault();const r=joystick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let x=ev.clientX-cx,y=ev.clientY-cy;const max=r.width*.34,len=Math.hypot(x,y)||1;if(len>max){x=x/len*max;y=y/len*max}joystickAxes={x:x/max,y:y/max};joystickStick.style.transform=`translate(${x}px,${y}px)`;keys.a=x<-10;keys.d=x>10;keys.w=y<-10;keys.s=y>10}
joystick?.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();joystickPointer=e.pointerId;joystick.setPointerCapture(e.pointerId);updateJoystick(e)});joystick?.addEventListener('pointermove',updateJoystick);joystick?.addEventListener('pointerup',e=>{if(joystickPointer===e.pointerId){e.preventDefault();resetJoystick()}});joystick?.addEventListener('pointercancel',resetJoystick);window.addEventListener('pointerup',e=>{if(joystickPointer===e.pointerId)resetJoystick()});document.getElementById('mobile-interact')?.addEventListener('pointerup',e=>{e.preventDefault();e.stopPropagation();const n=nearby();if(n)interact(n.o.userData.id,n.o);else showToast('靠近发光地点再点击互动。')});
const raycaster=new THREE.Raycaster(); const pointer=new THREE.Vector2(); const battlePlane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
renderer.domElement.addEventListener('pointerdown',e=>{if(!tacticalBattle||e.button!==0)return;const rect=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-rect.left)/rect.width)*2-1;pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(tacticalBattle.state.units.map(u=>u.mesh),true);if(hits.length){let root=hits[0].object;while(root.parent&&!root.userData?.battleUnitId)root=root.parent;const id=root.userData?.battleUnitId;if(id){const unit=tacticalBattle.state.units.find(u=>u.id===id);if(unit?.team==='player')tacticalBattle.select(id);else if(unit?.team==='enemy'&&state.battle){state.battle.targetId=id;addBattleLog(`已锁定 ${unit.name}`)}renderBattle();return}}if(tacticalBattle.state.turn==='player'){const point=new THREE.Vector3();if(raycaster.ray.intersectPlane(battlePlane,point))tacticalBattle.moveTo(point);renderBattle()}});
const clock=new THREE.Clock();
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.05);
  let dx=(keys.d?1:0)-(keys.a?1:0), dz=(keys.s?1:0)-(keys.w?1:0);
  if(joystickPointer!==null){
    const yaw=Math.atan2(camera.position.x-controls.target.x,camera.position.z-controls.target.z);
    const fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw);
    dx=joystickAxes.x*rx+(-joystickAxes.y)*fx;
    dz=joystickAxes.x*rz+(-joystickAxes.y)*fz;
  }
  const canExplore=Boolean(state.currentLevel)&&!state.battle&&!document.querySelector('#modal:not(.hidden)')&&!document.querySelector('#level-select:not(.hidden)');
  if(canExplore){
    const len=Math.hypot(dx,dz)||1;
    const nx=player.position.x+dx/len*dt*5,nz=player.position.z+dz/len*dt*5;
    if(canTraverse(state.elementTerrain,nx,nz)){player.position.x=nx;player.position.z=nz}
    player.position.x=Math.max(-24,Math.min(24,player.position.x));
    player.position.z=Math.max(-18,Math.min(18,player.position.z));
    if(dx||dz)player.rotation.y=Math.atan2(dx,dz);
  }
  refreshFollowerActors();
  updateFollowers(followerActors,player,dt);
  followerActors.forEach(a=>updateCreatureAvatar(a,performance.now()/1000,dt));
  updateWildlife(wildActors,performance.now()/1000,dt,{minX:-24,maxX:24,minZ:-18,maxZ:18});
  controls.target.lerp(new THREE.Vector3(player.position.x,0,player.position.z),.06);
  controls.update();
  if(canExplore)interactPrompt();
  tacticalBattle?.update?.(dt);
  renderer.render(scene,camera);
}
animate();updateHUD();showLevelSelect();document.getElementById('level-menu-button')?.addEventListener('click',showLevelSelect);




