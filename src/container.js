// 第二幕：港口集装箱盲盒竞拍战 (Container Wars Bridge Engine)
// 丰富多国集装箱品类 + 门缝偷窥线索 + 实时多方竞价 + 神秘逐层开箱(含反转鉴定) + 开箱中途干扰询价！

import { createSeededRng } from './engine.js';
import {
  PORT_CONTAINER_MUTATORS,
  PORT_ROGUE_RELICS,
  rollPortRivalHeckle,
  pickDistinct,
} from './roguelike.js';

export const RIVAL_BIDDERS = [
  { id: 'matt', name: '暴躁老马', tag: '盲冲硬刚', style: 'aggressive' },
  { id: 'twins', name: '淘金双子', tag: '精明算盘', style: 'smart' },
  { id: 'yifei', name: '翡翠一菲', tag: '神秘大鳄', style: 'shark' },
];

export const CONTAINER_THEMES = [
  {
    id: 'lostfound',
    flag: 'LOST',
    name: '港口失物招领破铁箱',
    tierLabel: '底层捡漏箱',
    baseBid: 10,
    bidStep: 5,
    riskTag: '零钱翻身 · 遗失金戒 OR 破雨伞',
    accent: '#94a3b8',
    clues: [
      '生锈的小号港口失物箱，扣子都快松了',
      '里面晃起来有金属钥匙和硬盒撞击声',
      '管理员懒得清理，10 块钱起拍清库存',
    ],
    lootPool: [
      { wrap: '破塑料袋', name: '三把坏掉的折叠伞', value: 1, rarity: 'trash', image: './assets/items/item_01_broken_umbrellas.png', note: '骨架全歪了，海风一吹直接起飞' },
      { wrap: '磨旧皮夹', name: '游客遗失的旧硬币与车票', value: 28, rarity: 'mid', image: './assets/items/item_10_leather_wallet.png', note: '勉强够回个起拍本' },
      { wrap: '黑色绒布小袋', name: '无人认领的 18K 钻石男戒', value: 2400, rarity: 'epic', image: './assets/items/item_diamond_gem.png', twistFrom: { name: '发黑铁戒指', previewValue: 5 }, note: '擦亮内圈刻着顶级珠宝商编号！底层神级捡漏！！' },
      { wrap: '鼓囊帆布包', name: '成色不错的索尼降噪耳机', value: 260, rarity: 'good', image: './assets/items/item_11_studio_headphones.png', note: '充上电居然还能正常开机！' },
      { wrap: '发霉纸盒', name: '半包受潮饼干与破拖鞋', value: 0, rarity: 'trash', image: './assets/items/item_08_flipflops_crackers.png', note: '海鸥看了都摇头' },
      { wrap: '防水小铁盒', name: '古董纯银 Zippo 限量打火机', value: 950, rarity: 'rare', image: './assets/items/item_12_silver_zippo.png', note: '老藏家一眼相中直接收走！' },
      { wrap: '透明密封袋', name: '复古彩条拍立得老相机', value: 420, rarity: 'good', image: './assets/items/item_15_polaroid_camera.png', note: '里头居然还剩半盒未曝光相纸！' },
      { wrap: '贴满贴纸铁盒', name: '九块九包邮山寨蓝牙耳机盒', value: 6, rarity: 'trash', image: './assets/items/item_11_studio_headphones.png', note: '连上手机自动播报超大声英文提示音' },
      { wrap: '泡泡纸小包', name: '绝版初代未拆封金属机身 MP3', value: 680, rarity: 'good', image: './assets/items/item_retro_tech.png', note: '极客圈怀旧硬通货，挂闲鱼秒拍！' },
      { wrap: '旧牛皮纸袋', name: '十年前连号未流通纪念钞一沓', value: 1350, rarity: 'rare', image: './assets/items/item_06_fake_cash_lead.png', note: '居然是真钞连号！差点当假钞扔了！' },
      { wrap: '掉漆糖果罐', name: '生锈螺母与半截自行车链条', value: 3, rarity: 'trash', image: './assets/items/item_scrap_junk.png', note: '晃着挺重，打开全是废铁' },
    ],
  },
  {
    id: 'flea',
    flag: 'FLEA',
    name: '码头二手杂货尾货柜',
    tierLabel: '平民翻身柜',
    baseBid: 100,
    bidStep: 40,
    riskTag: '百元搏千元 · 绝版黑胶 OR 废电线',
    accent: '#38bdf8',
    clues: [
      '堆满纸箱的迷你转运柜，贴着“跳蚤市场退运”',
      '最里面露出一角复古木质唱机箱体',
      '夹缝里塞着几盒未拆封的老电影录像带',
    ],
    lootPool: [
      { wrap: '缠满胶带纸箱', name: '一团剪断的旧数据线与充电头', value: 12, rarity: 'trash', image: './assets/items/item_02_tangled_cables.png', note: '全是十年前的非主流接口' },
      { wrap: '木质旧唱机箱', name: '1970年代稀缺首版摇滚黑胶与掌机', value: 4800, rarity: 'epic', image: './assets/items/item_retro_tech.png', twistFrom: { name: '沾灰旧唱片', previewValue: 25 }, note: '居然是未播母带试压版！发烧友疯抢！！' },
      { wrap: '塑料收纳箱', name: '复古镀铬浓缩咖啡机与厨电组', value: 240, rarity: 'mid', image: './assets/items/item_13_kitchen_appliances.png', note: '挂二手平台勉强回点血' },
      { wrap: '红色铁皮箱', name: '全套重型铬钒钢汽修扳手工具箱', value: 850, rarity: 'good', image: './assets/items/item_14_mechanic_toolbox.png', note: '修车师傅看了一眼直接拿现金收走' },
      { wrap: '编织蛇皮袋', name: '受潮发黄旧杂志 30 公斤', value: 6, rarity: 'trash', image: './assets/items/item_03_moldy_magazines.png', note: '卖废纸还没搬运费贵' },
      { wrap: '泡沫保护盒', name: '蒂芙尼彩绘玻璃古董黄铜台灯', value: 3200, rarity: 'rare', image: './assets/items/item_16_tiffany_lamp.png', note: '通电亮起彩色琉璃光晕，文艺藏家高价收！' },
      { wrap: '破旧假人袋', name: '裂开塑料模特头与生锈铁管', value: 4, rarity: 'trash', image: './assets/items/item_09_mannequin_scrap.png', note: '晚上打开差点把玲奈吓一跳！' },
      { wrap: '防静电袋', name: '矿场退役满灰尘老显卡两张', value: 95, rarity: 'mid', image: './assets/items/item_retro_tech.png', note: '风扇一转像直升机起飞，勉强能点亮' },
      { wrap: '卡通盲盒箱', name: '整箱隐藏款联名潮玩未拆端盒', value: 5900, rarity: 'epic', image: './assets/items/item_25_gold_bearbrick.png', twistFrom: { name: '挤压变形盲盒纸箱', previewValue: 45 }, note: '全套带大隐藏！潮玩店老板当场加价收！' },
      { wrap: '受潮外卖箱', name: '临期发硬螺蛳粉与过期自热锅', value: 2, rarity: 'trash', image: './assets/items/item_08_flipflops_crackers.png', note: '开箱瞬间整个码头都弥漫着酸笋味' },
      { wrap: '透明卡册', name: '女团首场签售会绝版亲签拍立得', value: 1850, rarity: 'rare', image: './assets/items/item_19_holo_card_slab.png', note: '铁粉出高价连夜求购！' },
    ],
  },
  {
    id: 'garage',
    flag: 'GARAGE',
    name: '郊区断供车库小盲柜',
    tierLabel: '草根进阶柜',
    baseBid: 400,
    bidStep: 150,
    riskTag: '小博大 · 爷爷金币盒 OR 破烂杂物',
    accent: '#a78bfa',
    clues: [
      '车库主搬家遗弃的整批打包货，灰尘厚得吓人',
      '旧衣柜抽屉里好像卡着一只沉甸甸的铜锁木匣',
      '墙角靠着吉他硬盒和几叠评级漫画册',
    ],
    lootPool: [
      { wrap: '铜锁旧木匣', name: '古董西班牙双柱金币宝箱', value: 16500, rarity: 'epic', image: './assets/items/item_30_spanish_doubloons.png', twistFrom: { name: '生锈旧铁盒', previewValue: 30 }, note: '垫在旧报纸最底下的压箱底真金！！一把翻身！！' },
      { wrap: '黑色绒面琴盒', name: '1968 复古民谣实木原声吉他', value: 3800, rarity: 'rare', image: './assets/items/item_17_acoustic_guitar.png', note: '老云杉面板音色浑厚，乐手秒拍！' },
      { wrap: '破损废品箱', name: '一箱烂伞废管与受潮烂纸箱', value: 15, rarity: 'trash', image: './assets/items/item_scrap_junk.png', note: '打开瞬间扬起三米高灰尘' },
      { wrap: '防潮亚克力盒', name: '初版超英评级漫画典藏套组', value: 7400, rarity: 'rare', image: './assets/items/item_18_graded_comics.png', note: '9.8 高分封装，美漫藏家疯狂竞价！' },
      { wrap: '旧手套皮袋', name: '传奇球星亲笔金球签名棒球手套', value: 11200, rarity: 'epic', image: './assets/items/item_34_signed_baseball.png', note: '带早期冠军赛认证证书，暴击翻倍！' },
      { wrap: '红木航海盒', name: '19世纪黄铜航海六分仪与罗盘', value: 5600, rarity: 'rare', image: './assets/items/item_35_brass_sextant.png', note: '刻度清晰如新，古董店抢着收！' },
      { wrap: '受潮档案箱', name: '泡烂发霉的旧账本与废纸盒', value: 8, rarity: 'trash', image: './assets/items/item_07_soaked_files.png', note: '纯粹来帮你增加垃圾分类工作量' },
      { wrap: '防尘电脑箱', name: '未拆封旗舰款光追显卡礼盒', value: 4200, rarity: 'rare', image: './assets/items/item_retro_tech.png', note: '原封防伪贴完好，装机佬两眼放光！' },
      { wrap: '旧布包', name: '九成新复古胶片旁轴相机与镜头', value: 2150, rarity: 'good', image: './assets/items/item_48_leica_camera.png', note: '测光表居然还能正常工作！' },
      { wrap: '塑料编织袋', name: '一堆单只运动鞋与漏气篮球', value: 18, rarity: 'trash', image: './assets/items/item_33_collector_sneakers.png', note: '全是左脚！鞋贩子当场流泪' },
      { wrap: '红漆首饰盒', name: '外婆压箱底的足金龙凤手镯一对', value: 21800, rarity: 'epic', image: './assets/items/item_gold_bullion.png', twistFrom: { name: '发暗铜手镯', previewValue: 60 }, note: '剪开一验足足 999 纯金！！直接回血翻倍！！' },
    ],
  },
  {
    id: 'tokyo',
    flag: 'JP',
    name: '东京秋叶原退运柜',
    tierLabel: '入门盲盒柜',
    baseBid: 1200,
    bidStep: 400,
    riskTag: '神卡手办 · 绝版威士忌',
    accent: '#ff6b81',
    clues: [
      '门缝飘出淡淡旧纸箱与雪松木盒香气',
      '前排叠着几个印有日文贴标的黑色防潮箱',
      '角落隐约露出一角金色限定版防尘亚克力盒',
    ],
    lootPool: [
      { wrap: '绒布加密卡盒', name: '初版全息星龙 PSA10 评级神卡', value: 68000, rarity: 'epic', image: './assets/items/item_19_holo_card_slab.png', twistFrom: { name: '一叠旧卡通卡片', previewValue: 40 }, note: '玲奈翻到底部居然发现一张完美评级神卡！！' },
      { wrap: '金属防撞长盒', name: '电镀金限量版合金机甲手办', value: 18500, rarity: 'rare', image: './assets/items/item_20_gold_mecha.png', note: '全球限量 300 体，秋叶原溢价翻十倍！' },
      { wrap: '鎏金相框纸盒', name: '80年代殿堂级动画手绘原画赛璐珞', value: 24000, rarity: 'epic', image: './assets/items/item_21_anime_cel.png', note: '导演亲笔修正稿，二次元博物馆级别！' },
      { wrap: '樱花涂装硬盒', name: '富士樱花限量发光街机摇杆', value: 3600, rarity: 'good', image: './assets/items/item_22_arcade_stick.png', note: '格斗游戏大神一眼相中！' },
      { wrap: '桐木系绳长匣', name: '日本匠人手锻大马士革厨刀三件套', value: 9400, rarity: 'rare', image: './assets/items/item_23_damascus_knives.png', note: '刀身波浪锻纹绝美，米其林主厨秒收！' },
      { wrap: '红绒垫神秘盒', name: '冠军大赛纯金限定版复古游戏卡带', value: 42000, rarity: 'epic', image: './assets/items/item_24_gold_cartridge.png', note: '传世级神卡，电玩收藏圈炸锅了！' },
      { wrap: '黑色潮玩箱', name: '24K 镀金镜面积木熊潮玩雕塑', value: 12800, rarity: 'rare', image: './assets/items/item_25_gold_bearbrick.png', note: '潮人买手直接现场转账！' },
      { wrap: '原木高档酒匣', name: '50年单一麦芽绝版日威水晶瓶', value: 52000, rarity: 'epic', image: './assets/items/item_27_japanese_whisky.png', note: '酒标封口完美无漏，拍卖行常客！' },
    ],
  },
  {
    id: 'tijuana',
    flag: 'MX',
    name: '蒂华纳海关查扣柜',
    tierLabel: '反转刺激柜',
    baseBid: 3000,
    bidStep: 800,
    riskTag: '两吨砖头 OR 走私奇珍',
    accent: '#ff9f43',
    clues: [
      '集装箱底部明显沉重，吊机刚才都晃了一下',
      '红布盖着几个打满铁钉的粗木箱',
      '海关查扣单被撕掉了一半，只剩“贵重”二字',
    ],
    lootPool: [
      { wrap: '沉重红布木箱', name: '整整两吨普通红砖头与水泥袋', value: 4, rarity: 'trash', image: './assets/items/item_04_bricks_cement.png', note: '货主真拿砖头充重量骗运费！！全场笑翻！' },
      { wrap: '雕花旧皮箱', name: '1964 日落渐变复古电吉他', value: 28000, rarity: 'rare', image: './assets/items/item_31_electric_guitar.png', note: '老木材共鸣绝佳，摇滚乐手梦中情琴！' },
      { wrap: '银链锁死木匣', name: '绿松石镶嵌阿兹特克纯银骷髅雕', value: 86000, rarity: 'epic', image: './assets/items/item_28_aztec_skull.png', twistFrom: { name: '发黑旧铁雕像', previewValue: 45 }, note: '清理氧化层后满眼顶级绿松石镶嵌！！' },
      { wrap: '防尘皮衣袋', name: '手工重机红黑做旧赛车皮夹克', value: 5200, rarity: 'good', image: './assets/items/item_29_racing_jacket.png', note: '机车俱乐部大哥直接高价收走！' },
      { wrap: '西部雕花木盒', name: '纯银星徽西部手工雕花牛仔靴组', value: 4400, rarity: 'good', image: './assets/items/item_32_cowboy_boots.png', note: '手工压花皮质扎实，转手很快！' },
      { wrap: '透明亚克力箱', name: '元年红金限量绝版高帮球鞋', value: 39000, rarity: 'epic', image: './assets/items/item_33_collector_sneakers.png', note: '未穿原盒带防调包扣，鞋圈天价款！' },
      { wrap: '火山岩标本盒', name: '罕见墨西哥烈焰火欧泊原矿晶簇', value: 118000, rarity: 'legend', image: './assets/items/item_36_fire_opal.png', twistFrom: { name: '粗糙红褐色石块', previewValue: 90 }, note: '手电一照通体火红霓虹游彩！！宝石商尖叫！！' },
    ],
  },
  {
    id: 'milan',
    flag: 'IT',
    name: '米兰奢侈品清仓柜',
    tierLabel: '真假难辨柜',
    baseBid: 7500,
    bidStep: 1500,
    riskTag: '高定鳄鱼包 OR 空袋踩坑',
    accent: '#ee5253',
    clues: [
      '门缝里赫然露出三个经典橙色硬质礼盒',
      '挂衣架上盖着印有米兰时装周徽章的防尘罩',
      '最深处藏着一只带独立编码的翡翠绿鳄鱼皮手提箱',
    ],
    lootPool: [
      { wrap: '墨绿丝绒专柜盒', name: '米兰高定翡翠鳄鱼皮铂金手袋', value: 175000, rarity: 'legend', image: './assets/items/item_luxury_fashion.png', twistFrom: { name: '蒙尘绿色皮包', previewValue: 600 }, note: '鉴定码核验通过！专柜排队五年都买不到的顶配神包！！' },
      { wrap: '烫金黑色鞋盒', name: '水钻红底秀场限量高跟鞋', value: 24000, rarity: 'rare', image: './assets/items/item_37_redsole_heels.png', note: '红毯明星同款孤品，秒速变现！' },
      { wrap: '经典橙色礼盒', name: '巴洛克手绘真丝高定方巾礼盒', value: 8600, rarity: 'good', image: './assets/items/item_38_silk_scarf.png', note: '全新未拆封，贵妇抢着买！' },
      { wrap: '亚克力展示盒', name: '镶钻鎏金秀场高定太阳镜', value: 19500, rarity: 'rare', image: './assets/items/item_39_diamond_sunglasses.png', note: '镜腿居然是 18K 实金镶碎钻！' },
      { wrap: '黑色菱格防尘袋', name: '经典金链菱格小羊皮晚宴包', value: 46000, rarity: 'epic', image: './assets/items/item_40_quilted_clutch.png', note: '一菲一眼盯上：五金成色无敌！' },
      { wrap: '铜角复古大箱', name: '百年老花硬质古董蒸汽旅行箱', value: 88000, rarity: 'epic', image: './assets/items/item_41_steamer_trunk.png', note: '豪宅客厅镇宅级古董箱，藏家疯抢！' },
      { wrap: '防震木条箱', name: '威尼斯穆拉诺手工吹制琉璃花瓶', value: 31000, rarity: 'rare', image: './assets/items/item_42_murano_vase.png', note: '大师签名款，光影流转绝美！' },
      { wrap: '黑丝绒西装袋', name: '意大利手工丝绒燕尾礼服套装', value: 14500, rarity: 'good', image: './assets/items/item_43_velvet_tuxedo.png', note: '全新吊牌未剪，裁剪堪称艺术！' },
    ],
  },
  {
    id: 'california',
    flag: 'US',
    name: '加州富豪遗产仓储柜',
    tierLabel: '经典豪赌柜',
    baseBid: 15000,
    bidStep: 3000,
    riskTag: '大师油画 · 1945名庄酒',
    accent: '#feca57',
    clues: [
      '墙边立着两幅用木条严实封装的鎏金大画框',
      '恒温木酒箱散发淡淡橡木陈酿气息',
      '角落那只厚重钢制密码保险柜还没被撬开',
    ],
    lootPool: [
      { wrap: '木条封装大画框', name: '文艺复兴风格鎏金框真迹油画', value: 215000, rarity: 'legend', image: './assets/items/item_art_painting.png', twistFrom: { name: '掉漆发黄老画框', previewValue: 220 }, note: '背面有百年画廊火漆印！拍卖行估价 21.5 万！！' },
      { wrap: '恒温橡木酒箱', name: '1945 世纪年份波尔多名庄双支装', value: 142000, rarity: 'epic', image: './assets/items/item_50_vintage_wine.png', note: '液位完美、酒标完整！顶级酒庄直接回购！' },
      { wrap: '发烧友木箱', name: '殿堂级电子管甲类 Hi-Fi 胆机功放', value: 38000, rarity: 'rare', image: './assets/items/item_26_tube_amp.png', note: '点亮瞬间温暖琥珀光迷倒全场发烧友！' },
      { wrap: '雕花丝绒盒', name: '19世纪鎏金自动演奏钢琴音乐盒', value: 54000, rarity: 'epic', image: './assets/items/item_49_piano_musicbox.png', note: '上发条后清脆悦耳，古董钟表商抢购！' },
      { wrap: '黑金香水木匣', name: '皇室定制红宝石水晶典藏香水瓶', value: 29000, rarity: 'rare', image: './assets/items/item_44_perfume_flacon.png', note: '瓶身纯金雕花镶红宝，贵妇拍走！' },
      { wrap: '黑丝绒小方盒', name: '铂金密镶钻石男士袖扣领带夹组', value: 22000, rarity: 'rare', image: './assets/items/item_45_platinum_cufflinks.png', note: '富豪私定款，钻石火彩拉满！' },
      { wrap: '空纸盒废料', name: '一堆假钞剧组道具与配重铅块', value: 15, rarity: 'trash', image: './assets/items/item_06_fake_cash_lead.png', note: '费半天劲撬开，竟是好莱坞拍戏剩下的假钞！' },
    ],
  },
  {
    id: 'geneva',
    flag: 'CH',
    name: '日内瓦精密钟表柜',
    tierLabel: '高额精英柜',
    baseBid: 30000,
    bidStep: 6000,
    riskTag: '陀飞轮名表 · 铂金金砖',
    accent: '#48dbfb',
    clues: [
      '恒温防震铝箱整齐排列，上面贴着日内瓦空运标签',
      '一只胡桃木双层表盒露出一抹玫瑰金陀飞轮光泽',
      '精密仪器箱锁孔完好，像是银行抵押流拍物',
    ],
    lootPool: [
      { wrap: '胡桃木双层表盒', name: '瑞士玫瑰金镂空陀飞轮旗舰腕表', value: 285000, rarity: 'legend', image: './assets/items/item_luxury_watch.png', twistFrom: { name: '停摆老旧铜表', previewValue: 450 }, note: '上紧发条陀飞轮优雅旋转！顶级拍卖级孤品！！' },
      { wrap: '黑色钢琴漆盒', name: '古董 18K 金三问计时大复杂怀表', value: 188000, rarity: 'legend', image: './assets/items/item_52_pocket_watch.png', note: '报时音色如天籁，瑞士表厂高价回购！' },
      { wrap: '银色防震铝箱', name: '高纯度 999.5 瑞士铂金条堆叠组', value: 168000, rarity: 'epic', image: './assets/items/item_59_platinum_ingots.png', note: '沉甸甸的银行硬通货，稳赚不亏！' },
      { wrap: '钛金指纹保险箱', name: '翡翠生物识别保险匣与古金钥匙', value: 132000, rarity: 'epic', image: './assets/items/item_mystery_safe.png', note: '解锁后里面藏着古董羊皮地契与纯金秘钥！' },
      { wrap: '红色天鹅绒琴箱', name: '1720年代斯特拉迪瓦里古董小提琴', value: 310000, rarity: 'legend', image: './assets/items/item_62_stradivarius_violin.png', twistFrom: { name: '掉漆老旧木提琴', previewValue: 800 }, note: '琴腔内侧真品标签完好！交响乐团天价抢收！！' },
      { wrap: '防潮羊皮木箱', name: '中世纪宝石镶嵌金箔泥金手抄本', value: 155000, rarity: 'epic', image: './assets/items/item_60_illuminated_book.png', note: '欧洲图书馆馆长直接打飞的来收！' },
      { wrap: '泡水废旧档案箱', name: '进水发霉的过期抵押空文件盒', value: 120, rarity: 'trash', image: './assets/items/item_07_soaked_files.png', note: '表早被赎走了，只剩一堆泡烂单据！' },
    ],
  },
  {
    id: 'hamburg',
    flag: 'DE',
    name: '汉堡重工与超跑柜',
    tierLabel: '硬核暴击柜',
    baseBid: 48000,
    bidStep: 8000,
    riskTag: '超跑引擎 · 徕卡孤品',
    accent: '#5f27cd',
    clues: [
      '印着斯图加特徽标的木架里透出碳纤维与铬金属纹路',
      '两只军绿金属箱锁死，疑似德系顶级光学设备',
      '重型铝箱侧面贴着“稀有贵金属催化剂”警告',
    ],
    lootPool: [
      { wrap: '斯图加特原厂木架', name: '传奇超跑双涡轮铬金引擎与锻造轮', value: 245000, rarity: 'legend', image: './assets/items/item_auto_parts.png', note: '全球断货原厂动力总成，超跑藏家跪求！' },
      { wrap: '德军绿金属箱', name: '1954 徕卡 M3 典藏银黑旁轴相机', value: 195000, rarity: 'legend', image: './assets/items/item_48_leica_camera.png', twistFrom: { name: '黑漆斑驳老相机', previewValue: 800 }, note: '编号竟是传奇初代试产版！！' },
      { wrap: '防水碳纤硬壳箱', name: 'F1 传奇世界冠军碳纤维签名头盔', value: 126000, rarity: 'epic', image: './assets/items/item_47_f1_helmet.png', note: '附带赛事真品证书与护目镜！' },
      { wrap: '红马徽标木匣', name: '经典意大利超跑原厂金马方向盘', value: 68000, rarity: 'epic', image: './assets/items/item_46_ferrari_wheel.png', note: '复古真皮缝线完美，土豪秒收！' },
      { wrap: '防震卡钳木箱', name: '保时捷经典锻造合金轮毂与红卡钳', value: 52000, rarity: 'rare', image: './assets/items/item_53_porsche_rim.png', note: '全新库存件，改装圈疯狂加价！' },
      { wrap: '黑色航空密码管', name: '蔡司航天级长焦特种光学镜头', value: 94000, rarity: 'epic', image: './assets/items/item_51_zeiss_lens.png', note: '镜片无尘无霉，顶级摄影棚秒收！' },
      { wrap: '海绵缓冲金属箱', name: '高纯度工业铂金催化棒整盒', value: 148000, rarity: 'epic', image: './assets/items/item_54_platinum_rods.png', note: '实验室硬通货贵金属，一秒变现！' },
      { wrap: '锈蚀铁皮废料堆', name: '报废卡车断管与裂碎废铁', value: 160, rarity: 'trash', image: './assets/items/item_09_mannequin_scrap.png', note: '废品站按斤收都嫌占地方！' },
    ],
  },
  {
    id: 'antique',
    flag: 'CN',
    name: '海外回流古玩翡翠柜',
    tierLabel: '高危赌石柜',
    baseBid: 75000,
    bidStep: 12000,
    riskTag: '帝王绿/明青花 OR 碎陶渣',
    accent: '#10b981',
    clues: [
      '一股沉香与老红木箱的沧桑气味扑面而来',
      '锦缎包裹的瓷器木匣里透出苏麻离青釉色',
      '雕龙玉匣与沉重青铜大箱散发惊人古韵',
    ],
    lootPool: [
      { wrap: '老红木锦缎匣', name: '明永乐青花龙纹瓶与帝王绿玉镯', value: 380000, rarity: 'legend', image: './assets/items/item_jade_antique.png', twistFrom: { name: '沾满泥垢青花瓶', previewValue: 900 }, note: '苏釉发色惊艳绝伦！回流国宝级双绝珍品！！' },
      { wrap: '明黄锦盒玉匣', name: '清代御制满绿翡翠交龙玉玺', value: 340000, rarity: 'legend', image: './assets/items/item_56_jade_dragon_seal.png', twistFrom: { name: '灰扑扑旧石章', previewValue: 180 }, note: '强光一打帝王绿透底！一菲倒吸一口凉气！！' },
      { wrap: '防震丝绸大木箱', name: '盛唐极品三彩釉骏马陶俑', value: 225000, rarity: 'legend', image: './assets/items/item_57_tang_horse.png', note: '釉面开片自然，博物馆级回流重器！' },
      { wrap: '厚重楠木铁角箱', name: '商周古铜饕餮纹三足礼器铜鼎', value: 268000, rarity: 'legend', image: './assets/items/item_58_bronze_ding.png', note: '绿锈包浆入骨，铭文清晰可辨！' },
      { wrap: '紫檀长形剑匣', name: '清宫金丝错嵌玉柄御赐龙泉剑', value: 192000, rarity: 'epic', image: './assets/items/item_63_jade_dragon_sword.png', note: '鞘身金龙栩栩如生，冷兵器藏家疯抢！' },
      { wrap: '皇室天鹅绒圆盒', name: '沙皇时期红宝石黄金法贝热彩蛋', value: 295000, rarity: 'legend', image: './assets/items/item_55_faberge_egg.png', note: '内藏微型金马车机关，稀世珍宝！！' },
      { wrap: '红丝绒皇冠盒', name: '欧洲王室红蓝宝祖母绿钻石王冠', value: 315000, rarity: 'legend', image: './assets/items/item_61_royal_tiara.png', note: '鸽血红宝石璀璨夺目，天价拍出！' },
      { wrap: '稻草填充大缸', name: '颠得稀碎的青花普通陶片渣', value: 10, rarity: 'trash', image: './assets/items/item_05_broken_pottery.png', note: '海运剧烈颠簸，彻底拼不回去了……血亏！' },
    ],
  },
  {
    id: 'blackvault',
    flag: 'VIP',
    name: '暗网无主沉船金库柜',
    tierLabel: '百万终极豪赌柜',
    baseBid: 130000,
    bidStep: 25000,
    riskTag: '一步登天 $50万+ OR 瞬间破产',
    accent: '#ffd369',
    clues: [
      '整柜加装了钛合金防爆门栓，来历高度机密',
      '红外扫描显示内部有极高密度的黄金与陨石阴影',
      '一菲警告：“这柜子要么让你百万撤离，要么让你直接归零。”',
    ],
    lootPool: [
      { wrap: '钛合金铅封金库箱', name: '瑞士银行无主 999.9 投资金条与金币', value: 540000, rarity: 'legend', image: './assets/items/item_gold_bullion.png', note: '耀眼夺目的黄金砖！！直接迈向百万撤离！！' },
      { wrap: '恒温黑曜石礼盒', name: '20克拉绝世金丝雀黄钻项链', value: 495000, rarity: 'legend', image: './assets/items/item_67_canary_diamond.png', twistFrom: { name: '沾灰黄玻璃坠子', previewValue: 300 }, note: 'GIA 顶级浓彩黄钻认证！震撼全码头！！' },
      { wrap: '铅制防辐射盒', name: '稀世橄榄陨铁天外晶石切片标本', value: 235000, rarity: 'epic', image: './assets/items/item_64_mars_meteorite.png', note: '透光宛如宇宙星河，顶级私人博物馆秒收！' },
      { wrap: '钛金密码冷匣', name: '早期钛合金加密冷钱包与助记钢板', value: 360000, rarity: 'legend', image: './assets/items/item_65_crypto_coldwallet.png', note: '破解出尘封多年的巨额链上资产！！' },
      { wrap: '大理石展台木箱', name: '完整白垩纪霸王龙化石头骨标本', value: 420000, rarity: 'legend', image: './assets/items/item_66_trex_fossil.png', note: '自然历史博物馆直接开出天价收购支票！' },
      { wrap: '沉船海盐铅盒', name: '西班牙大帆船纯金祖母绿圣杯', value: 310000, rarity: 'legend', image: './assets/items/item_68_gold_chalice.png', note: '深海打捞孤品，杯身镶满哥伦比亚祖母绿！' },
      { wrap: '日内瓦金库表箱', name: '铂金星空月相万年历超复杂腕表', value: 445000, rarity: 'legend', image: './assets/items/item_69_patek_moonphase.png', note: '全球仅存 3 枚的终极表王！！' },
      { wrap: '真空玻璃画匣', name: '文艺复兴大师手稿解剖笔记真迹', value: 390000, rarity: 'legend', image: './assets/items/item_70_renaissance_folio.png', note: '跨世纪艺术瑰宝，全球藏家抢破头！' },
      { wrap: '黑曜石祭祀匣', name: '玛雅古文明纯金太阳神面具', value: 465000, rarity: 'legend', image: './assets/items/item_71_mayan_gold_mask.png', note: '重达数公斤的古纯金圣物！！' },
      { wrap: '天鹅绒珠宝展台', name: '巨型南洋深海极品金珠项链', value: 265000, rarity: 'epic', image: './assets/items/item_72_golden_pearls.png', note: '颗颗正圆无瑕浓金光，拍卖会压轴之作！' },
      { wrap: '军用防爆黑箱', name: '装满假钞道具与配重铅块', value: 5, rarity: 'trash', image: './assets/items/item_06_fake_cash_lead.png', note: '致命深坑！！电影剧组丢弃的假钞箱！！' },
    ],
  },
];

