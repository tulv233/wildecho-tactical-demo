// World exploration data and helpers for the Forestbound tactical demo.
// Pure data/functions so the UI can use it with any framework.

export const MAP_NODES = [
  { id: 'camp', name: '苔光营地', kind: 'camp', x: 12, y: 70, desc: '安全的营火旁，可以整理队伍。', exits: ['grove', 'riverbank'] },
  { id: 'grove', name: '低语林地', kind: 'forest', x: 29, y: 49, desc: '藤蔓缠绕的林间空地，住着胆小的野生生物。', exits: ['camp', 'cliff', 'cave'], encounter: 'mossling' },
  { id: 'riverbank', name: '银脉河岸', kind: 'river', x: 35, y: 79, desc: '湍急的河流切断了南侧道路。', exits: ['camp', 'ruinsGate'], requires: 'water' },
  { id: 'cliff', name: '风切悬崖', kind: 'cliff', x: 57, y: 34, desc: '两块岩台之间有一道宽沟。', exits: ['grove', 'ruinsSide'], requires: 'wind' },
  { id: 'cave', name: '萤石洞穴', kind: 'cave', x: 52, y: 63, desc: '洞内有古老的机关和一条通往遗迹的暗道。', exits: ['grove', 'ruinsTunnel'], requires: 'rock' },
  { id: 'ruinsGate', name: '遗迹正门', kind: 'ruins', x: 73, y: 74, desc: '敌人驻守的石门，正面突破会触发战斗。', exits: ['riverbank'], route: 'force' },
  { id: 'ruinsSide', name: '遗迹侧墙', kind: 'ruins', x: 78, y: 28, desc: '高墙外的裂隙，风系伙伴可以送队伍翻越。', exits: ['cliff'], route: 'wind' },
  { id: 'ruinsTunnel', name: '遗迹暗道', kind: 'ruins', x: 74, y: 53, desc: '岩系伙伴移开碎石后发现的隐秘入口。', exits: ['cave'], route: 'rock' },
  { id: 'sanctum', name: '月井圣所', kind: 'sanctum', x: 87, y: 48, desc: '稀有生物被关押在这里，完成任务的终点。', exits: [] }
];

export const MAP_FEATURES = [
  { id: 'river', type: 'river', points: [[30, 82], [49, 70], [68, 78], [92, 62]] },
  { id: 'cliffA', type: 'cliff', x: 57, y: 30, w: 15, h: 12 },
  { id: 'cliffB', type: 'cliff', x: 65, y: 50, w: 10, h: 15 },
  { id: 'cave', type: 'cave', x: 44, y: 55, w: 16, h: 14 },
  { id: 'ruins', type: 'ruins', x: 70, y: 20, w: 22, h: 62 },
  { id: 'vine', type: 'vine', x: 22, y: 42, w: 10, h: 4 },
  { id: 'rockfall', type: 'rockfall', x: 43, y: 61, w: 8, h: 5 }
];

export const EXPLORATION_ACTIONS = {
  water: { label: '冻结/渡河', target: 'riverbank', message: '水灵制造了浅滩，河水暂时变得温顺。' },
  wind: { label: '跃过沟壑', target: 'cliff', message: '风羽掀起气流，队伍滑翔到了另一侧。' },
  rock: { label: '移开碎石', target: 'cave', message: '岩甲顶开碎石，露出萤石洞穴入口。' },
  fire: { label: '烧毁藤蔓', target: 'grove', message: '烬尾点燃挡路藤蔓，林地深处显露出来。' },
  lightning: { label: '激活机关', target: 'ruinsTunnel', message: '雷角给古代符文充能，暗道的石门缓缓打开。' },
  ice: { label: '凝结水面', target: 'riverbank', message: '霜鳞冻结了河面，可以从意外的角度接近遗迹。' }
};

export function getNode(id) { return MAP_NODES.find(n => n.id === id); }
export function getNeighbors(id, abilities = []) {
  const node = getNode(id);
  if (!node) return [];
  const set = new Set(abilities);
  return node.exits.map(nextId => {
    const next = getNode(nextId);
    const locked = !!next.requires && !set.has(next.requires);
    return { ...next, locked, lockReason: locked ? `需要${next.requires}系伙伴` : '' };
  });
}

export function canReach(nodeId, abilities = [], flags = {}) {
  const node = getNode(nodeId);
  if (!node) return false;
  if (node.requires && !abilities.includes(node.requires)) return false;
  if (node.route === 'force' && !flags.gateBattleWon) return false;
  return true;
}

// Returns available approaches to the occupied ruins based on discoveries and party abilities.
export function getRuinsRoutes({ abilities = [], flags = {}, level = 1 } = {}) {
  const has = a => abilities.includes(a);
  return [
    { id: 'force', title: '正面突破', detail: '击败遗迹守卫，夺取正门。', available: level >= 2 || flags.gateBattleWon, needs: '队伍等级 2 或击败门卫', node: 'ruinsGate' },
    { id: 'flood', title: '水雷奇袭', detail: '让水灵铺开积水，再以雷角引爆。', available: has('water') && has('lightning'), needs: '水系 + 雷系', node: 'ruinsGate' },
    { id: 'wind', title: '悬崖侧袭', detail: '借风越过外墙，从侧面进入。', available: has('wind'), needs: '风系伙伴', node: 'ruinsSide' },
    { id: 'tunnel', title: '暗道潜入', detail: '移开洞穴碎石，打开古老的地下通道。', available: has('rock') && (flags.caveDiscovered || flags.rockfallCleared), needs: '岩系 + 发现洞穴', node: 'ruinsTunnel' },
    { id: 'negotiate', title: '交涉放行', detail: '帮助一名迷路的守卫，换取通行信物。', available: !!flags.guardHelped, needs: '帮助迷路守卫', node: 'sanctum' }
  ];
}

export function completeRoute(routeId, state = {}) {
  const next = { ...state, routesUsed: [...(state.routesUsed || []), routeId] };
  if (routeId === 'force') next.gateBattleWon = true;
  if (routeId === 'tunnel') next.rockfallCleared = true;
  if (routeId === 'negotiate') next.guardHelped = true;
  if (['force', 'flood', 'wind', 'tunnel', 'negotiate'].includes(routeId)) next.ruinsAccess = true;
  return next;
}

export function describeNode(nodeId, flags = {}) {
  const n = getNode(nodeId);
  if (!n) return '';
  if (n.id === 'sanctum' && flags.rescued) return '月井圣所恢复了宁静，稀有伙伴已经加入队伍。';
  return n.desc;
}
