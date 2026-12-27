import * as T from '../vendor/three.module.js'
import assert from 'node:assert/strict'
import {createField} from '../src/elements.js'
import {createTacticalBattle as make} from '../src/battle3d.js'
import { creatureCatalog,enemyCatalog } from '../src/catalog.js'
import { encounter,formation,squads,waveCount,skillFor } from '../src/encounters.js'
import { createProgression } from '../src/progression.js'

const {equal:eq,ok}=assert
const a={id:'a',name:'甲',hp:100,maxHp:100,atk:20}
const b={id:'b',name:'乙',hp:100,maxHp:100,atk:20}
const e={id:'e',name:'敌1',hp:300,range:10,atk:20}
const f={id:'f',name:'敌2',hp:300,range:1,atk:20}
const skill=(element,id='cast',damage=20)=>({id,element,damage,range:10,cost:1})
const pt=(x,z=0)=>({x,z})
let field,scene,controller,end=0
function start(party=[a],enemies=[e],ps=[[0,0,0]],es=[[3,0,0]],seed={},options={}) {
  if (controller?.state.active) controller.finish(false)
  field=createField(seed)
  scene=new T.Scene()
  controller=make({THREE:T,scene,field,party,enemies,positions:{party:ps,enemies:es},onEnd:(won,s)=>{if(won)end++},...options})
  controller.update(.016)
  return controller
}

// Water + evolved lightning, including immunity to consecutive stuns.
let t=start([{...a,type:'水'},{...b,type:'雷',evolved:true,bonuses:{chainDamage:8}}],[e,f],[[0,0],[0,2]],[[3,0],[3,2]])
eq(t.getThreats()[0].damage,20)
eq(t.check(skill('水'),pt(3)).damage,24)
eq(field.get(3,0),'')
ok(t.useSkill(skill('水'),pt(3)))
eq(field.get(3,2),'water')
eq(t.state.units[2].hp,276)
// AP and PP are the two resources. A move can be selected again in the same
// turn while its PP remains, which keeps the familiar move-loop readable.
ok(t.check(skill('水'),pt(3)).ok)
eq(t.check(skill(null,'basic'),pt(3)).damage,26)
ok(t.select('b'))
const {hits,damage,reaction}=t.check(skill('雷','blast'),pt(3))
eq(hits.length,2); eq(damage,132); eq(reaction.hits.length,2)
ok(t.useSkill(skill('雷','blast'),pt(3)))
eq(t.getFeedbackHistory().find(event=>event.element==='雷').chainCount,2)
eq(t.state.units[2].hp,194);eq(t.state.units[3].hp,250);eq(t.state.units[2].stunned,1)
eq(t.getThreats()[0].kind,'stunned')
t.endTurn()
eq(t.getThreats()[0].kind,'attack')
eq(t.check(skill('雷'),pt(3)).hits[0].stun,0)

// Push through fire but stop before friendly units.
t=start([{...a,type:'风',bonuses:{move:2,push:1}},b],[e],[[0,0],[5,0]],[[2,0]],{'3,0':'fire'})
eq(Math.max(...t.getPreview().cells.map(c=>c.d)),7)
eq(t.check(skill('风'),pt(2)).hits[0].x,4)
eq(t.check(skill('风'),pt(2)).damage,59)
ok(t.useSkill(skill('风'),pt(2)))
eq(t.getFeedbackHistory().find(event=>event.element==='风').fireDamage,35)
eq(t.state.units[2].hp,241)
eq(t.state.units[2].mesh.position.x,4)
eq(t.getFeedback().kind,'knockback')
for(let i=0;i<90;i++)t.update(.016)
eq(t.state.units[2].avatar.position.x,0)

// An explicit wind push can carry a target into a marked gap and resolve as a fall.
t=start([{...a,type:'风'}],[e],[[0,3]],[[0,0]],{'0,-2':'gap'})
const fall=t.check(skill('风'),pt(0,0))
ok(fall.hits[0].fall)
ok(t.useSkill(skill('风'),pt(0,0)))
eq(t.state.units[1].hp,0)
end=0