export const ITEM_ARTWORK_RULES = [
  { re: /金条|金币|黄金|纯金|银元|金雕|彩蛋|皇冠|金砖/i, img: './assets/items/item_gold_bullion.png' },
  { re: /钻|戒|宝石|项链|珠宝/i, img: './assets/items/item_diamond_gem.png' },
  { re: /表|百达翡丽|劳力士|陀飞轮|江诗丹顿|怀表|机芯/i, img: './assets/items/item_luxury_watch.png' },
  { re: /翡翠|青花瓷|古董|官窑|朝珠|扳指|景德镇|紫砂|青铜|瓷|玉/i, img: './assets/items/item_jade_antique.png' },
  { re: /油画|画框|雕塑|名画|艺术|版画|手绘/i, img: './assets/items/item_art_painting.png' },
  { re: /包|皮具|鳄鱼皮|高定|礼服|鞋|米兰|墨镜|丝巾|时装|手袋/i, img: './assets/items/item_luxury_fashion.png' },
  { re: /掌机|黑胶|唱片|手办|任天堂|耳机|相机|显卡|街机|唱机|卡带|游戏|模型|高达/i, img: './assets/items/item_retro_tech.png' },
  { re: /摩托|机车|超跑|轮毂|引擎|跑车|法拉利|保时捷|头盔|改装|汽车|发动机/i, img: './assets/items/item_auto_parts.png' },
  { re: /冷钱包|手稿|陨石|保险|Zippo|打火机|密码|加密|秘匣|古籍|乐谱|文件|金库/i, img: './assets/items/item_mystery_safe.png' },
];

