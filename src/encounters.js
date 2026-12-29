import {creatureCatalog} from './catalog.js'

export const squads=[
 {name:'雷雨',ids:['brookit','voltkit','frosthorn'],tip:'铺水后传导，冻住增援'},
 {name:'燎风',ids:['emberling','galeowl','brookit'],tip:'先点火，再把敌人吹进火线'},
 {name:'霜垒',ids:['frosthorn','mossback','emberling'],tip:'岩壁挡箭，冰封围攻者'}
]
const waves=[
 ['浅滩伏击',[[0,62],[1,75]]],
 ['高台射手',[[4,86],[1,96],[0,66]]],
 ['荆棘合围',[[6,118],[5,100],[1,106]]],
 ['钢甲突围',[[3,160],[4,92],[0,89],[1,90]]],
 ['守林者降临',[[2,260],[5,106],[6,124],[4,101]]]
]
export const waveCount=waves.length
export function movePP(id){
 if(id?.startsWith('echo-'))return 3
 const table={cast:10,blast:6,skybolt:4,bridge:8,emberburst:5,frostfield:5,voltmark:6,gustpull:7,quake:5,dash:8,shield:6,heal:6,tideguard:6,stoneguard:6,moonheal:5,basic:Infinity,emberstream:6,springecho:6,stormnet:5,iceburst:5,faultring:5,updraft:6,starfall:5}
 return table[id] ?? 8
}

