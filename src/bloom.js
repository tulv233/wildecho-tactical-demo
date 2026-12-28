import {bend} from './thunderBend.js'
import * as T from 'three'
import {habitats,copper} from './habitats.js'

// Small petals and leaves share a draw call per glade. Fireflies travel
// between flowers on the bank, with a brighter flight over the nest.
export function plantGlades(parent){
 let seed=919
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const petals=new T.SphereGeometry(1,7,5)
 const foliage=new T.MeshStandardMaterial({roughness:.72})
 const time={value:0}
 for(const h of [...habitats,{...bend,hue:'#ffb54f'}]){
  const root=new T.Group()
  root.position.set(h.x,0,h.z);parent.add(root)
  const flower=new T.InstancedMesh(petals,foliage,2100)
  root.add(flower)
  const d=new T.Object3D(),tone=new T.Color(h.hue)
  let i=0
  function leaf(x,y,z,r,l,a,b,c){
   d.position.set(x,y,z);d.scale.set(r,l,r*.42)
   d.rotation.set(0,a,b,'YXZ');d.updateMatrix()
   flower.setMatrixAt(i,d.matrix);flower.setColorAt(i++,c)
  }
  for(let j=0;j<158;j++){
   const angle=rand()*Math.PI*2,r=4.1+rand()*3.5
   const x=r*Math.sin(angle),z=r*Math.cos(angle)
   if(z>0&&Math.abs(x)<2.2)continue
   const size=(.36+rand()*.68)*(z>0?.68:1)
   for(let k=0;k<6;k++){
    const a=k*2.4+j,b=rand()*.8+.3,l=size*(.3+rand()*.42)
    const dist=Math.sin(b)*l
    leaf(x-dist*Math.cos(a),l*Math.cos(b)*.86,z+dist*Math.sin(a),size*.125,l,a,b,new T.Color(k%2?'#427956':'#235744').multiplyScalar(.75+rand()))
   }
   if(j%3)continue
   const shade=tone.clone().lerp(new T.Color('#fffde4'),rand()*.56).multiplyScalar(1.65)
   for(let k=0;k<6;k++){
    const a=k*Math.PI/3
    leaf(x-.15*size*Math.cos(a),size*.8,z+.15*size*Math.sin(a),.12*size,.22*size,a,1.14,shade)
   }
   leaf(x,size*.82,z,.11*size,.11*size,0,0,new T.Color('#fff196'))
  }
  flower.count=i;flower.receiveShadow=true
  const pos=[]
  for(let j=0;j<82;j++){
   const a=rand()*6.283,r=.7+rand()*6.2
   pos.push(Math.cos(a)*r,rand()*2+.24,Math.sin(a)*r)
  }
  const dust=new T.BufferGeometry()
  dust.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  const swarm=new T.Points(dust,new T.ShaderMaterial({
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   uniforms:{time,tint:{value:tone}},
   vertexShader:`uniform float time; varying float glow;
    void main(){
     float a=position.z*13.+time*1.52;
     vec3 p=position+vec3(sin(a*.61),sin(a)*.58,cos(a*.89))*.55;
     vec4 v=modelViewMatrix*vec4(p,1.);
     glow=(.6+.4*sin(a*1.8))*(1.-smoothstep(18.,65.,-v.z));
     gl_Position=projectionMatrix*v;
     gl_PointSize=clamp(248./max(1.,-v.z),1.,26.);
    }`,
   fragmentShader:`uniform vec3 tint; varying float glow;
    void main(){
     float r=length(gl_PointCoord-.5);
     float core=1.-smoothstep(.015,.115,r);
     gl_FragColor=vec4(tint+vec3(core),glow*(core+.48*exp(-r*r*18.)));
    }`
  }))
  root.add(swarm)
  if(h===copper){
   const socket=new T.Mesh(new T.TorusGeometry(.41,.065,8,32),new T.MeshStandardMaterial({color:'#cf8b3c',metalness:.36}))
   socket.position.set(0,.115,3);socket.rotation.x=-Math.PI/2;root.add(socket)
   const light=new T.Mesh(new T.OctahedronGeometry(.23),new T.MeshBasicMaterial({color:h.hue}))
   light.position.set(0,.32,3);root.add(light)
  }
 }
 return t=>time.value=t
}