export function getItemArtwork(item) {
  if (!item) return './assets/items/item_scrap_junk.png';
  if (item.image) return item.image;
  if (item.rarity === 'trash') return './assets/items/item_scrap_junk.png';
  const text = `${item.name || ''} ${item.wrap || ''}`;
  for (const rule of ITEM_ARTWORK_RULES) {
    if (rule.re.test(text)) return rule.img;
  }
  return item.value >= 10000 ? './assets/items/item_mystery_safe.png' : './assets/items/item_retro_tech.png';
}

function roundAppraisalVal(val) {
  if (val <= 10) return Math.max(1, Math.round(val));
  if (val < 100) return Math.round(val / 5) * 5;
  if (val < 1000) return Math.round(val / 10) * 10;
  if (val < 10000) return Math.round(val / 50) * 50;
  if (val < 100000) return Math.round(val / 250) * 250;
  return Math.round(val / 1000) * 1000;
}

export function buildProgressiveAppraisalSteps(item, rng) {
  const isProgressive =
    item.value >= 500 &&
    (item.rarity === 'rare' || item.rarity === 'epic' || item.rarity === 'legend' || Boolean(item.twistFrom));
  if (!isProgressive) return null;

  const trueVal = item.value;
  const roll = rng();

  // Pattern A: Sleeper Twist Explosion (if twistFrom or ~34% roll)
  if (item.twistFrom || roll < 0.34) {
    const s1 = item.twistFrom ? Math.max(5, item.twistFrom.previewValue) : roundAppraisalVal(trueVal * (0.16 + rng() * 0.12));
    const s2 = roundAppraisalVal(trueVal * (0.42 + rng() * 0.16));
    const s3 = roundAppraisalVal(trueVal * (0.76 + rng() * 0.18));
    return [
      { pieceLabel: '① 掀开外层', value: s1, mood: 'cold', comment: `玲奈：“初看像普通「${item.twistFrom ? item.twistFrom.name : '旧货'}」…等等，手感不太对！”` },
      { pieceLabel: '② 擦拭核心', value: s2, mood: 'up', comment: '剥开表层灰垢，底下居然透出贵重材质与防伪暗纹！估值起飞！' },
      { pieceLabel: '③ 查验暗标', value: s3, mood: 'hot', comment: '发现隐蔽限量编号！场边买手已经开始躁动加价，要不要继续赌终检？' },
      { pieceLabel: '④ 权威终检', value: trueVal, mood: 'jackpot', comment: `终极真相：${item.name}！${item.note}` },
    ];
  }

  // Pattern B: Rollercoaster Scare Dip -> Big Comeback (~33% roll)
  if (roll < 0.67) {
    const s1 = roundAppraisalVal(trueVal * (0.34 + rng() * 0.12));
    const s2 = roundAppraisalVal(trueVal * (0.78 + rng() * 0.14));
    const s3 = roundAppraisalVal(trueVal * (0.42 + rng() * 0.14)); // Dramatic scare dip!
    return [
      { pieceLabel: '① 外观品相', value: s1, mood: 'up', comment: '刚掀开一角就流光溢彩，绝非寻常杂货！' },
      { pieceLabel: '② 工艺细节', value: s2, mood: 'hot', comment: '工艺细节惊艳全场！估值直线飙升，场边有人立刻报价！' },
      { pieceLabel: '③ 瑕疵排查', value: s3, mood: 'drop', comment: '嘶——侧面惊现疑似修补痕迹，买手集体压价！止损抛掉还是硬刚最后一块？' },
      { pieceLabel: '④ 权威终检', value: trueVal, mood: 'jackpot', comment: `惊天大逆转！那是大师年代原装包浆！真品「${item.name}」全额爆表！！` },
    ];
  }

  // Pattern C: Hype Bubble Spike -> Real Value Correction (~33% roll — rewards 见高就抛!)
  const s1 = roundAppraisalVal(trueVal * (0.52 + rng() * 0.14));
  const s2 = roundAppraisalVal(trueVal * (1.28 + rng() * 0.18)); // Overshoots true value!
  const s3 = roundAppraisalVal(trueVal * (1.14 + rng() * 0.14)); // Still above true value!
  return [
    { pieceLabel: '① 外观品相', value: s1, mood: 'up', comment: '轮廓霸气十足，场边土豪瞬间凑过来围观！' },
    { pieceLabel: '② 工艺细节', value: s2, mood: 'hot', comment: '疯了！品相酷似拍卖行孤品，场边买手直接哄抬出超高溢价！！' },
    { pieceLabel: '③ 暗标复核', value: s3, mood: 'warn', comment: '鉴定师眉头微皱，觉得印记太新……趁现在高溢价「见高就抛」还是继续赌？' },
    { pieceLabel: '④ 权威终检', value: trueVal, mood: 'settle', comment: `终检落定：「${item.name}」虽为真品但属常规版，狂热溢价回落至真实市值。` },
  ];
}

