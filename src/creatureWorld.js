// Low-poly creature actors for Wildecho V0.2.
// Framework agnostic apart from THREE passed to the factory.
const TYPE_COLOR = {火:'#ff7b61',水:'#63c9ff',雷:'#ffe272',冰:'#9be7ff',岩:'#c5a477',风:'#b5f4df',稀有:'#e7b8ff',fire:'#ff7b61',water:'#63c9ff',lightning:'#ffe272',ice:'#9be7ff',rock:'#c5a477',wind:'#b5f4df'};

function mat(THREE, color, emissive = false) {
  return new THREE.MeshStandardMaterial({ color, roughness: .74, metalness: .05, emissive: emissive ? color : '#000000', emissiveIntensity: emissive ? .32 : 0 });
}
function part(THREE, geometry, material, x, y, z, parent) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function makeGeometry(THREE, kind, scale) {
  if (kind === 'body') return new THREE.IcosahedronGeometry(.62 * scale, 1);
  if (kind === 'head') return new THREE.IcosahedronGeometry(.42 * scale, 1);
  if (kind === 'ear') return new THREE.ConeGeometry(.18 * scale, .5 * scale, 5);
  if (kind === 'horn') return new THREE.ConeGeometry(.12 * scale, .55 * scale, 6);
  if (kind === 'wing') return new THREE.ConeGeometry(.3 * scale, .8 * scale, 4);
  return new THREE.SphereGeometry(.2 * scale, 8, 6);
}