// Consumable cover, rock passive, armor, percentage reduction and support.
t=start([{...a,type:'岩',evolved:true,bonuses:{armor:2,damageReduction:.1,coverCharges:1,supportPower:10}},b],[e],[[0,0],[-1,0]],[[3,0]])
eq(t.state.units[1].shield,15);eq(t.getThreats()[0].damage,13)
ok(t.useSkill(skill('岩'),pt(1)));eq(t.getThreats()[0].kind,'blocked')
eq(t.check(skill(null,'basic'),pt(3)).ok,false)
t.endTurn();eq(field.get(1,0),'rock')
t.endTurn();eq(field.get(1,0),'')
t.endTurn();eq(t.state.units[0].hp,87)
eq(t.check(skill(null,'heal'),pt(0)).amount,13)
ok(t.useSkill(skill(null,'heal'),pt(0)));eq(t.state.units[0].hp,100)
eq(t.check(skill(null,'shield'),pt(0)).amount,45)
ok(t.useSkill(skill(null,'shield'),pt(0)));eq(t.getThreats()[0].damage,0)
t.endTurn();eq(t.state.units[0].shield,32)

// Bridge freezes without hitting. Quake damages without spawning a rock.
t=start([{...a,type:'冰',evolved:true,bonuses:{controlTurns:1}}],[e,f],[[0,0]],[[3,0],[3,1]],{'1,0':'river'})
eq(t.check(skill('冰','bridge'),pt(-5)).ok,false)
eq(t.check(skill('冰','bridge'),pt(1)).damage,0)
ok(!t.check(null,pt(1)).ok)
ok(t.useSkill(skill('冰','bridge'),pt(1)));eq(field.get(1,0),'ice')
eq(t.state.units[1].hp,300);eq(t.state.units[1].stunned,0)
ok(t.moveTo(pt(1)));eq(Math.max(...t.getPreview().cells.map(c=>c.d)),6)
eq(t.check(skill('冰'),pt(3)).hits[0].stun,3)
ok(t.useSkill(skill('冰'),pt(3)));eq(t.state.units[1].stunned,3)
eq(t.check(skill('岩','quake'),pt(3)).damage,40)
ok(t.useSkill(skill('岩','quake'),pt(3)));eq(field.get(3,0),'')
eq(t.state.units[1].hp,238)
ok(!t.check(null,pt(2)).ok)

// Fire damage on passage and round end.
t=start([{...a,type:'火'}],[{...e,range:1}],[[0,0]],[[3,0]],{'1,0':'fire','2,0':'fire','3,0':'fire'})
eq(t.check(skill('火'),pt(3)).damage,32)
eq(t.check(null,pt(2)).selfDamage,16)
ok(t.moveTo(pt(2)));eq(t.state.selected.hp,84)
t.endTurn();eq(t.state.selected.hp,56)
eq(t.state.units[1].hp,292)

// Death, automatic reselection, end and reset outside the origin arena.
t=start([{...a,hp:5},b],[e],[[0,0],[0,2]],[[2,0]])
t.endTurn();eq(t.state.selected.id,'b');eq(t.select('a'),false)
t=start([a],[{...e,hp:20}],[[12,0,11]],[[13,0,11]],{}, {player:{position:pt(12,11)}})
eq(t.state.bounds.minX,4)
ok(t.useSkill(skill(null,'basic'),pt(13,11)))
eq(end,1);eq(t.state.active,false);eq(scene.children.length,0);eq(t.finish(true),false)
t.resetLevel();eq(t.getFeedbackHistory().length,0)
eq(t.state.units[1].hp,20);eq(t.state.active,true)
t=start([{...a,hp:5}],[e],[[0,0]],[[2,0]])
t.endTurn()
eq(t.state.result.won,false)
eq(t.state.active,false)
eq(t.useSkill(skill('火'),pt(2)),false)
eq(scene.children.length,0)

