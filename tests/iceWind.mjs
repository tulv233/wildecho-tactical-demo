import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../vendor/three.module.js'
import {createTacticalBattle} from '../src/battle3d.js'
import {createField} from '../src/elements.js'
import {prepareCourt,guards} from '../src/courtRules.js'
import {creatureCatalog,enemyCatalog} from '../src/catalog.js'
import {skillFor,encounter} from '../src/encounters.js'

const pt=(x,z=0)=>({x,z})
const wind={id:'cast',element:'风',cost:1,range:8,damage:10}
const unit=id=>({id,name:id,hp:150,maxHp:150,atk:10})
function setup(field,spots=[2]){
  return createTacticalBattle({
    THREE,scene:new THREE.Scene(),field,party:[unit('owl')],
    enemies:spots.map(x=>unit('enemy'+x)),
    positions:{party:[pt(0)],enemies:spots.map(x=>pt(x))}
  })
}

test('Cover absorbs a collision charge only on commit, then breaks back into its original floor',()=>{
  const field=createField({'3,0':'water'})
  field.react('岩',pt(0),pt(3),[],false,{coverCharges:1})
  const battle=setup(field)
  const foe=battle.state.units[1]
  for(const remaining of [2,1]){
    const before=field.version
    const plan=battle.check(wind,pt(2))
    assert.equal(plan.reaction.impact.breaks,remaining===1)
    assert.equal(plan.hits[0].impactDamage,18)
    assert.equal(plan.hits[0].moved,false)
    assert.equal(field.version,before)
    assert.equal(field.durability(3,0),remaining)
    const hp=foe.hp
    assert.ok(battle.useSkill(wind,pt(2)))
    assert.equal(hp-foe.hp,plan.damage)
    assert.equal(field.durability(3,0),remaining-1)
    assert.ok(foe.statuses.offBalance)
  }
  assert.equal(field.get(3,0),'water')
  battle.finish(false)
})

test('A body check in a flame trail affects both opponents once and counts only flame damage as fire',()=>{
  const battle=setup(createField({'3,0':'fire'}),[2,4])
  const plan=battle.check(wind,pt(2))
  assert.equal(plan.reaction.impact.kind,'enemy')
  assert.deepEqual(plan.hits.map(h=>[h.x,h.damage]),[[3,57],[4,47]])
  assert.ok(battle.useSkill(wind,pt(2)))
  assert.equal(battle.getFeedbackHistory().find(h=>h.kind==='reaction').fireDamage,70)
  for(const foe of battle.state.units.slice(1)){
    assert.equal(150-foe.hp,plan.hits.find(h=>h.id===foe.id).damage)
    assert.ok(foe.statuses.offBalance)
  }
  battle.finish(false)
})

test('Slipping is capped, allies stop it safely, and only a real gap can be fatal',()=>{
  const field=createField({'4,0':'ice','5,0':'ice','6,0':'ice','7,0':'gap'})
  const victim={...pt(2),id:'foe'}
  const forecast=opts=>field.react('风',pt(0),victim,[victim],true,{allowFall:true,...opts})
  assert.equal(forecast().slide,2)
  assert.equal(forecast().hits[0].x,6)
  assert.ok(!forecast().hits[0].fall)
  for(const plan of [forecast({occupied:[pt(5)]}),forecast({inBounds:x=>x<5})]){
    assert.equal(plan.hits[0].x,4)
    assert.equal(plan.hits[0].damage,0)
    assert.equal(plan.impact,undefined)
  }
  field.set(5,0,'gap')
  assert.equal(forecast().hits[0].fall,true)
  assert.equal(forecast().slide,1)
})

test('Watercourt four-AP opening uses the real party, guard positions, movement, ice and wind',()=>{
  const field=createField()
  prepareCourt(field)
  const party=['brookit','frosthorn','galeowl'].map(id=>structuredClone(creatureCatalog[id]))
  const {enemies}=encounter('final',enemyCatalog)
  const battle=createTacticalBattle({THREE,scene:new THREE.Scene(),field,party,enemies,levelId:'final',
    positions:{party:[pt(10,7),pt(11,6),pt(13,6)],enemies:guards}})
  const guard=battle.state.units[3]
  const cast=i=>skillFor(party[i],0)
  assert.ok(battle.useSkill(cast(0),guards[0]))
  assert.equal(field.get(11,1),'water')
  assert.ok(battle.select('frosthorn'))
  assert.ok(battle.useSkill(cast(1),guards[0]))
  assert.equal(field.get(11,1),'ice')
  assert.ok(battle.select('galeowl'))
  assert.ok(battle.moveTo(pt(11,5)))
  const plan=battle.check(cast(2),guards[0]),hp=guard.hp
  assert.equal(plan.reaction.slide,1)
  assert.equal(plan.hits[0].z,0)
  assert.ok(battle.useSkill(cast(2),guards[0]))
  assert.equal(battle.state.ap,0)
  assert.equal(guard.mesh.position.z,0)
  assert.equal(guard.hp,hp-plan.damage)
  battle.update(.1)
  assert.ok(guard.avatar.position.z>0)
  battle.update(.3)
  assert.equal(guard.avatar.position.z,0)
  battle.finish(false)
  assert.equal(field.get(11,1),'ice')
})
