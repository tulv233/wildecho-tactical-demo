import {sculpt as carve,joint} from './rangerSculpt.js'
import {paints,enamel} from './creatureCoat.js'
const sculpt=(T,parent,name)=>carve(T,parent,name,paints)

const palette={
  火:['#e55228','#762b29','#ff8114','#fff2ce'],
  水:['#1485ab','#123554','#80f6ff','#d6fffa'],
  雷:['#463258','#261933','#ffb62e','#fff0c9'],
  霆:['#474f91','#242849','#ffc64d','#fff4cb'],
  冰:['#75b4d1','#3c609d','#abfcff','#efffff'],
  岩:['#a17955','#564039','#8bc34b','#f3e6bc'],
  风:['#338675','#164c57','#82ffe4','#f1ffe3'],
  稀有:['#e8dfed','#ae8bba','#edb956','#fff9ef']
}
const sides=[-1,1],ink='#19132b',white='#fffbe3'

// Longer streaks at the flanks, smaller tufts up the spine. Each tuft is
// flattened against the body, with a lifted tip to break up the silhouette.
function groom(b,width,height,center,depth,hues){
  for(let row=0;row<5;row++)for(let j=0;j<15;j++){
    const a=(j-7+.47*(row%2))*.289
    const ripple=.5+.5*Math.sin(j*17+row*5)
    const z=.32-.197*row+.069*ripple
    const x=width*Math.sin(a),y=height*Math.cos(a)
    const f=Math.sqrt(Math.max(.1,1-((z+.085)/depth)**2))
    const r=(.157+.051*ripple)*width
    b.strand([[x*f*.8,center+y*f*.8,z+.154,r*.71],
              [x*f*.913,center+y*f*.948,z-.05,r],
              [x*f*(row===4?.619:.97),center+y*f*(row===4?.82:1.012)-.083,z-.208-ripple*.087,.001]],
             hues[(j+row*3)%hues.length],5,4,.57)
  }
}

// The dorsal crystals form a staggered ridge in profile instead of a fan.
function thunderCrown(b){
  for(const s of [0,...sides]){
    const x=s*.193,z=s>0?-.18:s<0?-.44:.185
    const points=[[x,.99,z,.064],[x*1.2,1.16,z-.19,.157],
      [x*1.39,s?1.26+s*.087:1.45,z-.517,.111],[x*1.56,s?1.277+s*.097:1.612,z-.849,.002]]
    const gold=['#ff8114','#ffbc16','#ff8114','#ee4917','#ffbc16','#ffe778']
    for(let j=0;j<6;j++){
      b.surface(3,3,(u,v,i)=>{
        const [cx,y,cz,r]=points[i],a=(j+u)*Math.PI/3
        const c=i===3?'#ffbc16':u===0?'#ffbc16':gold[(i+j)%6]
        return [cx+r*Math.sin(a)*.83,y+r*Math.cos(a),cz+r*Math.cos(a)*.5,c,u===0?.99:u<.5?.25:.47]
      },false)
    }
    b.strand(points.map(([cx,y,cz,r])=>[cx,y+r,cz+r*.5,.002+r*.058]),'#fff8cd',5,6)
  }
}

function bracer(b){
  const rings=[[-.049,.174,'#914a22'],[-.018,.245,'#ffcf6f'],[.013,.267,'#fff0ab'],
    [.029,.266,'#914a22'],[.052,.27,'#d68831'],[.139,.273,'#d68831'],[.152,.269,'#914a22'],
    [.175,.283,'#ffcf6f'],[.199,.267,'#fff0ab'],[.208,.207,'#914a22']]
  function point(a,t,r,c){
    const h=r*Math.cos(a)
    return [Math.sin(a)*r,-.01+h*.91-t*.416,.117+h*.416+t*.91,c]
  }
  b.surface(22,rings.length-1,(u,v,i)=>point(u*Math.PI*2,...rings[i]))
  b.surface(100,1,(u,v)=>point(u*Math.PI*2,.083+.032*Math.sin(u*44)+v*.021,.277,'#ffcf6f'),false)
  for(let j=-1;j<=1;j++){
    const x=.134*j
    const claw=[[x,-.084,.261,.068],[x,-.117,.429,.078],[x*1.056,-.19,.531,.074],
      [x*1.033,-.277,.603,.05],[x*.95,-.416,.647,.002]]
    b.strand(claw,(u,v)=>v>.91?'#fff0ab':u<.35?'#d68831':u<.72?'#ffcf6f':'#914a22',9,12,.77)
    b.strand(claw.map(([x,y,z,r])=>[x,y+r*.53,z+r*.47,r*.125]),'#fff0ab',5,8)
  }
}