// Bond is a small, readable layer above raw stats. It rewards keeping a
// companion in the active party without locking the player into one build.
// Recruitment traits still provide the larger identity bonus, while trust
// unlocks a universal tactical edge at ranks 3 and 5.
export function bondBonuses(creature = {}) {
  const bond = Math.max(0, Math.min(5, Number(creature.bond) || 0));
  return {
    ...(bond >= 3 ? { move: 1 } : {}),
    ...(bond >= 5 ? { damageReduction: 0.04 } : {}),
  };
}
export function encounter(kind,catalog,hidden=false){
 const wave=Number(kind.split('-')[1])
 const survival=kind.startsWith('survival-')
 const story={
 thunderbend:['鸣雷洄湾',[[0,238]]],
 'level1-aid':['林间救援',[[0,60],[1,54]]],
 'level1-wild':['守住林地',[[0,46]]],
 level2:['以弱胜强',[[3,172],[1,78]]],
 'lab-1':['浅滩 · 水雷',[[0,82],[1,88],[4,76]]],
 'lab-2':['寒溪 · 冰桥',[[3,154],[4,89]]],
 'lab-3':['风口 · 引火',[[5,105],[6,115],[1,94]]],
 final:['遗迹营救',hidden?[[2,144]]:[[2,192],[0,93],[1,95]]]
 }
 const [title,list]=survival?waves[wave-1]:story[kind]
 const resist=['水','雷','火','火','岩','冰','水'];
 const enemies=list.map(([i,hp],n)=>({...catalog[i], id:kind+'-'+n,type:'敌',hp,maxHp:hp,
  name:survival&&wave===5&&n===0?'森林领主':catalog[i].name,
  weak:['雷','火','水','雷','冰','岩','火'][i],resist:survival ? undefined : resist[i],armor:i===3,
  range:[2,1,4,1,5,4,1][i],atk:catalog[i].atk+(survival?(wave-1)*3:0)}))
 if(kind==='final')Object.assign(enemies[0],{charge:4,armor:true})
 if(kind==='thunderbend'){
  const c=creatureCatalog.thunderhart
  Object.assign(enemies[0],{wildSpecies:c,storm:true,name:c.name,icon:c.icon,color:c.color,weak:'岩',resist:'雷',atk:48})
 }
 return {title:survival?`第 ${wave}/${waveCount} 波 · ${title}`:title,enemies}
}
export function skillFor(c,index){
 const b=c.bonuses||{}
 const tacticalMeta=(id,element,role,effect,key=id)=>({
  category:(role==='support'||effect==='heal'||effect==='shield'||['heal','shield','tideguard','stoneguard','moonheal'].includes(id))?'支援':id==='basic'?'普通':'战术',
  // Familiar move labels make the four-slot loadout immediately readable.
  // They describe presentation while the tactical layer still owns the exact
  // spatial result of each move.
  moveClass:(role==='support'||effect==='heal'||effect==='shield'||['heal','shield','tideguard','stoneguard','moonheal','bridge','dash'].includes(id))?'变化':
    (id==='basic'||['quake','gustpull'].includes(id))?'物理':'特殊',
  accuracy:100,
  priority:id==='dash'?1:0,
  status:({cast:'元素状态',skybolt:'延时落雷',blast:'麻痹',bridge:'冻结地面',emberburst:'灼烧',frostfield:'冻结',voltmark:'导电标记',gustpull:'牵引',quake:'压制',dash:'抢位',shield:'护盾',heal:'恢复',tideguard:'护盾',stoneguard:'护盾',moonheal:'恢复'}[id]||''),
  usage:id==='skybolt'?'每回合一次':id==='basic'?'可重复':'有限 PP · AP 足够可连续使用',
  environment:({cast:'改变地面元素',skybolt:'落雷时沿水路传导',blast:'沿积水传导',bridge:'冻结水面开路',emberburst:'扩大燃烧区',frostfield:'冻结范围区域',voltmark:'标记雷击目标',gustpull:'改变单位位置',quake:'制造岩系压制',dash:'跨越障碍'}[id]||''),
  maxPP:movePP(key)
 })
 const raw=c.skills?.[index]
 if(!raw){
   const damage=Math.round(c.atk*.65)+(b.basicPower||0)
   return {id:'basic',key:'basic',name:'普攻',icon:'✧',cost:1,range:3,damage,power:damage,desc:'近距 · 可重复',element:null,...tacticalMeta('basic',null)}
 }
 if(!Array.isArray(raw)){
  const id=raw.id || (raw.element ? 'cast' : 'basic')
  const isBasic=id==='basic'
  const element=raw.element ?? (isBasic ? null : c.type)
  const baseRange=isBasic?1:(raw.role==='support'||raw.effect==='heal'||raw.effect==='shield'?6:8)
  const factor=(isBasic||raw.mentorId) ? .65 : id==='blast' ? 1.65 : 1.3
  const damage=Number(raw.damage ?? Math.round(c.atk*factor))+(isBasic?(b.basicPower||0):(b.elementPower||0))
  return {...raw,id,key:raw.key||id,element,
   cost:Math.max(1,Number(raw.cost ?? 1)+(b.skillCost||0)),
   damage,power:damage,
   range:Number(raw.range ?? baseRange)+(b.range||0),
   ...tacticalMeta(id,element,raw.role,raw.effect,raw.key),
   ...(raw.mentorId ? {status:'',environment:'由'+raw.mentorName+'传授'} : {})}
 }
 const [name,icon,baseCost,desc,rawId,role,effect,rawRange]=raw
 // Pre-four-slot saves omit the action id. Resolve the original species move
 // by name so a remembered array keeps its action and PP in a different slot.
 const id=rawId || creatureCatalog[c.id]?.skills.find(s=>s[0]===name)?.[4] || (index===2?'basic':index===0?'cast':({'水':'heal','火':'shield','雷':'blast','冰':'bridge','风':'dash','岩':'quake','稀有':'shield'})[c.type])
 const isBasic=id==='basic'
 const baseRange=isBasic?1:(role==='support'||effect==='heal'||effect==='shield'?6:8)
 const damage=Math.round(c.atk*(id==='skybolt'?2.25:id==='blast'?1.65:id==='cast'?.65:1.3))+(isBasic?(b.basicPower||0):(b.elementPower||0))
 return {id,name,icon,desc,element:isBasic?null:c.type,role,effect,
  key:id,
  cost:Math.max(1,baseCost+(b.skillCost||0)),
  damage,power:damage,
  range:(id==='quake'?5:id==='dash'?6:(rawRange||baseRange))+(b.range||0),
  ...tacticalMeta(id,isBasic?null:c.type,role,effect)}
}
// A teammate can teach one short-range version of its innate element.
// Only the element travels with the learner, never the mentor's bonuses.
const echoes={
 火:['焰种','点燃落点和周围地面'],
 水:['凝露','铺开积水，扑灭火焰'],
 雷:['引雷针','沿相连水面传导并麻痹敌人'],
 冰:['凝霜','冻结水面和周围敌人'],
 岩:['石芽','在空地竖起掩体，或移开岩石'],
 风:['拂羽','击退目标，顺风引燃地面'],
 稀有:['月斑','发射一道月光，造成直接伤害']
}
function taughtMove(c,mentor){
 if(!mentor || mentor.type===c.type || !echoes[mentor.type])return null
 const [name,desc]=echoes[mentor.type]
 return {id:'cast',key:'echo-'+mentor.id,mentorId:mentor.id,mentorName:mentor.name,
  element:mentor.type,icon:mentor.icon,name,desc,cost:2,range:4}
}
function copyMove(raw){return Array.isArray(raw)?raw.slice():{...raw}}
export function librarySkill(c,raw){
 return skillFor({...c,skills:[raw]},0)
}
function availableMoves(c,party,recall){
 if(!(c.level>=2))return []
 const species=creatureCatalog[c.id]
 const known=new Set(c.skills.map((_,i)=>skillFor(c,i).key))
 const moves=new Map()
 function add(raw){
  if(!raw)return
  const {key,id}=librarySkill(c,raw)
  if(id!=='basic' && !known.has(key) && !moves.has(key))moves.set(key,copyMove(raw))
 }
 for(const raw of c.skillPool||species?.skillPool||[])add(raw)
 if(recall){
  for(const raw of species?.skills||[])add(raw)
  for(const raw of Object.values(c.moveMemory||{}))add(raw)
  // Earlier saves have no memory list. A spare echo PP entry (even zero)
  // proves this companion once knew the associated move.
  for(const key of Object.keys(c.pp||{})){
   if(key.startsWith('echo-'))add(taughtMove(c,creatureCatalog[key.slice(5)]))
  }
 }
 if(recall || !c.skills.some(s=>s.mentorId)){
  for(const mentor of party||[])add(taughtMove(c,mentor))
 }
 return [...moves.values()]
}
// Level-up suggestions stay short. The full library also lists forgotten moves
// and allows swapping one echo for another even while an echo is equipped.
export function learnableMoves(c,party){return availableMoves(c,party,false)}
export function moveLibrary(c,party){return availableMoves(c,party,true)}

