import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../vendor/three.module.js'
import {creatureCatalog} from '../src/catalog.js'
import {createCreatureAvatar,markCreatureAbility,updateCreatureAvatar,updateFollowers} from '../src/creatureWorld.js'

test('All rig poses remain finite and keep their real world hit cell',()=>{
  for(const creature of [...Object.values(creatureCatalog),{type:'敌',armor:true},{type:'敌',range:3},{type:'敌',range:1}]){
    const a=createCreatureAvatar(T,creature)
    const root=a.position.set(11,1,5).clone()
    assert.ok(a.userData.parts.body.geometry.attributes.coat)
    for(const state of ['idle','move','attack','hit','happy','ability']){
      a.userData.state=state
      updateCreatureAvatar(a,.13,.13)
      a.updateMatrixWorld()
      a.traverse(j=>assert.ok(j.matrixWorld.elements.every(Number.isFinite),creature.id+' '+state+' '+j.name))
      assert.deepEqual(a.position,root)
      if(state==='hit')assert.ok(a.userData.coat.hit.value>.95)
      if(state==='attack')assert.ok(a.userData.parts.model.position.z>0)
    }
  }
})

test('The cast direction overrides the opening pose until the action ends',()=>{
  const actor=createCreatureAvatar(T,creatureCatalog.brookit)
  const hero=new T.Group()
  const options={placement:()=>({x:13,z:8,yaw:1.2})}
  const tick=()=>{
    updateFollowers([actor],hero,.05,options)
    updateCreatureAvatar(actor,0,.05)
  }
  tick()
  assert.equal(actor.rotation.y,1.2)
  assert.ok(markCreatureAbility(actor,1))
  actor.userData.lookAtPoint={x:10,z:8}
  actor.userData.wading=true
  for(let i=0;i<10;i++)tick()
  assert.ok(Math.abs(actor.rotation.y+Math.PI/2)<.01)
  assert.ok(actor.userData.finSpread>.85)
  for(let i=0;i<40;i++)tick()
  assert.equal(actor.userData.lookAtPoint,null)
  assert.ok(Math.abs(actor.rotation.y-1.2)<.01)
  assert.deepEqual(actor.position.toArray(),[13,0,8])
})
