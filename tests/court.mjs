import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../vendor/three.module.js'
import {createTacticalBattle} from '../src/battle3d.js'
import {createField} from '../src/elements.js'
import {openSpring,spring,springExit,springApproach,prepareCourt,castInCourt,reconcileCourt,courtPath,captive,guardedAt,guards,flankFormation,courtBounds,basinBounds} from '../src/courtRules.js'
import {openFlagshipRoute,flagshipRoutes} from '../src/flagshipRoutes.js'
const fresh=()=>{const field=createField();prepareCourt(field);return field}
const cast=(field,type,x,z,preview=false,from={x:11,z:6})=>castInCourt(field,{type,c:{}},from,{x,z},preview)
test('The watercourt perimeter leaves a full outer scouting basin',()=>{
 assert.equal(courtBounds(-220,-180),true)
 assert.equal(courtBounds(300,250),true)
 assert.equal(courtBounds(-221,-180),false)
 assert.equal(courtBounds(300,251),false)
 assert.equal(basinBounds(-320,-250),true)
 assert.equal(basinBounds(420,370),true)
 assert.equal(basinBounds(-321,-250),false)
 assert.equal(basinBounds(420,371),false)
})
test('Far landmark routes alter the shared exploration and battle field',()=>{
 const f=createField()
 f.set(-56,-55,'gap');f.set(88,-48,'gap');f.set(-68,96,'vine')
 assert.equal(f.walk(-56,-55),false)
 openFlagshipRoute(f,'moonwell')
 assert.equal(f.get(-56,-55),'water');assert.equal(f.walk(-56,-55),true)
 assert.ok(flagshipRoutes.moonwell.length>40)
 openFlagshipRoute(f,'stormlens')
 assert.equal(f.get(88,-48),'plank');assert.equal(f.walk(88,-48),true)
 openFlagshipRoute(f,'rootarchive')
 assert.equal(f.get(-68,96),'fire');assert.equal(f.walk(-68,96),true)
 f.tick().tick().tick()
 assert.equal(f.get(-68,96),'')
})
test('Near landmark ring opens purposeful physical routes',()=>{
 const f=fresh()
 assert.equal(f.walk(-16,16),false)
 assert.equal(f.walk(35,-13),false)
 assert.equal(f.walk(-18,31),false)
 openFlagshipRoute(f,'wetland')
 openFlagshipRoute(f,'windcut')
 openFlagshipRoute(f,'stoneway')
 assert.equal(f.get(-16,16),'water')
 assert.equal(f.get(35,-13),'plank')
 assert.equal(f.get(-18,31),'ford')
 assert.ok(courtPath(f,{x:11,z:5},{x:-30,z:18},false)?.length)
 assert.ok(courtPath(f,{x:11,z:5},{x:43,z:-18},false)?.length)
 assert.ok(courtPath(f,{x:11,z:5},{x:-31,z:39},false)?.length)
})
test('The unaltered court has no unguarded path to Moonhare',()=>{
 assert.equal(courtPath(fresh(),{x:11,z:9},captive,true,true),null)
})
for(const [type,x,z,route] of [['火',12,4,'rootgate'],['冰',7,4,'frost'],['岩',8,4,'boulder'],['雷',15,2,'rune']]){
 test(type+' opens a traversable route without crossing the sentries',()=>{
  const f=fresh(),paths=new Set(),v=f.version
  const predicted=cast(f,type,x,z,true)
  assert.equal(f.version,v)
  assert.deepEqual(cast(f,type,x,z).cells,predicted.cells)
  reconcileCourt(f,paths);assert.ok(paths.has(route))
  if(type==='火'){
   assert.equal(f.get(12,4),'fire')
   cast(f,'水',12,4)
  }
  const path=courtPath(f,{x:11,z:6},captive,true,true)
  assert.ok(path?.length);assert.ok(path.every(p=>f.walk(p.x,p.z)&&f.get(p.x,p.z)!=='fire'))
  assert.ok(path.some(p=>p.z===4&&p.x===x))
 })
}
test('An upstream discharge raises the bridge, but ice isolates the dial',()=>{
 for(const freeze of [true,false]){
  const f=fresh()
  cast(f,'水',14,2)
  if(freeze)cast(f,'冰',15,2)
  const r=cast(f,'雷',14,3)
  assert.equal(r.cells.some(c=>c.value==='plank'),!freeze)
  assert.equal(f.walk(15,4),!freeze)
 }
})
test('A gust crosses a deep channel, never rock or ordinary dry land',()=>{
 const f=fresh(),from={x:7,z:6}
 assert.deepEqual(cast(f,'风',7,3,true,from).landing,{x:7,z:3})
 assert.equal(cast(f,'风',7,5,true,from).landing,undefined)
 assert.equal(cast(f,'风',8,3,true,{x:8,z:6}).landing,undefined)
 assert.equal(cast(f,'风',3,0,true,{x:17,z:9}),null)
})
test('Steam opens a temporary path through the guarded shallows without drying the circuit',()=>{
 const f=fresh(),from={x:11,z:9},before=f.version
 const plan=cast(f,'火',10,4,true,from)
 assert.equal(f.version,before)
 assert.equal(f.mistTurns.size,0)
 assert.deepEqual(cast(f,'火',10,4,false,from),plan)
 assert.equal(f.get(10,4),'water')
 assert.equal(f.mist(10,4),3)
 assert.ok(cast(f,'雷',10,4,true).conduction.some(p=>p.x===11&&p.z===3))
 const path=courtPath(f,from,captive,true,true)
 assert.ok(path?.some(p=>p.z===4&&f.mist(p.x,p.z)))
 for(const g of guards)assert.equal(guardedAt(f,g.x,g.z),true)
 assert.ok(!path.some(p=>guards.some(g=>p.x===g.x&&p.z===g.z)))
 f.tick().tick().tick()
 assert.equal(f.mistTurns.size,0)
 assert.equal(courtPath(f,from,captive,true,true),null)
 const fallback=courtPath(f,{x:10,z:3},{x:11,z:5},'retreat')
 assert.ok(fallback?.length)
 assert.ok(!fallback.some(p=>guards.some(g=>p.x===g.x&&p.z===g.z)))
})
test('Dousing flames makes steam which wind moves without refreshing its duration',()=>{
 const f=fresh()
 f.set(10,3,'fire')
 cast(f,'水',10,3)
 f.tick()
 assert.equal(f.mist(10,3),2)
 const plan=cast(f,'风',10,3,true)
 assert.equal(f.mist(10,3),2)
 assert.deepEqual(cast(f,'风',10,3),plan)
 assert.equal(f.mist(10,3),0)
 assert.equal(f.mist(10,1),2)
 assert.equal(f.get(10,3),'water')
 const copy=createField(f)
 copy.tick().tick()
 assert.equal(copy.mistTurns.size,0)
 assert.equal(f.mist(10,1),2)
 f.reset()
 assert.equal(f.mistTurns.size,0)
})
test('A rolled boulder or movable cover creates a lasting crossing on either bank',()=>{
 for(const x of [16,7]){
  const f=fresh(),from={x,z:7}
  if(x===7)cast(f,'岩',x,5,false,from)
  assert.equal(f.get(x,5),'rock')
  const before=f.version,plan=cast(f,'风',x,5,true,from)
  assert.equal(f.version,before)
  assert.deepEqual(plan.roll,{from:{x,z:5},to:{x,z:4},bridge:true})
  assert.deepEqual(cast(f,'风',x,5,false,from),plan)
  f.tick().tick().tick()
  assert.equal(f.get(x,4),'ford')
  assert.equal(f.get(x,5),x===7?'vegetation':'')
  assert.ok(courtPath(f,from,captive,true,true)?.some(p=>p.x===x&&p.z===4))
 }
})
test('Moved cover keeps its charges and cannot roll over a creature',()=>{
 const f=fresh()
 f.react('岩',{x:5,z:9},{x:7,z:9},[],false,{coverCharges:1})
 const clash=f.react('风',{x:5,z:9},{x:7,z:9},[{id:'sentinel',x:8,z:9}])
 assert.equal(clash.roll,undefined)
 assert.equal(f.durability(7,9),2)
 f.set(9,9,'water')
 const result=cast(f,'风',7,9,false,{x:5,z:9})
 assert.equal(result.roll.bridge,false)
 assert.equal(f.durability(9,9),2)
 assert.equal(f.durability(7,9),0)
 assert.ok(f.hitCover({x:8,z:9},{x:10,z:9}))
 assert.ok(f.hitCover({x:8,z:9},{x:10,z:9}))
 assert.equal(f.get(9,9),'water')
})
const battleAt=(field,hero,foe)=>createTacticalBattle({
 THREE:T,scene:new T.Scene(),field,levelId:'final',
 party:[{id:'leader',name:'焰芽',type:'火',hp:100,maxHp:100,atk:20,skills:[]}],
 enemies:[{id:'watcher',name:'守卫',type:'敌',hp:100,maxHp:100,atk:20,range:7}],
 positions:{party:[hero],enemies:[foe]}
})
const attack=element=>({id:'cast',element,cost:1,range:7,damage:15})
test('Steam blocks ranged attacks for both sides, wind can move it, and melee still works',()=>{
 const f=fresh(),target={x:11,z:3},battle=battleAt(f,[11,8],[11,3])
 const basic={id:'basic',range:7,cost:1,damage:15}
 assert.equal(battle.getThreats()[0].kind,'attack')
 assert.equal(battle.check(basic,target).ok,true)
 assert.ok(battle.useSkill(attack('火'),{x:11,z:5}))
 assert.equal(battle.getThreats()[0].kind,'blocked')
 assert.equal(battle.check(basic,target).ok,false)
 assert.equal(f.blocked(target,{x:11,z:4}),false)
 assert.equal(battle.state.ap,3)
 const gust=battle.check(attack('风'),{x:11,z:5})
 assert.ok(gust.ok&&gust.reaction.mist.length)
 assert.ok(battle.useSkill(attack('风'),{x:11,z:5}))
 assert.equal(f.mist(11,7),0)
 battle.endTurn()
 assert.equal(battle.state.units[0].hp,100)
 battle.finish(false)
 assert.ok(f.mistTurns.size)
})
test('Rolling the shore rock during combat opens the same crossing after combat',()=>{
 const f=fresh(),from={x:16,z:7},battle=battleAt(f,[16,7],[11,3])
 const gust=attack('风'),rock={x:16,z:5}
 assert.ok(battle.check(gust,rock).reaction.roll.bridge)
 assert.equal(f.walk(16,4),false)
 assert.ok(battle.useSkill(gust,rock))
 assert.ok(battle.check(null,{x:16,z:4}).ok)
 battle.finish(true)
 assert.ok(courtPath(f,from,captive,true,true)?.some(p=>p.x===16&&p.z===4))
})
test('A trapped rock cannot be rolled onto Moonhare or waste an action',()=>{
 const f=fresh(),rock={x:11,z:1},gust=attack('风')
 f.set(rock.x,rock.z,'rock')
 const battle=battleAt(f,[9,1],[11,3])
 assert.equal(battle.check(gust,rock).ok,false)
 assert.equal(battle.useSkill(gust,rock),false)
 assert.equal(battle.state.ap,4)
 assert.equal(f.get(11,1),'rock')
 assert.equal(f.walk(captive.x,captive.z),true)
})

