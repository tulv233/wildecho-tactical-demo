import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../vendor/three.module.js'
import {createTacticalBattle} from '../src/battle3d.js'
import {createField} from '../src/elements.js'
import {prepareCourt,guards} from '../src/courtRules.js'
import {creatureCatalog,enemyCatalog} from '../src/catalog.js'
import {skillFor,encounter,squads} from '../src/encounters.js'

const p=(x,z)=>({x,z})
const pos=u=>p(u.mesh.position.x,u.mesh.position.z)
const line=b=>b.getThreats().find(t=>t.kind==='charge')
function setup(t,squad=0,full=false){
  const field=createField()
  prepareCourt(field)
  const party=squads[squad].ids.map(id=>structuredClone(creatureCatalog[id]))
  const enemies=encounter('final',enemyCatalog).enemies.slice(0,full?3:1)
  const b=createTacticalBattle({THREE,scene:new THREE.Scene(),party,enemies,field,levelId:'final',
    positions:{party:[p(10,7),p(11,6),p(13,6)],enemies:guards}})
  t.after(()=>b.finish(false))
  const [,target,,guard]=b.state.units
  return {field,b,target,guard,cast:(i,n=0)=>skillFor(party[i],n)}
}

test('The opening lane deals the predicted damage and has a round of recovery',t=>{
  const {b,target,guard}=setup(t)
  assert.equal(line(b).damage,46)
  assert.equal(line(b).targetId,target.id)
  const before=target.hp
  b.endTurn()
  assert.equal(before-target.hp,46)
  assert.deepEqual(pos(guard),p(11,5))
  assert.ok(!guard.statuses.breached && !line(b))
  b.endTurn()
  assert.equal(line(b).targetId,target.id)
})

test('Sidestepping leaves a fixed heading, and exposes the front for exactly one turn',t=>{
  const {b,target,guard}=setup(t)
  b.select(target.id)
  const step=p(10,5)
  const forecast=b.check(null,step).chargeLine
  assert.equal(forecast.outcome,'miss')
  assert.equal(line(b).outcome,'hit')
  assert.ok(b.moveTo(step))
  assert.deepEqual(line(b),forecast)
  b.endTurn()
  assert.deepEqual(pos(guard),p(11,7))
  assert.equal(guard.statuses.breached.turns,1)
  b.update(.4)
  assert.equal(guard.frontMarker.visible,false)
  b.select('brookit')
  assert.ok(b.moveTo(p(11,8)))
  const attack={id:'basic',damage:30,range:3}
  assert.equal(b.check(attack,pos(guard)).damage,30)
  b.endTurn()
  b.update(.4)
  assert.equal(guard.frontMarker.visible,true)
  assert.equal(b.check(attack,pos(guard)).damage,6)
})

test('The actual rock squad can interrupt the captain with one rock, revealing water again',t=>{
  const {b,guard,target,field,cast}=setup(t,2,true)
  b.select(target.id)
  const wall=cast(1),cell=p(11,5),version=field.version
  const plan=b.check(wall,cell).chargeLine
  assert.equal(plan.outcome,'crash')
  assert.equal(plan.selfDamage,46)
  assert.equal(field.version,version)
  assert.ok(b.useSkill(wall,cell))
  assert.deepEqual(line(b),plan)
  assert.equal(field.durability(11,5),1)
  b.endTurn()
  assert.equal(field.get(11,5),'water')
  assert.deepEqual(pos(guard),p(11,4))
  assert.equal(guard.hp,146)
  assert.equal(target.hp,target.maxHp)
  assert.equal(guard.statuses.breached.turns,1)
})

test('Freezing the guard cancels the lane before and after cast',t=>{
  const {b,guard,cast}=setup(t,2)
  assert.equal(b.check(cast(0),pos(guard)).chargeLine,null)
  assert.ok(b.useSkill(cast(0),pos(guard)))
  assert.ok(!line(b))
  b.endTurn()
  assert.deepEqual(pos(guard),guards[0])
  assert.ok(!guard.statuses.breached)
})

test('A rescue bond and a shield absorb damage in the preview and on impact',t=>{
  const {b,target}=setup(t)
  b.state.units[0].bondMethod='救助'
  assert.ok(b.moveTo(p(10,6)))
  assert.equal(line(b).guarded,8)
  const shield={id:'shield'}
  assert.equal(b.check(shield,pos(target)).chargeLine.damage,3)
  assert.ok(b.useSkill(shield,pos(target)))
  assert.equal(line(b).damage,3)
  b.endTurn()
  assert.equal(target.maxHp-target.hp,3)
  assert.equal(target.shield,0)
})

