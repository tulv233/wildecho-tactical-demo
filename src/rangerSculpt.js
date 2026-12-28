// Parametric patches share one indexed, vertex-painted mesh per moving joint.
// Curves have a transported frame so tapers stay smooth around tight bends.
export function sculpt(T,parent,name,paintCodes=null) {
  const positions=[], colors=[], indices=[], paint=new T.Color()
  const finishes=[]
  const pi=Math.PI
  function surface(cols,rows,sample,wrap=true) {
    const base=positions.length/3, stride=cols+(wrap?0:1)
    for(let j=0;j<=rows;j++)for(let i=0;i<stride;i++) {
      const [x,y,z,tint,value=1]=sample(i/cols,j/rows,j)
      positions.push(x,y,z)
      paint.set(tint).multiplyScalar(value)
      colors.push(paint.r,paint.g,paint.b)
      if(paintCodes)finishes.push(...(paintCodes[tint] || paintCodes.default))
      if(j===rows||i===cols)continue
      const a=base+j*stride+i,b=base+j*stride+(i+1)%stride
      indices.push(a,b,a+stride, b,b+stride,a+stride)
    }
  }
  // Horizontal cuts ordered from foot to crown. Each carries its own dye.
  function loft(rows,segments=16,power=1){
    const soften=x=>Math.sign(x)*Math.pow(Math.abs(x),power)
    surface(segments,rows.length-1,(u,v,i)=>{
      const [y,w,d,c,z=0,x=0]=rows[i], a=u*2*pi
      return [x+soften(Math.sin(a))*w,y,z+soften(Math.cos(a))*d,c]
    })
  }
  function oval(x,y,z,w,h,d,color,n=12){
    surface(n,Math.ceil(n*.6),(u,v)=>{
      const r=Math.max(.006,Math.sin(v*pi))
      return [x+w*r*Math.sin(2*pi*u),y-h*Math.cos(v*pi),z+d*r*Math.cos(2*pi*u),color,.7+.38*v]
    })
  }
  function strand(path,tint,sides=7,steps=(path.length-1)*3,flatness=1) {
    const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(x,y,z)))
    let front=new T.Vector3(0,0,1)
    const rings=[]
    for(let i=0;i<=steps;i++){
      const t=i/steps, k=t*(path.length-1), j=Math.min(path.length-2,Math.floor(k))
      const dir=curve.getTangent(t), p=curve.getPoint(t)
      if(Math.abs(dir.dot(front))>.996)front.set(0,1,0)
      const side=dir.clone().cross(front).normalize()
      front=side.clone().cross(dir).normalize()
      const r=path[j][3]+(path[j+1][3]-path[j][3])*(k-j)
      rings.push({p,side,front,r})
    }
    surface(sides,steps,(u,v,i)=>{
      const {p,side,front,r}=rings[i],a=u*2*pi
      const x=Math.sin(a)*r,z=Math.cos(a)*r*flatness
      return [p.x+x*side.x+z*front.x,p.y+x*side.y+z*front.y,p.z+x*side.z+z*front.z,
        typeof tint==='function'?tint(u,v):tint,.84+.24*Math.sin(v*pi)]
    })
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    if(paintCodes)g.setAttribute('coat',new T.Float32BufferAttribute(finishes,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.75,side:T.DoubleSide}))
    mesh.castShadow=mesh.receiveShadow=true
    mesh.name=name
    parent.add(mesh)
    return mesh
  }
  return {surface,loft,oval,strand,finish}
}

export function joint(T,parent,x=0,y=0,z=0){
  const node=new T.Group()
  node.position.set(x,y,z)
  parent.add(node)
  return node
}
