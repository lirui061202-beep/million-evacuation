// 《百万撤离》全双幕肉鸽构筑 & 心理干扰系统
// 第一幕：12 大开局流派 + 18 件可叠加肉鸽遗物 + 特殊盘面箱 + 赌狗立誓 + 演播厅观众/主持心理干扰
// 第二幕：6 大货柜变异词条 + 3 大开箱肉鸽道具 + 10 件港口肉鸽遗物 + 压轴翻倍赌注 + 竞拍同行激将/动摇干扰

export const ROGUE_BUILDS = [
  {
    id: 'xray_hustler',
    name: '透视老千',
    tag: '扫雷攒钱流',
    icon: 'scan',
    desc: '开局 SCAN +1；每次扫出「冷箱」立刻给保底金库 +$3,000！',
    effects: { extraScan: 1, scanColdBonus: 3000 },
  },
  {
    id: 'minesweeper_pro',
    name: '拆弹专家',
    tag: '永动充能流',
    icon: 'radar',
    desc: '每开出 2 个 ≤$100 极低额安全箱，自动充能 +1 SCAN 或 +1 RADAR！',
    effects: { tinyCaseRechargeEvery: 2 },
  },
  {
    id: 'mind_shark',
    name: '心理操盘手',
    tag: '榨干一菲流',
    icon: 'phone',
    desc: '一菲全场报价永久 +10%，且本局拥有 2 次向一菲反报价的机会！',
    effects: { offerBonusPct: 0.10, maxCounters: 2 },
  },
  {
    id: 'daredevil_king',
    name: '狂赌连击王',
    tag: '拒签叠倍流',
    icon: 'flame',
    desc: '每拒掉 1 轮报价，第一幕终局倍率永久 +12%（但一菲常规报价 -8%）！',
    effects: { refuseMultStep: 0.12, offerBonusPct: -0.08 },
  },
  {
    id: 'shatter_insurance',
    name: '碎梦吃低保',
    tag: '踩雷暴富流',
    icon: 'cash',
    desc: '每踩爆 1 个 ≥$10万 大奖，反而往保底金库赔付 +$15,000（踩雷也能赚翻）！',
    effects: { megaShatterVault: 15000 },
  },
  {
    id: 'double_magician',
    name: '双倍魔术师',
    tag: '盘面翻倍流',
    icon: 'swap',
    desc: '开局将场上 2 个中额箱($1k-$50k)奖金直接翻倍（赏金榜实时高亮），且自带 SWAP +1！',
    effects: { extraSwap: 1, doubleMidCases: 2 },
  },
  {
    id: 'golden_intuition',
    name: '金手指直觉',
    tag: '每轮白嫖流',
    icon: 'crown',
    desc: '每轮开箱开始时，自动用直觉高亮标记场上 1 个安全冷箱（免费白嫖排雷）！',
    effects: { autoMarkColdEachRound: true },
  },
  {
    id: 'personal_oracle',
    name: '底牌先知',
    tag: '主箱透视流',
    icon: 'lock',
    desc: '选完主箱立刻秘密透视主箱是冷箱(<$1万)还是热箱(≥$1万)，并附赠 SWAP +1！',
    effects: { extraSwap: 1, autoPeekPersonal: true },
  },
  {
    id: 'allin_gambler',
    name: '梭哈赌狗',
    tag: '极限倍率流',
    icon: 'dice',
    desc: '开局终局倍率直接飙升至 ×1.35！但一菲所有常规报价压低 -15%——逼你赌到底！',
    effects: { startMultBonus: 0.35, offerBonusPct: -0.15 },
  },
  {
    id: 'comeback_phoenix',
    name: '绝境翻盘手',
    tag: '爆奖膨胀流',
    icon: 'alert',
    desc: '每当踩爆 1 个 ≥$20万 超级大奖，场上所有剩余高额箱全部自动膨胀 +15%！',
    effects: { shatterInflateRestPct: 0.15 },
  },
  {
    id: 'intel_hacker',
    name: '情报黑客',
    tag: '避雷透视流',
    icon: 'radar',
    desc: '开局 RADAR +1，且每轮开箱自动标出 1 个高额「热箱」位置，帮你死死护住大奖！',
    effects: { extraRadar: 1, autoMarkHotEachRound: true },
  },
  {
    id: 'streak_reaper',
    name: '连击收割者',
    tag: '手热滚雪球',
    icon: 'flame',
    desc: '连续开出 <$1,000 安全冷箱触发手热连击：每连 1 阶保底金库追加 +$2,000 × 连击数！',
    effects: { streakVaultUnit: 2000 },
  },
];

