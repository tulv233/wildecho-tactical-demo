import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../vendor/three.module.js'
import {createTacticalBattle} from '../src/battle3d.js'
import {createField} from '../src/elements.js'
import {prepareCourt,castInCourt,courtPath} from '../src/courtRules.js'
import {atBend as p,bendPositions,blooms,bend} from '../src/thunderBend.js'
import {encounter,skillFor} from '../src/encounters.js'
import {creatureCatalog,enemyCatalog} from '../src/catalog.js'
const fresh=()=>{const f=createField();prepareCourt(f);return f}
const cast=(f,type,target,preview=false)=>castInCourt(f,{type,c:{}},p(0,5),target,preview)
const fight=(ids,f=fresh())=>{
 const player={position:p(0,5)},party=ids.map(id=>structuredClone(creatureCatalog[id]))
 const {enemies}=encounter('thunderbend',enemyCatalog)
 const b=createTacticalBattle({THREE,scene:new THREE.Scene(),player,party,enemies,levelId:'thunderbend',
  positions:bendPositions(party.length,f,player.position),field:f,initialAP:4})
 return {b,f,u:b.state.units,threat:()=>b.state.threats[0]}
}
test('The bend is on foot from the court, and every bank can deploy without occupying the copper blooms',()=>{
 const f=fresh()
 assert.ok(courtPath(f,{x:2,z:22},p(0,5),true).length>200)
 for(const pos of [p(0,5),p(5,0),p(-5,0),p(0,-5)]){
  const {party,enemies}=bendPositions(3,f,pos)
  assert.equal(new Set([...party,...enemies,...blooms].map(a=>a.x+','+a.z)).size,6)
 }
})
test('Only a single connected discharge releases the animal. Ice breaks the circuit and preview is inert',()=>{
 const f=fresh()
 for(const b of blooms)assert.equal(cast(f,'雷',b).blooms,1)
 assert.equal(f.bend.freed,false)
 cast(f,'水',p(0,1))
 assert.equal(cast(f,'雷',p(0,1),true).blooms,2)
 assert.equal(f.bend.freed,false)
 cast(f,'冰',p(0,1))
 cast(f,'雷',p(0,1))
 assert.equal(f.bend.freed,false)
 const g=fresh()
 cast(g,'水',p(0,1))
 cast(g,'雷',blooms[1])
 assert.equal(g.bend.freed,true)
 prepareCourt(g)
 assert.equal(g.bend.freed,false)
})
test('Move off a fixed warning, then divert the next bolt with water for a nonlethal win',()=>{
 const {b,u,f,threat}=fight(['emberling','voltkit','brookit'])
 assert.equal(threat().hits[0].damage,48)
 assert.ok(b.moveTo(p(-1,1)))
 assert.deepEqual(threat().position,p(0,3))
 assert.equal(threat().hits.length,0)
 b.endTurn()
 assert.equal(u[0].hp,100)
 assert.deepEqual(threat().position,p(-2,3))
 assert.ok(b.select('brookit'))
 assert.ok(b.useSkill(skillFor(u[2],0),bend))
 assert.equal(threat().blooms,2)
 assert.equal(threat().hits.length,0)
 assert.equal(f.bend.freed,false)
 b.endTurn()
 assert.equal(b.state.result.won,true)
 assert.equal(f.bend.freed,true)
 assert.ok(u.at(-1).hp>0)
})
test('A nonlethal circuit works on the player turn after retreating into the same world',()=>{
 const {b,f,u}=fight(['brookit','voltkit'])
 b.useSkill(skillFor(u[0],0),p(0,1))
 b.finish(false)
 assert.equal(f.get(bend.x,bend.z+1),'water')
 const {b:retry,u:team}=fight(['voltkit'],f)
 const move=skillFor(team[0],0)
 assert.equal(retry.check(move,p(0,1)).reaction.blooms,2)
 assert.equal(f.bend.freed,false)
 retry.useSkill(move,p(0,1))
 assert.equal(retry.state.result.won,true)
 assert.equal(f.bend.freed,true)
})
test('Reflect a strike off a small pool without joining both blooms. Damage matches the warning on both sides',()=>{
 const {b,u,threat}=fight(['brookit'])
 assert.ok(b.useSkill(skillFor(u[0],0),p(-2,1)))
 const bolt=threat()
 assert.equal(bolt.hits.length,2)
 assert.notEqual(bolt.blooms,2)
 const hp=u.map(t=>t.hp)
 b.endTurn()
 for(const [i,t] of u.entries())assert.equal(t.hp,hp[i]-bolt.hits.find(h=>h.id===t.id).damage)
})
test('The stag can be defeated directly without using a circuit',()=>{
 const {b,u,f}=fight(['emberling'])
 for(let i=0;i<5&&b.state.active;i++){
  while(b.state.active&&b.state.ap>0)assert.ok(b.useSkill(skillFor(u[0],0),bend))
  if(b.state.active)b.endTurn()
 }
 assert.equal(b.state.result.won,true)
 assert.equal(f.bend.freed,false)
})
test('A recruited stag can dash onto dry ground and charge a shield on wet ground',()=>{
 const {b,u}=fight(['thunderhart'])
 const dash=skillFor(u[0],1)
 assert.ok(b.useSkill(dash,p(-2,3)))
 assert.equal(u[0].shield,0)
 assert.equal(b.check(dash,p(0,3)).charge,20)
 assert.ok(b.useSkill(dash,p(0,3)))
 assert.equal(u[0].shield,20)
})

test('Willow foliage stays within instance buffers and lightning follows its cell',async()=>{
 const {createBendScenery}=await import('../src/bendScenery.js')
 const scene=new THREE.Scene()
 const art=createBendScenery(THREE,scene)
 art.flash(p(0,3),1);art.update(1.1,true,bend,false)
 scene.updateMatrixWorld()
 scene.traverse(obj=>{
  if(obj.isInstancedMesh)assert.ok(obj.count>0&&obj.count<=obj.instanceMatrix.count)
  assert.ok(obj.matrixWorld.elements.every(Number.isFinite))
 })
 const bolt=scene.getObjectByName('willow-bolt')
 assert.deepEqual(bolt.getWorldPosition(new THREE.Vector3()).toArray(),[bend.x,0,bend.z+3])
 art.update(1.7,true,bend,true)
 assert.equal(bolt.visible,false)
})