test('Flanking follows the open bank, and closing the route revokes deployment',()=>{
 const f=fresh(),from={x:11,z:5}
 assert.equal(flankFormation(f,from),null)
 cast(f,'火',10,4)
 const ambush=flankFormation(f,from)
 assert.equal(ambush.length,3)
 assert.ok(ambush.every(([x,z])=>f.mist(x,z)))
 f.tick().tick().tick()
 assert.equal(flankFormation(f,from),null)
 cast(f,'风',16,5,false,{x:16,z:7})
 assert.ok(flankFormation(f,from).every(([x])=>x===16))
 f.set(16,4,'rock')
 assert.equal(flankFormation(f,from),null)
 cast(f,'冰',7,4)
 assert.ok(flankFormation(f,from).every(([x])=>x<9))
})

test('The spring is reachable but still trapped until a safe route exists',()=>{
 const f=fresh(),start={x:11,z:9}
 openSpring(f)
 assert.ok(springApproach(f,start)?.length)
 assert.equal(springExit(f),null)
 assert.equal(courtPath(f,start,captive,true,true),null)
 assert.equal(cast(f,'岩',spring.x,spring.z).cells.length,0)
 cast(f,'火',6,8)
 assert.equal(f.get(6,8),'fire')
 assert.equal(springExit(f),null)
 cast(f,'水',6,8)
 assert.ok(springExit(f)?.some(p=>p.x===6&&p.z===8))
 assert.equal(f.get(6,8),'water')
 assert.ok(f.mist(6,8))
})
test('Cold spring crossings use the same frost, boulder and path rules as the guarded river',()=>{
 for(const route of ['ice','ford']){
  const f=fresh()
  openSpring(f)
  if(route==='ice'){
   cast(f,'冰',spring.x,spring.z,false,spring)
   assert.equal(f.get(7,9),'ice')
  }else{
   cast(f,'岩',8,9)
   cast(f,'风',8,9,false,{x:10,z:9})
   assert.equal(f.get(7,9),'ford')
  }
  assert.ok(springExit(f)?.some(p=>p.x===7&&p.z===9))
  assert.equal(courtPath(f,{x:9,z:9},captive,true,true),null)
  assert.deepEqual(createField(f).stray,spring)
  f.reset()
  assert.equal(f.stray,null)
 }
})

