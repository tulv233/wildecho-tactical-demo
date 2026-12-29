import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from '../vendor/three.module.js'
import {tracks,trackPreview,trailToCast,matchesTrack} from '../src/wildTracks.js'
import {createField} from '../src/elements.js'
import {createTacticalBattle} from '../src/battle3d.js'
import {creatureCatalog} from '../src/catalog.js'
import {castInCourt,prepareCourt} from '../src/courtRules.js'
import {skillFor} from '../src/encounters.js'

const pt=(x,z=0)=>({x,z})
test('All six native tracks use actual court casts, including steam, ice and the dry edge of a burn',()=>{
 for(const id of Object.keys(tracks)){
  const field=createField()
  prepareCourt(field)
  const origin=pt(2,22),target=pt(3,20)
  const cast=type=>castInCourt(field,{type,c:{}},origin,target)
  if(['brookit','frosthorn'].includes(id))cast('水')
  const element=({voltkit:'水',brookit:'火',frosthorn:'冰',galeowl:'火',mossback:'岩',emberling:'火'})[id]
  const version=field.version
  const preview=castInCourt(field,{type:element,c:{}},origin,target,true)
  const expected=trailToCast(id,trackPreview(field,preview),pt(3,15),target,preview)
  assert.equal(field.version,version)
  const changed=cast(element)
  const path=trailToCast(id,field,pt(3,15),target,changed)
  assert.ok(path,id)
  assert.deepEqual(path,expected)
  assert.ok(path.every(({x,z})=>field.walk(x,z)&&field.get(x,z)!=='fire'))
  assert.equal(matchesTrack(id,field,path.at(-1)),true)
  assert.equal(trailToCast(id,field,pt(3,15),target,{cells:[]}),null)
  assert.equal(trailToCast(id,field,pt(-30,15),target,changed),null)
 }
})

test('A trail cannot cross flames, deep water or a barricade and disappears if a cast is undone',()=>{
 const field=createField({'0,1':'river','1,0':'rock','-1,0':'fire','0,-1':'gap'})
 const target=pt(0,4),changed=field.react('水',pt(0,7),target)
 const find=()=>trailToCast('voltkit',field,pt(0),target,changed)
 assert.equal(find(),null)
 field.set(1,0,'')
 assert.deepEqual(find()[1],pt(1))
 field.react('冰',pt(0,7),target)
 assert.equal(find(),null)
})

function battleFor(field,track,ap=1){
 const party=['voltkit','brookit'].map(id=>structuredClone(creatureCatalog[id]))
 if(track)party[0].track='voltkit'
 return createTacticalBattle({THREE,scene:new THREE.Scene(),field,party,initialAP:ap,
  enemies:[{id:'target',name:'target',hp:300,atk:1,range:6}],positions:{party:[pt(0),pt(0,1)],enemies:[pt(6)]}})
}
test('A recruited voltkit can follow a freshly made pool at zero AP exactly once, or save its stride for another pool',()=>{
 const field=createField(),b=battleFor(field,true)
 b.select('brookit')
 assert.ok(b.useSkill(skillFor(creatureCatalog.brookit,0),pt(4,1)))
 b.select('voltkit')
 assert.equal(b.state.ap,0)
 assert.ok(b.getPreview().cells.some(p=>p.track&&p.x===3&&p.z===0))
 assert.equal(b.check(null,pt(1)).ok,false)
 assert.equal(b.check(null,pt(3)).cost,0)
 assert.ok(b.moveTo(pt(3)))
 assert.equal(b.state.ap,0)
 assert.equal(b.moveTo(pt(4)),false)
 b.endTurn()
 assert.equal(b.check(null,pt(4)).cost,0)
 assert.ok(b.moveTo(pt(4)))
 assert.equal(b.state.ap,1)
 assert.equal(b.check(null,pt(3)).cost,1)
 b.finish(false)
})

test('Normal party members still pay AP and a stale gold preview cannot be used after freezing',()=>{
 for(const learned of [false,true]){
  const field=createField({'2,0':'water'})
  const b=battleFor(field,learned)
  assert.equal(b.check(null,pt(2)).cost,learned?0:1)
  field.set(2,0,'ice')
  assert.ok(b.moveTo(pt(2)))
  assert.equal(b.state.ap,0)
  b.finish(false)
 }
})