function replaceMove(c,moves,key,slot){
 if(!Number.isInteger(slot)||slot<0||slot>=4||!c.skills[slot])return false
 const old=skillFor(c,slot)
 if(old.id==='basic')return false
 const raw=moves.find(s=>librarySkill(c,s).key===key)
 if(!raw || (raw.mentorId && c.skills.some((s,i)=>s.mentorId && i!==slot)))return false
 // Store the raw definitions so the current level, evolution and upgrades
 // are applied exactly once when constructing a battle or a future preview.
 c.moveMemory??={}
 c.moveMemory[old.key]=copyMove(c.skills[slot])
 c.moveMemory[key]=copyMove(raw)
 c.skills[slot]=copyMove(raw)
 c.pp??={}
 c.pp[key]??=movePP(key)
 return true
}
export function learnMove(c,party,key,slot){
 return replaceMove(c,learnableMoves(c,party),key,slot)
}
export function equipMove(c,party,key,slot){
 return replaceMove(c,moveLibrary(c,party),key,slot)
}
// Pick a free cell close to the formation, even when last wave left walls behind.
export function formation(party,enemies,field,player,kind){
 const cx=Math.round(player.x),cz=Math.round(player.z),taken=new Set()
 function place([dx,dz]){
  for(let r=0;r<16;r++)for(let x=dx-r;x<=dx+r;x++)for(let z=dz-r;z<=dz+r;z++){
   const key=x+','+z
   if(Math.abs(x)>7||Math.abs(z)>5||taken.has(key)||!field.walk(cx+x,cz+z))continue
   taken.add(key);return {x:cx+x,z:cz+z}
  }
  throw new Error('战场无可用落点')
 }
 const spots=kind==='survival-3'?[[0,-2],[-4,1],[4,1]]:kind==='survival-4'?[[1,-2],[4,-3],[-4,-2],[0,-3]]:[[0,-2],[2,-2],[-2,-2],[3,-3]]
 return {party:party.map((_,i)=>place([[-2,2],[0,2],[2,2]][i])),enemies:enemies.map((_,i)=>place(spots[i]))}
}

