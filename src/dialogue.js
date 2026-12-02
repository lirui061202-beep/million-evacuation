// 角色台词引擎 — 严格贴合《女团练习生》三位成员人设：
// 元莹：自信、会撩、极富舞台控场与煽动力（主持人）
// 一菲：沉静、话少、偶有冷冽反差与心理压迫感（神秘报价人）
// 玲奈：甜、黏人、情绪直率可爱（26位持箱女孩）

import { formatMoney } from './config.js';

function pick(list, seedNum = 0) {
  return list[Math.abs(seedNum) % list.length];
}

export function getYuanyingLine(event, ctx = {}) {
  const { round = 1, picksLeft = 6, openedValue = 0, offer = 0, peakOffer = 0, personalCaseId = 1, maxVal = 1000000 } = ctx;
  const seed = Math.round(openedValue + round * 17 + picksLeft * 31 + offer);

  switch (event) {
    case 'welcome':
      return '欢迎来到《百万撤离》星光演播厅！今晚由我元莹控场，玲奈为你逐一开箱——先从台上 26 个发光密码箱里，挑出你的幸运主箱吧～';

    case 'picked_personal':
      return `${personalCaseId} 号主箱已经锁进你的撤离展台啦！第一轮先点名淘汰 6 个箱子，让玲奈把左边那些小苍蝇统统清掉！`;

    case 'open_tiny':
      return pick([
        `漂亮！${formatMoney(openedValue)} 飞走了！还剩 ${picksLeft} 个，手感热得发烫呢～`,
        `哈哈，只是 ${formatMoney(openedValue)}！看来命运女神今晚站在你这边哦！`,
        `${formatMoney(openedValue)} 出局！左边又空了一格，一菲在楼上肯定皱眉啦～`,
      ], seed);

    case 'open_mid':
      return pick([
        `哎呀，${formatMoney(openedValue)} 没了……别皱眉嘛，真正的大鱼还在场上游呢。`,
        `${formatMoney(openedValue)} 离场，有点小痛，但还没伤筋动骨，继续挑！`,
      ], seed);

    case 'open_mega':
      return pick([
        `嘶——${formatMoney(openedValue)} 当场碎裂！全场倒吸一口冷气……你还稳得住吗？`,
        `完了完了，${formatMoney(openedValue)} 就这么蒸发了！感觉能稳稳带走的钱又少了一大截呢……`,
        `天哪，${formatMoney(openedValue)} 居然不在你手里！心跳是不是漏了一拍？`,
      ], seed);

    case 'open_million':
      return `百万大奖当场阵亡！！灯光都暗下来了……现在场上最高只剩 ${formatMoney(maxVal)}，这局开始真正残酷起来了。`;

    case 'round_start':
      if (picksLeft === 1) {
        return `第 ${round} 轮——每一次点名都是生死一线！只需再揭开 1 个箱子，一菲就会再次来电。`;
      }
      return `第 ${round} 轮开始！请再淘汰 ${picksLeft} 个箱子，看看你能守住多少带走钱财的预期～`;

    case 'banker_ring':
      return pick([
        `嘘——听见了吗？楼上翡翠包厢的电话响了……一菲正在看着你的每一个表情。`,
        `第 ${round} 轮结束！神秘人一菲来电了，让我听听她这次打算用多少钱买断你的胆量……`,
        `电话接通了！一菲的声音听起来特别冷静——越是这种时候，她的报价越让人抓狂哦～`,
      ], seed);

    case 'banker_offer':
      if (peakOffer > 0 && offer < peakOffer) {
        return `一菲报价 ${formatMoney(offer)}！别忘了你之前刚拒绝过 ${formatMoney(peakOffer)}……现在拍键撤离，还是继续留场博命？`;
      }
      return `一菲开出 ${formatMoney(offer)}！掀开玻璃罩拍下红键立刻带钱撤离，或者合上盖子继续开箱——告诉我，撤离，还是不撤？`;

    case 'no_deal':
      return pick([
        `盖子拍下！NO DEAL 继续留场！我就喜欢你这种赌上心跳的疯劲儿，下一轮继续！`,
        `拒绝了 ${formatMoney(offer)}！全场沸腾了——希望下一秒你不会怀念这次撤离机会哦～`,
      ], seed);

    case 'deal':
      return `红键按下！恭喜你以 ${formatMoney(offer)} 成功撤离！现在进入最刺激的验箱环节——来看看你是绝顶逃顶，还是血亏卖飞吧！`;

    case 'final_swap':
      return `全场只剩最后 2 个箱子！你拒绝了一菲的终极报价——现在最后一次决定命运：坚守你的 ${personalCaseId} 号主箱，还是让玲奈帮你交换场上最后那个箱子？`;

    case 'proveout_hit_big':
      return `哈哈哈太爽了！${formatMoney(openedValue)} 原来在外面！你刚才那个成交简直神来之笔！`;

    case 'proveout_hit_low':
      return `哦豁，外面开出的是 ${formatMoney(openedValue)}……等等，你的主箱里该不会藏着惊天大鱼吧？`;

    case 'game_over_win':
      return `灯光全开！今晚的舞台属于你——带走 ${formatMoney(ctx.finalWinnings || 0)}，下次还敢不敢再来挑战一菲的算盘？`;

    case 'game_over_fall':
      return `演播厅一片寂静……从云端直坠谷底的滋味，是不是比想象中还要刺骨？来吧，再开一局把尊严赢回来！`;

    default:
      return '聚光灯已就位，做出你的选择吧。';
  }
}