export const INTERRUPTERS = [
  {
    id: 'yifei',
    name: '翡翠买家 · 一菲',
    avatar: './assets/yifei_banker.png',
    role: '神秘大鳄',
    targetType: 'single_top', // Bids to buy out the most mysterious unopened item!
  },
  {
    id: 'matt',
    name: '港口收货王 · 老马',
    avatar: './assets/yuanying_host.png',
    role: '同行截胡',
    targetType: 'rest_bundle', // Bids to buy ALL remaining unopened items at once!
  },
  {
    id: 'collector',
    name: '神秘古玩贩子',
    avatar: './assets/yifei_banker.png',
    role: '场外土豪',
    targetType: 'rest_bundle',
  },
];

export class ContainerWarsEngine {
  constructor({ startingCash = 10000, seed = null, perks = null } = {}) {
    this.seed = seed !== null && seed !== undefined ? Number(seed) : Math.floor(Math.random() * 900000000) + 100000;
    this.rng = createSeededRng(this.seed);
    this.reset({ startingCash, seed: this.seed, perks });
  }

  reset({ startingCash = 10000, seed = null, perks = null } = {}) {
    this.seed = seed !== null && seed !== undefined ? Number(seed) : Math.floor(Math.random() * 900000000) + 100000;
    this.rng = createSeededRng(this.seed);

    this.perks = {
      portDiscountPct: Math.min(0.4, Math.max(0, Number(perks?.portDiscountPct || 0))),
      earlyCashoutBonusPct: Math.max(0, Number(perks?.earlyCashoutBonusPct || 0)),
      portCapitalBonusPct: Math.max(0, Number(perks?.portCapitalBonusPct || 0)),
    };

    const rawCash = Math.max(0, Number(startingCash) || 0);
    this.startingCash =
      this.perks.portCapitalBonusPct > 0 && rawCash >= 10
        ? Math.round(rawCash * (1 + this.perks.portCapitalBonusPct))
        : rawCash;
    this.bailoutGranted = false;
    // Strictly carry over exact Act 1 winnings (+ any earned roguelike partner bonus) — zero free bailout money!
    this.cash = this.startingCash;

    this.containersCleared = 0;
    this.maxContainers = 5;
    this.phase = 'SELECT_CONTAINER'; // SELECT_CONTAINER | BIDDING | UNBOXING | INTERRUPT_OFFER | CONTAINER_SUMMARY
    this.offerLineup = [];
    this.activeContainer = null;

    // Bidding state
    this.currentBid = 0;
    this.highestBidder = null; // 'player' | rivalId
    this.biddingLog = [];
    this.rivalCeilings = {};
    this.bidRoundCount = 0;

    // Unboxing state
    this.items = [];
    this.openedCount = 0;
    this.earnedInContainer = 0;
    this.interruptTriggered = false;
    this.activeInterrupt = null;
    this.history = [];

    // Act 2 Port Roguelike State (100% dedicated to Container Wars!)
    this.tools = {
      shake: 2,  // 摇箱听声：探测木箱轻重(高货 vs 杂物)
      polish: 1, // 黑市翻新：未开木箱变现 +35%（神油后 +55%）
      insure: 1, // 假货调包险：开出垃圾理赔成交价 30%
    };
    this.portRelics = [];
    this.pendingPortRelicChoices = null;
    this.finaleDoubleBetArmed = false;
    this.finaleDoubleBetStake = 0;
    this.profitStreak = 0;
    this.lineupRefreshesLeft = 3;
    this.lastSoldReveal = null;
    this.rivalHeckle = null;
    this.lastPortRogueEvent = null;

    this._generateLineup();
    // Act 2 starts immediately with a 3-choose-1 Port Roguelike opening draft!
    this.pendingPortRelicChoices = pickDistinct(PORT_ROGUE_RELICS, 3, this.rng);
    return this.getSnapshot();
  }