// Elevation, armor and a detour past a permanent wall.
t=start([a],[{...e,armor:true,weak:'火'}],[[0,3]],[[0,0]],{}, {heightAt:(x,z)=>z===3?1:0})
eq(t.check(skill('火'),pt(0)).damage,10);eq(t.state.selected.mesh.position.y,1)
ok(t.moveTo(pt(2,1)))
eq(t.check(skill('火'),pt(0)).damage,40)
ok(t.useSkill(skill('火'),pt(0)))
eq(t.state.units[1].hp,260)
t=start([a],[{...e,range:1}],[[0,0]],[[2,0]],{'1,0':'block','1,1':'block','1,-1':'block'})
for(let i=0;i<5;i++) t.endTurn()
ok(t.state.units[0].hp<100)
t.finish(false)
t=start([a],[e],[[0,0]],[[4,0]],{}, {heightAt:x=>x>=2?1:0})
const markers=scene.children[0].children.filter(o=>o.isMesh)
eq(new Set(markers.map(m=>m.geometry)).size,1)
let disposed=0
markers[0].geometry.addEventListener('dispose',()=>disposed++)
ok(t.moveTo(pt(2)))
for(let i=0;i<30;i++) {
  t.update(.016)
  const u=t.state.selected
  eq(u.mesh.position.y,1)
  ok(u.avatar.position.y>=-1 && u.avatar.position.y<=0)
}
eq(t.state.selected.avatar.position.y,0)
t.finish(false)
eq(disposed,1)

// Armor follows a unit's facing, so a side step creates a real flank instead
// of relying on a fixed north/south attack lane.
t=start([a],[{...e,armor:true,weak:'火'}],[[0,1]],[[0,0]])
ok(t.state.units[1].frontMarker)
eq(t.state.units[1].frontMarker.rotation.y,0)
eq(t.check(skill('火'),pt(0)).damage,8)
ok(t.moveTo(pt(1,0)))
eq(t.check(skill('火'),pt(0)).damage,40)
t.endTurn()
eq(Math.round(t.state.units[1].frontMarker.rotation.y*100)/100,Math.round(Math.PI/2*100)/100)
t.finish(false)

// Elemental spell cues are disposable scene effects and must not survive a
// short cast animation or contaminate the next encounter.
t=start([a],[{...e,hp:300}],[[0,0]],[[3,0]])
ok(t.useSkill(skill('水'),pt(3)))
const spellNodes=()=>scene.children[0].children.filter(node=>node.userData?.kind==='burst'||node.userData?.kind==='beam')
ok(spellNodes().length>0)
for(let i=0;i<60;i++)t.update(.016)
eq(spellNodes().length,0)
t.finish(false)
eq(scene.children.length,0)
console.log("three battle checks passed")


