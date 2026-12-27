import {sculpt,joint} from './rangerSculpt.js'

const leather='#643623',wax='#ae7243',hide='#392431',boot='#422832',night='#192239'
const blue='#244859',blueLight='#43878b',brass='#f6bc5b',gold='#f4a124',shade='#98400e',silk='#fff2ab'
const hair='#211b28',strand='#462f35',skin='#ffbb86',sides=[-1,1]
const pi=Math.PI

// The back panel flares out of the pack, falling in deep diagonal pleats.
// Thread follows the same surface as the weave, including the scalloped hem.
function mantle(T,parent){
  const pivot=joint(T,parent,0,1.45,-.13),b=sculpt(T,pivot,'织金披风')
  function cloth(u,t,offset=0){
    const s=u*2-1, f=Math.cos(4.25*pi*s+t*1.7)+.36*Math.sin(s*pi*7-t)
    const x=s*(.238+.215*t)+.205*t*t
    const y=-t*(.8-.112*s*s+.085*s+.036*f)-.06*s*s
    const z=-.051-t*t*(.31+.17*t)+.18*s*s*t+.039*(.25+t)*f-offset
    return [x,y,z]
  }
  b.surface(56,16,(u,t)=>{
    const [x,y,z]=cloth(u,t)
    return [x,y,z,gold,.65+.26*Math.cos(4.25*pi*(u*2-1)+t*1.7)+.16*Math.sin(t*pi*1.5)]
  },false)
  for(const [edge,width,col] of [[.973,.027,shade],[.95,.022,silk],[.848,.012,silk],[.823,.01,shade]]){
    b.surface(64,1,(u,v)=>[...cloth(u,edge+v*width,.006),col],false)
  }
  b.surface(112,1,(u,v)=>[...cloth(u,.896+.027*Math.cos(u*16*pi)+v*.014,.008),silk],false)
  for(const s of [0,.976])b.surface(2,16,(u,v)=>[...cloth(s+u*.024,v,.007),brass],false)
  b.finish()
  return pivot
}

function pack(b){
  // The bedroll is cut across the grain. Its bound ends carry concentric
  // stitching, and saddle straps run continuously over the flap.
  b.loft([[.989,.16,.077,hide,-.337],[1.01,.197,.102,leather,-.337],[1.05,.212,.111,wax,-.337],
    [1.29,.216,.118,leather,-.328],[1.335,.196,.087,hide,-.328],[1.345,.01,.01,leather,-.328]],20,.39)
  b.loft([[1.18,.18,.089,hide,-.367],[1.193,.217,.114,brass,-.355],[1.201,.219,.114,wax,-.355],
    [1.31,.22,.118,leather,-.348],[1.355,.21,.108,wax,-.338],[1.385,.175,.072,wax,-.337],[1.39,.003,.003,hide,-.337]],20,.36)
  const roll=[[-.258,.005,hide],[-.251,.072,wax],[-.238,.079,leather],[-.217,.078,blue],[-.17,.08,blueLight],[-.159,.086,wax],
    [-.133,.086,hide],[-.129,.08,blue],[-.006,.081,blueLight]]
  const rows=[...roll,...roll.slice().reverse().map(([x,r,c])=>[-x,r,c])]
  b.surface(18,rows.length-1,(u,v,i)=>{
    const [x,r,color]=rows[i]
    return [x,.955+Math.cos(2*pi*u)*r,-.432+Math.sin(2*pi*u)*r,color]
  })
  for (const s of sides){
    const x=s*.13
    b.loft([[1.01,.016,.008,hide,-.45,x],[1.035,.024,.014,leather,-.45,x],[1.185,.024,.016,hide,-.474,x],
      [1.32,.024,.015,leather,-.465,x],[1.365,.024,.013,wax,-.427,x],[1.394,.024,.012,leather,-.35,x]],8,.4)
    b.strand([[x-.032,1.119,-.479,.008],[x-.032,1.185,-.485,.008],[x+.032,1.185,-.485,.008],
      [x+.032,1.119,-.479,.008],[x-.032,1.119,-.479,.008]],brass,6,12)
    b.oval(x,1.058,-.471,.012,.012,.008,brass,7)
    const spiral=[]
    for(let i=0;i<=22;i++)spiral.push([s*.255,.955+.0027*i*Math.cos(.58*i),-.432+.0027*i*Math.sin(.58*i),.005])
    b.strand(spiral,brass,5,22)
    b.strand([[x,1.33,-.31,.031],[x,1.457,-.09,.036],[x,1.395,.151,.035],[x*.6,1.18,.168,.028],[0,1.053,.152,.021]],leather,7,17,.5)
  }
  b.oval(0,1.201,-.474,.05,.052,.012,brass)
  b.oval(0,1.201,-.485,.033,.034,.012,'#2abca9')
}

