import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../vendor/three.module.js'
import {makeMill,mill,millFed,inlet,turnMill} from '../src/tideMill.js'
import {createField} from '../src/elements.js'
import {prepareCourt,guards,courtPath,castInCourt} from '../src/courtRules.js'
import {openFlagshipRoute} from '../src/flagshipRoutes.js'
import {createTacticalBattle} from '../src/battle3d.js'
import {createBendScenery} from '../src/bendScenery.js'
import {creatureCatalog,enemyCatalog} from '../src/catalog.js'
import {skillFor,encounter} from '../src/encounters.js'
import {hearths} from '../src/fieldAbilities.js'

const fresh=()=>{const f=createField();prepareCourt(f);return f}
const prime=f=>castInCourt(f,{type:'水',c:{}},{x:mill.x-1,z:mill.z+2},inlet)
test('Water cast or moonwell feeds the mill. Ice interrupts flow. Wind can still drive the wheel',()=>{
 const f=fresh()
 assert.ok(courtPath(f,{x:2,z:22},{x:mill.x-1,z:mill.z+2}).length>200)
 assert.equal(millFed(f),false)
 assert.equal(turnMill(f,'flood'),false)
 prime(f)
 assert.equal(millFed(f),true)
 f.react('冰',mill,mill)
 assert.equal(millFed(f),false)
 assert.equal(turnMill(f,'ebb'),false)
 assert.ok(turnMill(f,'ebb',true))
 const g=fresh()
 openFlagshipRoute(g,'moonwell')
 assert.ok(millFed(g))
})
test('The sluice opens a real west crossing, then floods guards, douses fires and preserves existing routes',()=>{
 const f=fresh()
 prime(f)
 f.set(3,4,'ice');f.set(6,4,'ford')
 f.set(11,1,'rock')
 const step=()=>courtPath(f,{x:4,z:5},{x:4,z:3})
 assert.ok(step().length>2)
 turnMill(f,'ebb')
 assert.equal(step().length,2)
 for(const p of hearths)f.set(p.x,p.z,'fire')
 turnMill(f,'flood')
 assert.ok(step().length>2)
 assert.equal(f.get(6,4),'ford')
 assert.equal(f.get(3,4),'ice')
 assert.equal(f.get(11,1),'rock')
 for(const p of [...hearths,...guards])assert.equal(f.get(p.x,p.z),'water')
 for(const p of hearths)assert.ok(f.mist(p.x,p.z))
})
const battle=(f,seals=[])=>{
 const party=['frosthorn','thunderhart','brookit'].map(id=>structuredClone(creatureCatalog[id]))
 const positions={party:[[10,7],[11,6],[13,6]],enemies:guards}
 const b=createTacticalBattle({THREE,scene:new THREE.Scene(),field:f,party,positions,seals,levelId:'final',
  enemies:encounter('final',enemyCatalog).enemies,initialAP:4})
 b.select('thunderhart')
 const u=b.state.units
 return {b,u,move:skillFor(u[1],3),forecast:()=>b.state.threats.find(t=>t.kind==='storm')}
}
test('Lock, move both allies out of the flooded circuit, then strike all guards before their turn',()=>{
 const f=fresh();prime(f);turnMill(f,'flood')
 const {b,u,move,forecast}=battle(f)
 const version=f.version,plan=b.check(move,guards[0])
 assert.equal(plan.hits.length,5)
 assert.equal(f.version,version)
 assert.ok(!forecast())
 const hp=u.map(t=>t.hp)
 assert.ok(b.useSkill(move,guards[0]))
 assert.equal(u[1].pp.skybolt,3)
 assert.equal(b.state.ap,2)
 assert.ok(!b.useSkill(move,guards[0]))
 assert.deepEqual(hp,u.map(t=>t.hp))
 assert.ok(b.moveTo({x:11,z:7}))
 assert.ok(b.select('brookit'))
 assert.ok(b.moveTo({x:15,z:5}))
 assert.equal(forecast().hits.some(h=>h.ally),false)
 const expected=forecast().hits
 assert.equal(expected.length,3)
 b.endTurn()
 for(const hit of expected){
  const i=u.findIndex(t=>t.id===hit.id)
  assert.equal(u[i].hp,hp[i]-hit.damage)
 }
 assert.equal(b.state.round,2)
 assert.ok(!forecast())
 assert.equal(b.state.feedbackHistory.filter(e=>e.kind==='bolt').length,1)
})
test('A late flood or freeze changes the pending strike without changing its center. Retreat cancels it',()=>{
 const f=fresh(),{b,u,move,forecast}=battle(f)
 const p={x:9,z:2}
 b.useSkill(move,p)
 const n=forecast().hits.length
 b.select('brookit')
 assert.ok(b.useSkill(skillFor(u[2],0),p))
 assert.ok(forecast().hits.length>n)
 assert.ok(b.select('frosthorn'))
 assert.ok(b.useSkill(skillFor(u[0],1),p))
 assert.equal(f.get(p.x,p.z),'ice')
 assert.equal(forecast().conduction.length,0)
 assert.deepEqual(forecast().position,p)
 b.finish(false)
 assert.equal(b.state.pendingBolt,null)
 assert.equal(b.state.feedbackHistory.some(e=>e.kind==='bolt'),false)
})
test('Only an actual direct strike can win a seal victory. Splash can raise the bridge via water',()=>{
 const seal={x:15,z:2,element:'雷'}
 for(const x of [14,15]){
  const f=fresh()
  f.set(15,2,'water')
  const {b,move}=battle(f,[seal])
  assert.ok(b.moveTo({x:11,z:5}))
  assert.ok(b.useSkill(move,{x,z:2}))
  assert.ok(!b.state.seals[0].active)
  assert.equal(f.get(15,2),'water')
  b.endTurn()
  assert.equal(f.get(15,2),'plank')
  assert.equal(b.state.sealsWon,x===15)
  assert.equal(b.state.active,x!==15)
 }
})
test('Lightning is visible outside the bend and the mill animates in either direction',()=>{
 const scene=new THREE.Scene(),art=createBendScenery(THREE,scene),wheel=makeMill(THREE,scene)
 art.flash({x:11,y:.25,z:4},1)
 art.update(1.2,false)
 const bolt=scene.getObjectByName('willow-bolt')
 assert.ok(bolt.visible&&bolt.parent.visible)
 assert.deepEqual(bolt.position.toArray(),[11,.25,4])
 for(const mode of ['flood','ebb']){
  wheel.update(.05,1,true,mode,true)
  scene.updateMatrixWorld()
  scene.traverse(obj=>{
   assert.ok(obj.matrixWorld.elements.every(Number.isFinite))
   if(obj.isInstancedMesh)assert.ok(obj.instanceMatrix.array.every(Number.isFinite))
  })
 }
})