export function getYifeiBankerLine(offerObj, ctx = {}) {
  const { offer, tactic, droppedFromPeak } = offerObj;
  const { peakOffer = 0, minVal = 0, maxVal = 0, remainingCount = 20, round = 1 } = ctx;
  const seed = Math.round(offer + round * 13);

  switch (tactic) {
    case 'abyss_coinflip':
      return pick([
        `一边是 ${formatMoney(minVal)}，一边是 ${formatMoney(maxVal)}。我出 ${formatMoney(offer)} 买断你那一半坠落的恐惧。`,
        `二分之一。拿走 ${formatMoney(offer)}，今晚安稳入睡；或者赌一次从高空摔成 ${formatMoney(minVal)}。`,
        `你手心出汗了。${formatMoney(offer)}，这是我给理智留的最后一道门。`,
      ], seed);

    case 'royal_duel':
      return `两个箱子都很体面。${formatMoney(offer)}，省去最后五秒的心跳，划算吗？`;

    case 'regret_twist':
      return pick([
        `刚才的 ${formatMoney(peakOffer)}，不会再有了。现在是 ${formatMoney(offer)}——趁还剩得下，收手吧。`,
        `预期已经碎了一半。${formatMoney(offer)}，比你刚才拒绝的少，但比待会归零多。`,
        `你以为下一轮会更好。我只给你 ${formatMoney(offer)}，自己掂量。`,
      ], seed);

    case 'lure_high':
      return pick([
        `运气不错。但好运从不赊账——${formatMoney(offer)}，现在带走，体面离场。`,
        `我提高到 ${formatMoney(offer)}。再开一轮，右边那几个金格可不会一直躲着你。`,
      ], seed);

    case 'single_lifeline':
      return `场上只剩最后一根稻草撑着你的梦想。${formatMoney(offer)}，赌它还在你手里，还是现在落袋？`;

    case 'salvage':
      return `舞台已经凉了。${formatMoney(offer)}，至少够你体面走出演播厅。`;

    default:
      if (droppedFromPeak) {
        return `比上一轮低了。但你心里清楚，${formatMoney(offer)} 已经比继续赌安全得多。`;
      }
      if (round <= 2) {
        return pick([
          `开胃菜。${formatMoney(offer)}——我知道你看不上，但你确定后面还能见到更高的数字吗？`,
          `场上还有 ${remainingCount} 个箱子。${formatMoney(offer)}，先看看你有多贪心。`,
        ], seed);
      }
      return pick([
        `${formatMoney(offer)}。不多不少，刚好卡在你最犹豫的那条线上。`,
        `我算过你的心跳，也算过概率。${formatMoney(offer)}，成交，还是继续往下掉？`,
      ], seed);
  }
}

export function getYifeiCounterLine(outcome) {
  if (!outcome) return '';
  if (outcome.decision === 'accept') {
    if (outcome.mood === 'amused') {
      return `比我给的还不贪？好，就按 ${formatMoney(outcome.finalOffer)} 成交。`;
    }
    return `……停顿三秒。你卡得很准。好，${formatMoney(outcome.finalOffer)}，成交。`;
  }
  if (outcome.decision === 'compromise') {
    return `${formatMoney(outcome.askAmount)} 太高了。我只肯让到 ${formatMoney(outcome.finalOffer)}，这是底线。`;
  }
  if (outcome.penalized) {
    return `胃口太大。不仅拒绝，我的报价撤回到 ${formatMoney(outcome.finalOffer)}——你要还是不要？`;
  }
  return `不可能。维持原价 ${formatMoney(outcome.finalOffer)}，不再商量。`;
}

export function getReinaOpenLine(caseId, value, isProveout = false) {
  if (value <= 10) {
    return pick([
      `耶！！${caseId} 号箱只有 ${formatMoney(value)}！玲奈帮你把厄运放走啦！`,
      `太好啦～才 ${formatMoney(value)}！快夸夸玲奈运气好不好嘛！`,
    ], caseId);
  }
  if (value <= 750) {
    return pick([
      `呼——吓我一跳，还好只是 ${formatMoney(value)}！继续加油哦！`,
      `${caseId} 号箱是 ${formatMoney(value)}，安全过关！玲奈一直替你祈祷着呢！`,
    ], caseId);
  }
  if (value < 50000) {
    return `呜……${caseId} 号箱是 ${formatMoney(value)}，有点可惜，不过大奖还在后面等你呀！`;
  }
  if (value < 300000) {
    return isProveout
      ? `哇！${caseId} 号箱藏着 ${formatMoney(value)}！还好刚才没有留到最后呀！`
      : `啊！！对不起对不起！${caseId} 号箱居然是 ${formatMoney(value)}……玲奈手都在抖了呜呜！`;
  }
  return isProveout
    ? `天哪！！${formatMoney(value)} 在我手里！你刚才卖得太神啦！！`
    : `呜哇啊啊——${formatMoney(value)} 没了！！怎么办呀，玲奈都不敢看大屏幕了……`;
}