function lane(t,withAlly=false){
  const field=createField()
  const unit=id=>({id,name:id,hp:110,maxHp:110,atk:10})
  const enemies=[{...unit('guard'),charge:4,atk:23}]
  if(withAlly) enemies.push({...unit('foe'),hp:40,range:6})
  const b=createTacticalBattle({THREE,scene:new THREE.Scene(),field,
    party:[unit('bait'),unit('owl')],enemies,
    positions:{party:[p(0,3),p(-4,1)],enemies:[p(0,0),p(-2,1)]}})
  t.after(()=>b.finish(false))
  return b
}
const wind={id:'cast',element:'风',damage:8,range:6}
test('Wind can put an enemy in the lane, and a defeated ally of the guard loses its action',t=>{
  const b=lane(t,true)
  b.select('owl')
  const plan=b.check(wind,p(-2,1)).chargeLine
  assert.ok(plan.friendly)
  assert.equal(plan.targetId,'foe')
  assert.ok(b.useSkill(wind,p(-2,1)))
  assert.deepEqual(line(b),plan)
  b.endTurn()
  assert.equal(b.state.units[3].hp,0)
  assert.equal(b.state.units[0].hp,110)
  assert.equal(b.state.units[1].hp,110)
})

test('Pushing the guard shifts the lane without turning the charge back toward its bait',t=>{
  const b=lane(t)
  b.select('owl')
  const plan=b.check(wind,p(0,0)).chargeLine
  assert.deepEqual(plan.position,p(2,4))
  assert.ok(b.useSkill(wind,p(0,0)))
  assert.deepEqual(line(b),plan)
  assert.equal(b.state.units[2].facing.z,1)
  b.endTurn()
  assert.deepEqual(pos(b.state.units[2]),p(2,4))
})

test('A burning lane hurts on entry and the last ice tile extends momentum into a real gap',t=>{
  const b=lane(t)
  assert.ok(b.moveTo(p(1,3)))
  b.setTerrain(p(0,1),'fire')
  assert.equal(line(b).selfDamage,8)
  b.setTerrain(p(0,5),'gap')
  assert.equal(line(b).outcome,'miss')
  b.setTerrain(p(0,4),'ice')
  assert.equal(line(b).slide,1)
  assert.equal(line(b).outcome,'fall')
  b.endTurn()
  assert.equal(b.state.units[2].hp,0)
  assert.ok(b.state.result.won)
})

test('A pending bolt resolves before the rush and can be disconnected by a new wall',t=>{
  const b=lane(t)
  for (let x=0;x<=3;x++) b.setTerrain(p(x,0),'water')
  const bolt={id:'skybolt',damage:120,range:7}
  assert.equal(b.check(bolt,p(3,0)).chargeLine,null)
  assert.ok(b.useSkill(bolt,p(3,0)))
  assert.ok(!line(b))
  const rock={id:'cast',element:'岩',range:6}
  const plan=b.check(rock,p(1,0)).chargeLine
  assert.equal(plan.outcome,'hit')
  assert.ok(b.useSkill(rock,p(1,0)))
  assert.deepEqual(line(b),plan)
  b.endTurn()
  assert.equal(b.state.units[0].hp,64)
})

test('Watercourt opening lets a wind owl redirect a locked rush into the thorn beast',t=>{
  const {b,target,guard,cast}=setup(t,1,true)
  b.select(target.id)
  assert.ok(b.useSkill(cast(1),pos(guard)))
  assert.deepEqual(pos(guard),p(11,1))
  assert.ok(b.moveTo(p(11,4)))
  const beast=b.state.units[5]
  const plan=b.check(cast(1,3),pos(beast))
  assert.ok(plan.ok,plan.text)
  assert.equal(plan.chargeLine.targetId,beast.id)
  assert.ok(b.useSkill(cast(1,3),pos(beast)))
  assert.equal(b.state.ap,0)
  assert.deepEqual(line(b),plan.chargeLine)
  const hp=beast.hp
  b.endTurn()
  assert.equal(hp-beast.hp,46)
  b.update(.09)
  assert.ok(guard.avatar.userData.parts.model.position.z>.3)
  b.update(.35)
  assert.equal(guard.avatar.userData.parts.model.position.z,0)
  assert.deepEqual(pos(guard),p(11,1))
  assert.equal(target.hp,target.maxHp)
})