function coat(T,parent){
  const b=sculpt(T,parent,'水庭行装')
  b.loft([[.709,.231,.17,night],[.718,.238,.177,brass],[.736,.236,.174,blue],[.748,.234,.171,brass],
    [.761,.233,.17,blue],[.9,.21,.162,blueLight],[1.075,.172,.136,blue],[1.246,.214,.155,blueLight],
    [1.352,.236,.144,blue],[1.407,.195,.12,blueLight],[1.47,.083,.079,skin],[1.59,.084,.08,skin]])
  b.loft([[.943,.205,.166,hide],[.956,.207,.168,wax],[1.016,.195,.156,leather],[1.026,.187,.151,brass]])
  b.oval(0,.982,.164,.06,.046,.012,brass)
  b.oval(0,.982,.176,.039,.024,.01,hide)
  for(const s of sides){
    const x=s*.209
    b.loft([[.81,.06,.054,hide,.042,x],[.821,.084,.07,wax,.042,x],[.91,.081,.064,leather,.042,x],
      [.923,.085,.076,hide,.042,x],[.962,.081,.075,wax,.042,x],[.969,.004,.005,leather,.042,x]],12,.42)
    b.oval(x,.918,.12,.014,.014,.007,brass,7)
  }
  // Shaped shoulder cape, with a split front and cream thread at the border.
  b.surface(68,17,(u,v,i)=>{
    const a=u*pi*2, f=Math.cos(10*a+v)
    const w=.166+.212*Math.pow(1-v,.61)+.011*f
    const d=.154+.057*(1-v)+.013*f
    const c=[shade,silk,gold,gold,silk][i]||gold
    return [Math.sin(a)*w,1.176+.255*v+.108*Math.cos(a)**4*(1-v)+.009*f,Math.cos(a)*d,c,.86+.155*f]
  })
  b.loft([[1.356,.205,.2,shade],[1.394,.22,.209,gold],[1.434,.187,.19,shade],[1.455,.213,.201,gold],
    [1.493,.206,.186,brass],[1.525,.162,.156,gold],[1.52,.12,.113,shade]],22)
  pack(b)
  b.finish()
}

function coiffure(T,parent){
  const head=joint(T,parent,0,1.636,.026),b=sculpt(T,head,'行者')
  b.loft([[-.146,.042,.05,skin,.046],[-.122,.086,.083,skin,.039],[-.069,.126,.123,skin,.026],
    [.012,.143,.133,skin,.018],[.084,.137,.118,skin,.014],[.127,.094,.081,skin],[.153,.035,.036,skin]],20)
  for(const s of sides){
    b.oval(s*.131,-.021,.006,.031,.05,.026,skin)
    b.oval(s*.058,-.012,.141,.024,.03,.011,night)
    b.oval(s*.057-.004,-.002,.151,.007,.009,.003,silk,7)
    b.strand([[s*.024,.026,.15,.004],[s*.061,.038,.142,.009],[s*.094,.035,.122,.002]],hair)
    b.oval(s*.15,-.062,.016,.012,.017,.011,brass,8)
  }
  b.strand([[-.03,-.082,.148,.002],[0,-.085,.15,.004],[.03,-.08,.148,.002]],'#a2533f')
  b.loft([[-.128,.073,.061,hair,-.077],[-.078,.137,.115,hair,-.063],[.035,.162,.155,hair,-.033],
    [.11,.159,.161,strand,-.018],[.165,.113,.115,hair,-.026],[.185,.015,.016,strand,-.036]],20)
  for(let i=-6;i<=6;i++){
    const a=i*.4,s=Math.sin(a),c=Math.cos(a)
    b.strand([[0,.173,-.075,.019],[.114*s,.139,-.107*c-.016,.044],[.153*s,.065,-.149*c-.023,.046],
      [.149*s,-.023-.034*c,-.149*c-.038,.03],[.117*s,-.06-.08*c-.022*Math.sin(i*8),-.127*c-.059,.001]],
      i%3?hair:strand,7,11,.68)
  }
  for(let i=-2;i<=2;i++){
    b.strand([[-.055,.166,.026,.029],[.037*i,.125,.104,.043],[.04*i+.014,.08,.143-.009*i*i,.026],
      [.043*i+.035,.027+.023*Math.sin(i*4),.157-.014*i*i,.001]],i%2?hair:strand,7,9,.62)
  }
  b.strand([[0,.132,-.123,.066],[.01,.168,-.179,.061],[.02,.174,-.206,.051]],brass)
  b.finish()
  const pony=joint(T,head,.02,.172,-.196),p=sculpt(T,pony,'束发')
  for(let i=0;i<10;i++){
    const a=i*.628,s=Math.sin(a),c=Math.cos(a)
    p.strand([[0,0,0,.036],[.063*s,.083+.047*c,-.074,.047],
      [.087*s+.04,.061+.071*c,-.155,.04],[.076*s+.077,-.049+.088*c,-.242+.064*s,.019],
      [.086*s+.064,-.09+.13*c,-.282+.066*s,.002]],i%3?hair:strand,7,12)
  }
  p.finish()
  return {head,pony}
}

