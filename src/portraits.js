import {createCreatureAvatar,updateCreatureAvatar} from './creatureWorld.js'

// Draw the same rig as the overworld. Use the existing WebGL context before
// the main scene renders, caching still portraits by species and evolution.
export function createPortraits(T, renderer) {
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1.44,1.44,1.44,-1.44,.1,20)
  camera.position.set(0,1.85,5)
  camera.lookAt(0,1.18,0)
  const light=new T.DirectionalLight('#fff7df',2.15)
  light.position.set(-2,4,3)
  scene.add(light,new T.HemisphereLight('#fffaff','#ebd2cd',1.6))
  const models=new Map(), pictures=new Map()
  const viewport=new T.Vector4(), scissor=new T.Vector4()
  let live=null, last=0
  function draw(c, canvas, animated, dt=0) {
    const key=c.id+'-'+Math.min(5,c.level||1)+(c.mark||'')
    if(!models.has(key)){
      const a=createCreatureAvatar(T,c,{scale:.98})
      for(const o of [a.userData.ring,a.userData.aura,a.userData.profileBadge])o.visible=false
      models.set(key,a)
    }
    const a=models.get(key)
    if(animated){
      const t=performance.now()/1000
      if(live!==canvas){
        live=canvas
        a.userData.state='happy'
        a.userData.happyTime=0
      }
      updateCreatureAvatar(a,t,dt)
      a.rotation.y=.35*Math.sin(t*1.6)
    }else a.rotation.y=.28
    scene.add(a)
    scene.background=new T.Color(c.color).lerp(new T.Color('#ffffff'),.6)
    const ratio=renderer.getPixelRatio(), source=renderer.domElement
    const size=Math.min(canvas.width,source.width,source.height)
    renderer.getViewport(viewport)
    renderer.getScissor(scissor)
    const clipped=renderer.getScissorTest()
    renderer.setViewport(0,0,size/ratio,size/ratio)
    renderer.setScissor(0,0,size/ratio,size/ratio)
    renderer.setScissorTest(true)
    renderer.render(scene,camera)
    canvas.getContext('2d').drawImage(source,0,source.height-size,size,size,0,0,canvas.width,canvas.height)
    renderer.setViewport(viewport)
    renderer.setScissor(scissor)
    renderer.setScissorTest(clipped)
    scene.remove(a)
  }
  function portrait(c) {
    const key=c.id+'-'+Math.min(5,c.level||1)+(c.mark||'')
    if(!pictures.has(key)){
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=112
      draw(c,canvas,false)
      pictures.set(key,canvas.toDataURL())
    }
    return `<img class="portrait" alt="" src="${pictures.get(key)}">`
  }
  function animate(canvas,c,time) {
    if(!canvas||!c||time-last<1/24)return
    draw(c,canvas,true,Math.min(.075,time-last))
    last=time
  }
  return {portrait,animate}
}