// Vanes have a thin bright edge, deep roots and a sweep through two curves.
function tideFin(b,s,length,width,up){
  const rib=(u,t)=>{
    const wave=Math.sin(t*3.14159), f=Math.sin(t*4.95)
    const x=s*(t*.31+.04*f+.44*width*(u-.5)*wave)
    const y=t*up+.102*f+wave*width*(u-.5)
    return [x,y,-t*length]
  }
  b.surface(8,15,(u,t)=>{
    const color=u===0||u===1?'#d4ffff':u===.5?'#80f6ff':u<.5?'#1661b3':'#21bddc'
    return [...rib(u,t),color,.75+.32*Math.sin(t*3)]
  },false)
  for(const i of [0,.5,1])b.strand(Array.from({length:7},(_,k)=>[...rib(i,k/6),.003+.011*(1-k/6)]),'#d4ffff',5,10)
}

function plume(t){
  // Several trails travel along one curling tail. Thin detached sparks at
  // the crest carry the motion even when viewed directly from behind.
  t.strand([[0,0,0,.105],[.013,.134,-.294,.201],[.147,.341,-.657,.279],
    [.328,.691,-.92,.241],[.47,1.036,-.726,.143],[.281,1.251,-.386,.002]],
    (u,v)=>v<.27?'#b33120':v<.58?'#e55228':v<.77?'#ff8114':'#ffbc16',16,20)
  for(let i=0;i<12;i++){
    const a=i*2.4,cos=Math.cos(a),sin=Math.sin(a),x=cos*.31,z=sin*.28
    const shift=i%3*.093
    t.strand([[0,.06,-.202,.078],[.03+x*.56,.214+z*.54,-.462+shift,.098],
      [.18+x*.84,.451+z*.46,-.784+z*.65,.119],[.357+x*.89,.718+shift,-.958+z,.107],
      [.474+x*.55,1.018+shift,-.788+z*.71,.052],[.174+x*.83,1.195+shift+sin*.08,-.435+z,.002]],
      (u,v)=>v<.28?'#c83417':v<.65?(i%2?'#ee4917':'#ff8114'):v<.88?(i%2?'#ff8114':'#ffbc16'):i%3?'#ffe778':'#ffbc16',7,17,.64)
  }
  for(let i=0;i<5;i++){
    const x=.173*i-.07,z=-.846+.133*Math.sin(i*18)
    t.strand([[x,.423,z,.006],[x+.1,.731,z-.333,.052],
      [x+.142,1.158,z-.059,.034],[x-.18,1.321-.24*Math.sin(i*2),z+.41,.001]],i%2?'#fff8cd':'#ff8114',5,13)
  }
}