function limbs(T,parent,s){
  const thigh=joint(T,parent,s*.106,.866,0),shin=joint(T,thigh,0,-.41,.018)
  const upper=sculpt(T,thigh,'绑腿'),lower=sculpt(T,shin,'长筒靴')
  upper.loft([[-.491,.04,.045,night,.017],[-.427,.09,.093,night,.017],[-.386,.104,.115,blue,.019],
    [-.364,.095,.105,night,.014],[-.301,.12,.121,blue],[-.27,.104,.106,night],[-.103,.122,.121,blue],[.034,.09,.096,night]])
  upper.finish()
  lower.loft([[-.456,.084,.143,night,.064],[-.428,.093,.156,hide,.068],[-.416,.096,.158,wax,.068],[-.385,.093,.15,leather,.066],
    [-.363,.084,.117,boot,.037],[-.31,.077,.078,leather],[-.296,.081,.083,wax],[-.279,.074,.077,boot],[-.228,.078,.076,leather],
    [-.21,.086,.082,hide],[-.146,.09,.09,leather],[-.123,.099,.097,wax],[-.101,.102,.104,hide],[-.087,.107,.108,brass],
    [-.054,.103,.107,leather],[-.046,.073,.078,boot],[.01,.058,.06,night]],14,.76)
  lower.oval(s*.102,-.112,.004,.011,.029,.026,brass,8)
  lower.finish()
  const arm=joint(T,parent,s*.226,1.353,.012),b=sculpt(T,arm,'护腕')
  b.loft([[-.526,.043,.045,leather,.024],[-.495,.065,.068,wax,.021],[-.454,.064,.065,hide,.008],[-.438,.07,.07,brass],
    [-.365,.077,.078,leather],[-.346,.075,.078,brass],[-.331,.066,.067,blue],[-.31,.095,.092,blueLight],[-.264,.086,.083,night],
    [-.203,.107,.114,blue],[-.171,.097,.114,blueLight],[-.049,.105,.111,blue],[.038,.041,.041,blue]])
  b.oval(0,-.547,.048,.054,.078,.071,skin)
  b.oval(-s*.042,-.53,.088,.025,.045,.031,skin,9)
  b.finish()
  arm.rotation.z=s*.19
  return {thigh,shin,arm}
}

export function createRanger(T,options={}){
  const root=new T.Group(), body=joint(T,root)
  root.name='ranger'
  if(options.position)root.position.copy(options.position)
  const limbsBySide=sides.map(s=>limbs(T,body,s))
  coat(T,body)
  const cape=mantle(T,body)
  const {head,pony}=coiffure(T,body)
  const parts={leftLeg:limbsBySide[0].thigh,rightLeg:limbsBySide[1].thigh,cape,hood:head}
  root.userData={isRanger:true,state:'idle',height:1.96,forward:'+Z',parts}
  let phase=0,clock=0,speed=0,x=root.position.x,z=root.position.z
  root.userData.animate=(dt)=>{
    clock+=dt
    const distance=Math.hypot(root.position.x-x,root.position.z-z)
    x=root.position.x; z=root.position.z
    const walking=distance>.0002&&distance<1
    speed+=((walking?Math.min(1,distance/Math.max(.001,dt*3)):0)-speed)*(1-Math.exp(-18*dt))
    phase+=walking?distance*2.75:dt*speed*7
    const beat=Math.sin(phase)*speed
    const wind=Math.sin(clock*2.4)
    body.position.y=.004+.006*wind+.058*speed*(.5+.5*Math.cos(phase*2))
    body.rotation.y=beat*.094
    body.rotation.z=Math.cos(phase)*speed*.022
    head.rotation.y=-body.rotation.y+.07*Math.sin(clock*1.21)
    head.rotation.x=.034*wind-.033*speed
    pony.rotation.x=.08*wind+.22*speed*Math.sin(phase*2-.46)
    pony.rotation.z=beat*.31
    cape.rotation.x=.035+.086*wind+.27*speed+.06*beat
    cape.rotation.z=beat*.076+.054*Math.sin(clock*1.37)
    for(let i=0;i<2;i++){
      const {thigh,shin,arm}=limbsBySide[i],s=sides[i]
      const bend=Math.max(0,s*Math.cos(phase))*.91*speed
      thigh.rotation.x=s*beat*.61-.42*bend
      shin.rotation.x=bend
      arm.rotation.x=-s*beat*.51-.09+wind*.027
    }
  }
  return root
}
