import { MAP_NODES, MAP_FEATURES } from './world.js';

export function worldToScene(x, y, width = 120, depth = 90) {
  return { x: (x / 100 - 0.5) * width, z: (0.5 - y / 100) * depth };
}

function mat(THREE, color, roughness = 0.9) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05 });
}

function addTree(THREE, group, x, z, scale = 1) {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.34 * scale, 2.2 * scale, 7), mat(THREE, 0x5a3b2a));
  trunk.position.set(x, 1.1 * scale, z);
  const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25 * scale, 0), mat(THREE, 0x315b45));
  crown.position.set(x, 2.55 * scale, z);
  crown.rotation.y = Math.random() * Math.PI;
  group.add(trunk, crown);
}

export function createWorld(THREE, scene, opts = {}) {
  const width = opts.width || 120;
  const depth = opts.depth || 90;
  const world = new THREE.Group();
  world.name = 'ForestWorld';
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(width, depth, 1, 1), mat(THREE, 0x182b2c));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);

  // Stylized river ribbon, intentionally low-poly and easy to read from an overhead camera.
  const riverShape = new THREE.Shape();
  riverShape.moveTo(-width * .2, -depth * .49);
  riverShape.bezierCurveTo(-width * .03, -depth * .2, width * .1, -depth * .22, width * .32, -depth * .02);
  riverShape.bezierCurveTo(width * .43, width * .08, width * .36, depth * .25, width * .5, depth * .45);
  riverShape.lineTo(width * .34, depth * .49);
  riverShape.bezierCurveTo(width * .23, depth * .24, width * .27, width * .03, width * .14, -depth * .04);
  riverShape.bezierCurveTo(-width * .02, -depth * .18, -width * .14, -depth * .14, -width * .32, -depth * .41);
  riverShape.closePath();
  const river = new THREE.Mesh(new THREE.ShapeGeometry(riverShape), new THREE.MeshStandardMaterial({ color: 0x246b78, roughness: .3, metalness: .15, transparent: true, opacity: .88 }));
  river.rotation.x = -Math.PI / 2;
  river.position.y = .03;
  river.name = 'River';
  world.add(river);

  // Tree clusters make the boundaries legible while leaving clear play space.
  const trees = [[-49,-34,1.2],[-43,-19,.9],[-51,3,1.15],[-38,34,1],[-23,38,.8],[3,36,1.1],[24,39,.8],[50,35,1.15],[53,10,.9],[50,-26,1.2],[31,-37,1],[3,-38,.9],[-27,-37,1.15]];
  trees.forEach(t => addTree(THREE, world, t[0], t[1], t[2]));

  // Ruin block at east side.
  const ruin = new THREE.Group();
  ruin.name = 'Ruins';
  const wallMat = mat(THREE, 0x6f6c64);
  [[0,1.4,0,12,2.8,1.2],[0,1.4,15,12,2.8,1.2],[-5.4,1.4,7.5,1.2,2.8,16],[5.4,1.4,7.5,1.2,2.8,16]].forEach(([x,y,z,sx,sy,sz]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz), wallMat); m.position.set(x,y,z); ruin.add(m);
  });
  ruin.position.set(39,0,4);
  world.add(ruin);

  // Cave mouth and cliff slabs.
  const cave = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 2.4, 12, 1, false, 0, Math.PI), mat(THREE, 0x3a3547));
  cave.rotation.x = Math.PI / 2; cave.position.set(2, 1.2, -4); cave.name = 'Cave'; world.add(cave);
  [-10, -3, 5].forEach((z, i) => { const c = new THREE.Mesh(new THREE.BoxGeometry(5, 2 + i * .7, 9), mat(THREE, 0x4a4c50)); c.position.set(18 + i * 5, 1 + i * .35, z); c.rotation.y = i * .15; world.add(c); });

  // Add interaction metadata at node positions. The game can raycast these groups.
  const nodes = new THREE.Group();
  nodes.name = 'WorldNodes';
  MAP_NODES.forEach(n => {
    const p = worldToScene(n.x, n.y, width, depth);
    const marker = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, .12, 16), new THREE.MeshBasicMaterial({ color: n.kind === 'ruins' ? 0xe0a755 : 0x63d2b0, transparent: true, opacity: .72 }));
    marker.position.set(p.x, .12, p.z); marker.userData = { nodeId: n.id, kind: n.kind }; nodes.add(marker);
  });
  world.add(nodes);
  scene.add(world);
  return { group: world, nodes, nodePositions: Object.fromEntries(MAP_NODES.map(n => [n.id, worldToScene(n.x, n.y, width, depth)])) };
}