export const SPECIAL_CASE_TYPES = {
  RECHARGE: {
    key: 'RECHARGE',
    short: '+道具',
    label: '充能补给箱',
    cssClass: 'sp-recharge',
    desc: '淘汰它立刻随机补给 +1 SCAN 或 +1 RADAR',
  },
  MULTIPLIER: {
    key: 'MULTIPLIER',
    short: '×1.15',
    label: '倍增筹码箱',
    cssClass: 'sp-mult',
    desc: '淘汰它给第一幕终局结算永久叠加 +15% 倍率',
  },
  VAULT: {
    key: 'VAULT',
    short: '+$8k',
    label: '私房金库箱',
    cssClass: 'sp-vault',
    desc: '淘汰它立刻给保底金库存入 $8,000（铁定带走！）',
  },
  CURSE: {
    key: 'CURSE',
    short: '毒雷',
    label: '诅咒低额雷',
    cssClass: 'sp-curse',
    desc: '85% 概率是低额安全箱，但踩中会让一菲下轮报价 -12%',
  },
};

export const ROGUE_RELICS = [
  {
    id: 'thermal_overdrive',
    name: '热感过载',
    tag: '道具+白嫖',
    icon: 'scan',
    desc: '获得 +1 SCAN，并立刻免费标出场上 1 个未开的低额冷箱！',
  },
  {
    id: 'sonar_sweep',
    name: '声呐悬赏',
    tag: '雷达+生钱',
    icon: 'radar',
    desc: '获得 +1 RADAR；之后每用雷达扫出 0 高额安全排，保底金库 +$5,000！',
  },
  {
    id: 'phantom_swap',
    name: '鬼手调包',
    tag: '换箱+倍增',
    icon: 'swap',
    desc: '获得 +1 SWAP；本局若发动过换箱，第一幕最终结算额外 +15%！',
  },
  {
    id: 'safe_stash',
    name: '保底小金库',
    tag: '稳健护盾',
    icon: 'cash',
    desc: '立刻往随身保底金库存入 $8,000（无论主箱多惨都铁定带去港口）！',
  },
  {
    id: 'yifei_nemesis',
    name: '一菲克星',
    tag: '抬价话术',
    icon: 'phone',
    desc: '一菲后续所有现金报价永久提高 +12%！',
  },
  {
    id: 'nerve_multiplier',
    name: '胆识倍增器',
    tag: '终局翻倍',
    icon: 'flame',
    desc: '第一幕最终成交或主箱奖金永久叠加 +18% 倍率！',
  },
  {
    id: 'jackpot_inflate',
    name: '大奖膨胀',
    tag: '赏金榜暴涨',
    icon: 'crown',
    desc: '场上未开的最高 2 个大奖箱金额永久膨胀 +20%（赏金榜同步暴涨显示）！',
  },
  {
    id: 'bounty_sweeper',
    name: '排雷赏金',
    tag: '小箱变钱',
    icon: 'dice',
    desc: '之后每淘汰 1 个 <$1,000 低额箱，保底金库立刻 +$1,500！',
  },
  {
    id: 'shatter_hedge',
    name: '碎梦对冲险',
    tag: '爆雷回血',
    icon: 'alert',
    desc: '之后每踩爆 1 个 ≥$50,000 高额大奖，保底金库反而获赔 +$12,000！',
  },
  {
    id: 'round_skip_one',
    name: '演播厅特权',
    tag: '跳过排雷',
    icon: 'lock',
    desc: '下一轮需要淘汰的箱子数量 -1（少踩一颗雷直接进一菲报价）！',
  },
  {
    id: 'floor_shield',
    name: '绝底护身符',
    tag: '兜底抗翻车',
    icon: 'lock',
    desc: '若第一幕最终开箱/成交基础金额 <$5,000，触发演播厅防破产补偿 +$22,000！',
  },
  {
    id: 'mid_board_surge',
    name: '中盘集体膨胀',
    tag: '全盘涨价',
    icon: 'cash',
    desc: '场上所有未开的 $1,000–$75,000 中额箱奖金永久 +25%（赏金榜同步刷新）！',
  },
  // ---- 6 High-Risk Gambler Relics ("赌狗心态·按不住手") ----
  {
    id: 'red_tilt_double',
    name: '红温翻倍契约',
    tag: '赌狗神卡',
    icon: 'flame',
    desc: '立刻将场上未开的【最高 1 个大奖箱翻倍 ×2】（$100万变$200万！），代价是清空当前保底金库！',
  },
  {
    id: 'death_pact',
    name: '亡命不回头',
    tag: '孤注一掷',
    icon: 'alert',
    desc: '第一幕终局倍率直接狂飙 +35%！代价是失去所有剩余向一菲反报价的机会！',
  },
  {
    id: 'lucky_wheel',
    name: '幸运转盘洗牌',
    tag: '垃圾变金',
    icon: 'dice',
    desc: '立刻把场上随机 3 个未开的低额箱（<$1,000）秘密镀金升级为 $25,000！',
  },
  {
    id: 'peek_personal',
    name: '主箱暗透视',
    tag: '神级底牌',
    icon: 'scan',
    desc: '立刻秘密扫描你自己的【主箱】是热箱(≥$1万)还是冷箱(<$1万)，并附赠 +1 SWAP！',
  },
  {
    id: 'yifei_tilt',
    name: '气急败坏溢价',
    tag: '心理反杀',
    icon: 'phone',
    desc: '只要你曾拒绝过比当前更高的报价，一菲被你气到红温：后续报价额外 +18%！',
  },
  {
    id: 'fever_overclock',
    name: '手热滚烫芯片',
    tag: '连击狂热',
    icon: 'crown',
    desc: '之后每达成 3 连安全扫雷（手热狂热），终局倍率永久 +8% 且保底金库 +$4,000！',
  },
];