  _hasPortRelic(id) {
    return this.portRelics.some((r) => r.id === id);
  }

  _pickRandom(arr) {
    return arr[Math.floor(this.rng() * arr.length)];
  }

  _effectiveStartBid(theme, mutator = null) {
    let mult = 1 - (this.perks?.portDiscountPct || 0);
    if (this._hasPortRelic('port_vip_card')) mult *= 0.88;
    if (mutator && mutator.id === 'sea_damp') mult *= 0.75;
    const raw = theme.baseBid * Math.max(0.45, mult);
    if (theme.baseBid < 100) return Math.max(5, Math.round(raw / 5) * 5);
    if (theme.baseBid < 1000) return Math.max(50, Math.round(raw / 20) * 20);
    if (theme.baseBid < 10000) return Math.max(200, Math.round(raw / 100) * 100);
    return Math.max(1000, Math.round(raw / 500) * 500);
  }

  _generateLineup() {
    // Always pick 3 distinct themes scaled around the player's EXACT cash balance!
    const affordable = CONTAINER_THEMES.filter((t) => this._effectiveStartBid(t) <= this.cash);
    const midStretch = CONTAINER_THEMES.filter(
      (t) =>
        this._effectiveStartBid(t) <= Math.max(this.cash * 1.15, 400) &&
        this._effectiveStartBid(t) >= Math.min(this.cash * 0.12, 100)
    );
    const highDream = CONTAINER_THEMES.filter((t) => this._effectiveStartBid(t) >= Math.max(this.cash * 0.35, 1200));

    const chosen = [];
    const pickUnique = (pool) => {
      const candidates = pool.filter((t) => !chosen.some((c) => c.id === t.id));
      const src = candidates.length > 0 ? candidates : CONTAINER_THEMES.filter((t) => !chosen.some((c) => c.id === t.id));
      const picked = this._pickRandom(src);
      if (picked) chosen.push(picked);
    };

    if (affordable.length > 0) {
      // Pick one of the top-2 most fitting affordable containers so progression feels punchy!
      const sortedAff = [...affordable].sort((a, b) => b.baseBid - a.baseBid);
      pickUnique(sortedAff.slice(0, Math.min(3, sortedAff.length)));
    } else {
      pickUnique([CONTAINER_THEMES[0]]);
    }
    pickUnique(midStretch.length > 0 ? midStretch : CONTAINER_THEMES.slice(1, 6));
    pickUnique(highDream.length > 0 ? highDream : CONTAINER_THEMES.slice(3));

    chosen.sort((a, b) => a.baseBid - b.baseBid);

    // Assign 3 distinct Roguelike Container Mutators so every container choice has genuine strategy!
    const mutators = pickDistinct(PORT_CONTAINER_MUTATORS, chosen.length, this.rng);

    const fmtRangeNum = (v) => {
      if (v >= 10000) return `$${(v / 10000).toFixed(v >= 100000 ? 0 : 1).replace(/\.0$/, '')}万`;
      return `$${Math.round(v).toLocaleString()}`;
    };

    const getTierMeta = (baseBid) => {
      if (baseBid < 500) return { grade: 'bronze', gradeLabel: '青铜清仓柜' };
      if (baseBid < 8000) return { grade: 'silver', gradeLabel: '白银走私柜' };
      if (baseBid < 60000) return { grade: 'gold', gradeLabel: '黄金豪门柜' };
      return { grade: 'diamond', gradeLabel: '黑钻帝王柜' };
    };

    this.offerLineup = chosen.map((theme, idx) => {
      const serial = `${theme.id.slice(0, 2).toUpperCase()}-${Math.floor(100 + this.rng() * 899)}`;
      const mutator = mutators[idx] || PORT_CONTAINER_MUTATORS[0];
      const startBid = this._effectiveStartBid(theme, mutator);
      const tierMeta = getTierMeta(theme.baseBid);
      const estMin = Math.max(5, roundAppraisalVal(startBid * 0.22));
      const estMax = Math.max(startBid * 4, roundAppraisalVal(startBid * (mutator?.id === 'whale_frenzy' ? 6.5 : 4.8)));
      return {
        slotIndex: idx,
        serial,
        theme,
        mutator,
        startBid,
        bidStep: theme.bidStep,
        grade: tierMeta.grade,
        gradeLabel: tierMeta.gradeLabel,
        estMin,
        estMax,
        priceRangeLabel: `${fmtRangeNum(estMin)} ~ ${fmtRangeNum(estMax)}`,
        canAfford: this.cash >= startBid,
      };
    });
  }

  refreshLineup() {
    if (this.phase !== 'SELECT_CONTAINER') {
      return { ok: false, reason: '只能在选货柜阶段换一批！', snapshot: this.getSnapshot() };
    }
    if (this.lineupRefreshesLeft <= 0) {
      return { ok: false, reason: '本局 3 次换柜机会已全部用完！', snapshot: this.getSnapshot() };
    }
    this.lineupRefreshesLeft--;
    this._generateLineup();
    return {
      ok: true,
      remaining: this.lineupRefreshesLeft,
      message: `吊机已切换全新一批神秘集装箱！（剩余 ${this.lineupRefreshesLeft} 次换柜机会）`,
      snapshot: this.getSnapshot(),
    };
  }

  startBiddingForSlot(slotIndex) {
    if (this.phase !== 'SELECT_CONTAINER') {
      throw new Error(`Cannot start bidding in phase ${this.phase}`);
    }
    const entry = this.offerLineup[slotIndex];
    if (!entry) throw new Error('Invalid container slot');
    if (this.cash < entry.startBid) {
      throw new Error('Not enough cash for starting bid');
    }

    // Generate the hidden 5-6 items inside this container calibrated strictly to:
    // Base 30% LOSS | 60% SMALL WIN | 10% BIG WIN (modifiable by mutators / port relics!)
    const expectedPaidBid = entry.startBid + entry.bidStep * 1.4;
    let extraBigWinProb = 0;
    if (entry.mutator?.id === 'whale_frenzy') extraBigWinProb += 0.10;
    if (this._hasPortRelic('smuggler_tip')) extraBigWinProb += 0.10;

    const { items, outcomeTier } = this._generateContainerItems(entry.theme, expectedPaidBid, {
      extraBigWinProb,
      mutatorId: entry.mutator?.id || null,
    });
    const trueTotal = items.reduce((s, it) => s + it.value, 0);

    // Apply X-Ray Glow mutator onto the single highest-value crate!
    if (entry.mutator?.id === 'xray_glow' && items.length > 0) {
      const topItem = [...items].sort((a, b) => b.value - a.value)[0];
      if (topItem) topItem.xrayGlow = true;
    }

    this.activeContainer = {
      ...entry,
      outcomeTier,
      expectedPaidBid,
      trueTotal,
      paidBid: 0,
    };
    this.items = items;
    this.openedCount = 0;
    this.earnedInContainer = 0;
    this.interruptTriggered = false;
    this.activeInterrupt = null;
    this.finaleDoubleBetArmed = false;
    this.finaleDoubleBetStake = 0;
    this.lastPortRogueEvent = null;

    // Set rival ceilings (respecting 'matt_counter' -15% relic & 'whale_frenzy' aggression!)
    const rivalCapMult =
      (this._hasPortRelic('matt_counter') ? 0.85 : 1.0) *
      (entry.mutator?.id === 'whale_frenzy' ? 1.15 : 1.0);
    this.rivalCeilings = {};
    for (const r of RIVAL_BIDDERS) {
      const baseAnchor = entry.startBid + entry.bidStep * (1 + Math.floor(this.rng() * 3));
      const hintFactor = outcomeTier === 'BIG_WIN' ? 1.18 : outcomeTier === 'LOSS' ? 0.94 : 1.04;
      const noise = r.style === 'aggressive' ? 0.95 + this.rng() * 0.45 : r.style === 'shark' ? 0.9 + this.rng() * 0.3 : 0.85 + this.rng() * 0.28;
      const estimated = Math.max(entry.startBid + entry.bidStep, baseAnchor * hintFactor * noise * rivalCapMult);
      const capped = Math.min(
        Math.round(estimated / entry.bidStep) * entry.bidStep,
        Math.max(entry.startBid + entry.bidStep * 3, Math.floor((this.cash * 0.9) / entry.bidStep) * entry.bidStep)
      );
      this.rivalCeilings[r.id] = Math.max(entry.startBid, capped);
    }

    this.currentBid = entry.startBid;
    const starterRival = this._pickRandom(RIVAL_BIDDERS);
    this.highestBidder = starterRival.id;
    this.bidRoundCount = 0;
    this.biddingLog = [
      {
        speaker: '拍卖师 · 元莹',
        text: `[${entry.theme.flag}] ${entry.theme.name}（${entry.mutator.badge}）开拍！起拍价 $${entry.startBid.toLocaleString()}，${starterRival.name} 率先举牌！`,
      },
    ];
    this.rivalHeckle = rollPortRivalHeckle(
      'BIDDING',
      { currentBid: this.currentBid, isPlayerLeading: false },
      this.rng
    );
    this.phase = 'BIDDING';

    return this.getSnapshot();
  }