// A deterministic player uses only public battle controls: soak groups, target
// the best available damage per AP and close in when no enemy is in range.
function playTurn(t,field) {
  const state=t.state
  const alive=team=>state.units.filter(u=>u.hp>0&&u.team===team)
  const enemies=()=>alive('enemy')
  const pos=u=>u.mesh.position
  const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z)
  const gap=p=>Math.min(...enemies().map(e=>dist(p,pos(e))))
  while(state.active && state.ap>0) {
    let best=null
    for(const unit of alive('player')) {
      t.select(unit.id)
      for(const index of [0,1,2]) {
        const skill=skillFor(unit,index)
        for(const enemy of enemies()) {
          const p=pos(enemy)
          const result=t.check(skill,p)
          if (!result.ok || !result.damage) continue
          const score=result.hits.reduce((sum,h)=>{
            const victim=enemies().find(e=>e.id===h.id)
            return sum+Math.min(h.damage,victim.hp)+(h.lethal?18:h.stun?6:0)
          },0)/skill.cost
          const soak=skill.element==='水' && alive('player').some(u=>u.type==='雷'&&!u.used.has('cast')) ?
            enemies().filter(e=>field.get(pos(e).x,pos(e).z)!=='water' && pos(e).distanceTo(p)<=2.25).length*55 : 0
          if (!best || score+soak>best.score) best={unit,skill,p,score:score+soak}
        }
      }
    }
    // If all available attacks hit the armored front, spend 1 AP circling
    // to a side or rear cell from which a repeatable basic attack can land.
    const armored=enemies().find(u=>u.armor)
    if (armored && best && best.score<12 && state.ap>=2) {
      const goal=pos(armored)
      const flank=p=>p.z<=goal.z || Math.abs(p.x-goal.x)>=p.z-goal.z
      t.select(best.unit.id)
      const route=t.getPreview().cells.find(p=>p.d && !p.fires && flank(p) &&
        dist(goal,p)<=3 && !field.blocked(p,goal))
      if (!flank(pos(best.unit)) && route) {
        ok(t.moveTo(route))
        t.update(.4)
        continue
      }
    }
    if (best) {
      ok(t.select(best.unit.id))
      ok(t.useSkill(best.skill,best.p))
    } else {
      const u=alive('player').sort((a,b)=>gap(pos(a))-gap(pos(b)))[0]
      t.select(u.id)
      const path=t.preview().sort((p,q)=>gap(p)-gap(q))[0]
      if (!path?.d || gap(path)>=gap(pos(u))) break
      ok(t.moveTo(path))
    }
    t.update(.4)
  }
  if (state.active) ok(t.endTurn())
}

function survival(squad) {
  const party=squad.ids.map(id=>({...creatureCatalog[id],level:1,xp:0,maxHp:creatureCatalog[id].hp}))
  const history=[]
  const progression=createProgression({refreshes:2,rng:()=>.24})
  const field=createField()
  for(let x=-10;x<=-6;x++)for(let z=-21;z<=21;z++)field.set(x,z,'river')
  for(let x=-4;x<=4;x++)field.set(x,-3,'vegetation')
  field.set(-3,0,'rock');field.set(3,0,'rock')
  const player={position:new T.Vector3()}
  for(let wave=1;wave<=waveCount;wave++) {
    const kind='survival-'+wave
    const {enemies}=encounter(kind,enemyCatalog)
    const positions=formation(party,enemies,field,player.position,kind)
    let outcome=null
    const scene=new T.Scene()
    const heightAt=(x,z)=>Math.abs(x+4)<1.5 && Math.abs(z-2)<1.5 ? .44 : 0
    const t=make({THREE:T,scene,field,player,party,enemies,positions,heightAt,initialAP:4,
      levelId:kind,onEnd:(won,s)=>{eq(outcome,null);outcome=won;eq(s.result.levelId,kind)}})
    while(t.state.active && t.state.round<=24) playTurn(t,field)
    history.push([t.state.round,...t.state.units.slice(0,3).map(u=>u.hp)])
    eq(outcome,true,kind+' failed '+JSON.stringify(history))
    eq(scene.children.length,0)
    if (wave===waveCount) break
    for(const c of party) {
      const hp=t.state.units.find(u=>u.id===c.id).hp
      c.hp=Math.min(c.maxHp,Math.max(Math.ceil(c.maxHp*.35),hp+20))
      const ev=progression.gainXp(c,50).evolution
      if (ev) {
        c.evolved=true;c.name=ev.name;c.evolutionId=ev.to
        c.atk+=ev.stat.atk;c.maxHp+=ev.stat.hp;c.hp=c.maxHp
      }
    }
    const ally=party[(wave-1)%party.length]
    const offer=progression.offer(ally)
    eq(offer.length,3)
    ok(progression.choose(ally,offer[0].id).ok)
  }
  ok(party.every(c=>c.evolved && c.level===3))
  console.log(squad.name+' five-wave rounds: '+history.map(h=>h[0]).join('/'))
}
for(const squad of squads) survival(squad)