// ==================== ACT 2 PORT CONTAINER ROGUELIKE ====================
export const PORT_CONTAINER_MUTATORS = [
  {
    id: 'xray_glow',
    name: 'X光暗格',
    badge: '金光透视',
    desc: '本柜最贵的那 1 件包裹表面透出神秘金光，一眼锁定重头戏！',
  },
  {
    id: 'sea_damp',
    name: '海风折价柜',
    badge: '起拍75折',
    desc: '受潮清仓起拍打 75 折，适合低成本博弈，但垃圾杂物偏多！',
  },
  {
    id: 'blackmarket_hype',
    name: '黑市爆炒',
    badge: '早抛+25%',
    desc: '场边买手极其狂热：本柜渐进鉴宝「见高就抛」售价额外 +25%！',
  },
  {
    id: 'finale_double',
    name: '赌神压轴×2',
    badge: '末件翻倍',
    desc: '本柜最后撬开的那 1 件物品价值翻倍 ×2！敢不敢把好货留到最后？',
  },
  {
    id: 'whale_frenzy',
    name: '暗仓大货潮',
    badge: '大赚翻倍',
    desc: '对手加价更凶，但本柜「大赚爆击」概率翻倍至 20%！',
  },
  {
    id: 'scrap_rebate',
    name: '废品高价收',
    badge: '垃圾返现',
    desc: '每撬出 1 件垃圾废品，港口回收商立刻返还起拍价的 10% 止损！',
  },
];

