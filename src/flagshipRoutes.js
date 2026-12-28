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
 moonwell:routeCells([[-73,-62],[-56,-55],[-35,-40],[-16,-24],[1,-9],[11,5]],1),
 stormlens:routeCells([[108,-61],[88,-48],[68,-33],[48,-17],[28,-4],[11,5]],1),
 rootarchive:routeCells([[-71,86],[-68,96],[-42,82],[-19,65],[-2,47],[8,28],[11,5]],1)
}

export function openFlagshipRoute(field,kind){
 const route=flagshipRoutes[kind]||[]
 if(kind==='rootarchive'){
  for(const p of route)if(['','vine'].includes(field.get(p.x,p.z)))field.set(p.x,p.z,'fire')
  return 'fire'
 }
 const value=kind==='moonwell'?'water':'plank'
 for(const p of route)if(['','gap'].includes(field.get(p.x,p.z)))field.set(p.x,p.z,value)
 return value
}
