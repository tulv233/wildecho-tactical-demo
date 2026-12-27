import {sculpt,joint} from './rangerSculpt.js'

const palette={
  火:['#ee582c','#932828','#ffb52f','#fff2ce'],
  水:['#1597c6','#115888','#73edff','#d6fffa'],
  雷:['#463258','#261933','#ffb62e','#fff0c9'],
  冰:['#75b4d1','#3c609d','#abfcff','#efffff'],
  岩:['#a17955','#564039','#8bc34b','#f3e6bc'],
  风:['#338675','#164c57','#82ffe4','#f1ffe3'],
  稀有:['#e8dfed','#ae8bba','#edb956','#fff9ef']
}
const sides=[-1,1],ink='#19132b',white='#fffbdf'

// A single forward axis (+Z) is shared by exploration, portraits and combat.
// The chest, raised head and hindquarters sit along a curved spine. Legs
// swing from the hips rather than spinning the feet about their own centre.
export function shapeCompanion(T,type,model,head,crown,{legs,eyes,ears,wings,tailParts}){
  const [coat,dark,accent,cream]=palette[type]
  const fire=type==='火',water=type==='水',volt=type==='雷',owl=type==='风'
  const hare=type==='稀有',rock=type==='岩',frost=type==='冰'
  const b=sculpt(T,model,'躯干'),h=sculpt(T,head,'额冠'),e=sculpt(T,crown,'进化饰羽')
  const hip=volt?.42:owl?.37:rock?.51:.63
  const y=volt?.82:owl?1.25:rock?.88:hare?1.29:1.14
  head.position.set(0,y,owl?.09:hare?.31:.485)

  if(owl){
    b.loft([[.2,.08,.08,dark],[.32,.29,.29,dark],[.6,.445,.383,coat],[.91,.4,.345,accent],[1.14,.145,.166,cream]],20)
    b.oval(0,.63,.204,.332,.362,.205,cream)
  }else if(volt){
    b.loft([[.15,.33,.43,dark],[.245,.58,.656,dark],[.516,.694,.778,coat,-.04],
      [.834,.58,.725,coat,-.1],[1.032,.382,.545,'#6b4a7e',-.114],[1.108,.106,.186,coat,-.122]],22)
    for(const s of sides){
      const path=[[s*.6,.56,-.465,.018],[s*.677,.723,-.163,.034],[s*.703,.591,-.18,.03],[s*.649,.765,.181,.007]]
      b.strand(path,accent,6,12)
      for(let i=0;i<3;i++){
        const z=-.345+i*.28
        b.strand([[s*.535,.775,z,.105],[s*.613,.652,z-.134,.103],[s*.615,.519,z-.303,.002]],'#563c69',6,6,.54)
      }
    }
    for(let i=-1;i<=1;i++){
      const x=.214*i
      b.strand([[x,.895,.12,.075],[x*1.29,1.173,-.158,.148],[x*1.65,1.626-Math.abs(x),-.626,.003]],'#ff9c15',5,5,.68)
      b.strand([[x,1.05,.079,.022],[x*1.32,1.24,-.12,.045],[x*1.65,1.626-Math.abs(x),-.623,.001]],'#fff058',5,5)
    }
  }else{
    b.strand([[0,hip-.032,-.68,.006],[0,hip,-.399,.324],[0,hip+.012,.013,.321],
      [0,hip+.11,.296,.358],[0,y-.033,.474,.233]],coat,18,16,1.13)
    b.strand([[0,hip-.272,-.305,.022],[0,hip-.276,.163,.147],[0,hip+.082,.587,.237],[0,y-.058,.618,.142]],cream,12,12,.73)
    for(let i=-3;i<=3;i++){
      const x=i*.087
      const z=.722-.208*Math.abs(i/3)**1.6
      b.strand([[x*.9,y-.173,z-.111,.062],[x,y-.291,z,.087],[x*1.27,y-.41+.05*Math.abs(i),z+.04,.002]],
        i%2 ? cream : white,7,6,.69)
    }
  }
  if(rock){
    b.oval(0,.733,-.172,.644,.537,.717,dark,16)
    for(let i=0;i<7;i++){
      const a=i*1.047,r=i===6?0:.426
      b.oval(r*Math.sin(a),r?1.002:1.175,r*Math.cos(a)-.162,.266,.191,.281,i%2?accent:'#5a924d',10)
    }
    b.strand([[0,1.26,-.145,.036],[.035,1.37,-.19,.027],[0,1.478,-.209,.021]],'#65934f')
    for(let i=0;i<6;i++)b.oval(.099*Math.cos(i*1.047),1.47,-.21+.099*Math.sin(i*1.047),.081,.055,.084,cream,8)
    b.oval(0,1.518,-.21,.078,.056,.075,'#ffb125',8)
  }

  for(const s of sides){
    for(const rear of (owl?[false]:[false,true])){
      const leg=joint(T,model,s*(volt?(rear?.363:.465):rock?.29:.202),hip,rear?-.36:owl?.09:volt?.389:.334)
      const l=sculpt(T,leg,'脚掌')
      legs.push(leg)
      if(volt&&!rear){
        l.strand([[0,.164,-.206,.211],[0,.01,.035,.238],[0,-.125,.278,.159]],coat,11,8)
        l.strand([[0,.007,.103,.236],[0,-.035,.177,.258],[0,-.084,.274,.235]],accent,14,7)
        for(let j=-1;j<=1;j++)l.strand([[.117*j,-.081,.219,.056],[.128*j,-.165,.365,.071],[.13*j,-.411,.432,.005]],'#ffd678',7,7)
      }else{
        const w=rock?.154:owl?.058:.098
        l.loft([[-hip+.065,w*.81,w*.94,dark,.025],[-hip+.18,w*.82,w*.91,fire?ink:dark,-.025],
          [-hip*.44,w*1.129,w*1.21,coat,rear?-.067:.01],[-hip*.27,w*1.346,w*1.405,coat,rear?.01:-.036],
          [.03,w*1.24,w*1.58,coat],[.157,.02,.027,coat]],10)
        l.oval(0,-hip+.084,.078,w*1.17,.084,w*1.62,owl?accent:fire?ink:cream,10)
      }
      l.finish()
    }
  }

  const w=owl?.535:volt?.464:hare?.389:.37
  h.loft([[-.272,.055,.051,cream,.05],[-.238,w*.58,.207,cream,.044],[-.176,w*.877,.281,cream,.021],
    [-.078,w,.308,coat],[.076,w*.938,.317,coat],[.224,w*.763,.235,coat],[.284,w*.511,.17,coat],[.32,.01,.01,coat]],20)
  if(!owl)h.strand([[0,-.087,.151,.171],[0,-.113,.285,.149],[0,-.09,hare?.382:.455,.064]],cream,12,8,.733)
  if(owl)h.strand([[0,.013,.271,.035],[0,-.046,.377,.072],[0,-.171,.358,.005]],'#e7a548',8,7)
  else h.oval(0,-.068,hare?.385:.452,.063,.045,.043,volt?'#a8403b':ink,9)
  for(const s of sides){
    if(owl)h.oval(s*.213,.011,.216,.22,.22,.119,cream)
    const eye=joint(T,head,s*w*.477,.018,owl?.326:.269)
    eye.rotation.y=s*.34
    const g=sculpt(T,eye,'瞳')
    g.oval(0,0,0,owl?.112:.067,owl?.127:.084,.036,ink)
    g.oval(0,-.005,.015,owl?.097:.054,owl?.112:.073,.028,hare?'#803981':volt?'#ffae04':'#367f8d')
    g.oval(.002,.009,.032,owl?.059:.034,owl?.082:.055,.019,ink)
    g.oval(-.016,.032,.052,.019,.022,.009,white,7)
    g.finish()
    eye.userData.open=1
    eyes.push(eye)
    if(volt||owl)h.strand([[s*.074,.035,.338,.012],[s*.244,.116,.31,.048],[s*.465,.233,.12,.005]],dark,7,7)
    for(let i=0;i<3;i++){
      const x=w*(.55+i*.036)
      h.strand([[s*x,-.116+i*.07,.134,.093],[s*(x+.087),-.118+i*.072,.073,.078],
        [s*(x+.221),-.174+i*.118,-.097,.002]],i?coat:cream,6,6,.57)
    }
    if(!volt&& !rock){
      const ear=joint(T,head,s*w*.638,.167,-.042)
      const k=sculpt(T,ear,'耳羽')
      const length=hare?.763:fire?.44:owl?.272:.312
      const x=hare?.161:water?.346:.221
      const z=water?-.551:hare?-.206:-.185
      k.strand([[0,0,0,.09],[s*x*.35,length*.405,z*.376,.126],[s*x*.842,length*.86,z*.765,hare?.089:.046],[s*x,length,z,.003]],water?accent:coat,9,9,.538)
      k.strand([[0,.016,.034,.021],[s*x*.339,length*.441,z*.38+.062,.069],[s*x*.82,length*.847,z*.844+.037,.002]],hare?'#ef9dad':cream,7,6,.428)
      k.finish()
      ear.userData.rest=0
      ears.push(ear)
    }
    if(hare||rock){
      const curl=[]
      for(let i=0;i<=16;i++){
        const a=i*.346,r=.221-.0083*i
        curl.push([s*(.379-r*Math.cos(a)),.162+r*Math.sin(a),-.006+.007*i,.085-.0036*i])
      }
      h.strand(curl,accent,9,24)
      h.strand(curl.map(([x,y,z,r])=>[x,y,z+r,r*.186]),cream,5,24)
    }
    if(frost){
      h.strand([[s*.163,.17,0,.081],[s*.21,.362,.014,.066],[s*.219,.53,-.133,.051],[s*.354,.822,-.17,.004]],accent,7,9)
      h.strand([[s*.218,.48,-.112,.053],[s*.341,.536,-.029,.039],[s*.412,.645,.127,.003]],white,6,7)
    }
    if(owl){
      const wing=joint(T,model,s*.348,.892,0)
      const feather=sculpt(T,wing,'风羽')
      wings.push(wing)
      for(let i=0;i<6;i++){
        const z=.28-.114*i
        feather.strand([[0,0,z*.51,.084],[s*.36,.061,z-.038,.116],
          [s*(.942-.071*i),.006,z-.268,.002]],i%2?coat:accent,7,7,1.03)
      }
      feather.finish()
    }
    for(let j=0;j<3;j++){
      e.strand([[s*.18,y-.243,.245,.091],[s*(.38-.041*j),y-.209+.12*j,.074,.092],
        [s*(.55-.066*j),y-.156+.24*j,-.411,.002]],j===1?cream:accent,7,7)
    }
  }
  if(water)h.strand([[0,.193,.126,.046],[0,.362,.169,.096],[0,.57,.129,.004]],accent,6,7)
  if(hare)h.strand([[-.123,.189,.202,.008],[0,.111,.309,.047],[.123,.189,.202,.008]],accent,7,8)
  const body=b.finish()
  h.finish()
  e.finish()
  if(!volt&&!rock){
    const tail=joint(T,model,0,hip,-.473),t=sculpt(T,tail,'尾羽')
    tailParts.push(tail)
    if(fire){
      t.strand([[0,0,0,.129],[.084,.17,-.246,.267],[.17,.543,-.492,.213],[.119,.94,-.352,.002]],coat,13,12)
      for(let i=-2;i<=2;i++){
        const x=i*.076
        t.strand([[x*.5,.245,-.306,.121],[x+.148,.529,-.529+x,.123],[x+.068,.845-x,-.396,.069],
          [x-.035,1.02-x,-.214+x,.003]],i%2?accent:'#ffdd5a',8,11,.868)
      }
    }else if(hare)t.oval(0,.095,-.161,.224,.227,.221,cream)
    else for(let i=-1;i<=1;i++){
      t.strand([[0,0,0,.099],[i*.104,.103,-.265,.105],[i*.237,.289,-.506,.119],
        [i*.34,.49-.238*i,-.821,.002]],i?accent:cream,8,9,.74)
    }
    t.finish()
  }
  return body
}