export const PORT_ROGUE_RELICS = [
  {
    id: 'matt_counter',
    name: '老马克星',
    tag: '压价捡漏',
    icon: 'gavel',
    desc: '所有竞拍对手心里底价永久 -15%，更容易低价抄底拍下好柜！',
  },
  {
    id: 'shake_master',
    name: 'X光透视仪 Pro',
    tag: '透视+20%',
    icon: 'scan',
    desc: '获得「X光透视 +2」，且透视命中的高价货箱最终变现额外增值 +20%！',
  },
  {
    id: 'polish_oil',
    name: '黑市精修神油',
    tag: '精修+65%',
    icon: 'flame',
    desc: '获得「黑市精修 +2」，且每次精修加成从 +45% 暴涨至 +65%！',
  },
  {
    id: 'scrap_recycler',
    name: '码头废品站',
    tag: '垃圾变钱',
    icon: 'crate',
    desc: '之后每撬出 1 件垃圾废品，自动补贴当前货柜成交价的 10%！',
  },
  {
    id: 'finale_crit',
    name: '压轴暴击手',
    tag: '末件+35%',
    icon: 'crown',
    desc: '每座货柜最后撬开的那 1 件包裹，最终变现价永久 +35%！',
  },
  {
    id: 'cashout_king',
    name: '逃顶收割机',
    tag: '早抛+25%',
    icon: 'cash',
    desc: '所有 4 块渐进鉴宝「见高就抛」售价永久额外 +25%！',
  },
  {
    id: 'intruder_squeeze',
    name: '截胡反宰客',
    tag: '询价+20%',
    icon: 'phone',
    desc: '中途有人闯入询价截胡时，对方开出的买断现金自动抬高 +20%！',
  },
  {
    id: 'smuggler_tip',
    name: '走私大货内线',
    tag: '大赚率+10%',
    icon: 'ship',
    desc: '后续靠港集装箱的「大赚爆击」概率永久提升 +10%！',
  },
  {
    id: 'port_vip_card',
    name: '码头黑卡',
    tag: '起拍88折',
    icon: 'lock',
    desc: '后续所有集装箱起拍价永久再打 88 折！',
  },
  {
    id: 'insure_tycoon',
    name: '理赔精算师',
    tag: '保险+红利',
    icon: 'alert',
    desc: '获得「假货险 +2」，且每开出 1 件稀有/史诗/传说品返还 $2,500 红利！',
  },
];

// ==================== PSYCHOLOGICAL INTERFERENCE (动摇 vs 激将) ====================
export function rollStudioInterference(context, rng = Math.random) {
  const { round = 1, offer = 0, peakRefused = 0, maxVal = 1000000, streak = 0, justShatteredMega = false } = context || {};
  // Randomly decide whether the crowd/host tries to SHAKE/COWARD you ("劝退动摇") or PROVOKE/DARE you ("起哄激将")
  const isProvoke = rng() < 0.52;
  const offerText = `$${Math.round(offer).toLocaleString()}`;
  const maxText = maxVal >= 1000000 ? `$${(maxVal / 1000000).toFixed(maxVal % 1000000 === 0 ? 0 : 1)}M` : `$${Math.round(maxVal).toLocaleString()}`;

  if (isProvoke) {
    const lines = [
      {
        who: '前排起哄观众',
        stance: 'provoke',
        tag: '起哄激将 · 别怂！',
        text: `“NO DEAL！！才给 ${offerText} 就想打发人？场上还有 ${maxText} 大奖，一菲笑那么稳肯定慌了，干就完了！！”`,
      },
      {
        who: '主持 · 元莹（煽风点火）',
        stance: 'provoke',
        tag: '主持激将 · 赌到底',
        text: `“全场都在喊你的名字！都第 ${round} 轮了你该不会真要怂吧？主箱里说不定就是 ${maxText}，敢不敢立誓继续赌？！”`,
      },
      {
        who: '直播间狂热弹幕',
        stance: 'provoke',
        tag: '弹幕起哄 · 梭哈',
        text: streak >= 2
          ? `“${streak} 连安全扫雷手气滚烫！！现在停手绝对后悔一辈子，给我把红键扣死，继续冲！！”`
          : `“拿这点钱回去还是不够还 100 万债！不如在这儿直接搏命翻倍，赌狗绝不投降！！”`,
      },
    ];
    return lines[Math.floor(rng() * lines.length)];
  }

  const lines = [
    {
      who: '理智区观众大喊',
      stance: 'shake',
      tag: '观众动摇 · 快跑！',
      text: justShatteredMega
        ? `“兄弟快成交吧！！刚才大奖刚爆掉，运势已经转凉了，再赌下一箱直接变 $0.01，债主要拿辣椒伺候你了！”`
        : `“${offerText} 已经够带去港口翻盘了！别贪心呀兄弟，拍红键落袋为安才是真聪明！！”`,
    },
    {
      who: '主持 · 元莹（悄悄提醒）',
      stance: 'shake',
      tag: '主持动摇 · 见好就收',
      text: peakRefused > offer
        ? `“刚才你拒掉 $${peakRefused.toLocaleString()} 现在已经缩水到 ${offerText} 了……要是这轮还不撤，下轮可能连零头都没了哦？”`
        : `“老实说这笔 ${offerText} 已经很体面了，万一下一箱亲手点爆 ${maxText}，那可真要心态爆炸咯～”`,
    },
    {
      who: '悲观弹幕刷屏',
      stance: 'shake',
      tag: '弹幕动摇 · 别上头',
      text: `“前方高能预警！！我看你主箱像个 $1 块铁雷，听哥一句劝赶紧 DEAL 跑路吧！”`,
    },
  ];
  return lines[Math.floor(rng() * lines.length)];
}