  _generateContainerItems(theme, expectedPaidBid = theme.baseBid * 1.25, opts = {}) {
    const pool = [...theme.lootPool];
    const count = 5 + (this.rng() < 0.45 ? 1 : 0); // 5 or 6 mystery crates per container
    const selected = [];

    // Disciplined Base Economy Distribution:
    // - 30% LOSS (亏钱): total ~ 0.34x .. 0.78x of expectedPaidBid
    // - 60% SMALL_WIN (小赚): total ~ 1.06x .. 1.38x of expectedPaidBid
    // - 10% BIG_WIN (大赚): total ~ 1.75x .. 2.75x of expectedPaidBid
    const extraBig = Math.min(0.20, Math.max(0, Number(opts.extraBigWinProb || 0)));
    const bigCut = 1.0 - (0.10 + extraBig);
    const lossCut = Math.max(0.20, 0.30 - extraBig * 0.4);
    const rollLuck = this.rng();
    const outcomeTier = rollLuck < lossCut ? 'LOSS' : rollLuck < bigCut ? 'SMALL_WIN' : 'BIG_WIN';
    const targetMult =
      outcomeTier === 'LOSS'
        ? 0.34 + this.rng() * 0.44
        : outcomeTier === 'SMALL_WIN'
        ? 1.06 + this.rng() * 0.32
        : 1.75 + this.rng() * 1.00;
    const targetTotal = Math.max(12, expectedPaidBid * targetMult);

    const trashPool = pool.filter((i) => i.rarity === 'trash');
    const midPool = pool.filter((i) => i.rarity === 'mid' || i.rarity === 'good' || i.rarity === 'rare');
    const bigPool = pool.filter((i) => i.rarity === 'epic' || i.rarity === 'legend');

    const pickFrom = (list) => {
      const unused = list.filter((x) => !selected.some((s) => s.name === x.name));
      const src = unused.length > 0 ? unused : list;
      return src.length > 0 ? this._pickRandom(src) : this._pickRandom(pool);
    };

    if (outcomeTier === 'LOSS') {
      const trashCount = Math.min(count - 2, opts.mutatorId === 'sea_damp' ? 4 : 3);
      for (let i = 0; i < trashCount; i++) selected.push(pickFrom(trashPool.length ? trashPool : midPool));
      while (selected.length < count) selected.push(pickFrom(midPool.length ? midPool : pool));
    } else if (outcomeTier === 'SMALL_WIN') {
      selected.push(pickFrom(trashPool.length ? trashPool : midPool));
      selected.push(pickFrom(trashPool.length ? trashPool : midPool));
      selected.push(pickFrom(midPool.length ? midPool : pool));
      selected.push(pickFrom(midPool.length ? midPool : pool));
      if (this.rng() < 0.35 && bigPool.length > 0) {
        selected.push(pickFrom(bigPool));
      } else {
        selected.push(pickFrom(midPool.length ? midPool : pool));
      }
      while (selected.length < count) selected.push(pickFrom(trashPool.length ? trashPool : midPool));
    } else {
      selected.push(pickFrom(trashPool.length ? trashPool : midPool));
      selected.push(pickFrom(trashPool.length ? trashPool : midPool));
      selected.push(pickFrom(midPool.length ? midPool : pool));
      selected.push(pickFrom(bigPool.length ? bigPool : midPool));
      if (this.rng() < 0.3 && bigPool.length > 1) selected.push(pickFrom(bigPool));
      while (selected.length < count) selected.push(pickFrom(midPool.length ? midPool : pool));
    }

    // Calibrate non-trash item appraisals so the container total lands cleanly inside the rolled ROI band!
    const trashSum = selected
      .filter((x) => x.rarity === 'trash')
      .reduce((s, x) => s + Math.min(x.value, Math.max(5, Math.round(expectedPaidBid * 0.02))), 0);
    const nonTrash = selected.filter((x) => x.rarity !== 'trash');
    const rawNonTrashSum = nonTrash.reduce((s, x) => s + Math.max(10, x.value), 0);
    const desiredNonTrashSum = Math.max(10, targetTotal - trashSum);
    const scaleFactor = rawNonTrashSum > 0 ? desiredNonTrashSum / rawNonTrashSum : 1;

    // Shuffle positions so treasures & twists hide unpredictably
    for (let i = selected.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [selected[i], selected[j]] = [selected[j], selected[i]];
    }

    const items = selected.map((item, idx) => {
      const calibratedVal =
        item.rarity === 'trash'
          ? Math.min(item.value, Math.max(1, Math.round(expectedPaidBid * 0.015)))
          : roundAppraisalVal(Math.max(5, item.value * scaleFactor));
      const enriched = {
        id: idx + 1,
        wrap: item.wrap,
        name: item.name,
        value: calibratedVal,
        payout: calibratedVal,
        rarity: item.rarity,
        note: item.note,
        twistFrom: item.twistFrom
          ? {
              ...item.twistFrom,
              previewValue: Math.max(5, Math.min(item.twistFrom.previewValue, Math.round(calibratedVal * 0.2))),
            }
          : null,
        image: getItemArtwork(item),
        opened: false,
        appraising: false,
        cashedOutEarly: false,
        soldToInterrupter: false,
        shakenTag: null, // null | 'heavy' | 'light'
        polished: false,
        insured: false,
        xrayGlow: false,
      };
      enriched.appraisalSteps = buildProgressiveAppraisalSteps(enriched, this.rng);
      return enriched;
    });

    return { items, outcomeTier };
  }

  playerBid(multiplier = 1) {
    if (this.phase !== 'BIDDING' || !this.activeContainer) {
      throw new Error('Not in BIDDING phase');
    }
    const step = this.activeContainer.bidStep * Math.max(1, multiplier);
    const nextBid = this.highestBidder === 'player' ? this.currentBid + step : this.currentBid + step;
    if (nextBid > this.cash) {
      return { ok: false, reason: '现金不足以加价！', snapshot: this.getSnapshot() };
    }

    this.currentBid = nextBid;
    this.highestBidder = 'player';
    this.bidRoundCount++;
    this.biddingLog.push({
      speaker: '你',
      text: `举牌加价至 $${nextBid.toLocaleString()}！`,
      isPlayer: true,
    });

    // Check if any rival wants to counter-bid immediately
    const willingRivals = RIVAL_BIDDERS.filter((r) => this.rivalCeilings[r.id] >= this.currentBid + this.activeContainer.bidStep);
    let rivalCountered = false;
    let rivalObj = null;

    if (willingRivals.length > 0 && this.bidRoundCount < 6 && this.rng() < 0.72) {
      rivalObj = this._pickRandom(willingRivals);
      const jump = this.rng() < 0.25 ? 2 : 1;
      const rivalNext = Math.min(
        this.rivalCeilings[rivalObj.id],
        this.currentBid + this.activeContainer.bidStep * jump
      );
      if (rivalNext > this.currentBid) {
        this.currentBid = rivalNext;
        this.highestBidder = rivalObj.id;
        rivalCountered = true;
        const trashTalk = {
          matt: `“别跟我抢！这柜我看上了，$${rivalNext.toLocaleString()}！”`,
          twins: `“这批货有门道，我们跟到 $${rivalNext.toLocaleString()}！”`,
          yifei: `“封条不一般。我出 $${rivalNext.toLocaleString()}，你还要顶吗？”`,
        };
        this.biddingLog.push({
          speaker: rivalObj.name,
          text: trashTalk[rivalObj.id],
          rivalId: rivalObj.id,
        });
      }
    }

    this.rivalHeckle = rollPortRivalHeckle(
      'BIDDING',
      { currentBid: this.currentBid, isPlayerLeading: this.highestBidder === 'player' },
      this.rng
    );

    return {
      ok: true,
      rivalCountered,
      rival: rivalObj,
      snapshot: this.getSnapshot(),
    };
  }

  // ==================== ACT 2 ROGUELIKE TOOLS, FINALE BET & RELICS ====================
  useToolShake(itemId) {
    if (this.phase !== 'UNBOXING') return { ok: false, reason: '只能在拆箱阶段使用 X光透视！' };
    if (this.tools.shake <= 0) return { ok: false, reason: 'X光透视次数已用完！清柜抽遗物可补给' };
    const item = this.items.find((x) => x.id === itemId);
    if (!item || item.opened || item.appraising) return { ok: false, reason: '只能透视未拆封的货箱！' };
    if (item.shakenTag) return { ok: false, reason: '这个货箱已经透视出价格区间啦！' };

    this.tools.shake--;
    const heavyThreshold = Math.max(50, (this.activeContainer?.paidBid || 100) * 0.25);
    const isHeavy = item.value >= heavyThreshold && item.rarity !== 'trash';
    item.shakenTag = isHeavy ? 'heavy' : 'light';

    // Compute a real suspenseful X-Ray valuation range around true item.value!
    const v = Math.max(0, Number(item.value || 0));
    let scanMin;
    let scanMax;
    if (v <= 30) {
      scanMin = 0;
      scanMax = Math.max(80, roundAppraisalVal(40 + this.rng() * 180));
    } else {
      const lowFactor = 0.48 + this.rng() * 0.22;  // 0.48x .. 0.70x
      const highFactor = 1.35 + this.rng() * 0.55; // 1.35x .. 1.90x
      scanMin = Math.max(5, roundAppraisalVal(v * lowFactor));
      scanMax = Math.max(scanMin + 20, roundAppraisalVal(v * highFactor));
    }
    const fmtShort = (n) => {
      if (n >= 10000) return `$${(n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '')}万`;
      return `$${Math.round(n).toLocaleString()}`;
    };
    const rangeLabel = `${fmtShort(scanMin)}~${fmtShort(scanMax)}`;
    item.scanRange = { min: scanMin, max: scanMax, label: rangeLabel };

    let msg = isHeavy
      ? `【X光透视】「${item.wrap}」热成像爆发！估价区间 ${rangeLabel}（高货预警，建议配合精修/翻倍！）`
      : `【X光透视】「${item.wrap}」扫描估价区间 ${rangeLabel}——信号偏弱，谨慎投入道具！`;
    if (isHeavy && this._hasPortRelic('shake_master')) {
      item.value = roundAppraisalVal(item.value * 1.20);
      item.payout = item.value;
      if (item.appraisalSteps) {
        item.appraisalSteps = buildProgressiveAppraisalSteps(item, this.rng);
      }
      msg += '（X光透视仪 Pro 触发：该品估值 +20%！）';
    }
    this.lastPortRogueEvent = msg;
    return { ok: true, tag: item.shakenTag, scanRange: item.scanRange, message: msg, snapshot: this.getSnapshot() };
  }