// A single forward axis (+Z) is shared by exploration, portraits and combat.
// The chest, raised head and hindquarters sit along a curved spine. Legs
// swing from the hips rather than spinning the feet about their own centre.
export function shapeCompanion(T,type,model,head,crown,{legs,eyes,ears,wings,tailParts}){
  const [coat,dark,accent,cream]=palette[type]
  const fire=type==='火',water=type==='水',volt=type==='雷',owl=type==='风'
  const stag=type==='霆'
  const hare=type==='稀有',rock=type==='岩',frost=type==='冰'
  const b=sculpt(T,model,'躯干'),h=sculpt(T,head,'额冠'),e=sculpt(T,crown,'进化饰羽')
  const hip=volt?.42:owl?.37:rock?.51:fire?.699:water?.55:.63
  const y=volt?.761:owl?1.25:rock?.88:hare?1.29:fire?1.18:water?1.047:1.14
  head.position.set(0,y,owl?.09:hare?.31:water||fire?.594:.485)

  if(owl){
    b.loft([[.2,.08,.08,dark],[.32,.29,.29,dark],[.6,.445,.383,coat],[.91,.4,.345,accent],[1.14,.145,.166,cream]],20)
    b.oval(0,.63,.204,.332,.362,.205,cream)
  }else if(volt){
    b.loft([[.15,.33,.43,dark],[.245,.58,.656,dark],[.516,.694,.778,coat,-.04],
      [.834,.58,.725,coat,-.1],[1.032,.382,.545,'#6b4a7e',-.114],[1.108,.106,.186,coat,-.122]],22)
    groom(b,.675,.466,.624,.817,['#422f57','#503a66','#302042','#64447e'])
    for(const s of sides){
      const marks=[[.603,.465,-.638],[.739,.666,-.346],[.737,.625,-.32],[.746,.805,-.083],
        [.763,.636,-.063],[.726,.796,.206]]
      b.surface(1,5,(u,v,i)=>{
        const [x,y,z]=marks[i]
        return [x*s,y+u*(i===0||i===5?.005:.072),z-u*.023,'#ffbc16']
      },false)
    }
    thunderCrown(b)
  }else{
    const lean=water||fire
    b.strand([[0,hip-.032,-.68,.006],[0,hip,-.399,lean?.277:.324],[0,hip+.012,.013,lean?.254:.321],
      [0,hip+.11,.296,lean?.282:.358],[0,y-.033,head.position.z,.233]],coat,18,16,1.13)
    b.strand([[0,hip-.272,-.305,.022],[0,hip-.262,.163,.147],[0,hip+.082,.542,.21],[0,y-.058,head.position.z+.183,.142]],cream,12,12,.73)
    if(lean||frost)groom(b,lean?.274:.323,lean?.265:.34,hip+.029,.755,
      fire?['#dd3d1d','#ce3b24','#ee6025','#fa7747']:water?['#208da5','#167799','#25adc7','#08628a']:['#5b99bd',coat,'#7dcddf'])
    for(let i=-3;i<=3;i++){
      const x=i*.087
      const z=.722-.208*Math.abs(i/3)**1.6
      b.strand([[x*.9,y-.173,z-.111,.062],[x,y-.291,z,.087],[x*1.27,y-.51+.061*Math.abs(i),z+.04,.002]],
        i%2 ? cream : '#f6e4c0',7,6,.69)
    }
    if(!rock)for(const s of sides)for(let i=0;i<5;i++){
      const z=.482-i*.029
      b.strand([[s*.138,y-.116,z,.076],[s*.249,y-.18,z-.106,.115],
        [s*(.341-.021*i),y-.263+.069*i,z-.344-.039*i,.001]],
        i<3?cream:coat,7,7,.67)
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
        bracer(l)
      }else{
        const w=rock?.154:owl?.058:fire?.077:frost&&rear?.119:.092
        l.loft([[-hip+.065,w*.81,w*.94,dark,.025],[-hip+.18,w*.82,w*.91,fire?ink:dark,-.025],
          [-hip*.44,w*1.129,w*1.21,coat,rear?-.067:.01],[-hip*.27,w*1.346,w*1.405,coat,rear?.01:-.036],
          [.03,w*1.24,w*1.58,coat],[.157,.02,.027,coat]],10)
        l.oval(0,-hip+.084,.078,w*1.17,.084,w*(frost&&rear?2.11:1.62),owl?accent:fire||volt?ink:cream,10)
      }
      l.finish()
    }
  }

  const w=owl?.535:volt?.448:hare?.389:fire?.322:water?.326:.37
  h.loft([[-.272,.055,.051,cream,.05],[-.238,w*.58,.207,cream,.044],[-.176,w*.877,.281,cream,.021],
    [-.078,w,.308,coat],[.076,w*.938,.317,coat],[.224,w*.763,.235,coat],[.284,w*.511,.17,coat],[.32,.01,.01,coat]],20)
  const muzzle=hare?.382:fire?.528:.455
  if(!owl)h.strand([[0,-.087,.151,.171],[0,-.113,.285,.149],[0,-.09,muzzle,.064]],cream,12,8,.733)
  if(owl)h.strand([[0,.013,.271,.035],[0,-.046,.377,.072],[0,-.171,.358,.005]],'#e7a548',8,7)
  else {
    h.oval(0,-.068,muzzle,.059,.041,.038,volt?'#e67168':ink,10)
    for(const s of sides){
      h.strand([[0,-.117,muzzle,.007],[s*.032,-.134,muzzle-.017,.009],[s*.091,-.125,muzzle-.045,.002]],'#673342',5,5)
      if(volt)for(let i=0;i<6;i++){
        const x=.032*i
        h.strand([[s*x,-.124,.292,.049],[s*x,-.206,.249,.063],
            [s*x*1.4,-.366+.022*i,.162,.001]],i%2?'#ebd0a5':cream,6,5)
      }
    }
  }
  for(const s of sides){
    if(owl)h.oval(s*.213,.011,.216,.22,.22,.119,cream)
    const eye=joint(T,head,s*w*.477,.018,owl?.326:.269)
    eye.rotation.y=s*.34
    const g=sculpt(T,eye,'瞳')
    g.oval(0,0,0,owl?.112:.067,owl?.127:.084,.036,ink)
    g.oval(0,-.005,.015,owl?.097:.054,owl?.112:.073,.028,hare?'#803981':volt||water?'#ffae04':'#367f8d')
    g.oval(.002,.009,.032,owl?.059:.034,owl?.082:.055,.019,ink)
    g.oval(-.016,.032,.052,.019,.022,.009,white,7)
    g.finish()
    eye.userData.open=1
    eyes.push(eye)
    if(volt||owl)h.strand([[s*.074,.035,.338,.012],[s*.244,.116,.31,.048],[s*.465,.233,.12,.005]],dark,7,7)
    if(fire||water)h.strand([[s*.076,.048,.303,.012],[s*.185,.111,.239,.031],[s*.284,.18,.134,.002]],dark,7,7)
    for(let i=0;i<5;i++){
      const x=w*(.55+i*.036)
      h.strand([[s*x,-.116+i*.059,.134,.093],[s*(x+.087),-.118+i*.061,.038,.073],
        [s*(x+(volt?.184:.127)),-.164+i*.107,-.174-i*.056,.002]],i<2?cream:i===3?dark:coat,6,6,.57)
    }
    if(!volt&& !rock){
      const ear=joint(T,head,s*w*.638,.167,-.042)
      const k=sculpt(T,ear,'耳羽')
      const length=hare?.763:fire?.405:frost?.652:owl?.272:.312
      const x=hare?.161:frost?.259:.221
      const z=fire?-.399:hare?-.206:-.215
      if(water)tideFin(k,s,1.135,.329,.27)
      else{
        k.strand([[0,0,0,.09],[s*x*.35,length*.405,z*.376,.126],[s*x*.842,length*.86,z*.765,hare?.089:.046],[s*x,length,z,.003]],
          (u,v)=>fire&&v>.68?dark:frost&&v>.65?'#80f6ff':coat,12,12,.538)
        k.strand([[0,.016,.034,.021],[s*x*.339,length*.441,z*.38+.062,.069],[s*x*.82,length*.847,z*.844+.037,.002]],hare?'#ef9dad':cream,7,6,.428)
      }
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
      h.strand(curl,(u,v)=>hare?u<.5?'#d68831':'#ffcf6f':v<.5?dark:coat,10,32)
      h.strand(curl.map(([x,y,z,r])=>[x,y,z+r,r*.186]),cream,5,24)
      for(let i=0;i<7;i++){
        const [x,y,z,r]=curl[i+1]
        h.oval(x,y+.032,z,r*.86,r*.84,r*.99,i%2?'#659640':'#86b34d',7)
        if(i===2||i===6)h.oval(x,y+.074,z+r*.82,.034,.038,.029,'#fff0ab',7)
      }
    }
    if(stag){
      const gold=(u,v)=>v>.81?'#fffac4':u>.49?'#ffe783':'#dc8831'
      h.strand([[s*.16,.19,0,.084],[s*.31,.47,-.05,.075],[s*.69,.65,-.12,.052],[s*.87,1.03,-.23,.004]],gold,9,12)
      h.strand([[s*.43,.54,-.09,.06],[s*.42,.8,.03,.046],[s*.56,1.14,.05,.002]],gold,8,10)
      h.strand([[s*.66,.65,-.12,.043],[s*.9,.69,.04,.029],[s*1.08,.84,.09,.002]],gold,7,9)
      h.oval(s*.85,.602,.041,.042,.084,.042,cream,9)
      h.strand([[s*.12,.05,.33,.008],[s*.08,.167,.266,.03],[0,.245,.225,.003]],accent,7,10)
      for(let i=0;i<5;i++)b.oval(s*(.287-.014*i),hip+.117+.045*Math.sin(i),.11-.107*i,.047,.041,.047,i%2?cream:accent,8)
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
  if(water)h.strand([[0,.193,.126,.046],[0,.34,.062,.082],[0,.418,-.188,.004]],accent,7,8)
  if(hare)h.strand([[-.123,.189,.202,.008],[0,.111,.309,.047],[.123,.189,.202,.008]],accent,7,8)
  const body=b.finish()
  h.finish()
  e.finish()
  if(!volt&&!rock){
    const tail=joint(T,model,0,hip,-.473),t=sculpt(T,tail,'尾羽')
    tailParts.push(tail)
    if(fire)plume(t)
    else if(water){
      t.strand([[0,0,0,.162],[0,.04,-.31,.119],[0,.221,-.78,.043],[0,.361,-1.19,.002]],
        (u,v)=>v<.4?coat:v<.72?'#21bddc':'#d4ffff',12,12)
      for(const s of sides)tideFin(t,s,1.14,.246,.42)
    }
    else if(hare)t.oval(0,.095,-.161,.224,.227,.221,cream)
    else for(let i=-1;i<=1;i++){
      t.strand([[0,0,0,.099],[i*.104,.103,-.265,.105],[i*.237,.289,-.506,.119],
        [i*.34,.49-.238*i,-.821,.002]],i?accent:cream,8,9,.74)
    }
    const feathers=t.finish()
    // A negative nap marks only flame vertices for the animated tip shader.
    if(fire){
      const coat=feathers.geometry.attributes.coat
      for(let i=0;i<coat.count;i++)coat.setX(i,-1)
    }
  }
  return body
}

// Thorn sentries carry overlapping elytra. The warden's broad bronze crest,
// the shooter's paired antennae and the hound's tusks distinguish ranges.
export function shapeSentry(T,creature,model,head,legs,eyes){
  const warden=creature.armor||creature.name==='遗迹守卫'
  const ranged=!warden&&creature.range>1
  const seam=warden?'#ff9e54':ranged?'#ff9291':'#bd7bb3'
  const plate=warden?'#20314c':ranged?'#482d62':'#372750'
  const b=carve(T,model,'荆甲',enamel),h=carve(T,head,'角冠',enamel)
  const width=warden?.65:.542
  b.loft([[.304,.045,.069,ink],[.393,.348,.545,ink],[.577,width,.73,'#382346'],[.926,.431,.608,plate,-.071],[1.027,.219,.476,ink,-.122]])
  for(let i=0;i<4;i++){
    const z=.364-i*.328,w=width*(i===3?.81:1)
    b.loft([[.51,w*.727,.183,ink,z],[.578,w*.964,.218,ink,z-.039],[.606,w,.237,seam,z-.051],
      [.648,w,.229,plate,z-.05],[.886,w*.834,.201,plate,z],[1.062,w*.411,.144,'#90618d',z-.06],
      [1.105,.035,.013,seam,z-.142]],14,.76)
    b.strand([[0,1.029,z,.103],[0,1.23,z-.163,.084],[0,1.341,z-.342,.003]],(u,v)=>v<.55?plate:seam,6,7)
    for(const s of sides){
      b.strand([[s*w*.743,.81,z,.091],[s*w*.934,.924,z-.122,.072],
        [s*w*1.202,1.045,z-.323,.002]],(u,v)=>v<.46?plate:'#bc6f8d',6,6)
      b.strand([[s*w*.19,1.094,z-.06,.009],[s*w*.679,.972,z+.028,.022],
        [s*w*.897,.882,z-.111,.014],[s*w*1.015,.637,z-.169,.005]],i===1?'#ff4458':seam,5,6)
      if(ranged)b.oval(s*w*.618,.981,z-.045,.044,.024,.048,'#dfabe7',7)
    }
  }
  head.position.set(0,.782,.624)
  h.loft([[-.317,.051,.051,ink,.198],[-.236,.27,.236,ink,.089],[-.07,.36,.29,ink,.045],[.104,.39,.334,plate],
    [.202,.326,.293,plate],[.304,.175,.163,'#996277'],[.332,.033,.082,seam]],16)
  if(warden){
    h.strand([[0,.127,.213,.142],[0,.356,.195,.115],[0,.637,.078,.093],[0,.899,-.248,.005]],
      (u,v)=>v<.14?'#914a22':v<.35?'#ffcf6f':plate,8,12)
    h.strand([[0,.138,.352,.014],[0,.365,.308,.036],[0,.676,.155,.024],[0,.899,-.248,.002]],'#ff4458',6,12)
  }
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
    h.strand([[s*.235,-.144,.189,.079],[s*.232,-.19,.355,.068],[s*.152,-.115,warden?.612:.506,.004]],'#ffdfa5')
    const chipped=!warden&&!ranged&&s<0
    const tine=[[s*.23,.098,-.026,.156],[s*.31,.322,-.146,.116],[s*.402,ranged?.771:.519,-.337,.061],
      [s*.448,ranged?.926:.597,-.571,.003]]
    if(chipped)tine.splice(2,2,[s*.351,.363,-.209,.093],[s*.367,.357,-.23,.001])
    if(creature.charge){
      // Two hinged crescents close over the brow for a ram and splay
      // outward on a breach. Keep their pivots on the moving skull.
      const hinge=joint(T,head,s*.246,.15,-.041)
      ;(head.userData.crescents??=[]).push(hinge)
      const horn=carve(T,hinge,'日轮角甲',enamel)
      const curve=[[0,0,0,.16],[s*.24,.21,-.18,.205],[s*.57,.33,-.17,.153],
        [s*.755,.48,.056,.124],[s*.7,.648,.29,.087],[s*.448,.75,.461,.004]]
      horn.strand(curve,(u,v)=>v<.17?plate:v<.28?'#914a22':v<.31?'#fff0ab':
        v<.55?'#d68831':v<.6?'#914a22':v<.78?'#ffcf6f':'#fff0ab',12,30,.79)
      horn.strand(curve.map(([x,y,z,r])=>[x,y+r*.56,z+r*.58,r*.23]),'#ffbd24',6,21)
      horn.oval(s*.235,.277,-.022,.085,.116,.042,'#ff4458')
      horn.finish()
    }else{
      h.strand(tine,(u,v)=>chipped&&v>.67?'#ffdfa5':plate,7,9)
      h.strand(tine.map(([x,y,z,r])=>[x,y,z+r,r*.18]),seam,5,9)
    }
    if(ranged){
      h.strand([[s*.233,.168,.106,.03],[s*.527,.283,.362,.015],[s*.572,.417,.595,.006]],plate,6,9)
      h.oval(s*.572,.417,.595,.026,.042,.027,'#ff4458',8)
    }
    for(let i=0;i<3;i++){
      const leg=joint(T,model,s*.375,.545,.351-.393*i)
      const l=carve(T,leg,'钩爪',enamel)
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