export function createCreatureAvatar(THREE, creature = {}, options = {}) {
  const type = creature.type || creature.element || '岩';
  const color = creature.color || TYPE_COLOR[type] || '#b7a18b';
  const scale = options.scale || .9;
  const root = new THREE.Group();
  root.name = `creature-${creature.id || creature.name || 'wild'}`;
  root.userData = { creatureId: creature.id, type, isCreatureActor: true, state: 'idle', home: options.home?.clone?.() || new THREE.Vector3(), bob: Math.random() * Math.PI * 2, hp: creature.hp || creature.baseHp || 100, maxHp: creature.hp || creature.baseHp || 100, recruited: !!options.recruited, wild: !!options.wild };
  const bodyMat = mat(THREE, color, true);
  const darkMat = mat(THREE, '#20332f');
  const body = part(THREE, makeGeometry(THREE, 'body', scale), bodyMat, 0, .86 * scale, 0, root);
  const head = part(THREE, makeGeometry(THREE, 'head', scale), bodyMat, 0, 1.45 * scale, -.08 * scale, root);
  const eyeL = part(THREE, new THREE.SphereGeometry(.055 * scale, 8, 6), darkMat, -.16 * scale, 1.51 * scale, -.36 * scale, root);
  const eyeR = part(THREE, new THREE.SphereGeometry(.055 * scale, 8, 6), darkMat, .16 * scale, 1.51 * scale, -.36 * scale, root);
  const ears = [];
  const earL = part(THREE, makeGeometry(THREE, 'ear', scale), bodyMat, -.22 * scale, 1.84 * scale, -.02 * scale, root); earL.rotation.z = -.32; ears.push(earL);
  const earR = part(THREE, makeGeometry(THREE, 'ear', scale), bodyMat, .22 * scale, 1.84 * scale, -.02 * scale, root); earR.rotation.z = .32; ears.push(earR);
  if (type === '岩' || type === 'rock') {
    const shell = part(THREE, new THREE.DodecahedronGeometry(.47 * scale, 0), mat(THREE, '#6d7564'), 0, 1.1 * scale, .32 * scale, root);
    shell.rotation.x = -.25;
  } else if (type === '风' || type === 'wind') {
    const wingL = part(THREE, makeGeometry(THREE, 'wing', scale), bodyMat, -.5 * scale, 1.05 * scale, .05, root); wingL.rotation.z = Math.PI / 2; ears.push(wingL);
    const wingR = part(THREE, makeGeometry(THREE, 'wing', scale), bodyMat, .5 * scale, 1.05 * scale, .05, root); wingR.rotation.z = -Math.PI / 2; ears.push(wingR);
  } else if (type === '冰' || type === 'ice') {
    const horn = part(THREE, makeGeometry(THREE, 'horn', scale * 1.15), bodyMat, 0, 1.9 * scale, -.25 * scale, root); horn.rotation.x = -.25;
  } else if (type === '雷' || type === 'lightning') {
    const spark = part(THREE, new THREE.OctahedronGeometry(.2 * scale, 0), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2 }), .0, .55 * scale, .54 * scale, root);
    spark.userData.isSpark = true;
  } else if (type === '火' || type === 'fire') {
    const flame = part(THREE, new THREE.ConeGeometry(.18 * scale, .55 * scale, 6), new THREE.MeshStandardMaterial({ color:'#ffcc63', emissive:'#ff704d', emissiveIntensity:1.8 }), 0, 1.25 * scale, .55 * scale, root); flame.rotation.x = Math.PI / 2;
  } else if (type === '水' || type === 'water') {
    const droplet = part(THREE, new THREE.SphereGeometry(.17 * scale, 8, 8), new THREE.MeshStandardMaterial({ color, transparent:true, opacity:.82, emissive:color, emissiveIntensity:.4 }), .0, 1.92 * scale, .05, root);
    droplet.scale.y = 1.35;
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.76 * scale, .035 * scale, 8, 24), new THREE.MeshBasicMaterial({ color, transparent:true, opacity:.65 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .04; root.add(ring); root.userData.ring = ring; root.userData.parts = {body,head,ears};
  if (options.position) root.position.copy(options.position); else root.position.set(0, 0, 0);
  return root;
}

export function updateCreatureAvatar(actor, elapsed, dt = .016) {
  if (!actor?.userData?.isCreatureActor) return;
  const u = actor.userData; u.bob += dt * (u.state === 'move' ? 8 : 3);
  actor.position.y = Math.abs(Math.sin(u.bob)) * (u.state === 'move' ? .1 : .045);
  if (u.parts?.body) u.parts.body.rotation.z = Math.sin(u.bob * .7) * .035;
  if (u.parts?.head) u.parts.head.rotation.y = Math.sin(u.bob * .6) * .08;
  if (u.ring) u.ring.material.opacity = .48 + Math.sin(u.bob) * .12;
  if (u.state === 'hit') { actor.rotation.z = Math.sin(u.bob * 2) * .18; setTimeout(() => { if (actor.userData) actor.userData.state = 'idle'; }, 180); }
  else actor.rotation.z *= .88;
}

export function updateFollowers(followers = [], player, dt = .016, options = {}) {
  if (!player) return;
  const spacing = options.spacing || 1.45;
  followers.forEach((actor, i) => {
    if (!actor?.userData?.isCreatureActor) return;
    const target = player.position.clone();
    const angle = player.rotation.y + Math.PI + (i - (followers.length - 1) / 2) * .7;
    target.x += Math.sin(angle) * spacing * (i + 1) * .7;
    target.z += Math.cos(angle) * spacing * (i + 1) * .7;
    target.y = 0;
    const delta = target.clone().sub(actor.position); delta.y = 0;
    const d = delta.length();
    if (d > .25) {
      const speed = Math.min(options.speed || 3.8, d * 5.2);
      actor.position.add(delta.normalize().multiplyScalar(speed * dt));
      actor.rotation.y = Math.atan2(delta.x, delta.z);
      actor.userData.state = 'move';
    } else actor.userData.state = 'idle';
  });
}

export function createWildlife(THREE, world, catalog = [], options = {}) {
  const rng = options.rng || Math.random;
  const list = options.species || catalog;
  const positions = options.positions || [[5, .2, 10], [3, .2, 14], [-12, .2, 4], [8, .2, -4]];
  const actors = [];
  list.slice(0, positions.length).forEach((creature, i) => {
    const p = positions[i];
    const actor = createCreatureAvatar(THREE, creature, { wild: true, scale: .78, position: new THREE.Vector3(p[0], p[1], p[2]) });
    actor.userData.home = actor.position.clone(); actor.userData.wander = { t: rng() * 10, radius: 2 + rng() * 2.5, speed: .35 + rng() * .35 };
    world.add(actor); actors.push(actor);
  });
  return actors;
}

export function updateWildlife(actors = [], elapsed, dt = .016, bounds = null) {
  actors.forEach(actor => {
    if (!actor?.userData?.wild || actor.userData.recruited) return;
    const w = actor.userData.wander; if (!w) return;
    w.t += dt * w.speed;
    const home = actor.userData.home;
    const tx = home.x + Math.sin(w.t * .8) * w.radius;
    const tz = home.z + Math.cos(w.t * .63) * w.radius;
    const dx = tx - actor.position.x, dz = tz - actor.position.z;
    actor.position.x += dx * Math.min(1, dt * 1.4); actor.position.z += dz * Math.min(1, dt * 1.4);
    if (Math.abs(dx) + Math.abs(dz) > .02) actor.rotation.y = Math.atan2(dx, dz);
    actor.userData.state = 'move';
    if (bounds) { actor.position.x = Math.max(bounds.minX, Math.min(bounds.maxX, actor.position.x)); actor.position.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, actor.position.z)); }
  });
}

export function markCreatureHit(actor) { if (actor?.userData) actor.userData.state = 'hit'; }
export function recruitWildCreature(actor, followers = [], world = null) {
  if (!actor?.userData?.wild) return { followers, recruited: false };
  actor.userData.wild = false; actor.userData.recruited = true; actor.userData.state = 'idle';
  if (world && actor.parent !== world) world.add(actor);
  followers.push(actor);
  return { followers, recruited: true };
}