export function rollPortRivalHeckle(stage, ctx = {}, rng = Math.random) {
  const { currentBid = 0, itemName = '', itemVal = 0, rarity = '', isAppraising = false, isPlayerLeading = false } = ctx;
  const isProvoke = rng() < 0.54;

  if (stage === 'BIDDING') {
    if (isProvoke) {
      const lines = [
        {
          who: '暴躁老马',
          stance: 'provoke',
          tag: '同行激将',
          text: isPlayerLeading
            ? `“切！出个 $${currentBid.toLocaleString()} 就想吓住老子？有种再砸两档，看谁先兜底！”`
            : `“哈哈哈哈连加一口都不敢？穷鬼趁早回演播厅端茶倒水吧，这柜老子吃定了！”`,
        },
        {
          who: '翡翠一菲',
          stance: 'provoke',
          tag: '大鳄施压',
          text: `“才叫到 $${currentBid.toLocaleString()} 你手就在抖了？想还清一百万债务，这点胆子可不够。”`,
        },
      ];
      return lines[Math.floor(rng() * lines.length)];
    }
    const lines = [
      {
        who: '淘金双子',
        stance: 'shake',
        tag: '烟雾弹动摇',
        text: `“兄弟听句劝，刚才我们瞄见门缝里全是受潮破纸箱，这价格早就溢价了，别被老马带红温当冤大头！”`,
      },
      {
        who: '暴躁老马',
        stance: 'shake',
        tag: '冷笑劝退',
        text: `“行行行你爱当接盘侠你拿走，反正待会儿撬出一堆红砖头你可别在码头哭鼻子！”`,
      },
    ];
    return lines[Math.floor(rng() * lines.length)];
  }

  if (stage === 'APPRAISAL' || isAppraising) {
    if (isProvoke) {
      return {
        who: '暴躁老马（场边起哄）',
        stance: 'provoke',
        tag: '激将硬赌',
        text: `“哇塞这货纹路绝了！不敢赌最后一块终检？怂货，给我硬刚到底看它爆天价啊！！”`,
      };
    }
    return {
      who: '淘金双子（疯狂动摇）',
      stance: 'shake',
      tag: '劝抛干扰',
      text: `“卧槽快按【见高就抛】！！我隔三米都看见背面有修补裂纹了，点下一块绝对暴跌跳水，快卖快卖！！”`,
    };
  }

  // UNBOXING crate reaction
  if (rarity === 'trash') {
    return {
      who: '暴躁老马（拍腿狂笑）',
      stance: 'provoke',
      tag: '嘲讽红温',
      text: `“哈哈哈哈「${itemName}」才值 $${itemVal}！！谢谢老弟花大价钱帮老子排雷省钱，下个箱子怕不是两吨红砖哦！”`,
    };
  }
  if (rarity === 'epic' || rarity === 'legend') {
    return {
      who: '淘金双子（眼红破防）',
      stance: 'provoke',
      tag: '同行破防',
      text: `“靠！！居然真给你撬出 $${itemVal.toLocaleString()} 的「${itemName}」？！你小子走了什么狗屎运，剩的箱子有种全开了！！”`,
    };
  }
  return isProvoke
    ? {
        who: '暴躁老马（场边煽火）',
        stance: 'provoke',
        tag: '同行刺激',
        text: `“就这？连成本一半都没回呢！快把最沉的那个大木箱撬开，或者直接押注压轴翻倍，别墨迹！”`,
      }
    : {
        who: '翡翠一菲（冷眼旁观）',
        stance: 'shake',
        tag: '心理动摇',
        text: `“开到现在才回这么点血……如果等会儿有人出钱买断剩箱，我劝你见好就收。”`,
      };
}

export function pickDistinct(pool, count, rng, excludeIds = new Set()) {
  const avail = pool.filter((item) => !excludeIds.has(item.id));
  const copy = [...avail];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}
