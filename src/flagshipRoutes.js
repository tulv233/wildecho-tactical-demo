import {connectDial} from './courtRules.js'
// Physical routes opened by the three far landmarks in the flagship basin.
// Kept in a small module so the browser and regression tests share the exact
// same cell list.
export function routeCells(points,width=1){
 const out=new Map()
 for(let i=0;i<points.length-1;i++){
  const [x0,z0]=points[i],[x1,z1]=points[i+1],steps=Math.max(Math.abs(x1-x0),Math.abs(z1-z0))
  for(let n=0;n<=steps;n++){
   const t=steps?n/steps:0,x=Math.round(x0+(x1-x0)*t),z=Math.round(z0+(z1-z0)*t)
   for(let dx=-width;dx<=width;dx++)for(let dz=-width;dz<=width;dz++)if(Math.hypot(dx,dz)<=width+.25)out.set(`${x+dx},${z+dz}`,{x:x+dx,z:z+dz})
  }
 }
 return [...out.values()]
}

export const flagshipRoutes={
 // The first ring is deliberately useful before the player commits to the
 // far shelves. These are physical trails to the three near landmarks, so
 // answering one changes the same field used for movement and combat.
 wetland:routeCells([[11,5],[8,9],[-3,13],[-16,16],[-30,18]],1),
 windcut:routeCells([[11,5],[18,1],[27,-7],[35,-13],[43,-18]],1),
 stoneway:routeCells([[11,5],[6,13],[-5,22],[-18,31],[-31,39]],1),
 moonwell:routeCells([[-270,-208],[-214,-169],[-166,-141],[-116,-97],[-56,-55],[-16,-24],[1,-9],[11,5]],1),
 stormlens:routeCells([[348,-208],[291,-169],[236,-137],[166,-94],[108,-61],[88,-48],[68,-33],[48,-17],[28,-4],[11,5]],1),
 cairn:routeCells([[366,302],[334,272],[291,235],[214,174],[166,141],[108,91],[43,33],[21,13],[16,10]],1),
 rootarchive:routeCells([[-275,302],[-214,232],[-166,183],[-116,138],[-71,86],[-68,96],[-42,82],[-19,65],[-2,47],[8,28],[11,5]],1)
}

export function openFlagshipRoute(field,kind){
 const route=flagshipRoutes[kind]||[]
 if(kind==='rootarchive'){
  // Ignite only the rooted seals. Leave the approach and the ranger's feet safe.
  for(const p of [...route,{x:12,z:4},{x:12,z:3}])
   if(field.get(p.x,p.z)==='vine')field.set(p.x,p.z,'fire')
  return 'fire'
 }
 // Water makes the wetland's old channel crossable, while wind raises a
 // temporary plankwalk. The stoneway lays down ford stones, preserving the
 // route as a walkable surface that remains visible after the interaction.
 if(kind==='stormlens'&&field.waterCourt){
  // Respect constructed cover, active ice and the player's other crossings.
  const effect={}
  if(connectDial(field,'雷',{x:15,z:2},effect,true)){
   for(const {x,z,value} of effect.cells)
    if(['','gap','water','vegetation'].includes(field.get(x,z)))field.set(x,z,value)
  }
 }
 if(kind==='cairn'){
  for(const {x,z} of route)if(field.get(x,z)==='gap')field.set(x,z,'ford')
  if(field.waterCourt&&field.get(8,4)==='rock')field.set(8,4,'ford')
  return 'ford'
 }
 if(kind==='stoneway'){
  for(const p of route)if(['','gap','rock','vegetation'].includes(field.get(p.x,p.z)))field.set(p.x,p.z,'ford')
  return 'ford'
 }
 const value=['moonwell','wetland'].includes(kind)?'water':'plank'
 for(const p of route)if(['','gap'].includes(field.get(p.x,p.z)))field.set(p.x,p.z,value)
 return value
}
