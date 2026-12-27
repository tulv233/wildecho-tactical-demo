import test from 'node:test'
import assert from 'node:assert/strict'
import {createField} from '../src/elements.js'
import {prepareCourt,castInCourt,reconcileCourt,courtPath,captive} from '../src/courtRules.js'
const fresh=()=>{const field=createField();prepareCourt(field);return field}
const cast=(field,type,x,z,preview=false,from={x:11,z:6})=>castInCourt(field,{type,c:{}},from,{x,z},preview)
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