// Thorn sentries carry overlapping elytra. The warden's broad bronze crest,
// the shooter's paired antennae and the hound's tusks distinguish ranges.
export function shapeSentry(T,creature,model,head,legs,eyes){
  const warden=creature.armor||creature.name==='遗迹守卫'
  const ranged=!warden&&creature.range>1
  const seam=warden?'#f5b25c':ranged?'#ff9291':'#bd7bb3'
  const plate=warden?'#734263':ranged?'#5e3c77':'#513a66'
  const b=sculpt(T,model,'荆甲'),h=sculpt(T,head,'角冠')
  const width=warden?.65:.542
  b.loft([[.304,.045,.069,ink],[.393,.348,.545,ink],[.577,width,.73,'#382346'],[.926,.431,.608,plate,-.071],[1.027,.219,.476,ink,-.122]])
  for(let i=0;i<4;i++){
    const z=.364-i*.328,w=width*(i===3?.81:1)
    b.loft([[.51,w*.727,.183,ink,z],[.578,w*.964,.218,ink,z-.039],[.606,w,.237,seam,z-.051],
      [.648,w,.229,plate,z-.05],[.886,w*.834,.201,plate,z],[1.062,w*.411,.144,'#90618d',z-.06],
      [1.105,.035,.013,seam,z-.142]],14,.76)
    b.strand([[0,1.029,z,.103],[0,1.23,z-.163,.084],[0,1.341,z-.342,.003]],seam,6,7)
    for(const s of sides)b.strand([[s*w*.743,.81,z,.091],[s*w*.934,.924,z-.122,.072],
      [s*w*1.202,1.045,z-.323,.002]],'#ae6a87',6,6)
  }
  head.position.set(0,.782,.624)
  h.loft([[-.317,.051,.051,ink,.198],[-.236,.27,.236,ink,.089],[-.07,.36,.29,ink,.045],[.104,.39,.334,plate],
    [.202,.326,.293,plate],[.304,.175,.163,'#996277'],[.332,.033,.082,seam]],16)
  if(warden)h.strand([[0,.127,.213,.142],[0,.356,.195,.115],[0,.637,.078,.093],[0,.899,-.248,.005]],seam,7,9)
  for(const s of sides){
    const eye=joint(T,head,s*.18,.016,.302)
    const lens=sculpt(T,eye,'琥珀瞳')
    lens.oval(0,0,0,.083,.044,.034,'#ffbd24')
    lens.oval(0,0,.031,.038,.021,.01,white)
    lens.finish()
    eye.userData.open=1
    eye.rotation.y=s*.51
    eye.rotation.z=s*.29
    eyes.push(eye)
    h.strand([[s*.036,.006,.341,.013],[s*.247,.123,.26,.057],[s*.413,.211,.074,.008]],seam)
    h.strand([[s*.235,-.144,.189,.079],[s*.232,-.19,.355,.068],[s*.162,-.14,.446,.004]],'#ffdfa5')
    h.strand([[s*.23,.098,-.026,.156],[s*.31,.322,-.146,.116],[s*.402,ranged?.771:.519,-.337,.061],
      [s*.448,ranged?.926:.597,-.571,.003]],plate,7,9)
    h.strand([[s*.268,.235,-.04,.02],[s*.363,ranged?.68:.446,-.264,.021],[s*.448,ranged?.926:.597,-.571,.003]],seam,5,7)
    for(let i=0;i<3;i++){
      const leg=joint(T,model,s*.375,.545,.351-.393*i)
      const l=sculpt(T,leg,'钩爪')
      const z=.181*(1-i)
      l.strand([[0,0,0,.128],[s*.212,.046,z,.096],[s*.349,-.066,z,.108],
        [s*.425,-.346,z*1.285,.061],[s*.499,-.538,z*1.506,.002]],'#422641',8,11)
      l.strand([[s*.178,.018,z,.119],[s*.302,-.012,z,.134],[s*.419,-.199,z*1.124,.007]],plate,7,7)
      l.strand([[s*.258,.017,z,.075],[s*.385,.059,z-.07,.046],[s*.465,.109,z-.138,.003]],seam,6,5)
      l.finish()
      legs.push(leg)
    }
  }
  h.finish()
  return b.finish()
}