  useToolPolish(itemId) {
    if (this.phase !== 'UNBOXING') return { ok: false, reason: '只能在拆箱阶段使用黑市精修！' };
    if (this.tools.polish <= 0) return { ok: false, reason: '黑市精修次数已用完！' };
    const item = this.items.find((x) => x.id === itemId);
    if (!item || item.opened || item.appraising) return { ok: false, reason: '只能精修未拆封的货箱！' };
    if (item.polished) return { ok: false, reason: '这个货箱已经精修过了！' };

    this.tools.polish--;
    item.polished = true;
    const boostPct = this._hasPortRelic('polish_oil') ? 0.65 : 0.45;
    if (item.rarity !== 'trash') {
      item.value = roundAppraisalVal(item.value * (1 + boostPct));
      item.payout = item.value;
      if (item.appraisalSteps) {
        item.appraisalSteps = buildProgressiveAppraisalSteps(item, this.rng);
      }
    }
    const msg = `【黑市精修】已为「${item.wrap}」打蜡翻新！拆出非废品变现直接 +${Math.round(boostPct * 100)}%！`;
    this.lastPortRogueEvent = msg;
    return { ok: true, message: msg, snapshot: this.getSnapshot() };
  }

  useToolInsure(itemId) {
    if (this.phase !== 'UNBOXING') return { ok: false, reason: '只能在拆箱阶段购买假货调包险！' };
    if (this.tools.insure <= 0) return { ok: false, reason: '假货调包险次数已用完！' };
    const item = this.items.find((x) => x.id === itemId);
    if (!item || item.opened || item.appraising) return { ok: false, reason: '只能给未拆封的木箱买保险！' };
    if (item.insured) return { ok: false, reason: '这个木箱已经投保过了！' };

    this.tools.insure--;
    item.insured = true;
    const msg = `【假货调包险】已为「${item.wrap}」投保！若开出垃圾废品，按成交价 30% 理赔止损！`;
    this.lastPortRogueEvent = msg;
    return { ok: true, message: msg, snapshot: this.getSnapshot() };
  }

  armFinaleDoubleBet() {
    if (this.phase !== 'UNBOXING') return { ok: false, reason: '只能在拆箱阶段押注！' };
    const unopened = this.items.filter((x) => !x.opened && !x.appraising);
    if (unopened.length !== 1) return { ok: false, reason: '仅剩最后 1 件密封箱时才能发动压轴翻倍赌注！' };
    if (this.finaleDoubleBetArmed) return { ok: false, reason: '本柜压轴翻倍赌注已经锁定！' };

    const stake = Math.max(10, roundAppraisalVal((this.activeContainer?.paidBid || 100) * 0.10));
    if (this.cash < stake) return { ok: false, reason: `现金不足压轴赌金（需 $${stake.toLocaleString()}）！` };

    this.cash -= stake;
    this.earnedInContainer -= stake;
    this.finaleDoubleBetArmed = true;
    this.finaleDoubleBetStake = stake;
    const msg = `【赌狗压轴翻倍】已押注 $${stake.toLocaleString()}！最后 1 件包裹最终变现将强行 ×2！！`;
    this.lastPortRogueEvent = msg;
    return { ok: true, stake, message: msg, snapshot: this.getSnapshot() };
  }

  selectPortRelic(relicId) {
    if (!this.pendingPortRelicChoices) throw new Error('No pending port relic draft');
    const relic = this.pendingPortRelicChoices.find((r) => r.id === relicId);
    if (!relic) throw new Error(`Port relic ${relicId} not in current choices`);

    this.portRelics.push(relic);
    this.pendingPortRelicChoices = null;

    if (relic.id === 'shake_master') this.tools.shake += 2;
    else if (relic.id === 'polish_oil') this.tools.polish += 2;
    else if (relic.id === 'insure_tycoon') this.tools.insure += 2;

    const msg = `已装配码头肉鸽遗物【${relic.name}】：${relic.desc}`;
    this.lastPortRogueEvent = msg;
    return { relic, message: msg, snapshot: this.getSnapshot() };
  }

  /**
   * Hammer drops! If player is highest bidder, player wins container and moves to UNBOXING.
   * Otherwise a rival takes it and a fresh lineup appears.
   */
  resolveHammer() {
    if (this.phase !== 'BIDDING' || !this.activeContainer) {
      throw new Error('Not in BIDDING phase');
    }

    if (this.highestBidder === 'player') {
      this.cash -= this.currentBid;
      this.activeContainer.paidBid = this.currentBid;
      this.phase = 'UNBOXING';
      this.rivalHeckle = rollPortRivalHeckle('UNBOXING', { itemName: '', itemVal: 0, rarity: 'mid' }, this.rng);
      return { won: true, snapshot: this.getSnapshot() };
    }

    const winner = RIVAL_BIDDERS.find((r) => r.id === this.highestBidder);
    this.biddingLog.push({
      speaker: '拍卖师 · 元莹',
      text: `落锤！${winner ? winner.name : '对手'} 以 $${this.currentBid.toLocaleString()} 拍走了这只柜子，来看看下一批集装箱！`,
    });
    this.activeContainer = null;
    this.phase = 'SELECT_CONTAINER';
    this._generateLineup();
    return { won: false, snapshot: this.getSnapshot() };
  }

  passContainer() {
    if (this.phase !== 'BIDDING') {
      throw new Error('Cannot pass outside BIDDING');
    }
    this.activeContainer = null;
    this.phase = 'SELECT_CONTAINER';
    this._generateLineup();
    return this.getSnapshot();
  }

  openMysteryItem(itemId, { autoSettle = true } = {}) {
    if (this.phase !== 'UNBOXING') {
      throw new Error(`Cannot open item in phase ${this.phase}`);
    }
    const item = this.items.find((x) => x.id === itemId);
    if (!item || item.opened || item.appraising) {
      throw new Error('Invalid or already opened item');
    }

    // Gentle pre-buyout high-value moderation in Act 2 (NEVER swaps player-inspected/glowing crates!)
    const itemIntelLocked = Boolean(item.shakenTag || item.polished || item.insured || item.xrayGlow);
    if (!this.interruptTriggered && this.openedCount < 2 && !itemIntelLocked) {
      const unopenedOthers = this.items.filter(
        (x) => !x.opened && !x.appraising && x.id !== item.id && !x.shakenTag && !x.polished && !x.insured && !x.xrayGlow
      );
      const totalRemVal = unopenedOthers.reduce((s, x) => s + x.value, item.value);
      const isTopWhale = totalRemVal > 0 && item.value >= totalRemVal * 0.45 && item.value >= 1000;
      const softerOthers = unopenedOthers.filter((x) => x.value < item.value * 0.55);
      if (isTopWhale && softerOthers.length >= 1 && this.rng() < 0.46) {
        const swapWith = this._pickRandom(softerOthers);
        const fields = ['name', 'value', 'payout', 'rarity', 'note', 'twistFrom', 'image', 'appraisalSteps'];
        for (const f of fields) {
          [item[f], swapWith[f]] = [swapWith[f], item[f]];
        }
      }
    }

    // If item has 4-tile progressive appraisal and UI requested interactive mode, pause before settling cash!
    if (!autoSettle && item.appraisalSteps) {
      item.appraising = true;
      this.rivalHeckle = rollPortRivalHeckle('APPRAISAL', { isAppraising: true }, this.rng);
      return {
        openedItem: { ...item },
        requiresAppraisal: true,
        triggeredInterrupt: false,
        snapshot: this.getSnapshot(),
      };
    }

    return this._finalizeOpenedItem(item, item.value, false);
  }

  /**
   * Complete a 4-tile progressive item appraisal — either cashed out early ("见高就抛") or revealed to tile 4!
   */
  settleProgressiveAppraisal(itemId, { cashedOutAtStep = null } = {}) {
    const item = this.items.find((x) => x.id === itemId);
    if (!item || !item.appraising) {
      throw new Error('Item is not currently appraising');
    }

    let finalPayout = item.value;
    let cashedOutEarly = false;
    if (
      cashedOutAtStep !== null &&
      item.appraisalSteps &&
      cashedOutAtStep >= 0 &&
      cashedOutAtStep < item.appraisalSteps.length - 1
    ) {
      let bonusMult = 1 + (this.perks?.earlyCashoutBonusPct || 0);
      if (this.activeContainer?.mutator?.id === 'blackmarket_hype') bonusMult += 0.25;
      if (this._hasPortRelic('cashout_king')) bonusMult += 0.25;
      finalPayout = Math.round(item.appraisalSteps[cashedOutAtStep].value * bonusMult);
      cashedOutEarly = true;
    }

    item.appraising = false;
    return this._finalizeOpenedItem(item, finalPayout, cashedOutEarly);
  }

  _finalizeOpenedItem(item, basePayout, cashedOutEarly) {
    const remainingBefore = this.items.filter((x) => !x.opened).length;
    const isLastCrate = remainingBefore === 1;
    let finalPayout = basePayout;
    const rogueNotes = [];

    // 1. Insurance payout if trash
    if (item.insured && item.rarity === 'trash') {
      const claim = Math.max(10, roundAppraisalVal((this.activeContainer?.paidBid || 100) * 0.30));
      finalPayout += claim;
      rogueNotes.push(`【假货险理赔】止损 +$${claim.toLocaleString()}！`);
    }

    // 2. Scrap rebate mutator / recycler relic
    if (item.rarity === 'trash') {
      if (this.activeContainer?.mutator?.id === 'scrap_rebate') {
        const reb = Math.max(5, roundAppraisalVal((this.activeContainer?.paidBid || 100) * 0.10));
        finalPayout += reb;
        rogueNotes.push(`【废品高价收】返现 +$${reb.toLocaleString()}！`);
      }
      if (this._hasPortRelic('scrap_recycler')) {
        const reb = Math.max(5, roundAppraisalVal((this.activeContainer?.paidBid || 100) * 0.10));
        finalPayout += reb;
        rogueNotes.push(`【码头废品站】补贴 +$${reb.toLocaleString()}！`);
      }
    }

    // 3. Insure Tycoon bonus on rare/epic/legend
    if (
      this._hasPortRelic('insure_tycoon') &&
      (item.rarity === 'rare' || item.rarity === 'epic' || item.rarity === 'legend')
    ) {
      finalPayout += 2500;
      rogueNotes.push('【理赔精算师】珍品红利 +$2,500！');
    }

    // 4. Last-crate finale multipliers (Mutator ×2 / Relic +35% / Gambler Double-Down ×2!)
    if (isLastCrate && finalPayout > 0) {
      if (this.activeContainer?.mutator?.id === 'finale_double') {
        finalPayout = Math.round(finalPayout * 2);
        rogueNotes.push('【赌神压轴×2】末件价值直接翻倍！！');
      }
      if (this._hasPortRelic('finale_crit')) {
        finalPayout = Math.round(finalPayout * 1.35);
        rogueNotes.push('【压轴暴击手】末件变现 +35%！');
      }
      if (this.finaleDoubleBetArmed) {
        finalPayout = Math.round(finalPayout * 2);
        rogueNotes.push('【赌狗压轴翻倍生效！】末件奖金再次 ×2！！');
      }
    }

    item.opened = true;
    item.payout = finalPayout;
    item.cashedOutEarly = cashedOutEarly;
    this.openedCount++;
    this.earnedInContainer += finalPayout;
    this.cash += finalPayout;
    this.lastPortRogueEvent = rogueNotes.length > 0 ? rogueNotes.join(' ') : null;

    // Rival heckle reaction to what you just opened!
    this.rivalHeckle = rollPortRivalHeckle(
      'UNBOXING',
      { itemName: item.name, itemVal: finalPayout, rarity: item.rarity },
      this.rng
    );

    const unopened = this.items.filter((x) => !x.opened);

    // Trigger Mid-Unboxing Interrupter Offer ("开到一半有人干扰的询价") when 2-3 opened and >=2 remain!
    let triggeredInterrupt = false;
    if (!this.interruptTriggered && this.openedCount >= 2 && unopened.length >= 2) {
      const shouldFire = this.openedCount >= 3 || this.rng() < 0.65;
      if (shouldFire) {
        this._spawnMidUnboxingInterrupt(unopened);
        triggeredInterrupt = true;
      }
    }

    if (unopened.length === 0) {
      this._finishCurrentContainer();
    }

    return {
      openedItem: { ...item },
      requiresAppraisal: false,
      cashedOutEarly,
      appraisalDelta: finalPayout - item.value,
      portRogueEvent: this.lastPortRogueEvent,
      triggeredInterrupt,
      snapshot: this.getSnapshot(),
    };
  }

