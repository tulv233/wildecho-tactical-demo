export const creatureCatalog = {
  emberling:{id:'emberling',name:'焰芽',type:'火',icon:'🔥',color:'#ff7b61',hp:100,atk:25,explore:'烧毁藤蔓',desc:'会把枯枝化成温暖的火星。',skills:[
    ['燎原火花','🔥',1,'远程火焰伤害，并点燃地面','cast'],
    ['余烬护身','🛡️',2,'为自己或队友提供护盾','shield','support','shield'],
    ['普攻','✧',1,'近距攻击，可重复使用','basic'],
    ['爆裂花火','🌋',2,'在目标位置扩大燃烧区域','emberburst'] ],
    skillPool:[{name:'焰流冲击',icon:'🔥',cost:2,desc:'沿弹道点燃地面，留下一道火线',id:'cast',key:'emberstream'}]},
  brookit:{id:'brookit',name:'溪角',type:'水',icon:'💧',color:'#63c9ff',hp:112,atk:21,explore:'渡过河流',desc:'角上的水晶会收集露水。',skills:[
    ['潮涌','💧',1,'远程水击，制造积水','cast'],
    ['涟漪疗愈','✦',2,'恢复队友生命','heal','support','heal'],
    ['普攻','✧',1,'近距攻击，可重复使用','basic'],
    ['潮汐屏障','🌊',2,'为队友提供水幕护盾','tideguard','support','shield'] ],
    skillPool:[{name:'清泉回响',icon:'💧',cost:1,range:5,desc:'短程水击，积水半径比潮涌多 1 格',id:'cast',key:'springecho'}]},
  voltkit:{id:'voltkit',name:'闪尾',type:'雷',icon:'⚡',color:'#ffe272',hp:90,atk:27,explore:'激活机关',desc:'尾巴像一枚小小的避雷针。',skills:[
    ['电弧','⚡',1,'湿地连锁麻痹','cast'],
    ['导电场','⌁',2,'引爆场上的积水','blast'],
    ['普攻','✧',1,'近距攻击，可重复使用','basic'],
    ['雷鸣标记','ϟ',2,'本回合暴露目标，下次直接攻击伤害提高 50%','voltmark'] ],
    skillPool:[{name:'雷网',icon:'⚡',cost:2,range:5,desc:'沿水面传导，连岸边相邻的敌人也会触电',id:'blast',key:'stormnet'}]},
  frosthorn:{id:'frosthorn',name:'霜角',type:'冰',icon:'❄️',color:'#9be7ff',hp:104,atk:22,explore:'冻结水面',desc:'它的呼吸能让湖面结霜。',skills:[
    ['霜咬','❄️',1,'冰冻目标一回合','cast'],
    ['冰桥','▱',1,'冻结水面开路','bridge'],
    ['普攻','✧',1,'近距攻击，可重复使用','basic'],
    ['寒霜领域','❄️',2,'在目标区域冻结敌人并封锁地面','frostfield'] ],
    skillPool:[{name:'冰棱散射',icon:'❄️',cost:2,range:5,desc:'大范围冻结，冰棱命中冰面上的敌人额外造成 18 点伤害',id:'cast',key:'iceburst'}]},
  mossback:{id:'mossback',name:'苔背',type:'岩',icon:'🪨',color:'#c5a477',hp:136,atk:18,explore:'移开岩石',desc:'背上的苔藓里藏着小花。',skills:[
    ['岩盾','⬟',1,'制造掩体，减少伤害','cast'],
    ['震地','◉',2,'半径 2 格群攻','quake'],
    ['普攻','✧',1,'近距攻击，可重复使用','basic'],
    ['石甲守护','🛡️',2,'为队友提供厚重护盾','stoneguard','support','shield'] ],
    skillPool:[{name:'裂地护环',icon:'⬟',cost:2,range:4,desc:'震开中心 2 格内的敌人，向外推 1 格，可推入火区',id:'quake',key:'faultring'}]},
  galeowl:{id:'galeowl',name:'风鸮',type:'风',icon:'🪽',color:'#b5f4df',hp:86,atk:24,explore:'跨越沟壑',desc:'羽翼间夹着永不停歇的风。',skills:[
    ['风刃','🪽',1,'远程攻击并击退','cast'],
    ['疾行','➤',1,'越过地面障碍并快速移动','dash'],
    ['普攻','✧',1,'近距攻击，可重复使用','basic'],
    ['旋风牵引','≋',2,'把敌人拉向自己，沿途可引燃火线','gustpull'] ],
    skillPool:[{name:'气流换位',icon:'➤',cost:1,desc:'飞越岩墙与深水，直接落在远处的空地',id:'dash',key:'updraft'}]},
  thunderhart:{id:'thunderhart',name:'霆枝鹿',type:'雷',icon:'⚡',color:'#ffd87b',hp:108,atk:24,explore:'激活机关',desc:'暴雨落在枝角间，汇作一串金色的铃。',skills:[
    ['惊蛰','ϟ',1,'电击目标，沿积水传导','cast'],
    ['逐电','➤',1,'跨越障碍，落在水面时护盾补至 20 点','dash'],
    ['普攻','✧',1,'近距攻击，可重复使用','basic'],
    ['天引','⚡',2,'锁定地面，回合末雷击十字与相连水域，敌我皆伤','skybolt',null,null,7]],
    skillPool:[{name:'鸣枝雷网',icon:'⚡',cost:2,range:5,desc:'电流沿水面跃上相邻河岸，麻痹敌人',id:'blast',key:'stormnet'}]},
  moonhare:{id:'moonhare',name:'月茸',type:'稀有',icon:'🌙',color:'#e7b8ff',hp:118,atk:30,explore:'感知隐藏通道',desc:'被遗迹囚禁的稀有生物。',skills:[
    ['月光脉冲','☾',1,'对敌人造成神秘伤害','cast'],
    ['星辉庇护','✧',2,'为全体存活伙伴补充护盾，不叠加','shield','support','shield'],
    ['普攻','✧',1,'近距攻击，可重复使用','basic'],
    ['月影疗愈','☽',2,'恢复生命、清除灼烧并扑灭脚下火焰','moonheal','support','heal'] ],
    skillPool:[{name:'星落',icon:'☾',cost:2,desc:'目标周围 2 格内没有同伴时，伤害提高 50%',id:'cast',key:'starfall'}]}
};
export const enemyCatalog=[{id:'mireling',name:'泥沼掠徒',icon:'👹',color:'#d67d6a',hp:82,atk:18},{id:'thornhound',name:'棘牙兽',icon:'🐺',color:'#a8d277',hp:92,atk:20},{id:'ruinwarden',name:'遗迹守卫',icon:'🗿',color:'#d6b56e',hp:125,atk:23},{id:'ironcolossus',name:'钢壳巨兽',icon:'🦏',color:'#b8a58c',hp:210,atk:17},{id:'steamcoil',name:'蒸汽线圈',icon:'🌀',color:'#d9e5b4',hp:95,atk:15},{id:'mirrorwarden',name:'镜面守卫',icon:'🔷',color:'#9fc6e8',hp:115,atk:19},{id:'vinebrute',name:'藤甲暴徒',icon:'🌿',color:'#80b870',hp:108,atk:18}];
