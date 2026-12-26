// Decorative meshes never participate in movement or targeting. All coordinates
// are world-space; keep the riverbanks and the tactical clearings low.
export function decorateGrove(THREE, world) {
  let seed = 79131;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const between = (a,b) => a + (b-a)*rand();
  const pick = a => a[Math.floor(rand()*a.length)];
  const tau = Math.PI*2;
  const group = new THREE.Group();
  group.name = '林溪 · 森林与河岸';
  world.add(group);
  const matte = new THREE.MeshStandardMaterial({flatShading:true,roughness:1});
  const flat = new THREE.MeshBasicMaterial();
  const disk = new THREE.CircleGeometry(1,9).rotateX(-Math.PI/2);
  const lump = new THREE.DodecahedronGeometry(1);
  const prism = new THREE.ConeGeometry(1,1,7);
  const blade = new THREE.ConeGeometry(1,1,3);
  const batches = [];
  function batch(name, geometry, material=matte, shadow=false) {
    const b = {name,geometry,material,shadow,items:[]};
    batches.push(b);
    return b;
  }
  const floor = batch('草地斑块',disk);
  const foliage = batch('灌木与碎石',lump);
  const stems = batch('叶簇',blade);
  const flowers = batch('花瓣',new THREE.OctahedronGeometry(1),flat);
  const trees = batch('树冠',lump,matte,true);
  const firs = batch('杉木',prism,matte,true);
  const trunks = batch('枝干',new THREE.CylinderGeometry(.68,1,1,6),matte,true);
  const water = batch('河滩',disk,flat);
  const foam = batch('水光',disk,flat);
  const motes = batch('萤火',flowers.geometry,flat);
  const tmp = new THREE.Object3D();
  const color = new THREE.Color();
  const treeList = [];

  function put(b,tint,x,y,z,sx,sy,sz,yaw=0,lean=0) {
    tmp.position.set(x,y,z);
    tmp.rotation.set(0,yaw,lean,'YXZ');
    tmp.scale.set(sx,sy,sz);
    tmp.updateMatrix();
    const item={tint,matrix:tmp.matrix.clone(),index:b.items.length,b};
    b.items.push(item);
    return item;
  }
  function patch(x,z,w,h,c,y=.009) {
    put(floor,c,x,y,z,w,1,h,between(-.55,.55));
  }
  const grass=['#6da64e','#83b75c','#3e8652','#9dc667','#58a459'];
  const buds=['#fff4b1','#ffd159','#ff9972','#f3d2ff','#b0e4ff'];
  function tuft(x,z,s,bloom) {
    const yaw=rand()*tau;
    const c=pick(grass);
    for (let k=0;k<3;k++) {
      const a=yaw+k*tau/3, w=between(.17,.35)*s;
      put(stems,k?c:grass[3],x+Math.cos(a)*.065*s,w*.38,z-Math.sin(a)*.065*s,.055*s,w,.047*s,a,-.56);
    }
    if (bloom) {
      put(stems,grass[2],x,.145*s,z,.026*s,.29*s,.026*s);
      for (let k=0;k<3;k++) {
        const a=k*tau/3+yaw;
        put(flowers,bloom,x+Math.cos(a)*.054*s,.31*s,z-Math.sin(a)*.054*s,.076*s,.056*s,.064*s,a);
      }
      put(flowers,'#ffbe36',x,.35*s,z,.048*s,.041*s,.048*s);
    }
  }
  const inRiver = (x,z) => Math.abs(x+8)<2.65 && Math.abs(z)<21.2;
  // Irregular pools of deep green under the canopy, lighter meadow in the middle.
  for (let i=0;i<460;i++) {
    const x=between(-25,25),z=between(-21,21);
    if (inRiver(x,z)) continue;
    const c=pick(['#448054','#437d4e','#508e53','#568f52','#639754']);
    patch(x,z,between(.27,1.64),between(.13,.82),c,between(.003,.009));
    if (i%3!==0) tuft(x,z,between(.5,1.15),i%7===0 ? pick(buds):null);
  }

  // Small worn patches make branching woodland trails without adding a solid road.
  function trail(points,width) {
    for (let j=1;j<points.length;j++) {
      const [x0,z0]=points[j-1], [x1,z1]=points[j];
      const dx=x1-x0,dz=z1-z0,n=Math.ceil(Math.hypot(dx,dz)/.47);
      for (let k=0;k<n;k++) {
        const x=x0+dx*k/n,z=z0+dz*k/n;
        if (inRiver(x,z)) continue;
        const r=width*between(.75,1.25);
        patch(x,z,r*1.36,r,'#81944e',between(.011,.015));
        patch(x+between(-.15,.15),z,r,.67*r,pick(['#b5a264','#c2aa6e','#b69d5b']),between(.016,.022));
        if (rand()>.35) patch(x+between(-.9,.9)*r,z+between(-.68,.68)*r,.18,.105,'#dbc184',.026);
      }
    }
  }
  trail([[-1,12],[.9,12.8],[2.1,12.7],[2.65,11],[2.3,9],[.3,7],[-1,6],[-4.7,5]],.68);
  trail([[2.65,11],[4.5,10.9],[6.8,11.95],[9,10.7],[10,8.6],[13,5],[14,4]],.42);
  trail([[-11,5],[-12,5.8],[-13,7]],.55);

  function brush(x,z,s) {
    patch(x,z,s,s*.66,'#316646',.014);
    for(let i=0;i<3;i++) {
      const w=s*between(.36,.55);
      put(foliage,pick(['#337b48','#468d41','#63a646','#397a42']),x+(i-1)*s*.4,w*.37,z+between(-.22,.22)*s,w,w*.91,w,rand()*tau);
    }
    for(let i=0;i<4;i++) tuft(x+between(-s,s),z+between(.25,.6)*s,s*.85,pick(buds));
  }
  function tree(x,z,s,conifer) {
    const angle=rand()*tau, parts=[];
    const wood = pick(['#6d4935','#694332','#815336']);
    patch(x,z,1.48*s,s,'#2d6746',.012);
    parts.push(put(trunks,wood,x,1.04*s,z,.17*s,2.13*s,.17*s,angle));
    if (conifer) {
      const tones=pick([['#155449','#1c7054','#479764'],['#20564a','#32764f','#56964f'],['#175d55','#288065','#5fa66b']]);
      for(let k=0;k<3;k++) {
        const w=s*(1.14-.205*k);
        parts.push(put(firs,tones[k],x,(1.74+k*.73)*s,z,w,1.95*s,w,angle+k*.67));
      }
    } else {
      const tones=pick([['#266d4a','#489449','#83b94a'],['#256b50','#3c8b4d','#67ae58'],['#487638','#83a43a','#c7b74a']]);
      for(let i=0;i<3;i++) {
        const a=angle+i*tau/3, h=1.85+i*.3;
        const dx=Math.cos(a), dz=-Math.sin(a);
        parts.push(put(trunks,wood,x+dx*s*.36,1.56*s,z+dz*s*.36,.095*s,s,.095*s,a,-.72));
        parts.push(put(trees,tones[i],x+dx*s*.59,h*s,z+dz*s*.59,1.03*s,.94*s,1.07*s,a));
      }
      parts.push(put(trees,tones[2],x,2.94*s,z,.99*s,.92*s,1.05*s,angle));
    }
    treeList.push({x,z,s,parts,factor:1});
    if(rand()>.38) brush(x+.48*s,z+.43*s,.82*s);
  }

  // Sparse framing trees on either side of the opening meadow. The central
  // sightline and all river crossings stay clear even in portrait orientation.
  for (const [x,z,s,f] of [
    [-3.5,14.3,1.09,1],[-4.66,13,1.18,0],[-2.38,9.2,.84,0],
    [8.88,9.37,.99,1],[9.08,13.84,1.11,0],[8.1,15.6,.88,1],
    [-2.96,17.4,.86,0],[7.3,18,1.2,1],[12.3,13.3,1.25,0],
    [-15.65,4.7,1.27,1],[-14.6,1.33,1.13,0],[-12.36,.12,1.28,1],
    [-4.2,-8,1.2,1],[1,-8.7,1.3,0],[5.42,-7.96,1.16,1],[8,-9,1.02,1]
  ]) tree(x,z,s,f);
  for(let i=0;i<128;i++) {
    const x=between(-25,25),z=between(-21,21);
    if (inRiver(x,z) || (x>-16 && x<20 && z>-10 && z<19) ||
        (x>10 && x<18 && z>-16 && z<-7) ||
        treeList.some(t=>Math.hypot(t.x-x,t.z-z)<2.25)) continue;
    tree(x,z,between(.79,1.54),rand()<.55);
  }

  for (const [x,z,s] of [[-2.55,14,1.01],[5.15,15.5,.67],[7.6,12.8,.66],[6.4,8.57,.95],
    [-1.15,8.78,.7],[1.8,16,.51],[-3.88,11.2,.5],[10,13,.83],[-11.93,1.3,.84],
    [15.74,7.85,.82],[17.42,2.28,.88],[12.7,-5.94,.76]]) brush(x,z,s);
  for(let i=0;i<92;i++) {
    const x=between(-4.1,8.7),z=between(8.5,17);
    if(Math.hypot(x-2,z-13)<1.45) continue;
    tuft(x,z,between(.48,.99),i%3===0 ? pick(buds):null);
  }

  // The river surface is y=.07. Ripples stay below traversable ice and planks.
  for(const side of [-1,1]) {
    const bank=-8+side*2.5;
    for(let i=0;i<88;i++) {
      const z=between(-20.6,20.6);
      const w=between(.12,.42);
      put(water,pick(['#48adad','#4db2b8','#63bcb5']),bank-side*.08,.075+rand()*.003,z,w,1,w*1.7,.12);
      if (i%3===0) tuft(bank+side*.26,z,1.23);
      if ([4,7,10].every(c=>Math.abs(c-z)>.72)) {
        put(foliage,pick(['#819384','#6a8271','#607b72','#a6ad94']),bank+side*between(-.16,.28),.038,z,w,.62*w,w*1.23,rand()*tau);
      }
    }
  }
  for(let k=0;k<82;k++) {
    const x=between(-10.2,-5.8),z=between(-20.7,20.7);
    put(foam,pick(['#81d3d6','#8eebdf','#51b7c6']),x,.086,z,between(.12,.33),1,between(.016,.045),between(-.12,.12));
  }
  for(let i=0;i<102;i++) {
    const near=i<28;
    put(motes,pick(['#fff4a5','#c8ff95','#fff8c8']),near?between(-3,8):between(-15,18),between(.38,1.97),near?between(9,16):between(-8,15),1,1,1);
  }
  for(const b of batches) {
    const mesh=new THREE.InstancedMesh(b.geometry,b.material,b.items.length);
    mesh.name=b.name;
    mesh.castShadow=b.shadow;
    mesh.receiveShadow=b.material===matte;
    for (const item of b.items) {
      mesh.setMatrixAt(item.index,item.matrix);
      mesh.setColorAt(item.index,color.set(item.tint));
    }
    if (b.shadow || b===foam || b===motes) mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    b.mesh=mesh;
  }

  // Lower just the crowns between the camera and the active clearing.
  // The matrices are rebuilt from the originals to avoid cumulative scaling.
  const matrix=new THREE.Matrix4();
  function reveal(camera,target,dt) {
    const dx=camera.position.x-target.x,dz=camera.position.z-target.z;
    const d=Math.hypot(dx,dz)||1;
    const slope=(camera.position.y-target.y)/d;
    const ease=1-Math.exp(-15*dt);
    for (const t of treeList) {
      const x=t.x-target.x,z=t.z-target.z;
      const depth=(dx*x+dz*z)/d,lateral=Math.abs(dx*z-dz*x)/d;
      const hidden=depth>-.5 && depth<d+1 && lateral<2.75+t.s &&
        (depth-2.4)*slope<4.3*t.s;
      const f=hidden ? .12 : 1;
      if (Math.abs(t.factor-f)<.0001) continue;
      t.factor += (f-t.factor)*ease;
      if (Math.abs(t.factor-f)<.001) t.factor=f;
      for(const item of t.parts) {
        matrix.copy(item.matrix);
        const e=matrix.elements;
        e[1]*=t.factor;
        e[5]*=t.factor;
        e[9]*=t.factor;
        e[13]*=t.factor;
        item.b.mesh.setMatrixAt(item.index,matrix);
      }
    }
    for(const b of [trunks,trees,firs]) b.mesh.instanceMatrix.needsUpdate=true;
  }
  let previous;
  return function update(elapsed=0,camera,target) {
    const dt=previous===undefined?1:Math.max(0,elapsed-previous);
    previous=elapsed;
    if (camera && target) reveal(camera,target,dt);
    for(const item of foam.items) {
      matrix.copy(item.matrix);
      const a=elapsed*1.49+item.index*4.16;
      matrix.elements[0]*=.71+.29*Math.sin(a);
      matrix.elements[14]+=.18*Math.sin(a*.63);
      foam.mesh.setMatrixAt(item.index,matrix);
    }
    for(const item of motes.items) {
      const a=elapsed*.73+item.index*1.83;
      const r=.009+.029*(.5+.5*Math.cos(a*2.27));
      matrix.copy(item.matrix);
      const e=matrix.elements;
      e[0]=e[5]=e[10]=r;
      e[12]+=.22*Math.cos(a);
      e[13]+=.21*Math.sin(a*1.35);
      e[14]+=.22*Math.sin(a);
      motes.mesh.setMatrixAt(item.index,matrix);
    }
    foam.mesh.instanceMatrix.needsUpdate=true;
    motes.mesh.instanceMatrix.needsUpdate=true;
  };
}