test('Four far shores are reachable and allow a safe return after activation',()=>{
 for(const [kind,x,z] of [['moonwell',-270,-208],['stormlens',348,-208],['rootarchive',-275,302],['cairn',366,302]]){
  const f=fresh(),home={x:10,z:10}
  const steps=courtPath(f,home,{x,z},true,true)
  assert.ok(steps?.length>400,kind)
  const end=steps.at(-1)
  assert.equal(Math.abs(end.x-x)+Math.abs(end.z-z),1)
  openFlagshipRoute(f,kind)
  assert.notEqual(f.get(end.x,end.z),'fire')
  const back=courtPath(f,end,home,true,true)
  assert.ok(back?.length>400)
  for(const p of back)assert.ok(f.walk(p.x,p.z)&&f.get(p.x,p.z)!=='fire'&&!guardedAt(f,p.x,p.z))
  if(kind==='moonwell')assert.equal(f.get(x,z),'water')
  if(kind==='stormlens')assert.equal(f.get(15,4),'plank')
  if(kind==='rootarchive'){
   assert.equal(f.get(12,4),'fire')
   f.tick().tick().tick()
  }
  if(kind==='cairn')assert.equal(f.get(8,4),'ford')
  if(kind!=='moonwell')assert.ok(courtPath(f,home,captive,true,true)?.length,kind)
 }
})
test('Survey paths detour around hazards and reject inaccessible destinations',()=>{
 const f=fresh()
 f.set(200,100,'rock');f.set(201,100,'fire')
 const path=courtPath(f,{x:190,z:100},{x:210,z:100})
 assert.equal(path.length,22)
 assert.ok(!path.some(p=>p.z===100&&(p.x===200||p.x===201)))
 for(const [x,z] of [[209,100],[211,100],[210,99],[210,101]])f.set(x,z,'rock')
 assert.equal(courtPath(f,{x:10,z:10},{x:210,z:100},true,true),null)
 f.set(15,4,'ice');openFlagshipRoute(f,'stormlens')
 assert.equal(f.get(15,4),'ice')
})