  _spawnMidUnboxingInterrupt(unopenedItems) {
    this.interruptTriggered = true;
    this.phase = 'INTERRUPT_OFFER';

    const interrupter = this._pickRandom(INTERRUPTERS);
    const remainingTrueSum = unopenedItems.reduce((s, x) => s + x.value, 0);
    const squeezeMult = this._hasPortRelic('intruder_squeeze') ? 1.20 : 1.0;

    if (interrupter.targetType === 'single_top' && unopenedItems.length >= 2) {
      const sorted = [...unopenedItems].sort((a, b) => b.value - a.value);
      const target = this.rng() < 0.72 ? sorted[0] : this._pickRandom(unopenedItems);
      const baseRef = Math.max(target.value, this.activeContainer.paidBid * 0.22);
      const factor = target.value >= 20000 ? 0.66 + this.rng() * 0.24 : 0.74 + this.rng() * 0.30;
      const offer = Math.max(10, roundAppraisalVal(baseRef * factor * squeezeMult));

      this.activeInterrupt = {
        interrupter,
        mode: 'single',
        targetItemId: target.id,
        targetWrap: target.wrap,
        offer,
        quote: `“慢着。那个「${target.wrap}」别拆了——我直接给你 $${offer.toLocaleString()} 现金买走它。里面也许值几倍，也许是堆破烂，卖不卖？”`,
      };
    } else {
      const baseRef = Math.max(remainingTrueSum, this.activeContainer.paidBid * 0.28);
      const factor = remainingTrueSum >= 40000 ? 0.68 + this.rng() * 0.24 : 0.76 + this.rng() * 0.28;
      const offer = Math.max(20, roundAppraisalVal(baseRef * factor * squeezeMult));

      this.activeInterrupt = {
        interrupter,
        mode: 'bundle',
        targetCount: unopenedItems.length,
        offer,
        quote: `“哥们别撬了！剩下这 ${unopenedItems.length} 件大概率全是砖头和旧衣——我出 $${offer.toLocaleString()} 打包全收，你立刻落袋回血，敢不敢卖？”`,
      };
    }
  }

  resolveInterrupt(acceptOffer) {
    if (this.phase !== 'INTERRUPT_OFFER' || !this.activeInterrupt) {
      throw new Error('No active interrupt offer');
    }

    const intr = this.activeInterrupt;
    let soldOutcome = null;

    if (acceptOffer) {
      this.cash += intr.offer;
      this.earnedInContainer += intr.offer;

      if (intr.mode === 'single') {
        const target = this.items.find((x) => x.id === intr.targetItemId);
        if (target) {
          target.opened = true;
          target.soldToInterrupter = true;
          target.payout = intr.offer;
          this.openedCount++;
          soldOutcome = {
            accepted: true,
            mode: 'single',
            buyerName: intr.interrupter?.name || '询价者',
            offer: intr.offer,
            actualValue: target.value,
            itemName: target.name,
            delta: intr.offer - target.value,
            revealedItems: [{ name: target.name, image: target.image, value: target.value, rarity: target.rarity }],
          };
          this.lastSoldReveal = soldOutcome;
        }
        const left = this.items.filter((x) => !x.opened);
        this.activeInterrupt = null;
        if (left.length === 0) {
          this._finishCurrentContainer();
        } else {
          this.phase = 'UNBOXING';
        }
      } else {
        const left = this.items.filter((x) => !x.opened);
        const actualSum = left.reduce((s, x) => s + x.value, 0);
        const revealedItems = left.map((it) => ({
          name: it.name,
          image: it.image,
          value: it.value,
          rarity: it.rarity,
        }));
        for (const it of left) {
          it.opened = true;
          it.soldToInterrupter = true;
          this.openedCount++;
        }
        soldOutcome = {
          accepted: true,
          mode: 'bundle',
          buyerName: intr.interrupter?.name || '询价者',
          offer: intr.offer,
          actualValue: actualSum,
          itemName: `剩余 ${left.length} 件盲盒打包`,
          delta: intr.offer - actualSum,
          revealedItems,
        };
        this.lastSoldReveal = soldOutcome;
        this.activeInterrupt = null;
        this._finishCurrentContainer();
      }
    } else {
      soldOutcome = { accepted: false, offer: intr.offer };
      this.activeInterrupt = null;
      this.phase = 'UNBOXING';
    }

    return { soldOutcome, snapshot: this.getSnapshot() };
  }

  _finishCurrentContainer() {
    this.containersCleared++;
    const profit = this.earnedInContainer - this.activeContainer.paidBid;
    if (profit > 0) this.profitStreak++;
    else this.profitStreak = 0;

    this.history.push({
      serial: this.activeContainer.serial,
      themeName: this.activeContainer.theme.name,
      flag: this.activeContainer.theme.flag,
      paidBid: this.activeContainer.paidBid,
      earned: this.earnedInContainer,
      profit,
    });

    // Spawn 3-Choose-1 Port Roguelike Relic Draft if more containers remain!
    if (this.containersCleared < this.maxContainers) {
      const ownedIds = new Set(this.portRelics.map((r) => r.id));
      const choices = pickDistinct(PORT_ROGUE_RELICS, 3, this.rng, ownedIds);
      this.pendingPortRelicChoices = choices.length > 0 ? choices : null;
    } else {
      this.pendingPortRelicChoices = null;
    }

    this.phase = 'CONTAINER_SUMMARY';
  }

  nextContainerRound() {
    if (this.phase !== 'CONTAINER_SUMMARY') {
      throw new Error('Can only advance from CONTAINER_SUMMARY');
    }
    this.activeContainer = null;
    this.items = [];
    this.finaleDoubleBetArmed = false;
    this.finaleDoubleBetStake = 0;
    this.phase = 'SELECT_CONTAINER';
    this._generateLineup();
    return this.getSnapshot();
  }

  getSnapshot() {
    return {
      seed: this.seed,
      startingCash: this.startingCash,
      bailoutGranted: this.bailoutGranted,
      cash: this.cash,
      containersCleared: this.containersCleared,
      maxContainers: this.maxContainers,
      phase: this.phase,
      offerLineup: this.offerLineup.map((o) => ({
        slotIndex: o.slotIndex,
        serial: o.serial,
        startBid: o.startBid,
        bidStep: o.bidStep,
        grade: o.grade,
        gradeLabel: o.gradeLabel,
        estMin: o.estMin,
        estMax: o.estMax,
        priceRangeLabel: o.priceRangeLabel,
        mutator: o.mutator ? { ...o.mutator } : null,
        canAfford: this.cash >= o.startBid,
        theme: {
          id: o.theme.id,
          flag: o.theme.flag,
          name: o.theme.name,
          tierLabel: o.theme.tierLabel,
          riskTag: o.theme.riskTag,
          accent: o.theme.accent,
          clues: o.theme.clues,
        },
      })),
      activeContainer: this.activeContainer
        ? {
            serial: this.activeContainer.serial,
            startBid: this.activeContainer.startBid,
            bidStep: this.activeContainer.bidStep,
            paidBid: this.activeContainer.paidBid,
            mutator: this.activeContainer.mutator ? { ...this.activeContainer.mutator } : null,
            theme: this.activeContainer.theme,
          }
        : null,
      currentBid: this.currentBid,
      highestBidder: this.highestBidder,
      biddingLog: [...this.biddingLog],
      items: this.items.map((it) => ({
        id: it.id,
        wrap: it.wrap,
        opened: it.opened,
        soldToInterrupter: it.soldToInterrupter,
        cashedOutEarly: Boolean(it.cashedOutEarly),
        shakenTag: it.shakenTag,
        scanRange: it.scanRange ? { ...it.scanRange } : null,
        polished: Boolean(it.polished),
        insured: Boolean(it.insured),
        xrayGlow: Boolean(it.xrayGlow),
        image: it.opened ? it.image : null,
        name: it.opened ? it.name : null,
        value: it.opened ? it.value : null,
        payout: it.opened ? (it.payout ?? it.value) : null,
        rarity: it.opened ? it.rarity : null,
        note: it.opened ? it.note : null,
        twistFrom: it.opened ? it.twistFrom : null,
      })),
      openedCount: this.openedCount,
      earnedInContainer: this.earnedInContainer,
      tools: { ...this.tools },
      portRelics: [...this.portRelics],
      pendingPortRelicChoices: this.pendingPortRelicChoices ? [...this.pendingPortRelicChoices] : null,
      finaleDoubleBetArmed: this.finaleDoubleBetArmed,
      finaleDoubleBetStake: this.finaleDoubleBetStake,
      profitStreak: this.profitStreak,
      lineupRefreshesLeft: this.lineupRefreshesLeft,
      lastSoldReveal: this.lastSoldReveal ? { ...this.lastSoldReveal } : null,
      rivalHeckle: this.rivalHeckle ? { ...this.rivalHeckle } : null,
      lastPortRogueEvent: this.lastPortRogueEvent,
      activeInterrupt: this.activeInterrupt ? { ...this.activeInterrupt } : null,
      history: [...this.history],
      canAffordAny: this.offerLineup.some((o) => this.cash >= o.startBid),
    };
  }
}
