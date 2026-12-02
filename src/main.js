// Main 9:16 Vertical Portrait Controller for 《百万撤离》
// Connected Two-Act Flow: Act 1 (26-Case Deal or No Deal) -> Bridge -> Act 2 (Port Container Wars + Mid-Unboxing Interrupters) -> 20-Tier Cheeky Verdict!

import {
  LOW_VALUES,
  HIGH_VALUES,
  GAME_MODES,
  formatMoney,
  formatShortMoney,
} from './config.js';
import { MillionFallEngine } from './engine.js';
import { SPECIAL_CASE_TYPES } from './roguelike.js';
import { ContainerWarsEngine, RIVAL_BIDDERS } from './container.js';
import { getTwentyTierRank, MILLION_TARGET } from './ranks.js';
import {
  getYuanyingLine,
  getYifeiBankerLine,
  getYifeiCounterLine,
  getReinaOpenLine,
} from './dialogue.js';
import { StudioAudioEngine } from './audio.js';
import { StageFX } from './stage-fx.js';
import { CinemaCutInController, SlotVaultController } from './cutin.js';
import { Act1TvController } from './act1-tv.js';
import { Act2TvController } from './act2-tv.js';
import { EndingTvController } from './ending-tv.js';

// Portrait 5-row layout for 26 metallic briefcases (5+5+6+5+5 = 26)
const PORTRAIT_TIERS = [
  [22, 23, 24, 25, 26],
  [17, 18, 19, 20, 21],
  [11, 12, 13, 14, 15, 16],
  [6, 7, 8, 9, 10],
  [1, 2, 3, 4, 5],
];

const audio = new StudioAudioEngine();
const fx = new StageFX(document.getElementById('stage-fx'));
const act1Tv = new Act1TvController(document.getElementById('act1-tv-root'));
const act2Tv = new Act2TvController(document.getElementById('act2-tv-root'));
const endingTv = new EndingTvController(document.getElementById('ending-tv-root'));
const cutin = new CinemaCutInController(document.getElementById('cutin-overlay'), audio);
const act1SlotVault = new SlotVaultController(document.getElementById('act1-slot-mount'), audio);
const act2SlotVault = new SlotVaultController(document.getElementById('act2-slot-mount'), audio);

const params = new URLSearchParams(window.location.search);
const initialMode = params.get('mode') === 'classic' ? 'classic' : 'abyss';
const initialSeed = params.get('seed') ? Number(params.get('seed')) : null;

const engine = new MillionFallEngine({ mode: initialMode, seed: initialSeed });
let portEngine = null;
let currentAct = 1; // 1 | 2
let act1FinalCash = 0;

let pendingRevealComplete = false;
let bankerRingTimer = null;
let glassLifted = false;

// Auction live timer state
let gavelTimerId = null;
let gavelRemainingMs = 6000;
const GAVEL_TOTAL_MS = 6000;

// Unboxing twist timer
let twistTimerId = null;
let pendingInterruptAfterItem = false;

window.__MILLION_FALL__ = {
  engine,
  getPortEngine: () => portEngine,
  audio,
};

const els = {
  introOverlay: document.getElementById('intro-overlay'),
  btnStartShow: document.getElementById('btn-start-show'),
  modeRadios: document.querySelectorAll('.mode-radio'),
  hudActPill: document.getElementById('hud-act-pill'),
  liveViewerCnt: document.getElementById('live-viewer-cnt'),
  liveDanmakuLayer: document.getElementById('live-danmaku-layer'),
  a1LiveChatStream: document.getElementById('a1-live-chat-stream'),
  a2LiveChatStream: document.getElementById('a2-live-chat-stream'),
  btnAudio: document.getElementById('btn-audio'),
  btnMode: document.getElementById('btn-mode'),
  btnRules: document.getElementById('btn-rules'),
  btnRestart: document.getElementById('btn-restart'),
  hudWealthLabel: document.getElementById('hud-wealth-label'),
  hudWealthVal: document.getElementById('hud-wealth-val'),
  hudTierPreview: document.getElementById('hud-tier-preview'),
  hudMillionFill: document.getElementById('hud-million-fill'),

  // Act 1
  act1View: document.getElementById('act1-view'),
  hudRoundText: document.getElementById('hud-round-text'),
  stageEvPill: document.getElementById('stage-ev-pill'),
  hudPeakAnchor: document.getElementById('hud-peak-anchor'),
  hudPeakVal: document.getElementById('hud-peak-val'),
  hudPressureVal: document.getElementById('hud-pressure-val'),
  stagePromptBanner: document.getElementById('stage-prompt-banner'),
  a1RogueStrip: document.getElementById('a1-rogue-strip'),
  rogueBuildChip: document.getElementById('rogue-build-chip'),
  rogueMultChip: document.getElementById('rogue-mult-chip'),
  rogueVaultChip: document.getElementById('rogue-vault-chip'),
  rogueFeverChip: document.getElementById('rogue-fever-chip'),
  rogueRelicChip: document.getElementById('rogue-relic-chip'),
  a1GadgetBar: document.getElementById('a1-gadget-bar'),
  btnGadgetScan: document.getElementById('btn-gadget-scan'),
  btnGadgetRadar: document.getElementById('btn-gadget-radar'),
  btnGadgetSwap: document.getElementById('btn-gadget-swap'),
  gadgetScanCnt: document.getElementById('gadget-scan-cnt'),
  gadgetRadarCnt: document.getElementById('gadget-radar-cnt'),
  gadgetSwapCnt: document.getElementById('gadget-swap-cnt'),
  ladderLow: document.getElementById('ladder-low'),
  ladderHigh: document.getElementById('ladder-high'),
  caseTiers: document.getElementById('case-tiers'),
  hostDialogueText: document.getElementById('host-dialogue-text'),
  shatterBadge: document.getElementById('shatter-badge'),
  personalPodium: document.getElementById('personal-podium'),
  personalCaseNum: document.getElementById('personal-case-num'),
  personalCaseStatus: document.getElementById('personal-case-status'),
  btnRevealAll: document.getElementById('btn-reveal-all'),

  // Reveal overlay
  revealOverlay: document.getElementById('reveal-overlay'),
  revealCard: document.getElementById('reveal-card'),
  revealCaseLabel: document.getElementById('reveal-case-label'),
  revealVerdictChip: document.getElementById('reveal-verdict-chip'),
  revealShatterMsg: document.getElementById('reveal-shatter-msg'),
  revealReinaText: document.getElementById('reveal-reina-text'),
  btnRevealContinue: document.getElementById('btn-reveal-continue'),

  // Banker overlay
  bankerOverlay: document.getElementById('banker-overlay'),
  ringingCard: document.getElementById('ringing-card'),
  bankerDuelCard: document.getElementById('banker-duel-card'),
  bankerRoundChip: document.getElementById('banker-round-chip'),
  yifeiQuoteText: document.getElementById('yifei-quote-text'),
  bankerTacticTag: document.getElementById('banker-tactic-tag'),
  bankerOfferAmount: document.getElementById('banker-offer-amount'),
  bankerRegretBanner: document.getElementById('banker-regret-banner'),
  regretPeakVal: document.getElementById('regret-peak-val'),
  regretDeltaVal: document.getElementById('regret-delta-val'),
  bankerEvVal: document.getElementById('banker-ev-val'),
  bankerRatioVal: document.getElementById('banker-ratio-val'),
  bankerMinVal: document.getElementById('banker-min-val'),
  bankerMaxVal: document.getElementById('banker-max-val'),
  bankerRemainingPills: document.getElementById('banker-remaining-pills'),
  bankerInterferenceBox: document.getElementById('banker-interference-box'),
  bankerIntrTag: document.getElementById('banker-intr-tag'),
  bankerIntrText: document.getElementById('banker-intr-text'),
  btnGamblerVow: document.getElementById('btn-gambler-vow'),
  gamblerVowText: document.getElementById('gambler-vow-text'),
  btnToggleCounter: document.getElementById('btn-toggle-counter'),
  counterForm: document.getElementById('counter-form'),
  counterInput: document.getElementById('counter-input'),
  btnSubmitCounter: document.getElementById('btn-submit-counter'),
  counterFeedback: document.getElementById('counter-feedback'),
  glassCover: document.getElementById('glass-cover'),
  btnDeal: document.getElementById('btn-deal'),
  btnDealSub: document.getElementById('btn-deal-sub'),
  btnNoDeal: document.getElementById('btn-no-deal'),
  btnNoDealSub: document.getElementById('btn-nodeal-sub'),

  // Swap overlay
  swapOverlay: document.getElementById('swap-overlay'),
  swapValA: document.getElementById('swap-val-a'),
  swapValB: document.getElementById('swap-val-b'),
  swapPersonalNum: document.getElementById('swap-personal-num'),
  swapOtherNum: document.getElementById('swap-other-num'),
  btnKeepCase: document.getElementById('btn-keep-case'),
  btnSwapCase: document.getElementById('btn-swap-case'),

  // Bridge overlay (Act 1 -> Act 2)
  bridgeOverlay: document.getElementById('bridge-overlay'),
  bridgeTitle: document.getElementById('bridge-title'),
  bridgeWonVal: document.getElementById('bridge-won-val'),
  bridgePersonalVal: document.getElementById('bridge-personal-val'),
  bridgeBailoutBox: document.getElementById('bridge-bailout-box'),
  bridgeTeaser: document.getElementById('bridge-teaser'),
  btnGoPort: document.getElementById('btn-go-port'),
  btnEvacAfterAct1: document.getElementById('btn-evac-after-act1'),

  // Act 2 Port Container Wars
  act2View: document.getElementById('act2-view'),
  portCashVal: document.getElementById('port-cash-val'),
  portCountVal: document.getElementById('port-count-val'),
  btnEvacNow: document.getElementById('btn-evac-now'),
  portMutatorChip: document.getElementById('port-mutator-chip'),
  portStreakChip: document.getElementById('port-streak-chip'),
  portRelicChip: document.getElementById('port-relic-chip'),
  portHeckleBox: document.getElementById('port-heckle-box'),
  portHeckleTag: document.getElementById('port-heckle-tag'),
  portHeckleText: document.getElementById('port-heckle-text'),
  btnToolShake: document.getElementById('btn-tool-shake'),
  btnToolPolish: document.getElementById('btn-tool-polish'),
  btnToolInsure: document.getElementById('btn-tool-insure'),
  toolShakeCnt: document.getElementById('tool-shake-cnt'),
  toolPolishCnt: document.getElementById('tool-polish-cnt'),
  toolInsureCnt: document.getElementById('tool-insure-cnt'),
  btnPortFinaleBet: document.getElementById('btn-port-finale-bet'),
  portSelectPanel: document.getElementById('port-select-panel'),
  portBailoutNote: document.getElementById('port-bailout-note'),
  portLineupList: document.getElementById('port-lineup-list'),
  portBidPanel: document.getElementById('port-bid-panel'),
  bidThemeTitle: document.getElementById('bid-theme-title'),
  bidSerialTag: document.getElementById('bid-serial-tag'),
  bidCluesList: document.getElementById('bid-clues-list'),
  bidCurrentVal: document.getElementById('bid-current-val'),
  bidLeaderName: document.getElementById('bid-leader-name'),
  gavelStatusText: document.getElementById('gavel-status-text'),
  gavelCountdownNum: document.getElementById('gavel-countdown-num'),
  gavelFill: document.getElementById('gavel-fill'),
  bidFeed: document.getElementById('bid-feed'),
  btnBid1x: document.getElementById('btn-bid-1x'),
  btnBid2x: document.getElementById('btn-bid-2x'),
  btnBidHammer: document.getElementById('btn-bid-hammer'),
  btnBidPass: document.getElementById('btn-bid-pass'),
  portUnboxPanel: document.getElementById('port-unbox-panel'),
  unboxPaidVal: document.getElementById('unbox-paid-val'),
  unboxEarnedVal: document.getElementById('unbox-earned-val'),
  unboxNetVal: document.getElementById('unbox-net-val'),
  unboxProfitBanner: document.getElementById('unbox-profit-banner'),
  unboxProfitStatus: document.getElementById('unbox-profit-status'),
  unboxProfitPct: document.getElementById('unbox-profit-pct'),
  unboxBreakevenFill: document.getElementById('unbox-breakeven-fill'),
  unboxPrompt: document.getElementById('unbox-prompt'),
  unboxCratesGrid: document.getElementById('unbox-crates-grid'),
  portSummaryPanel: document.getElementById('port-summary-panel'),
  sumBadge: document.getElementById('sum-badge'),
  sumTitle: document.getElementById('sum-title'),
  sumPaid: document.getElementById('sum-paid'),
  sumEarned: document.getElementById('sum-earned'),
  sumProfit: document.getElementById('sum-profit'),
  sumComment: document.getElementById('sum-comment'),
  btnNextContainer: document.getElementById('btn-next-container'),
  btnSummaryEvac: document.getElementById('btn-summary-evac'),
  portHostLine: document.getElementById('port-host-line'),

  // Act 2 Item Reveal + 4-Tile Progressive Appraisal
  itemRevealOverlay: document.getElementById('item-reveal-overlay'),
  itemModalPnlBar: document.getElementById('item-modal-pnl-bar'),
  itemModalPnlStatus: document.getElementById('item-modal-pnl-status'),
  itemModalPnlRoi: document.getElementById('item-modal-pnl-roi'),
  itemWrapTag: document.getElementById('item-wrap-tag'),
  itemTwistBanner: document.getElementById('item-twist-banner'),
  itemArtImg: document.getElementById('item-art-img'),
  itemPuzzleGrid: document.getElementById('item-puzzle-grid'),
  itemRarityRibbon: document.getElementById('item-rarity-ribbon'),
  appraisalChartWrap: document.getElementById('appraisal-chart-wrap'),
  appraisalTrendTag: document.getElementById('appraisal-trend-tag'),
  appraisalSparkline: document.getElementById('appraisal-sparkline'),
  itemNameVal: document.getElementById('item-name-val'),
  appraisalHeckleBox: document.getElementById('appraisal-heckle-box'),
  appraisalHeckleTag: document.getElementById('appraisal-heckle-tag'),
  appraisalHeckleText: document.getElementById('appraisal-heckle-text'),
  itemNoteVal: document.getElementById('item-note-val'),
  btnItemCashout: document.getElementById('btn-item-cashout'),
  btnItemContinue: document.getElementById('btn-item-continue'),

  // Interactive Story Comics
  comicOverlay: document.getElementById('comic-overlay'),
  comicChapterTag: document.getElementById('comic-chapter-tag'),
  comicStepIndicator: document.getElementById('comic-step-indicator'),
  comicPanelsWrap: document.getElementById('comic-panels-wrap'),
  comicCaptionTitle: document.getElementById('comic-caption-title'),
  comicCaptionText: document.getElementById('comic-caption-text'),
  btnComicNext: document.getElementById('btn-comic-next'),
  btnComicSkip: document.getElementById('btn-comic-skip'),

  // Act 2 Mid-Unboxing Interrupt
  interruptOverlay: document.getElementById('interrupt-overlay'),
  intrAvatar: document.getElementById('intr-avatar'),
  intrName: document.getElementById('intr-name'),
  intrRole: document.getElementById('intr-role'),
  intrQuote: document.getElementById('intr-quote'),
  intrTargetDesc: document.getElementById('intr-target-desc'),
  intrOfferVal: document.getElementById('intr-offer-val'),
  intrPnlPreview: document.getElementById('intr-pnl-preview'),
  btnIntrAccept: document.getElementById('btn-intr-accept'),
  btnIntrReject: document.getElementById('btn-intr-reject'),

  // 20-Tier Cheeky Verdict
  verdictOverlay: document.getElementById('verdict-overlay'),
  verdictCard: document.getElementById('verdict-card'),
  verdictTierBadge: document.getElementById('verdict-tier-badge'),
  verdictCodeBadge: document.getElementById('verdict-code-badge'),
  verdictCgImg: document.getElementById('verdict-cg-img'),
  verdictMemeStamp: document.getElementById('verdict-meme-stamp'),
  verdictTitle: document.getElementById('verdict-title'),
  verdictFinalCash: document.getElementById('verdict-final-cash'),
  verdictGapLabel: document.getElementById('verdict-gap-label'),
  verdictGapVal: document.getElementById('verdict-gap-val'),
  twentyLadderBars: document.getElementById('twenty-ladder-bars'),
  twentyLadderPos: document.getElementById('twenty-ladder-pos'),
  verdictRoast: document.getElementById('verdict-roast'),
  verdictTaunt: document.getElementById('verdict-taunt'),
  verdictJourney: document.getElementById('verdict-journey'),
  btnPlayAgain: document.getElementById('btn-play-again'),

  // Rules
  rulesOverlay: document.getElementById('rules-overlay'),
  btnCloseRules: document.getElementById('btn-close-rules'),
  btnRulesOk: document.getElementById('btn-rules-ok'),

  // Act 1 Roguelike 3-Choose-1 Draft
  rogueDraftOverlay: document.getElementById('rogue-draft-overlay'),
  rogueDraftEyebrow: document.getElementById('rogue-draft-eyebrow'),
  rogueDraftTitle: document.getElementById('rogue-draft-title'),
  rogueDraftSub: document.getElementById('rogue-draft-sub'),
  rogueDraftGrid: document.getElementById('rogue-draft-grid'),
};

// ================= ANIME ICON HELPERS (ZERO SYSTEM EMOJIS!) =================
function uiIco(name, cls = '') {
  return `<img class="ui-ico${cls ? ` ${cls}` : ''}" src="./assets/icons/ico_${name}.png" alt="" />`;
}

function originTag(code) {
  return `<span class="origin-tag">${code}</span>`;
}

// ================= ANANTA × GTA 6 LIVESTREAM COMMENT & DANMAKU ENGINE =================
let liveViewerBase = 14.2; // in 万 (10k)
let danmakuLaneIdx = 0;

function bumpLiveViewers(deltaWan = 0) {
  liveViewerBase = Math.max(8.4, Math.min(188.8, liveViewerBase + deltaWan));
  if (els.liveViewerCnt) {
    els.liveViewerCnt.textContent = `${liveViewerBase.toFixed(1)}万`;
  }
}

function spawnDanmaku(text, kind = 'normal') {
  if (!els.liveDanmakuLayer || !text) return;
  const el = document.createElement('div');
  const cls =
    kind === 'provoke'
      ? 'dm-provoke'
      : kind === 'shake'
      ? 'dm-shake'
      : kind === 'gold'
      ? 'dm-gold'
      : '';
  el.className = `danmaku-bullet ${cls}`.trim();
  el.textContent = text;
  const lane = danmakuLaneIdx % 4;
  danmakuLaneIdx++;
  el.style.top = `${6 + lane * 27}px`;
  const dur = 4.4 + Math.random() * 1.6;
  el.style.animationDuration = `${dur.toFixed(2)}s`;
  els.liveDanmakuLayer.appendChild(el);
  el.addEventListener('animationend', () => el.remove(), { once: true });
}

function getLiveAvatarSrc(badge = '', kind = '') {
  if (/一菲|翡翠|报价/.test(badge) || kind === 'yifei') return './assets/official/yifei_default.png';
  if (/元莹|主持|拍卖师/.test(badge) || kind === 'host') return './assets/yuanying_host.png';
  if (/玲奈/.test(badge)) return './assets/reina_case_hold.png';
  return null;
}

function pushLiveComment(act, { badge = '热心网友', text = '', kind = 'normal', alsoDanmaku = false } = {}) {
  const container = act === 2 ? els.a2LiveChatStream : els.a1LiveChatStream;
  if (!container || !text) return;
  const lastText = container.lastElementChild?.querySelector('.lc-text')?.textContent;
  if (lastText === text) return;
  const row = document.createElement('div');
  const kindCls = kind && kind !== 'normal' ? `lc-${kind}` : '';
  const avatarSrc = getLiveAvatarSrc(badge, kind);
  row.className = `lc-msg ${kindCls} ${avatarSrc ? 'has-avatar' : ''}`.trim();
  row.innerHTML = `${avatarSrc ? `<img class="lc-avatar" src="${avatarSrc}" alt="${badge}" />` : ''}<span class="lc-badge">${badge}</span><span class="lc-text"></span>`;
  row.querySelector('.lc-text').textContent = text;
  container.appendChild(row);
  while (container.children.length > 5) {
    container.removeChild(container.firstElementChild);
  }
  if (alsoDanmaku) {
    spawnDanmaku(`${badge}: ${text}`, kind === 'provoke' ? 'provoke' : kind === 'shake' ? 'shake' : kind === 'rogue' ? 'gold' : 'normal');
  }
}

const TENSION_DANMAKU_CALM = [
  '开个小箱热热身！', '这个号手感不错', '稳住别爆大奖！', '前排吃瓜看主播还债',
  '左下角弹幕护体！！', '这把感觉有戏', '先排几个小雷', '别紧张，才刚开始',
];
const TENSION_DANMAKU_MID = [
  '卧槽心跳加速了！！', '千万别开红箱啊！！', '一菲在上面笑得好吓人', '赌狗心态上来了！',
  '千万别怂，继续干！', '这波要是开出 $1 直接起飞', '我的心脏受不了了！', '别听劝，冲百万！',
];
const TENSION_DANMAKU_HIGH = [
  '啊啊啊百万还在场上！！', '呼吸停了！！手别抖！！', '全场屏息！赌命时刻！！', '这把直接封神还是吃辣椒？！',
  '高能预警！！百万撤离冲冲冲！！', '血压拉满 200%！！', '一菲要坐不住了！！', '全体起立！！见证奇迹！！',
];

function burstTensionDanmaku(act, snap, openedVal = null) {
  const rem = snap?.metrics?.remainingCount ?? 20;
  const caseList = Array.isArray(snap?.cases) ? snap.cases : Object.values(snap?.cases || {});
  const hasMillion = caseList.some((c) => c && !c.opened && c.value >= 750000);
  const pressure = Number(snap?.abyssPressure || snap?.pressurePct || 20);
  // Higher tension (fewer cases left, higher pressure, mega pop) => MORE danmaku!
  let burstCount = 2;
  let pool = TENSION_DANMAKU_CALM;
  if (rem <= 6 || pressure >= 65 || (openedVal !== null && openedVal >= 200000)) {
    burstCount = 6;
    pool = TENSION_DANMAKU_HIGH;
  } else if (rem <= 14 || pressure >= 38 || (openedVal !== null && openedVal >= 50000)) {
    burstCount = 4;
    pool = TENSION_DANMAKU_MID;
  }
  if (hasMillion && rem <= 10) burstCount += 1;

  for (let i = 0; i < burstCount; i++) {
    const txt = pool[Math.floor(Math.random() * pool.length)];
    const dmType = openedVal !== null && openedVal >= 100000
      ? 'provoke'
      : openedVal !== null && openedVal <= 500
      ? 'gold'
      : i % 3 === 0 ? 'shake' : 'normal';
    window.setTimeout(() => {
      spawnDanmaku(txt, dmType);
      if (i < 2) {
        const names = ['前排观众', '榜一大哥', '理智哥', '吃瓜路人', '老赌狗', '熬夜看播'];
        pushLiveComment(act, {
          badge: names[Math.floor(Math.random() * names.length)],
          text: txt,
          kind: dmType === 'provoke' ? 'provoke' : dmType === 'shake' ? 'shake' : 'normal',
        });
      }
    }, i * 160);
  }
}

function setAct1HostLine(text, badge = '主持·元莹', kind = 'host') {
  els.hostDialogueText.textContent = text;
  pushLiveComment(1, { badge, text, kind });
}

function setAct2HostLine(text, badge = '拍卖师·元莹', kind = 'host') {
  els.portHostLine.textContent = text;
  pushLiveComment(2, { badge, text, kind });
}

function burstLiveCrowdReaction(act, items = []) {
  items.forEach((item, idx) => {
    window.setTimeout(() => {
      pushLiveComment(act, item);
      if (item.danmaku) spawnDanmaku(item.danmaku, item.dmKind || item.kind || 'normal');
    }, idx * 420);
  });
}

// Gentle Ambient Live Comment Stream (like GTA 6 Leonida Live / Ananta / Douyin!)
const AMBIENT_ACT1_COMMENTS = [
  { badge: '榜一大哥', text: '别怂！刚才我压了你冲百万，干就完了！', kind: 'provoke' },
  { badge: '理智哥', text: '这轮要是超过十万直接撤，别听弹幕瞎起哄', kind: 'shake' },
  { badge: '催债光头', text: '100斤魔鬼朝天椒已洗好，等你下播哦', kind: 'provoke' },
  { badge: '吃瓜路人', text: '右边的扫箱和雷达别留到过年啊兄弟！', kind: 'normal' },
  { badge: '老赌狗', text: '看见那个紫色的 ×1.15 倍增箱没？赌狗必冲！', kind: 'rogue' },
  { badge: '前排观众', text: '一菲刚才嘴角动了一下，绝对有猫腻！', kind: 'shake' },
];
const AMBIENT_ACT2_COMMENTS = [
  { badge: '暴躁老马', text: '快拍啊墨迹啥呢，不敢加价把位子让出来！', kind: 'rival' },
  { badge: '淘金双子', text: '提醒一句，这批柜子 30% 都是血亏砖头坑', kind: 'shake' },
  { badge: '码头吃瓜', text: '记得看顶上回本进度条！回本就见好就收！', kind: 'normal' },
  { badge: '鉴宝老哥', text: '出稀有4块鉴宝时飙高就按见高就抛，别贪！', kind: 'shake' },
  { badge: '催债老大', text: '码头海水过滤器还缺人手，泳圈给你备好了', kind: 'provoke' },
];

window.setInterval(() => {
  if (!els.introOverlay.classList.contains('hidden')) return;
  if (!els.comicOverlay.classList.contains('hidden')) return;
  if (!els.verdictOverlay.classList.contains('hidden')) return;
  bumpLiveViewers((Math.random() - 0.42) * 1.8);
  if (Math.random() < 0.78) {
    const pool = currentAct === 2 ? AMBIENT_ACT2_COMMENTS : AMBIENT_ACT1_COMMENTS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    pushLiveComment(currentAct, pick);
  }
}, 2600);

// ================= SHARED TOP HUD MILLION TRACKER =================
function updateMillionProgressHud(amount, isRealCash = false) {
  const rank = getTwentyTierRank(amount);
  els.hudWealthLabel.innerHTML = `${isRealCash ? '当前资产' : '稳妥预期'} <strong id="hud-wealth-val">${formatMoney(amount)}</strong>`;
  const cineWealth = document.getElementById('cine-wealth-val');
  if (cineWealth) cineWealth.textContent = formatMoney(amount);
  els.hudTierPreview.textContent = rank.debtCleared
    ? `已还清 · 第${rank.tier}/20档`
    : `未还债 · 第${rank.tier}/20档`;
  els.hudMillionFill.style.width = `${Math.max(2, rank.progressPct)}%`;
}

// ================= INTERACTIVE 4-PANEL ANIME STORY COMICS =================
const STORY_COMICS = {
  prologue: {
    chapterTag: '序章 · 绝境翻盘',
    image: './assets/comic/comic_prologue.png',
    finishBtn: `${uiIco('crown')}推门冲进演播厅！`,
    panels: [
      {
        title: '【半年前 · 公司彻底破产】',
        text: '创业资金链一夜断裂，办公室玻璃门贴满红字封条，银行账户归零还倒欠整整 $1,000,000 债务……',
      },
      {
        title: '【昨天 · 债主拍门 + 限高令】',
        text: '催债大汉天天堵门，手机弹出红色「限制高消费」通知，高铁坐不了、外卖点不起，眼看彻底走投无路！',
      },
      {
        title: '【今夜 · 神秘金光传单】',
        text: '霓虹冷风里一张烫金传单啪地糊在脸上——星光电视台王牌高危节目《百万撤离》，赢家最高直接拿走 $1,000,000！',
      },
      {
        title: '【推开演播厅大门！】',
        text: '“横竖都是烂命一条，老子今晚必须先从一菲手里赢出本金，逆天改命！”',
      },
    ],
  },
  port_bridge: {
    chapterTag: '幕间 · 哥们带路冲码头',
    image: './assets/comic/comic_port_bridge.png',
    finishBtn: `${uiIco('ship')}杀入港口集装箱拍卖场！`,
    panels: [
      {
        title: '【走出演播厅 · 握紧本金】',
        text: '你拎着刚在第一幕演播厅拼出来的现金箱走到夜色街头，长舒一口气——但离还清百万债务还差一大截。',
      },
      {
        title: '【铁哥们皮卡急刹截胡！】',
        text: '“兄弟别走！”发小墨镜一推满脸坏笑，“哥们刚托关系打听到，港口今晚到了一批绝密无主货柜，里面全是硬货！”',
      },
      {
        title: '【午夜码头 · 锁缝金光】',
        text: '夕阳下的国际集装箱码头，锈迹斑斑的海关大锁缝隙里，隐约透出令人肾上腺素飙升的神秘金光！',
      },
      {
        title: '【杀入港口竞拍战！】',
        text: '“带够刚才演播厅赢的本金了吗？老马和一菲已经在前排举牌了——今晚咱就在这儿冲刺百万撤离！！”',
      },
    ],
  },
};

let activeComicResolver = null;
let activeComicKey = null;
let activeComicStep = 0;

function closeStoryComic() {
  els.comicOverlay.classList.add('hidden');
  activeComicKey = null;
  if (activeComicResolver) {
    const r = activeComicResolver;
    activeComicResolver = null;
    r();
  }
}

function renderStoryComicStep() {
  const data = STORY_COMICS[activeComicKey];
  if (!data) return;
  const total = data.panels.length;
  const p = data.panels[activeComicStep];
  els.comicChapterTag.textContent = data.chapterTag;
  els.comicStepIndicator.textContent = `${activeComicStep + 1} / ${total}`;
  els.comicCaptionTitle.textContent = p.title;
  els.comicCaptionText.textContent = p.text;
  els.btnComicNext.innerHTML = activeComicStep >= total - 1 ? data.finishBtn : '下一格漫画 ▶';

  const slots = els.comicPanelsWrap.querySelectorAll('.comic-panel-slot');
  slots.forEach((slot, idx) => {
    slot.classList.toggle('active', idx === activeComicStep);
    slot.classList.toggle('seen', idx < activeComicStep);
  });
}

function playStoryComic(chapterKey) {
  const data = STORY_COMICS[chapterKey];
  if (!data) return Promise.resolve();
  closeStoryComic();

  return new Promise((resolve) => {
    activeComicResolver = resolve;
    activeComicKey = chapterKey;
    activeComicStep = 0;

    els.comicPanelsWrap.innerHTML = '';
    const offsets = ['0%', '33.333%', '66.666%', '100%'];
    data.panels.forEach((_, idx) => {
      const div = document.createElement('div');
      div.className = 'comic-panel-slot';
      div.style.backgroundImage = `url('${data.image}')`;
      div.style.backgroundPosition = `center ${offsets[idx]}`;
      div.innerHTML = `<span class="comic-panel-num">${idx + 1}</span>`;
      div.addEventListener('click', advanceStoryComic);
      els.comicPanelsWrap.appendChild(div);
    });

    renderStoryComicStep();
    els.comicOverlay.classList.remove('hidden');
    audio.sfxCaseLatch();
  });
}

function advanceStoryComic() {
  const data = STORY_COMICS[activeComicKey];
  if (!data) return;
  if (activeComicStep >= data.panels.length - 1) {
    audio.sfxSelectPersonal();
    closeStoryComic();
    return;
  }
  activeComicStep++;
  audio.sfxPadlockTick(activeComicStep);
  renderStoryComicStep();
}

// ================= ACT 1 & ACT 2 ROGUELIKE 3-CHOOSE-1 DRAFT MODAL =================
function openRogueDraftModal(kind, choices, onAfterPick = null) {
  if (!choices || choices.length === 0) return;
  const isBuild = kind === 'build';
  const isPortRelic = kind === 'port_relic';
  els.rogueDraftEyebrow.textContent = isBuild
    ? 'ROGUELIKE BUILD · 第一幕开局流派 3 选 1'
    : isPortRelic
    ? 'PORT ROGUELIKE · 码头肉鸽遗物 3 选 1'
    : 'PUSH-YOUR-LUCK · 拒签肉鸽遗物 3 选 1';
  els.rogueDraftTitle.textContent = isBuild
    ? '选择本局演播厅专属流派！'
    : isPortRelic
    ? '开柜晋级！任选 1 件港口强化遗物'
    : '胆识过人！任选 1 件演播厅强化遗物';
  els.rogueDraftSub.textContent = isBuild
    ? '每局随机刷新不同构筑，彻底改变本局演播厅猜箱、排雷与赌狗倍率策略！'
    : isPortRelic
    ? '本幕专属港口遗物可永久叠加，助你暴击下一座神秘集装箱！'
    : '所有遗物效果可与流派天赋、特殊盘面箱永久叠加！';

  els.rogueDraftGrid.innerHTML = '';
  for (const item of choices) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rogue-pick-btn';
    btn.innerHTML = `
      <span class="rogue-pick-ico"><img src="./assets/icons/ico_${item.icon || 'crown'}.png" alt="" /></span>
      <span class="rogue-pick-body">
        <span class="rogue-pick-head">
          <span class="rogue-pick-name">${item.name}</span>
          <span class="rogue-pick-tag">${item.tag}</span>
        </span>
        <span class="rogue-pick-desc">${item.desc}</span>
      </span>
    `;
    btn.addEventListener('click', () => {
      audio.ensureReady();
      audio.sfxSelectPersonal();
      fx.burstGold(28);
      els.rogueDraftOverlay.classList.add('hidden');
      if (isBuild) {
        const nextSnap = engine.selectStartingBuild(item.id);
        setAct1HostLine(`流派【${item.name}】激活！${item.desc}`, '肉鸽流派', 'rogue');
        spawnDanmaku(`开局流派【${item.name}】已锁定！`, 'gold');
        bumpLiveViewers(6.5);
        renderAct1(nextSnap);
      } else if (isPortRelic && portEngine) {
        const res = portEngine.selectPortRelic(item.id);
        setAct2HostLine(res.message, '码头遗物', 'rogue');
        spawnDanmaku(`港口遗物【${item.name}】装配！`, 'gold');
        bumpLiveViewers(5.0);
        if (onAfterPick) onAfterPick(res.snapshot);
        else renderAct2(res.snapshot);
      } else {
        const res = engine.selectRelic(item.id);
        setAct1HostLine(res.message, '肉鸽遗物', 'rogue');
        spawnDanmaku(`肉鸽遗物【${item.name}】生效！`, 'gold');
        bumpLiveViewers(7.2);
        renderAct1(res.snapshot);
      }
    });
    els.rogueDraftGrid.appendChild(btn);
  }
  els.rogueDraftOverlay.classList.remove('hidden');
}

// ================= ACT 1: TACTICAL GADGETS + BUILD & RENDER =================
let armedGadget = null; // null | 'scan' | 'radar' | 'swap'

function toggleGadget(type) {
  const snap = engine.getSnapshot();
  if (snap.phase !== 'OPENING') return;
  if ((snap.gadgets[type] || 0) <= 0) return;
  audio.sfxCaseLatch();
  armedGadget = armedGadget === type ? null : type;
  renderAct1(snap);
}

function handleRowRadarClick(rowIdx) {
  if (armedGadget !== 'radar') return;
  audio.ensureReady();
  const res = engine.useRowRadar(rowIdx, PORTRAIT_TIERS[rowIdx]);
  if (!res.ok) {
    els.hostDialogueText.textContent = res.reason;
    armedGadget = null;
    renderAct1(engine.getSnapshot());
    return;
  }
  armedGadget = null;
  audio.sfxPadlockUnlock();
  fx.burstRelief(22);
  els.hostDialogueText.textContent =
    res.highCount === 0
      ? `[雷达扫清] 第 ${rowIdx + 1} 排：本排 0 个 $1万+ 高额箱！全是低额安全雷，快放心清掉！`
      : `[雷达锁定] 第 ${rowIdx + 1} 排：本排暗藏 【${res.highCount} 个 $1万+ 高额大奖】！千万小心别踩爆！`;
  renderAct1(res.snapshot);
}

function buildAct1Stage() {
  els.ladderLow.innerHTML = '';
  for (const val of LOW_VALUES) {
    const tile = document.createElement('div');
    tile.className = 'prize-tile low';
    tile.dataset.value = String(val);
    tile.textContent = formatMoney(val);
    els.ladderLow.appendChild(tile);
  }

  els.ladderHigh.innerHTML = '';
  for (const val of HIGH_VALUES) {
    const tile = document.createElement('div');
    tile.className = val >= 100000 ? 'prize-tile high mega' : 'prize-tile high';
    tile.dataset.value = String(val);
    tile.textContent = formatShortMoney(val);
    els.ladderHigh.appendChild(tile);
  }

  els.caseTiers.innerHTML = '';
  PORTRAIT_TIERS.forEach((rowIds, rowIdx) => {
    const row = document.createElement('div');
    row.className = 'tier-row case-tier-row';
    row.dataset.rowIdx = String(rowIdx);
    row.addEventListener('click', (e) => {
      if (armedGadget === 'radar') {
        e.stopPropagation();
        handleRowRadarClick(rowIdx);
      }
    });

    const radarBadge = document.createElement('span');
    radarBadge.className = 'row-radar-badge hidden';
    row.appendChild(radarBadge);

    for (const id of rowIds) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'case-slot';
      btn.dataset.caseId = String(id);
      btn.innerHTML = `
        <img class="case-prop-img" src="./assets/ui_case_neopop.png" alt="${id}号箱" />
        <span class="case-plate">${id}</span>
        <span class="case-special-tag hidden"></span>
        <span class="case-scan-badge hidden"></span>
      `;
      btn.addEventListener('click', (e) => {
        if (armedGadget === 'radar') {
          e.stopPropagation();
          handleRowRadarClick(rowIdx);
          return;
        }
        handleAct1CaseClick(id);
      });
      row.appendChild(btn);
    }
    els.caseTiers.appendChild(row);
  });
}

function renderAct1(snap, justOpenedValue = null) {
  currentAct = 1;
  document.body.classList.add('act-1');
  document.body.classList.remove('act-2');
  els.act1View.classList.remove('hidden');
  els.act2View.classList.add('hidden');
  els.hudActPill.textContent = '演播厅';
  els.btnMode.textContent = snap.mode === 'abyss' ? '高压' : '纯随';

  if (snap.phase !== 'OPENING') armedGadget = null;

  updateMillionProgressHud(snap.dealt ? snap.dealAmount : snap.metrics.ce, snap.dealt);

  // Update Act 1 Roguelike Telemetry Strip (Build / Multiplier / Side-Vault / Fever / Relics)
  const rg = snap.roguelike || {
    selectedBuild: null,
    finalMultiplier: 1,
    sideVaultCash: 0,
    safeStreak: 0,
    feverState: 'CALM',
    gamblerVowActive: false,
    personalScannedTag: null,
    relics: [],
  };
  els.rogueBuildChip.textContent = rg.selectedBuild ? `流派：${rg.selectedBuild.name}` : '流派：待选';
  els.rogueBuildChip.title = rg.selectedBuild ? rg.selectedBuild.desc : '开局 3 选 1 肉鸽流派';
  els.rogueMultChip.textContent = `倍率 ×${(rg.finalMultiplier || 1).toFixed(2)}`;
  els.rogueMultChip.classList.toggle('boosted', (rg.finalMultiplier || 1) > 1.001);
  els.rogueVaultChip.textContent = `保底 ${formatShortMoney(rg.sideVaultCash || 0)}`;
  els.rogueVaultChip.classList.toggle('has-cash', (rg.sideVaultCash || 0) > 0);

  // Stage Reaction: Streak / Fever / Tilt / Gambler Vow indicator!
  els.rogueFeverChip.className = 'rogue-chip fever';
  if (rg.gamblerVowActive) {
    els.rogueFeverChip.classList.add('on-fire');
    els.rogueFeverChip.textContent = '立誓赌命中!';
  } else if (rg.feverState === 'ON_FIRE') {
    els.rogueFeverChip.classList.add('on-fire');
    els.rogueFeverChip.textContent = `狂热连扫×${rg.safeStreak}`;
  } else if (rg.feverState === 'HOT') {
    els.rogueFeverChip.classList.add('hot');
    els.rogueFeverChip.textContent = `手热×${rg.safeStreak}`;
  } else if (rg.feverState === 'TILT_RED') {
    els.rogueFeverChip.classList.add('tilt-red');
    els.rogueFeverChip.textContent = '红温上头!';
  } else {
    els.rogueFeverChip.textContent = '冷静';
  }

  els.rogueRelicChip.textContent = `遗物 ×${(rg.relics || []).length}`;
  els.rogueRelicChip.title =
    rg.relics && rg.relics.length > 0
      ? rg.relics.map((r) => `【${r.name}】${r.desc}`).join('\n')
      : '拒签高危轮次报价可 3 选 1 肉鸽遗物';

  // Update Act 1 Tactical Gadget Console (Right-edge circular TikTok/GTA6 badges show clean count)
  const g = snap.gadgets || { scan: 0, radar: 0, swap: 0 };
  const canUseGadget = snap.phase === 'OPENING';
  els.gadgetScanCnt.textContent = `${g.scan}`;
  els.gadgetRadarCnt.textContent = `${g.radar}`;
  els.gadgetSwapCnt.textContent = `${g.swap}`;
  els.btnGadgetScan.disabled = !canUseGadget || g.scan <= 0;
  els.btnGadgetRadar.disabled = !canUseGadget || g.radar <= 0;
  els.btnGadgetSwap.disabled = !canUseGadget || g.swap <= 0;
  els.btnGadgetScan.classList.toggle('armed', armedGadget === 'scan');
  els.btnGadgetRadar.classList.toggle('armed', armedGadget === 'radar');
  els.btnGadgetSwap.classList.toggle('armed', armedGadget === 'swap');

  els.caseTiers.classList.toggle('scan-aiming', armedGadget === 'scan');
  els.caseTiers.classList.toggle('radar-aiming', armedGadget === 'radar');
  els.caseTiers.classList.toggle('swap-aiming', armedGadget === 'swap');

  if (armedGadget === 'scan') {
    els.stagePromptBanner.innerHTML = `${uiIco('scan')}<span class="hl-gold">热感扫箱已就绪</span>：点任意未开箱，辨别冷(&lt;$1000)或热(≥$1000)！`;
  } else if (armedGadget === 'radar') {
    els.stagePromptBanner.innerHTML = `${uiIco('radar')}<span class="hl-gold">整排雷达已就绪</span>：点台上任意一排，探测该排藏有几个 $1万+ 大奖！`;
  } else if (armedGadget === 'swap') {
    els.stagePromptBanner.innerHTML = `${uiIco('swap')}<span class="hl-gold">暗换主箱已就绪</span>：点任意未开箱，悄悄跟玲奈保管的主箱调包！`;
  } else if (snap.phase === 'PICK_PERSONAL') {
    els.hudRoundText.textContent = '选幸运主箱';
    els.stagePromptBanner.innerHTML = '点击选出 <span class="hl-gold">1 个幸运主箱</span> 交由玲奈保管！';
  } else if (snap.phase === 'OPENING') {
    els.hudRoundText.textContent = `第${snap.round}轮 · 剩开${snap.picksRemainingInRound}箱`;
    els.stagePromptBanner.innerHTML = `第 <span class="hl-gold">${snap.round}</span> 轮：淘汰 <span class="hl-gold">${snap.picksRemainingInRound}</span> 箱（可用下方道具排雷）`;
  } else if (snap.phase === 'BANKER_CALL') {
    els.hudRoundText.textContent = `第${snap.round}轮 · 一菲来电`;
    els.stagePromptBanner.innerHTML = `${uiIco('phone')}一菲正在翡翠包厢报价中…`;
  } else if (snap.phase === 'PROVEOUT') {
    els.hudRoundText.textContent = '成交验箱中';
    els.stagePromptBanner.innerHTML = `已成交 <span class="hl-gold">${formatMoney(snap.dealAmount)}</span>！点箱验真假或点右下角一键验箱`;
  } else {
    els.hudRoundText.textContent = '第一幕结束';
  }

  // Update Row Radar Badges
  const radarMap = snap.rowRadarResults || {};
  els.caseTiers.querySelectorAll('.case-tier-row').forEach((rowEl) => {
    const rIdx = rowEl.dataset.rowIdx;
    const badge = rowEl.querySelector('.row-radar-badge');
    const info = radarMap[rIdx];
    if (info && badge) {
      badge.classList.remove('hidden');
      badge.classList.toggle('is-hot', info.remainingHighCount > 0);
      badge.textContent =
        info.remainingHighCount === 0
          ? '安全排(0高额)'
          : `剩 ${info.remainingHighCount} 个$1万+`;
    } else if (badge) {
      badge.classList.add('hidden');
    }
  });

  els.stageEvPill.textContent = `均值 ${formatShortMoney(snap.metrics.ev)}`;
  els.hudPressureVal.textContent = `${snap.abyssPressure}%`;

  if (snap.peakRefusedOffer > 0 && !snap.dealt) {
    els.hudPeakAnchor.classList.remove('hidden');
    els.hudPeakVal.textContent = formatShortMoney(snap.peakRefusedOffer);
  } else {
    els.hudPeakAnchor.classList.add('hidden');
  }

  // Dynamically re-render LIVE 26-slot prize ladders so ALL roguelike cash boosts appear & exact popped slots cross out!
  if (Array.isArray(snap.prizeBoard) && snap.prizeBoard.length === 26) {
    const lowSlots = snap.prizeBoard.slice(0, 13);
    const highSlots = snap.prizeBoard.slice(13);
    let highlightedOnce = false;

    // Always-visible 2-row COMPLETE 26-slot prize matrix right below the top bar (all 26 live values visible!)
    const ribbon = document.getElementById('cine-prize-ribbon');
    if (ribbon) {
      const renderChip = (s, isHigh) =>
        `<span class="cpr-cell ${isHigh ? 'hi' : 'lo'} ${s.opened ? 'gone' : ''} ${s.value >= 100000 ? 'mega' : ''} ${s.boosted ? 'boost' : ''}">${formatShortMoney(s.value)}</span>`;
      ribbon.innerHTML =
        `<div class="cpr-row lo-row">${lowSlots.map((s) => renderChip(s, false)).join('')}</div>` +
        `<div class="cpr-row hi-row">${highSlots.map((s) => renderChip(s, true)).join('')}</div>`;
    }

    const renderSide = (container, slots, isHighSide) => {
      container.innerHTML = '';
      for (const slot of slots) {
        const tile = document.createElement('div');
        const baseCls = isHighSide
          ? slot.value >= 100000
            ? 'prize-tile high mega'
            : 'prize-tile high'
          : 'prize-tile low';
        tile.className = `${baseCls}${slot.boosted ? ' boosted-val' : ''}${slot.opened ? ' eliminated' : ''}`;
        if (!highlightedOnce && justOpenedValue !== null && slot.opened && slot.value === justOpenedValue) {
          tile.classList.add('just-eliminated');
          highlightedOnce = true;
        }
        const label = isHighSide ? formatShortMoney(slot.value) : formatMoney(slot.value);
        tile.textContent = slot.boosted ? `${label}↑` : label;
        if (slot.boosted) {
          tile.title = `肉鸽强化增额（原值 ${formatMoney(slot.originalValue)} ➔ 现值 ${formatMoney(slot.value)}）`;
        }
        container.appendChild(tile);
      }
    };

    renderSide(els.ladderLow, lowSlots, false);
    renderSide(els.ladderHigh, highSlots, true);
  } else {
    document.querySelectorAll('.prize-tile').forEach((tile) => {
      const val = Number(tile.dataset.value);
      tile.classList.toggle('eliminated', snap.openedValues.has(val));
      if (justOpenedValue !== null && val === justOpenedValue) {
        tile.classList.remove('just-eliminated');
        void tile.offsetWidth;
        tile.classList.add('just-eliminated');
      }
    });
  }

  document.querySelectorAll('.case-slot').forEach((slot) => {
    const id = Number(slot.dataset.caseId);
    const c = snap.cases[id];
    const img = slot.querySelector('.case-prop-img');
    const plate = slot.querySelector('.case-plate');
    const scanBadge = slot.querySelector('.case-scan-badge');
    const specialBadge = slot.querySelector('.case-special-tag');

    slot.classList.toggle('is-personal', c.isPersonal);
    slot.classList.toggle('opened', c.opened);
    slot.classList.toggle('was-high', c.opened && c.value >= 1000);
    slot.classList.toggle('was-low', c.opened && c.value < 1000);

    const spMeta = !c.opened && !c.isPersonal && c.specialType ? SPECIAL_CASE_TYPES[c.specialType] : null;
    slot.classList.toggle('has-special', Boolean(spMeta));
    slot.classList.toggle('sp-curse', Boolean(spMeta && c.specialType === 'CURSE'));
    if (specialBadge) {
      if (spMeta) {
        specialBadge.className = `case-special-tag ${spMeta.cssClass}`;
        specialBadge.textContent = spMeta.short;
        slot.title = `${spMeta.label}：${spMeta.desc}`;
      } else {
        specialBadge.className = 'case-special-tag hidden';
        slot.title = '';
      }
    }

    if (scanBadge) {
      if (!c.opened && c.scannedTag) {
        scanBadge.classList.remove('hidden', 'cold', 'hot');
        scanBadge.classList.add(c.scannedTag);
        scanBadge.textContent = c.scannedTag === 'hot' ? '热箱' : '冷箱';
      } else {
        scanBadge.classList.add('hidden');
      }
    }

    const wantedSrc = c.opened ? './assets/ui_case_opened.png' : './assets/ui_case_neopop.png';
    if (!img.getAttribute('src').endsWith(wantedSrc.slice(1))) {
      img.setAttribute('src', wantedSrc);
    }

    if (c.opened) {
      plate.textContent = formatShortMoney(c.value);
      slot.disabled = true;
    } else if (c.isPersonal) {
      plate.textContent = '主箱';
      slot.disabled = true;
    } else {
      plate.textContent = String(id);
      slot.disabled = !(snap.phase === 'PICK_PERSONAL' || snap.phase === 'OPENING' || snap.phase === 'PROVEOUT');
    }
  });

  if (snap.personalCaseId) {
    els.personalPodium.classList.remove('empty');
    els.personalCaseNum.textContent = `#${snap.personalCaseId}`;
    const peekTag =
      rg.personalScannedTag === 'hot'
        ? ' [热箱!]'
        : rg.personalScannedTag === 'cold'
        ? ' [冷箱]'
        : '';
    els.personalCaseStatus.textContent = snap.dealt
      ? `成交 ${formatShortMoney(snap.dealAmount)}`
      : `${snap.personalCaseId}号保管中${peekTag}`;
  } else {
    els.personalPodium.classList.add('empty');
    els.personalCaseNum.textContent = '?';
    els.personalCaseStatus.textContent = '待选主箱';
  }

  els.btnRevealAll.classList.toggle('hidden', snap.phase !== 'PROVEOUT');
  els.shatterBadge.classList.toggle('hidden', snap.shatteredMilestones.length === 0);
  if (snap.shatteredMilestones.length > 0) {
    els.shatterBadge.textContent = `碎:${snap.shatteredMilestones[snap.shatteredMilestones.length - 1].milestone.tag}`;
  }

  const isBanker = snap.phase === 'BANKER_CALL';
  document.body.classList.toggle('mood-banker', isBanker);
  audio.setIntensity(snap.abyssPressure / 100);
  audio.setTrack(isBanker || snap.phase === 'FINAL_SWAP' ? 'BANKER' : 'STAGE');
  fx.setMood({ pressure: snap.abyssPressure / 100, bankerActive: isBanker });
}

function handleAct1CaseClick(caseId) {
  audio.ensureReady();
  const snap = engine.getSnapshot();

  if (snap.phase === 'PICK_PERSONAL') {
    audio.sfxSelectPersonal();
    const next = engine.pickPersonalCase(caseId);
    fx.burstGold(22);
    setAct1HostLine(getYuanyingLine('picked_personal', { personalCaseId: caseId }));
    if (next.roguelike?.lastRoguelikeEvent) {
      pushLiveComment(1, { badge: '肉鸽触发', text: next.roguelike.lastRoguelikeEvent, kind: 'rogue', alsoDanmaku: true });
    }
    bumpLiveViewers(4.5);
    renderAct1(next);
    return;
  }

  // Handle Armed Tactical Gadget on Case Click!
  if (snap.phase === 'OPENING' && armedGadget === 'scan') {
    const res = engine.useThermalScan(caseId);
    armedGadget = null;
    if (!res.ok) {
      setAct1HostLine(res.reason, '系统提示', 'normal');
      renderAct1(engine.getSnapshot());
      return;
    }
    audio.sfxPadlockUnlock();
    if (res.tag === 'hot') {
      fx.burstGold(18);
      setAct1HostLine(`#${caseId} 号箱滚烫金光（≥$1,000 热箱）！留着逼一菲抬价或用换箱偷过来！`, '热感扫箱', 'rogue');
      spawnDanmaku(`#${caseId} 扫出热箱！！千万别手滑点爆！`, 'gold');
    } else {
      fx.burstRelief(18);
      setAct1HostLine(`#${caseId} 号箱是冰凉低额冷箱（<$1,000）！放心点掉排雷！`, '热感扫箱', 'shake');
      spawnDanmaku(`#${caseId} 确认安全冷箱！放心扫！`, 'shake');
    }
    renderAct1(res.snapshot);
    return;
  }

  if (snap.phase === 'OPENING' && armedGadget === 'swap') {
    const res = engine.useSecretSwap(caseId);
    armedGadget = null;
    if (!res.ok) {
      setAct1HostLine(res.reason, '系统提示', 'normal');
      renderAct1(engine.getSnapshot());
      return;
    }
    audio.sfxDealHammer();
    fx.burstGold(34);
    setAct1HostLine(`暗度陈仓！主箱已悄悄从 #${res.oldPersonalId} 换成 #${res.newPersonalId}！！`, '暗换主箱', 'rogue');
    spawnDanmaku(`卧槽主播偷换了 #${res.newPersonalId} 当主箱！！`, 'gold');
    bumpLiveViewers(8.4);
    renderAct1(res.snapshot);
    return;
  }

  if (snap.phase === 'OPENING' || snap.phase === 'PROVEOUT') {
    audio.sfxCaseLatch();
    const prevShatter = snap.shatteredMilestones.length;
    const { openedCase, roguelikeEvent, roundComplete, snapshot } = engine.openStageCase(caseId);
    const newlyShattered =
      snapshot.shatteredMilestones.length > prevShatter
        ? snapshot.shatteredMilestones[snapshot.shatteredMilestones.length - 1]
        : null;

    renderAct1(snapshot, openedCase.value);
    burstTensionDanmaku(1, snapshot, openedCase.value);
    showAct1Reveal(openedCase, snapshot, roundComplete, newlyShattered, roguelikeEvent);
  }
}

async function showAct1Reveal(openedCase, snap, roundComplete, newlyShattered, roguelikeEvent = null) {
  const val = openedCase.value;
  const isProveout = openedCase.openedInProveout;
  const isLow = val <= 750;
  const isMega = val >= 100000;
  const isKeyMoment = !isProveout && (snap.round >= 4 || roundComplete || isMega);

  // Trigger dramatic Reina Anime Cut-In on key high-stakes briefcases!
  if (isKeyMoment) {
    audio.sfxHeartbeatThump(true);
    await cutin.play('REINA_KEY_OPEN', {
      caseId: openedCase.id,
      badge: roundComplete ? `ROUND ${snap.round} FINAL CASE · 压轴一箱` : 'CRITICAL CASE · 关键时刻',
      headline: `玲奈亲手解开 #${openedCase.id} 号箱！`,
      sub: '转盘密码解锁中 · 心跳警告！！',
    });
  }

  // Show reveal modal in suspenseful spinning state FIRST (never instantly spoil the value!)
  els.revealCard.classList.remove('is-low', 'is-mega');
  els.revealCaseLabel.textContent = `#${openedCase.id} 号密码箱 · 密码滚轮解扣中`;
  els.revealVerdictChip.innerHTML = `${uiIco('lock')}滚轮高速转动 · 逐位锁死中…`;
  els.revealReinaText.textContent = '屏住呼吸！拜托一定要是左边的小数字呀！！';
  els.revealShatterMsg.classList.add('hidden');
  els.btnRevealContinue.disabled = false;
  els.btnRevealContinue.innerHTML = `${uiIco('flame')}轻点加速锁定数字`;

  pendingRevealComplete = roundComplete;
  els.revealOverlay.classList.remove('hidden');

  // Spin mechanical combination vault reels right-to-left with heartbeat crawl!
  act1SlotVault.spinToAmount(val, {
    dramatic: isMega || roundComplete || snap.round >= 4,
    onDone: () => {
      els.revealCard.classList.toggle('is-low', isLow);
      els.revealCard.classList.toggle('is-mega', isMega);
      els.revealCaseLabel.textContent = `#${openedCase.id} 号密码箱 · 揭晓完毕`;
      els.revealReinaText.textContent = getReinaOpenLine(openedCase.id, val, isProveout);

      if (isMega) {
        els.revealVerdictChip.innerHTML = isProveout
          ? `${uiIco('crown')}大鱼在外 · 逃顶大捷！`
          : `${uiIco('alert')}高额大奖碎裂！！`;
        audio.sfxRevealMega();
        fx.burstShatter(46);
        triggerShake();
      } else if (isLow) {
        els.revealVerdictChip.innerHTML = isProveout
          ? '外部小奖 · 悬念升级'
          : `${uiIco('crown')}漂亮扫雷 · 安全过关！`;
        audio.sfxRevealLow();
        fx.burstRelief(28);
      } else {
        els.revealVerdictChip.textContent = '中额淘汰';
        audio.sfxRevealMid();
      }

      if (roguelikeEvent && !isProveout) {
        els.revealShatterMsg.innerHTML = `${uiIco('crown')}${roguelikeEvent}`;
        els.revealShatterMsg.classList.remove('hidden');
      } else if (newlyShattered && !isProveout) {
        els.revealShatterMsg.innerHTML = `${uiIco('alert')}预期收窄：「${newlyShattered.milestone.label}」碎裂！`;
        els.revealShatterMsg.classList.remove('hidden');
      }

      els.hostDialogueText.textContent = isProveout
        ? getYuanyingLine(val >= 50000 ? 'proveout_hit_big' : 'proveout_hit_low', { openedValue: val })
        : val === 1000000
        ? getYuanyingLine('open_million', { maxVal: snap.metrics.maxVal })
        : isMega
        ? getYuanyingLine('open_mega', { openedValue: val, picksLeft: snap.picksRemainingInRound })
        : isLow
        ? getYuanyingLine('open_tiny', { openedValue: val, picksLeft: snap.picksRemainingInRound })
        : getYuanyingLine('open_mid', { openedValue: val, picksLeft: snap.picksRemainingInRound });

      els.btnRevealContinue.disabled = false;
      els.btnRevealContinue.innerHTML =
        snap.phase === 'GAME_OVER'
          ? `${uiIco('ship')}进入港口集装箱桥接结算`
          : roundComplete
          ? `${uiIco('phone')}接听一菲神秘来电`
          : '继续选箱';
    },
  });
}

function closeAct1Reveal() {
  if (els.revealOverlay.classList.contains('hidden')) return;
  if (act1SlotVault.running) {
    act1SlotVault.fastFinish();
    return;
  }
  act1SlotVault.clearAll();
  els.revealOverlay.classList.add('hidden');
  const snap = engine.getSnapshot();
  if (snap.phase === 'GAME_OVER') {
    showBridgeModal(snap);
    return;
  }
  if (pendingRevealComplete && snap.phase === 'BANKER_CALL') {
    pendingRevealComplete = false;
    openBankerCall(snap);
  }
}

function openBankerCall(snap) {
  audio.setTrack('BANKER');
  audio.sfxPhoneRing();
  els.bankerOverlay.classList.remove('hidden');
  els.ringingCard.classList.remove('hidden');
  els.bankerDuelCard.classList.add('hidden');
  if (bankerRingTimer) clearTimeout(bankerRingTimer);
  bankerRingTimer = window.setTimeout(() => {
    els.ringingCard.classList.add('hidden');
    populateBankerModal(engine.getSnapshot());
    els.bankerDuelCard.classList.remove('hidden');
  }, 850);
}

let armedGamblerVow = false;

function populateBankerModal(snap) {
  const offerObj = snap.currentOffer;
  if (!offerObj) return;

  glassLifted = true;
  armedGamblerVow = false;
  els.glassCover.classList.add('lifted');
  els.btnDeal.disabled = false;

  els.bankerRoundChip.textContent = `第${snap.round}轮 · 剩${offerObj.remainingCount}箱`;
  els.bankerTacticTag.textContent = offerObj.tensionTag;
  els.bankerOfferAmount.textContent = formatMoney(offerObj.offer);
  els.yifeiQuoteText.textContent = `“${getYifeiBankerLine(offerObj, {
    peakOffer: snap.peakRefusedOffer,
    minVal: snap.metrics.minVal,
    maxVal: snap.metrics.maxVal,
    remainingCount: offerObj.remainingCount,
    round: snap.round,
  })}”`;

  if (snap.peakRefusedOffer > 0 && offerObj.offer < snap.peakRefusedOffer) {
    els.bankerRegretBanner.classList.remove('hidden');
    els.regretPeakVal.textContent = formatMoney(snap.peakRefusedOffer);
    els.regretDeltaVal.textContent = `-${formatMoney(snap.peakRefusedOffer - offerObj.offer)}`;
  } else {
    els.bankerRegretBanner.classList.add('hidden');
  }

  els.bankerEvVal.textContent = formatShortMoney(offerObj.ev);
  els.bankerRatioVal.textContent = `${Math.round(offerObj.ratioToEv * 100)}%`;
  els.bankerMinVal.textContent = formatShortMoney(snap.metrics.minVal);
  els.bankerMaxVal.textContent = formatShortMoney(snap.metrics.maxVal);

  const remVals = (snap.prizeBoard || [])
    .filter((s) => !s.opened)
    .map((s) => s.value)
    .sort((a, b) => a - b);
  const showVals = remVals.length <= 7 ? remVals : [...remVals.slice(0, 3), ...remVals.slice(-4)];
  els.bankerRemainingPills.innerHTML = showVals
    .map((v) => `<span class="rem-pill ${v >= 1000 ? 'high' : 'low'}">${formatShortMoney(v)}</span>`)
    .join('');

  // Render Studio Audience / Host Psychological Interference (Random 劝退动摇 vs 起哄激将!)
  const intr = snap.roguelike?.studioInterference;
  if (intr) {
    els.bankerInterferenceBox.classList.remove('hidden', 'stance-shake', 'stance-provoke');
    els.bankerInterferenceBox.classList.add(intr.stance === 'provoke' ? 'stance-provoke' : 'stance-shake');
    els.bankerIntrTag.textContent = intr.tag;
    els.bankerIntrText.textContent = `${intr.who}：${intr.text}`;
    bumpLiveViewers(14.6);
    burstLiveCrowdReaction(1, [
      { badge: intr.who, text: intr.text, kind: intr.stance, danmaku: `${intr.tag} ${intr.text.slice(0, 26)}`, dmKind: intr.stance },
      {
        badge: intr.stance === 'provoke' ? '前排起哄' : '理智弹幕',
        text: intr.stance === 'provoke' ? 'NO DEAL！！别怂啊冲百万！' : '快拍红键落袋为安别上头！',
        kind: intr.stance,
        danmaku: intr.stance === 'provoke' ? 'NO DEAL!! 干就完了！！' : '见好就收！！快跑！！',
        dmKind: intr.stance,
      },
    ]);
  } else {
    els.bankerInterferenceBox.classList.add('hidden');
  }

  // Push-Your-Luck Gambler Vow button (hidden on final Round 9)
  const canVow = snap.round < snap.totalRounds;
  els.btnGamblerVow.classList.toggle('hidden', !canVow);
  els.btnGamblerVow.classList.remove('armed');
  els.gamblerVowText.textContent = '赌狗立誓 (+0.25×)';

  const rg = snap.roguelike || { finalMultiplier: 1, sideVaultCash: 0, countersLeft: snap.counterUsed ? 0 : 1 };
  els.counterForm.classList.add('hidden');
  els.counterFeedback.classList.add('hidden');
  els.btnToggleCounter.disabled = snap.counterUsed;
  els.btnToggleCounter.innerHTML = snap.counterUsed
    ? `${uiIco('phone')}反报价已用`
    : `${uiIco('phone')}反报价 (${rg.countersLeft})`;
  if (!snap.counterUsed) {
    const suggested = Math.round((offerObj.offer * 1.1) / 500) * 500 || offerObj.offer + 10;
    els.counterInput.value = String(suggested);
  }

  const boostedDeal = Math.round(offerObj.offer * (rg.finalMultiplier || 1)) + (rg.sideVaultCash || 0);
  els.btnDealSub.textContent =
    boostedDeal > offerObj.offer
      ? `实拿 ${formatShortMoney(boostedDeal)}（含倍率/保底）`
      : `带走 ${formatShortMoney(offerObj.offer)}`;
  els.btnNoDealSub.textContent = snap.round >= snap.totalRounds ? '终极2箱换箱' : `进入第${snap.round + 1}轮`;
}

// ================= BRIDGE: ACT 1 -> ACT 2 =================
function showBridgeModal(act1Snap) {
  act1FinalCash = Math.max(0, Number(act1Snap.finalWinnings || 0));
  const verdict = act1Snap.verdict;
  els.bridgeTitle.textContent = verdict ? verdict.title : '第一幕结算完毕！';
  els.bridgeWonVal.textContent = formatMoney(act1FinalCash);
  els.bridgePersonalVal.textContent = formatMoney(act1Snap.finalPersonalValue || 0);

  const tooBrokeForPort = act1FinalCash < 10;
  els.bridgeBailoutBox.classList.toggle('hidden', !tooBrokeForPort);
  if (tooBrokeForPort) {
    els.bridgeBailoutBox.innerHTML = `${uiIco('alert')}兜里只带出 <strong>${formatMoney(act1FinalCash)}</strong>，连码头最破的 <strong>$10 失物招领铁皮箱</strong>都拍不起！直接接受债主终局惩罚吧！`;
    els.btnGoPort.disabled = true;
    els.btnGoPort.innerHTML = `${uiIco('alert')}本金不足 $10，无法进入集装箱港口`;
    els.btnEvacAfterAct1.className = 'gold-btn full lg';
    els.btnEvacAfterAct1.innerHTML = `${uiIco('flag')}认命结算 · 查看 20 档还债结局`;
  } else {
    els.btnGoPort.disabled = false;
    els.btnGoPort.innerHTML = `${uiIco('ship')}带着 ${formatMoney(act1FinalCash)} 杀入港口 · 拍集装箱冲百万！`;
    els.btnEvacAfterAct1.className = 'ghost-btn full';
    els.btnEvacAfterAct1.innerHTML = `${uiIco('flag')}不赌了，直接结算看 20 档热梗结局`;
  }

  const rank = getTwentyTierRank(act1FinalCash);
  const gapStr =
    act1FinalCash >= MILLION_TARGET
      ? `你已凑齐 <strong>$1,000,000</strong> 还清全部债务（当前 <strong>${rank.badge}</strong>）！可直接撤离封神，或去港口再冲 190 万神豪档！`
      : tooBrokeForPort
      ? `你在第一幕输得底朝天，目前停在 <strong>${rank.badge}（${rank.title}）</strong>，港口保安已经拒绝你入场竞拍……`
      : `目前暂列 <strong>${rank.badge}（${rank.title}）</strong>，距还清 $1,000,000 债务还差 <strong>${formatMoney(rank.toMillion)}</strong>！你的全部第一幕奖金将原封不动作为港口竞拍本金！`;
  els.bridgeTeaser.innerHTML = gapStr;
  els.bridgeOverlay.classList.remove('hidden');
}

// ================= ACT 2: PORT CONTAINER WARS =================
function enterAct2Port(startingCash) {
  currentAct = 2;
  els.bridgeOverlay.classList.add('hidden');
  document.body.classList.remove('act-1', 'mood-banker');
  document.body.classList.add('act-2');
  els.act1View.classList.add('hidden');
  els.act2View.classList.remove('hidden');
  els.hudActPill.textContent = '港口直播';

  portEngine = new ContainerWarsEngine({
    startingCash,
    seed: initialSeed ? initialSeed + 777 : null,
  });

  audio.setTrack('STAGE');
  audio.sfxAuctionGavel();
  fx.burstGold(28);
  bumpLiveViewers(11.8);

  // 全流程切入第二幕美式电视直播版 UI（零规则改动，离场接回 20 档结局）
  act2Tv.enter(portEngine, {
    audio,
    onLeave: (cash) => {
      showTwentyTierVerdict(cash);
    },
    onRestart: () => {
      restartWholeGame(engine.mode);
    },
  });
}

function stopGavelTimer() {
  if (gavelTimerId) {
    clearInterval(gavelTimerId);
    gavelTimerId = null;
  }
}

function startGavelTimer() {
  stopGavelTimer();
  gavelRemainingMs = GAVEL_TOTAL_MS;
  updateGavelBar();
  gavelTimerId = window.setInterval(() => {
    gavelRemainingMs -= 100;
    if (gavelRemainingMs <= 0) {
      gavelRemainingMs = 0;
      updateGavelBar();
      stopGavelTimer();
      handleHammerDrop();
      return;
    }
    updateGavelBar();
  }, 100);
}

function updateGavelBar() {
  const pct = Math.max(0, Math.min(100, (gavelRemainingMs / GAVEL_TOTAL_MS) * 100));
  els.gavelFill.style.width = `${pct}%`;
  els.gavelCountdownNum.textContent = `${(gavelRemainingMs / 1000).toFixed(1)}s`;
}

let armedPortTool = null; // null | 'shake' | 'polish' | 'insure'

function renderPortHeckle(heckle, boxEl, tagEl, textEl) {
  if (!boxEl || !tagEl || !textEl) return;
  if (!heckle) {
    boxEl.classList.add('hidden');
    return;
  }
  boxEl.classList.remove('hidden', 'stance-shake', 'stance-provoke');
  boxEl.classList.add(heckle.stance === 'provoke' ? 'stance-provoke' : 'stance-shake');
  tagEl.textContent = heckle.tag || '同行干扰';
  textEl.textContent = `${heckle.who}：${heckle.text}`;
}

function renderAct2(snap) {
  updateMillionProgressHud(snap.cash, true);
  els.portCashVal.textContent = formatMoney(snap.cash);
  els.portCountVal.textContent = `${snap.containersCleared} / ${snap.maxContainers} 柜`;
  els.portBailoutNote.classList.toggle('hidden', !snap.bailoutGranted || snap.containersCleared > 0);

  if (snap.phase !== 'UNBOXING') armedPortTool = null;

  // Update Act 2 Port Roguelike HUD Strip
  const mut = snap.activeContainer?.mutator;
  els.portMutatorChip.textContent = mut ? `词条：${mut.name}` : '词条：待选柜';
  els.portMutatorChip.title = mut ? mut.desc : '每座靠港货柜都有独特肉鸽词条';
  els.portStreakChip.textContent = `连赚 ×${snap.profitStreak || 0}`;
  els.portStreakChip.classList.toggle('boosted', (snap.profitStreak || 0) >= 2);
  const pRelics = snap.portRelics || [];
  els.portRelicChip.textContent = `港遗物 ×${pRelics.length}`;
  els.portRelicChip.title =
    pRelics.length > 0
      ? pRelics.map((r) => `【${r.name}】${r.desc}`).join('\n')
      : '每清完 1 柜可 3 选 1 港口肉鸽遗物';

  // Render Live Rival Heckling into Bottom-Left Live Stream & Danmaku!
  const showHeckle = snap.phase === 'BIDDING' || snap.phase === 'UNBOXING';
  renderPortHeckle(showHeckle ? snap.rivalHeckle : null, els.portHeckleBox, els.portHeckleTag, els.portHeckleText);
  if (showHeckle && snap.rivalHeckle && snap.rivalHeckle.text !== renderAct2._lastHeckleText) {
    renderAct2._lastHeckleText = snap.rivalHeckle.text;
    pushLiveComment(2, {
      badge: snap.rivalHeckle.who,
      text: snap.rivalHeckle.text,
      kind: snap.rivalHeckle.stance === 'provoke' ? 'rival' : 'shake',
      alsoDanmaku: true,
    });
  }

  // Switch active port sub-panel
  els.portSelectPanel.classList.toggle('hidden', snap.phase !== 'SELECT_CONTAINER');
  els.portBidPanel.classList.toggle('hidden', snap.phase !== 'BIDDING');
  els.portUnboxPanel.classList.toggle('hidden', snap.phase !== 'UNBOXING' && snap.phase !== 'INTERRUPT_OFFER');
  els.portSummaryPanel.classList.toggle('hidden', snap.phase !== 'CONTAINER_SUMMARY');

  if (snap.phase === 'SELECT_CONTAINER') {
    stopGavelTimer();
    audio.setTrack('STAGE');
    renderPortLineup(snap);
  } else if (snap.phase === 'BIDDING') {
    renderPortBidding(snap);
  } else if (snap.phase === 'UNBOXING' || snap.phase === 'INTERRUPT_OFFER') {
    stopGavelTimer();
    renderPortUnboxing(snap);
  } else if (snap.phase === 'CONTAINER_SUMMARY') {
    stopGavelTimer();
    renderPortSummary(snap);
  }
}

function renderPortLineup(snap) {
  els.portLineupList.innerHTML = '';

  const btnRefresh = document.getElementById('btn-refresh-lineup');
  if (btnRefresh) {
    const left = snap.lineupRefreshesLeft ?? 0;
    btnRefresh.textContent = left > 0 ? `换一批 (剩${left}次)` : '已换完 (0次)';
    btnRefresh.disabled = left <= 0 || snap.phase !== 'SELECT_CONTAINER';
  }

  if (snap.containersCleared >= snap.maxContainers || !snap.canAffordAny) {
    const notice = document.createElement('div');
    notice.className = 'summary-card';
    notice.innerHTML = `
      <h3>${
        snap.cash >= MILLION_TARGET
          ? `${uiIco('crown')}百万债务已还清 · 准备封神！`
          : !snap.canAffordAny
          ? `${uiIco('alert')}现金已不足以参与起拍`
          : `${uiIco('ship')}今日 5 轮集装箱拍卖全部结束`
      }</h3>
      <p class="sum-comment">当前总现金 <strong>${formatMoney(snap.cash)}</strong>，准备揭晓 20 档抽象还债 × 热梗结局！</p>
      <button id="btn-force-verdict" class="gold-btn full lg">${uiIco('flag')}进入 20 档终极结局结算！</button>
    `;
    els.portLineupList.appendChild(notice);
    notice.querySelector('#btn-force-verdict').addEventListener('click', () => showTwentyTierVerdict(snap.cash));
    els.portHostLine.textContent = '港口本场拍卖收官！快看看你是还清上岸，还是喜提债主非人惩罚吧～';
    return;
  }

  for (const entry of snap.offerLineup) {
    const card = document.createElement('div');
    card.className = `container-card tier-${entry.grade || 'silver'} ${entry.canAfford ? '' : 'locked'}`;
    card.innerHTML = `
      <div class="cc-top">
        <img src="./assets/container_closed.png" alt="${entry.theme.name}" class="cc-thumb" />
        <div class="cc-info">
          <div class="cc-title-row">
            <span class="cc-name">${originTag(entry.theme.flag)}${entry.theme.name}</span>
            <span class="cc-tier tier-badge-${entry.grade || 'silver'}">${entry.gradeLabel || entry.theme.tierLabel}</span>
          </div>
          <div class="cc-range-pill">预估货值区间 <strong>${entry.priceRangeLabel || entry.theme.riskTag}</strong></div>
          ${
            entry.mutator
              ? `<div class="cc-mutator-pill" title="${entry.mutator.desc}">【${entry.mutator.name}】${entry.mutator.badge}</div>`
              : ''
          }
          <div class="cc-bid-meta">编号 ${entry.serial} · 起拍 <strong>${formatMoney(entry.startBid)}</strong>（+${formatMoney(entry.bidStep)}/档）</div>
        </div>
      </div>
      <div class="cc-clues">
        ${entry.theme.clues.map((cl) => `<span>${uiIco('scan')}${cl}</span>`).join('')}
      </div>
      <button class="${entry.canAfford ? 'gold-btn' : 'ghost-btn'} full" data-slot="${entry.slotIndex}" ${entry.canAfford ? '' : 'disabled'}>
        ${
          entry.canAfford
            ? `${uiIco('gavel')}举牌竞拍（起拍 ${formatMoney(entry.startBid)}）`
            : `现金不足（需 ${formatMoney(entry.startBid)}）`
        }
      </button>
    `;
    const btn = card.querySelector('button');
    if (entry.canAfford) {
      btn.addEventListener('click', () => {
        audio.sfxAuctionGavel();
        const next = portEngine.startBiddingForSlot(entry.slotIndex);
        els.portHostLine.textContent = `[${entry.theme.flag}] ${entry.theme.name} 正式开拍！别被老马和一菲吓住，倒计时结束前领跑就能拍下！`;
        renderAct2(next);
        startGavelTimer();
      });
    }
    els.portLineupList.appendChild(card);
  }
}

function renderPortBidding(snap) {
  const ac = snap.activeContainer;
  if (!ac) return;
  els.bidThemeTitle.innerHTML = `${originTag(ac.theme.flag)}${ac.theme.name}`;
  els.bidSerialTag.textContent = ac.serial;
  els.bidCluesList.innerHTML = ac.theme.clues.map((c) => `<span>• ${c}</span>`).join('');
  els.bidCurrentVal.textContent = formatMoney(snap.currentBid);

  const isPlayerLeading = snap.highestBidder === 'player';
  const rival = RIVAL_BIDDERS.find((r) => r.id === snap.highestBidder);
  els.bidLeaderName.innerHTML = isPlayerLeading
    ? `${uiIco('crown')}你（领跑！）`
    : rival
    ? rival.name
    : '对手';
  els.bidLeaderName.style.color = isPlayerLeading ? '#5eead4' : '#ff6b81';

  els.gavelStatusText.innerHTML = isPlayerLeading
    ? `${uiIco('crown')}你正领跑！撑到 0s 或直接催促落锤！`
    : `${uiIco('alert')}对手领跑中！快加价抢回来！`;

  els.bidFeed.innerHTML = snap.biddingLog
    .map(
      (m) =>
        `<div class="bid-msg ${m.isPlayer ? 'player' : m.rivalId ? 'rival' : ''}"><strong>${m.speaker}：</strong>${m.text}</div>`
    )
    .join('');
  els.bidFeed.scrollTop = els.bidFeed.scrollHeight;

  const step1 = ac.bidStep;
  const step2 = ac.bidStep * 2;
  els.btnBid1x.textContent = `+${formatShortMoney(step1)} 加价`;
  els.btnBid2x.textContent = `+${formatShortMoney(step2)} 猛砸`;
  els.btnBid1x.disabled = snap.currentBid + step1 > snap.cash;
  els.btnBid2x.disabled = snap.currentBid + step2 > snap.cash;
  els.btnBidHammer.classList.toggle('hidden', !isPlayerLeading);
}

function handlePlayerBid(mult) {
  if (!portEngine) return;
  audio.sfxAuctionBid();
  const res = portEngine.playerBid(mult);
  if (!res.ok) {
    els.portHostLine.textContent = res.reason;
    return;
  }
  renderAct2(res.snapshot);
  if (res.rivalCountered) {
    triggerShake();
    els.portHostLine.textContent = `${res.rival.name} 杀出来抢价了！再顶一手还是见势撤退？`;
  } else {
    els.portHostLine.textContent = `漂亮！全场一片安静——倒计时结束或点“立刻落锤”就能拿下这只柜子！`;
  }
  startGavelTimer();
}

async function handleHammerDrop() {
  if (!portEngine || portEngine.phase !== 'BIDDING') return;
  stopGavelTimer();
  audio.sfxAuctionGavel();
  const { won, snapshot } = portEngine.resolveHammer();
  if (won) {
    audio.sfxPadlockUnlock();
    await cutin.play('CONTAINER_UNLOCK', {
      headline: `${snapshot.activeContainer.theme.flag} 剪锁开柜！`,
      sub: `以 ${formatMoney(snapshot.activeContainer.paidBid)} 拍下 ${snapshot.activeContainer.theme.name}`,
    });
    fx.burstGold(36);
    els.portHostLine.textContent = `落锤成交！！大门拉开，快和玲奈一起解开铁链密码箱吧！`;
  } else {
    els.portHostLine.textContent = `被对手抢走了！没关系，码头刚又吊来三只全新的神秘集装箱！`;
  }
  renderAct2(snapshot);
}

function updateItemModalPnlBar(projectedExtraEarned = 0, labelPrefix = '本柜实时盈亏') {
  if (!portEngine || !portEngine.activeContainer) {
    els.itemModalPnlBar.classList.add('hidden');
    return;
  }
  const paid = Math.max(1, portEngine.activeContainer.paidBid || 1);
  const earned = portEngine.earnedInContainer + projectedExtraEarned;
  const net = earned - paid;
  const recoverPct = Math.round((earned / paid) * 100);
  const roiPct = Math.round((net / paid) * 100);

  els.itemModalPnlBar.classList.remove('hidden', 'is-loss', 'is-profit');
  if (net >= 0) {
    els.itemModalPnlBar.classList.add('is-profit');
    els.itemModalPnlStatus.textContent = `${labelPrefix}：血赚 +${formatMoney(net)}！`;
    els.itemModalPnlRoi.textContent = `净赚 +${roiPct}%`;
  } else {
    els.itemModalPnlBar.classList.add('is-loss');
    els.itemModalPnlStatus.textContent = `${labelPrefix}：仍亏 -${formatMoney(Math.abs(net))}（差 ${formatMoney(Math.abs(net))} 回本）`;
    els.itemModalPnlRoi.textContent = `已回本 ${recoverPct}%`;
  }
}

function renderPortUnboxing(snap) {
  const ac = snap.activeContainer;
  if (!ac) return;
  const paid = Math.max(1, ac.paidBid || 1);
  const net = snap.earnedInContainer - paid;
  const recoverPct = Math.max(0, Math.round((snap.earnedInContainer / paid) * 100));
  const roiPct = Math.round((net / paid) * 100);

  els.unboxPaidVal.textContent = `-${formatMoney(paid)}`;
  els.unboxEarnedVal.textContent = `+${formatMoney(snap.earnedInContainer)}`;
  els.unboxNetVal.textContent = `${net >= 0 ? '+' : '-'}${formatMoney(Math.abs(net))}`;
  els.unboxNetVal.className = net >= 0 ? 'pos-text' : 'neg-text';

  // Always-Visible Live Warehouse Break-Even & Profit Gauge!
  els.unboxProfitBanner.classList.remove('is-loss', 'is-even', 'is-profit');
  if (net > 0) {
    els.unboxProfitBanner.classList.add('is-profit');
    els.unboxProfitStatus.textContent = `正在血赚！当前已净赚 +${formatMoney(net)}（继续撬全是纯利）`;
    els.unboxProfitPct.textContent = `赚 +${roiPct}%`;
  } else if (net === 0) {
    els.unboxProfitBanner.classList.add('is-even');
    els.unboxProfitStatus.textContent = '刚好回本！接下来每拆 1 件都是纯赚！';
    els.unboxProfitPct.textContent = '回本 100%';
  } else {
    els.unboxProfitBanner.classList.add('is-loss');
    els.unboxProfitStatus.textContent = `暂未回本 · 还差 ${formatMoney(Math.abs(net))} 回本`;
    els.unboxProfitPct.textContent = `已回本 ${recoverPct}%`;
  }
  els.unboxBreakevenFill.style.width = `${Math.min(100, recoverPct)}%`;

  const leftCount = snap.items.filter((x) => !x.opened).length;
  const tools = snap.tools || { shake: 0, polish: 0, insure: 0 };
  const canUseTool = snap.phase === 'UNBOXING' && leftCount > 0;
  els.toolShakeCnt.textContent = `×${tools.shake}`;
  els.toolPolishCnt.textContent = `×${tools.polish}`;
  els.toolInsureCnt.textContent = `×${tools.insure}`;
  els.btnToolShake.disabled = !canUseTool || tools.shake <= 0;
  els.btnToolPolish.disabled = !canUseTool || tools.polish <= 0;
  els.btnToolInsure.disabled = !canUseTool || tools.insure <= 0;
  els.btnToolShake.classList.toggle('armed', armedPortTool === 'shake');
  els.btnToolPolish.classList.toggle('armed', armedPortTool === 'polish');
  els.btnToolInsure.classList.toggle('armed', armedPortTool === 'insure');

  // Show Finale Double-Down Gamble when ONLY 1 sealed crate remains!
  const canFinaleBet = snap.phase === 'UNBOXING' && leftCount === 1 && !snap.finaleDoubleBetArmed;
  els.btnPortFinaleBet.classList.toggle('hidden', !canFinaleBet);
  if (canFinaleBet) {
    const estStake = Math.max(10, Math.round((ac.paidBid * 0.1) / 10) * 10);
    els.btnPortFinaleBet.innerHTML = `${uiIco('dice')}赌狗压轴翻倍！押 ${formatMoney(estStake)} 让最后 1 箱价值 ×2！`;
  }

  els.unboxPrompt.classList.toggle('tool-armed', Boolean(armedPortTool || snap.finaleDoubleBetArmed));
  if (armedPortTool === 'shake') {
    els.unboxPrompt.innerHTML = `${uiIco('scan')}X光透视已就绪：点击任意未拆货箱，直接透视真实估价区间！`;
  } else if (armedPortTool === 'polish') {
    els.unboxPrompt.innerHTML = `${uiIco('flame')}黑市精修已就绪：点击未拆货箱打蜡翻新（非废品变现 +45%）！`;
  } else if (armedPortTool === 'insure') {
    els.unboxPrompt.innerHTML = `${uiIco('lock')}假货险已就绪：点击任意未拆木箱投保（开出垃圾理赔 30% 成本）！`;
  } else if (snap.finaleDoubleBetArmed) {
    els.unboxPrompt.innerHTML = `${uiIco('flame')}压轴翻倍赌注已锁定！深呼吸撬开最后 1 件包裹，价值直接 ×2！！`;
  } else {
    const mutTip = ac.mutator ? ` · 词条【${ac.mutator.name}】` : '';
    els.unboxPrompt.textContent = `还有 ${leftCount} 件未拆神秘货物${mutTip}，可用下方肉鸽道具或直接撬开！`;
  }

  els.unboxCratesGrid.innerHTML = '';
  for (const it of snap.items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `crate-card ${it.opened ? `opened rarity-${it.rarity}` : ''}${!it.opened && it.xrayGlow ? ' xray-glow' : ''}`;
    btn.disabled = it.opened || snap.phase !== 'UNBOXING';
    if (it.opened) {
      const subTag = it.soldToInterrupter
        ? `${uiIco('cash')}已卖给询价者`
        : it.cashedOutEarly
        ? `${uiIco('flame')}见高就抛变现`
        : it.wrap;
      btn.innerHTML = `
        <img src="${it.image}" class="crate-thumb-img" alt="${it.name}" />
        <span class="crate-sub">${subTag}</span>
        <span class="crate-wrap">${it.name}</span>
        <span class="crate-val">${formatMoney(it.payout ?? it.value)}</span>
      `;
    } else {
      const miniTags = [];
      if (it.xrayGlow) miniTags.push('<span class="crate-mini-tag xray">X光金货</span>');
      if (it.scanRange?.label) {
        miniTags.push(`<span class="crate-mini-tag ${it.shakenTag === 'heavy' ? 'heavy' : 'light'}">透视 ${it.scanRange.label}</span>`);
      } else if (it.shakenTag === 'heavy') {
        miniTags.push('<span class="crate-mini-tag heavy">高价信号</span>');
      } else if (it.shakenTag === 'light') {
        miniTags.push('<span class="crate-mini-tag light">低价信号</span>');
      }
      if (it.polished) miniTags.push('<span class="crate-mini-tag polish">已精修</span>');
      if (it.insured) miniTags.push('<span class="crate-mini-tag insure">已投保</span>');
      btn.innerHTML = `
        ${miniTags.length ? `<span class="crate-badges-row">${miniTags.join('')}</span>` : ''}
        <img src="./assets/ui_crate_sealed.png" class="crate-prop-img" alt="铁链密码木箱" />
        <span class="crate-wrap">${it.wrap}</span>
        <span class="crate-sub">${uiIco('lock')}${armedPortTool ? '点击施加道具' : '点击解扣开箱'}</span>
      `;
      btn.addEventListener('click', () => handleOpenCrate(it.id));
    }
    els.unboxCratesGrid.appendChild(btn);
  }
}

let activeAppraisal = null; // { item, revealedCount, revealedTiles: Set, historyValues: [], settled: false }

function renderAppraisalSparkline(values) {
  const svg = els.appraisalSparkline;
  if (!svg || !values.length) return;
  const W = 260;
  const H = 44;
  const padX = 16;
  const padY = 8;
  const minV = Math.min(...values) * 0.85;
  const maxV = Math.max(...values, minV + 10) * 1.08;
  const span = Math.max(1, maxV - minV);

  const pts = values.map((v, idx) => {
    const x = padX + (idx / 3) * (W - padX * 2);
    const y = H - padY - ((v - minV) / span) * (H - padY * 2);
    return { x, y, v };
  });

  const lineStr = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  const prev = pts.length >= 2 ? pts[pts.length - 2] : null;
  const strokeCol = prev && last.v < prev.v ? '#ff6b81' : '#5eead4';

  const dotsHtml = pts
    .map(
      (p, i) => `
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${i === pts.length - 1 ? 4.5 : 3}"
          fill="${i === pts.length - 1 ? '#ffd369' : strokeCol}" stroke="#080c18" stroke-width="1.5" />
      `
    )
    .join('');

  svg.innerHTML = `
    <line x1="${padX}" y1="${H - padY}" x2="${W - padX}" y2="${H - padY}" stroke="rgba(255,255,255,0.12)" stroke-dasharray="3,3" />
    ${pts.length >= 2 ? `<polyline points="${lineStr}" fill="none" stroke="${strokeCol}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />` : ''}
    ${dotsHtml}
  `;
}

function togglePortTool(type) {
  if (!portEngine || portEngine.phase !== 'UNBOXING') return;
  const snap = portEngine.getSnapshot();
  if ((snap.tools?.[type] || 0) <= 0) return;
  audio.sfxCaseLatch();
  armedPortTool = armedPortTool === type ? null : type;
  renderAct2(snap);
}

function handleOpenCrate(itemId) {
  if (!portEngine) return;
  if (armedPortTool) {
    const tool = armedPortTool;
    armedPortTool = null;
    const res =
      tool === 'shake'
        ? portEngine.useToolShake(itemId)
        : tool === 'polish'
        ? portEngine.useToolPolish(itemId)
        : portEngine.useToolInsure(itemId);
    if (!res.ok) {
      els.portHostLine.textContent = res.reason;
      renderAct2(portEngine.getSnapshot());
      return;
    }
    audio.sfxPadlockUnlock();
    fx.burstGold(22);
    els.portHostLine.textContent = res.message;
    renderAct2(res.snapshot);
    return;
  }
  audio.sfxCratePry();
  const res = portEngine.openMysteryItem(itemId, { autoSettle: false });
  pendingInterruptAfterItem = Boolean(res.triggeredInterrupt);
  if (res.portRogueEvent) els.portHostLine.textContent = res.portRogueEvent;
  renderAct2(res.snapshot);
  showItemRevealModal(res.openedItem, res.requiresAppraisal, res.snapshot?.rivalHeckle || null);
}

function showItemRevealModal(item, isProgressive = false, rivalHeckle = null) {
  if (twistTimerId) {
    clearTimeout(twistTimerId);
    twistTimerId = null;
  }
  activeAppraisal = null;

  els.itemWrapTag.textContent = `玲奈撬开：${item.wrap}`;
  els.itemArtImg.src = item.image;
  els.itemArtImg.alt = item.name;
  els.itemRevealOverlay.classList.remove('hidden');
  els.btnItemCashout.classList.add('hidden');
  els.btnItemContinue.disabled = false;
  renderPortHeckle(rivalHeckle, els.appraisalHeckleBox, els.appraisalHeckleTag, els.appraisalHeckleText);
  updateItemModalPnlBar(0, isProgressive ? '鉴宝前本柜盈亏' : '本柜实时盈亏');

  if (isProgressive && item.appraisalSteps) {
    // 4-Tile Progressive Piece-by-Piece Appraisal with Live Valuation Fluctuation & Early Cash-Out!
    activeAppraisal = {
      item,
      revealedCount: 0,
      revealedTiles: new Set(),
      historyValues: [],
      settled: false,
    };

    els.itemTwistBanner.innerHTML = `${uiIco('flame')}稀有珍品！一块一块揭晓 · 估值随揭晓剧烈波动！`;
    els.itemTwistBanner.classList.remove('hidden');
    els.itemRarityRibbon.innerHTML =
      item.rarity === 'legend'
        ? `${uiIco('crown')}传说鉴宝`
        : item.rarity === 'epic'
        ? `${uiIco('flame')}史诗鉴宝`
        : `${uiIco('scan')}稀有鉴宝`;
    els.itemRarityRibbon.classList.remove('hidden');
    els.itemPuzzleGrid.classList.remove('hidden');
    els.appraisalChartWrap.classList.remove('hidden');
    els.appraisalTrendTag.className = '';
    els.appraisalTrendTag.textContent = '点击任意封印块，揭开 1/4 真容！';
    els.appraisalSparkline.innerHTML = '';

    // Reset all 4 puzzle tiles
    const tiles = els.itemPuzzleGrid.querySelectorAll('.puzzle-tile');
    const labels = ['外观品相', '工艺细节', '暗标排查', '权威终检'];
    tiles.forEach((t, idx) => {
      t.classList.remove('revealed');
      t.innerHTML = `<span>${['①', '②', '③', '④'][idx]}</span><small>${labels[idx]}</small>`;
    });

    els.itemNameVal.innerHTML = `${uiIco('scan')}神秘珍品待逐块揭晓 (0 / 4)`;
    els.itemNoteVal.textContent = '点上方 4 块封印逐块显露图样！中途估值飙高时可选择「见高就抛」或硬赌最后一块！';
    els.btnItemContinue.innerHTML = `${uiIco('scan')}揭开第 1 / 4 块封印`;

    // Show locked waiting padlock until tile 1 is clicked
    act2SlotVault.clearAll();
    document.getElementById('act2-slot-mount').innerHTML = `
      <div class="slot-vault-chassis">
        <div class="vault-padlock-cover">
          <img src="./assets/ui_padlock_dial.png" class="vault-padlock-img" alt="鉴宝锁" />
          <span class="vault-padlock-txt">点上方封印块 · 开始逐块估价</span>
        </div>
      </div>
    `;
    return;
  }

  // Standard / Trash immediate artwork + Slot-Vault reveal
  els.itemTwistBanner.classList.add('hidden');
  els.itemRarityRibbon.classList.add('hidden');
  els.itemPuzzleGrid.classList.add('hidden');
  els.appraisalChartWrap.classList.add('hidden');

  els.itemNameVal.innerHTML = `${uiIco('lock')}密码锁解码鉴定中…`;
  els.itemNoteVal.textContent = '玲奈撬开铁链，估价滚轮开始高速转动！';
  els.btnItemContinue.innerHTML = `${uiIco('flame')}轻点加速定格`;

  const isHighStakes = item.rarity === 'legend' || item.rarity === 'epic' || item.value >= 10000;
  act2SlotVault.spinToAmount(item.value, {
    dramatic: isHighStakes,
    onDone: () => {
      els.itemNameVal.textContent = item.name;
      els.itemNoteVal.textContent = item.note;
      els.btnItemContinue.textContent = '收入囊中 · 继续拆箱';
      if (item.rarity === 'trash') {
        audio.sfxRevealMega();
        triggerShake();
      } else {
        audio.sfxRevealLow();
      }
    },
  });
}

function revealAppraisalTile(tileIndex = null) {
  if (!activeAppraisal || activeAppraisal.settled) return;
  if (act2SlotVault.running) {
    act2SlotVault.fastFinish();
    return;
  }

  const { item, revealedTiles } = activeAppraisal;
  const tiles = [...els.itemPuzzleGrid.querySelectorAll('.puzzle-tile')];
  let chosenIdx = tileIndex;
  if (chosenIdx === null || revealedTiles.has(chosenIdx)) {
    chosenIdx = [0, 1, 2, 3].find((i) => !revealedTiles.has(i));
  }
  if (chosenIdx === undefined) return;

  revealedTiles.add(chosenIdx);
  if (tiles[chosenIdx]) tiles[chosenIdx].classList.add('revealed');

  const stepIdx = activeAppraisal.revealedCount; // 0, 1, 2, 3
  activeAppraisal.revealedCount++;
  const step = item.appraisalSteps[stepIdx];
  const prevVal =
    activeAppraisal.historyValues.length > 0
      ? activeAppraisal.historyValues[activeAppraisal.historyValues.length - 1]
      : null;
  activeAppraisal.historyValues.push(step.value);
  renderAppraisalSparkline(activeAppraisal.historyValues);

  const isFinalStep = activeAppraisal.revealedCount >= 4;
  if (step.mood === 'drop') {
    audio.sfxRevealMega();
    triggerShake();
  } else if (step.mood === 'hot' || step.mood === 'jackpot') {
    audio.sfxOverdriveSiren();
    fx.burstGold(isFinalStep ? 68 : 26);
  } else {
    audio.sfxPadlockUnlock();
  }

  // Update valuation trend badge
  if (prevVal === null) {
    els.appraisalTrendTag.className = 'surge';
    els.appraisalTrendTag.textContent = `初估 ${formatMoney(step.value)}`;
  } else {
    const diff = step.value - prevVal;
    const sign = diff >= 0 ? '+' : '-';
    els.appraisalTrendTag.className = diff >= 0 ? 'surge' : 'drop';
    els.appraisalTrendTag.innerHTML = `${diff >= 0 ? `${uiIco('flame')}暴涨` : `${uiIco('alert')}跳水`} ${sign}${formatMoney(Math.abs(diff))}`;
  }

  els.itemNameVal.innerHTML = isFinalStep
    ? `${uiIco('crown')}${item.name}`
    : `${step.pieceLabel}（已揭 ${activeAppraisal.revealedCount} / 4 块）`;
  els.itemNoteVal.textContent = step.comment;
  els.btnItemCashout.classList.add('hidden');
  els.btnItemContinue.innerHTML = `${uiIco('flame')}估价滚轮重算中…`;
  updateItemModalPnlBar(step.value, isFinalStep ? '本件入账后本柜盈亏' : '按此估价早抛 ➔ 本柜盈亏');

  act2SlotVault.spinToAmount(step.value, {
    dramatic: isFinalStep || step.mood === 'hot' || step.mood === 'drop',
    skipPadlock: stepIdx > 0,
    onDone: () => {
      if (isFinalStep) {
        // Settle final true value!
        activeAppraisal.settled = true;
        const settledRes = portEngine.settleProgressiveAppraisal(item.id, { cashedOutAtStep: null });
        pendingInterruptAfterItem = Boolean(settledRes.triggeredInterrupt);
        renderAct2(settledRes.snapshot);
        updateItemModalPnlBar(0, '本件已入账 · 本柜实时盈亏');
        els.btnItemCashout.classList.add('hidden');
        els.btnItemContinue.innerHTML = `${uiIco('cash')}确认入账 ${formatMoney(item.value)} · 继续拆箱`;
        if (item.rarity === 'legend' || item.rarity === 'epic') {
          audio.sfxTwistJackpot();
          fx.burstGold(60);
        }
      } else {
        // Show "见高就抛" early cash-out option vs revealing next piece!
        els.btnItemCashout.classList.remove('hidden');
        els.btnItemCashout.innerHTML = `${uiIco('cash')}见高就抛！按 ${formatMoney(step.value)} 立刻变现`;
        const left = 4 - activeAppraisal.revealedCount;
        els.btnItemContinue.innerHTML =
          left === 1
            ? `${uiIco('flame')}赌最后 1 块终检！（高风险高回报）`
            : `${uiIco('scan')}揭开第 ${activeAppraisal.revealedCount + 1} / 4 块封印`;
      }
    },
  });
}

function handleEarlyCashout() {
  if (!activeAppraisal || activeAppraisal.settled || activeAppraisal.revealedCount <= 0) return;
  if (act2SlotVault.running) act2SlotVault.fastFinish();

  const { item } = activeAppraisal;
  const stepIdx = activeAppraisal.revealedCount - 1;
  const cashoutVal = item.appraisalSteps[stepIdx].value;
  activeAppraisal.settled = true;

  // Reveal all remaining hidden tiles for dramatic What-If!
  els.itemPuzzleGrid.querySelectorAll('.puzzle-tile').forEach((t) => t.classList.add('revealed'));

  const res = portEngine.settleProgressiveAppraisal(item.id, { cashedOutAtStep: stepIdx });
  pendingInterruptAfterItem = Boolean(res.triggeredInterrupt);
  renderAct2(res.snapshot);
  updateItemModalPnlBar(0, '已早抛入账 · 本柜实时盈亏');

  const delta = res.appraisalDelta; // cashoutVal - trueVal
  els.btnItemCashout.classList.add('hidden');
  els.itemNameVal.innerHTML = `${uiIco('cash')}见高就抛成交：${item.name}`;

  if (delta >= 0) {
    audio.sfxDealHammer();
    fx.burstGold(56);
    els.appraisalTrendTag.className = 'surge';
    els.appraisalTrendTag.innerHTML = `${uiIco('crown')}逃顶血赚 +${formatMoney(delta)}！`;
    els.itemNoteVal.textContent = `哈哈神级逃顶！！你按 ${formatMoney(cashoutVal)} 提前抛给了场边买手，真品其实只值 ${formatMoney(item.value)}，反手净多赚 ${formatMoney(delta)}！！`;
  } else {
    audio.sfxRevealMega();
    triggerShake();
    els.appraisalTrendTag.className = 'drop';
    els.appraisalTrendTag.innerHTML = `${uiIco('alert')}卖飞少赚 ${formatMoney(Math.abs(delta))}…`;
    els.itemNoteVal.textContent = `嘶——你以 ${formatMoney(cashoutVal)} 提前抛掉了「${item.name}」，但彻底揭晓后真品高达 ${formatMoney(item.value)}……少赚了 ${formatMoney(Math.abs(delta))}！`;
  }
  els.btnItemContinue.textContent = `收下 ${formatMoney(cashoutVal)} · 继续拆箱`;
}

function closeItemRevealModal() {
  if (act2SlotVault.running) {
    act2SlotVault.fastFinish();
    return;
  }
  if (activeAppraisal && !activeAppraisal.settled) {
    // Clicking primary button during 4-tile progressive appraisal uncovers the next tile!
    revealAppraisalTile(null);
    return;
  }
  if (twistTimerId) {
    clearTimeout(twistTimerId);
    twistTimerId = null;
  }
  activeAppraisal = null;
  els.itemRevealOverlay.classList.add('hidden');
  if (!portEngine) return;
  const snap = portEngine.getSnapshot();

  if (pendingInterruptAfterItem && snap.phase === 'INTERRUPT_OFFER' && snap.activeInterrupt) {
    pendingInterruptAfterItem = false;
    showInterruptModal(snap.activeInterrupt);
    return;
  }

  renderAct2(snap);
}

async function showInterruptModal(intr) {
  audio.setTrack('BANKER');
  audio.sfxInterruptAlert();
  triggerShake();

  await cutin.play('INTRUDER_ALERT', {
    who: intr.interrupter.name,
    avatar: intr.interrupter.avatar,
    headline: '慢着！有人来问要不要卖！',
    sub: `${intr.interrupter.name} 突然闯入开价 ${formatMoney(intr.offer)}`,
  });

  if (!portEngine || portEngine.phase !== 'INTERRUPT_OFFER') return;

  els.intrAvatar.src = intr.interrupter.avatar;
  els.intrName.textContent = intr.interrupter.name;
  els.intrRole.textContent = intr.interrupter.role;
  els.intrQuote.textContent = intr.quote;
  els.intrTargetDesc.textContent =
    intr.mode === 'single'
      ? `单独买断未拆盲盒「${intr.targetWrap}」`
      : `打包买断剩下全部 ${intr.targetCount} 件未拆盲盒`;
  els.intrOfferVal.textContent = formatMoney(intr.offer);
  if (portEngine && portEngine.activeContainer) {
    const paid = portEngine.activeContainer.paidBid || 1;
    const afterNet = portEngine.earnedInContainer + intr.offer - paid;
    els.intrPnlPreview.classList.toggle('is-loss', afterNet < 0);
    els.intrPnlPreview.textContent =
      afterNet >= 0
        ? `接受买断 ➔ 本柜立刻锁盈 +${formatMoney(afterNet)}（赚 +${Math.round((afterNet / paid) * 100)}%）`
        : `接受买断 ➔ 本柜仍亏 -${formatMoney(Math.abs(afterNet))}（提前止损）`;
  }
  const pronoun = intr.interrupter.id === 'yifei' ? '她' : '他';
  els.btnIntrAccept.innerHTML = `${uiIco('cash')}卖给${pronoun}！立刻变现 ${formatMoney(intr.offer)}`;
  els.interruptOverlay.classList.remove('hidden');
}

function handleInterruptDecision(accept) {
  if (!portEngine) return;
  const { soldOutcome, snapshot } = portEngine.resolveInterrupt(accept);
  els.interruptOverlay.classList.add('hidden');
  audio.setTrack('STAGE');

  if (soldOutcome.accepted) {
    audio.sfxDealHammer();
    fx.burstGold(36);
    const delta = soldOutcome.delta;
    els.portHostLine.textContent =
      delta >= 0
        ? `哈哈血赚！！你以 ${formatMoney(soldOutcome.offer)} 卖掉「${soldOutcome.itemName}」（实际只值 ${formatMoney(soldOutcome.actualValue)}），反手净赚 ${formatMoney(delta)}！`
        : `嘶——你以 ${formatMoney(soldOutcome.offer)} 卖掉了「${soldOutcome.itemName}」，但里面实际藏着 ${formatMoney(soldOutcome.actualValue)}……卖飞了！`;
  } else {
    audio.sfxGlassSlam();
    els.portHostLine.textContent = `霸气拒绝询价！剩下的神秘箱子全部由你亲手撬开！`;
  }
  renderAct2(snapshot);
}

function renderPortSummary(snap) {
  const last = snap.history[snap.history.length - 1];
  if (!last) return;
  const isProfit = last.profit >= 0;

  // Show post-buyout remaining items reveal so player sees whether selling to interrupter made or lost money!
  const soldRevealBox = document.getElementById('sum-sold-reveal');
  if (soldRevealBox) {
    const rev = snap.lastSoldReveal;
    if (rev && rev.accepted && Array.isArray(rev.revealedItems) && rev.revealedItems.length > 0) {
      const wonDeal = rev.delta >= 0;
      soldRevealBox.classList.remove('hidden');
      soldRevealBox.innerHTML = `
        <div class="ssr-head ${wonDeal ? 'ssr-win' : 'ssr-loss'}">
          <span>卖给 ${rev.buyerName} 真相揭晓</span>
          <strong>${wonDeal ? `血赚 +${formatMoney(rev.delta)}（卖给冤大头！）` : `血亏卖飞 -${formatMoney(Math.abs(rev.delta))}（里面有大货！）`}</strong>
        </div>
        <div class="ssr-meta">你卖出 ${formatMoney(rev.offer)} vs 剩余真货总值 ${formatMoney(rev.actualValue)}</div>
        <div class="ssr-grid">
          ${rev.revealedItems
            .map(
              (it) => `<div class="ssr-item rarity-${it.rarity}">
                <img src="${it.image}" alt="${it.name}" />
                <span class="ssr-name">${it.name}</span>
                <b>${formatMoney(it.value)}</b>
              </div>`
            )
            .join('')}
        </div>
      `;
    } else {
      soldRevealBox.classList.add('hidden');
      soldRevealBox.innerHTML = '';
    }
  }
  els.sumBadge.innerHTML = isProfit
    ? `${uiIco('flame')}本柜血赚翻盘！`
    : `${uiIco('alert')}本柜踩坑亏本`;
  els.sumTitle.innerHTML = `${originTag(last.flag)}${last.themeName}（${last.serial}）`;
  els.sumPaid.textContent = `-${formatMoney(last.paidBid)}`;
  els.sumEarned.textContent = `+${formatMoney(last.earned)}`;
  els.sumProfit.textContent = `${isProfit ? '+' : '-'}${formatMoney(Math.abs(last.profit))}`;
  els.sumProfit.className = isProfit ? 'pos-text' : 'neg-text';

  if (snap.cash >= MILLION_TARGET) {
    const curRank = getTwentyTierRank(snap.cash);
    els.sumComment.textContent = `恭喜上岸！！你的总现金已飙升至 ${formatMoney(snap.cash)}，已还清 $1,000,000 债务（当前 ${curRank.badge}）！继续冲下一 10 万神豪档，还是直接带钱撤离？`;
    const canContinue = snap.containersCleared < snap.maxContainers && snap.cash >= 10;
    els.btnNextContainer.classList.toggle('hidden', !canContinue);
    els.btnNextContainer.innerHTML = `${uiIco('ship')}已还清债！继续冲下一 10 万神豪档！`;
    els.btnSummaryEvac.innerHTML = `${uiIco('crown')}立即撤离 · 领取 ${curRank.badge}！`;
    els.btnSummaryEvac.className = 'gold-btn full lg';
  } else {
    els.sumComment.textContent = isProfit
      ? `元莹：“这一柜净赚 ${formatMoney(last.profit)}！现在现金 ${formatMoney(snap.cash)}，趁手感滚烫继续拍下一柜还债？”`
      : `元莹：“哎呀这柜倒贴了 ${formatMoney(Math.abs(last.profit))}……别慌，再不翻盘债主就要喂你吃辣椒啦！”`;
    const canContinue = snap.containersCleared < snap.maxContainers && snap.cash >= 10;
    els.btnNextContainer.classList.toggle('hidden', !canContinue);
    els.btnNextContainer.innerHTML = `${uiIco('ship')}继续拍下一柜冲百万！`;
    els.btnSummaryEvac.innerHTML = `${uiIco('flag')}见好就收 · 带 ${formatMoney(snap.cash)} 结算结局`;
    els.btnSummaryEvac.className = 'emerald-outline-btn full';
  }
}

// ================= 20-TIER DEBT PUNISHMENT × MEME RICH VERDICT OVERLAY =================
function showTwentyTierVerdict(finalCash) {
  stopGavelTimer();
  act1Tv.hide();
  act2Tv.cleanup();
  els.bridgeOverlay.classList.add('hidden');
  els.interruptOverlay.classList.add('hidden');
  els.itemRevealOverlay.classList.add('hidden');
  els.verdictOverlay.classList.add('hidden');

  endingTv.show(finalCash, {
    audio,
    onAgain: () => restartWholeGame(engine.mode),
  });
  return;
}

function _legacyShowTwentyTierVerdict(finalCash) {

  const rank = getTwentyTierRank(finalCash);
  updateMillionProgressHud(rank.amount, true);

  els.verdictTierBadge.textContent = rank.badge;
  els.verdictCodeBadge.textContent = rank.code;
  els.verdictCodeBadge.style.background = rank.color;
  els.verdictCgImg.src = rank.image;
  els.verdictMemeStamp.textContent = rank.stampText || rank.code;
  els.verdictTitle.textContent = rank.title;
  els.verdictFinalCash.textContent = formatMoney(rank.amount);

  // Trigger unique per-tier entrance + typography animation (all 20 tiers distinct!)
  els.verdictCard.className = 'v-modal ornate-modal verdict-card';
  void els.verdictCard.offsetWidth;
  if (rank.animClass) els.verdictCard.classList.add(rank.animClass);

  if (rank.debtCleared) {
    const netProfit = Math.max(0, rank.amount - MILLION_TARGET);
    if (rank.tier >= 20) {
      els.verdictGapLabel.textContent = '百万债务清空 · 宇宙神豪！';
      els.verdictGapVal.textContent = `净赚 +${formatMoney(netProfit)}`;
    } else {
      els.verdictGapLabel.textContent = `已还清债 · 净赚 / 距第${rank.tier + 1}档`;
      els.verdictGapVal.textContent = `+${formatShortMoney(netProfit)} / 差 ${formatShortMoney(rank.toNext)}`;
    }
    els.verdictGapVal.style.color = '#5eead4';
    audio.sfxDealHammer();
    fx.burstGold(90);
  } else {
    els.verdictGapLabel.textContent = `未还清债 · 仍欠 / 距第${rank.tier + 1}档`;
    els.verdictGapVal.textContent = `欠 ${formatShortMoney(rank.toMillion)} / 差 ${formatShortMoney(rank.toNext)}`;
    els.verdictGapVal.style.color = '#ff6b81';
    audio.sfxRevealMega();
    fx.burstShatter(rank.tier <= 5 ? 55 : 35);
  }

  // Render 20-segment ladder bar (1-10 red unpaid debt punishments | 11-20 emerald cleared meme rich!)
  els.twentyLadderBars.innerHTML = '';
  for (let t = 1; t <= 20; t++) {
    const seg = document.createElement('div');
    const isClearedZone = t >= 11;
    const stateCls =
      t < rank.tier
        ? `lit ${isClearedZone ? 'rich-lit' : 'debt-lit'}`
        : t === rank.tier
        ? 'current'
        : '';
    const splitCls = t === 11 ? 'debt-clear-line' : '';
    seg.className = `tl-seg ${stateCls} ${splitCls}`.trim();
    els.twentyLadderBars.appendChild(seg);
  }
  els.twentyLadderPos.textContent = rank.debtCleared
    ? `已还清 · 第 ${rank.tier} / 20 档`
    : `未还债 · 第 ${rank.tier} / 20 档`;

  els.verdictRoast.textContent = rank.roast;
  els.verdictTaunt.textContent = rank.taunt;

  const portCount = portEngine ? portEngine.containersCleared : 0;
  const statusWord = rank.debtCleared ? '【还清百万上岸】' : '【未还清债·喜提非人惩罚】';
  els.verdictJourney.textContent = `${statusWord} 第一幕演播厅带出 ${formatMoney(act1FinalCash)} ➔ 第二幕开启 ${portCount} 柜 ➔ 最终资产 ${formatMoney(rank.amount)}`;

  els.verdictOverlay.classList.remove('hidden');
}

function triggerShake() {
  document.body.classList.remove('shake-hit');
  void document.body.offsetWidth;
  document.body.classList.add('shake-hit');
}

function launchAct1Tv() {
  act2Tv.cleanup();
  act1Tv.enter(engine, {
    audio,
    onEnterPort: (cash) => {
      act1FinalCash = cash;
      enterAct2Port(cash);
    },
    onLeaveVerdict: (cash) => {
      act1FinalCash = cash;
      showTwentyTierVerdict(cash);
    },
    onToggleMode: () => {
      const nextMode = engine.mode === 'abyss' ? 'classic' : 'abyss';
      restartWholeGame(nextMode);
    },
    onRestart: () => {
      restartWholeGame(engine.mode);
    },
  });
}

function restartWholeGame(newMode = engine.mode) {
  stopGavelTimer();
  act1Tv.cleanup();
  act2Tv.cleanup();
  endingTv.hide();
  cutin.skip();
  closeStoryComic();
  act1SlotVault.clearAll();
  act2SlotVault.clearAll();
  activeAppraisal = null;
  armedGadget = null;
  pendingInterruptAfterItem = false;
  if (bankerRingTimer) clearTimeout(bankerRingTimer);
  if (twistTimerId) clearTimeout(twistTimerId);

  [
    els.revealOverlay,
    els.bankerOverlay,
    els.swapOverlay,
    els.bridgeOverlay,
    els.itemRevealOverlay,
    els.interruptOverlay,
    els.verdictOverlay,
    els.rogueDraftOverlay,
  ].forEach((ov) => ov.classList.add('hidden'));

  portEngine = null;
  act1FinalCash = 0;
  engine.reset({ mode: newMode, seed: null });
  launchAct1Tv();
}

// ================= EVENT WIRING =================
els.btnComicNext.addEventListener('click', advanceStoryComic);
els.btnComicSkip.addEventListener('click', closeStoryComic);

els.btnGadgetScan.addEventListener('click', () => toggleGadget('scan'));
els.btnGadgetRadar.addEventListener('click', () => toggleGadget('radar'));
els.btnGadgetSwap.addEventListener('click', () => toggleGadget('swap'));

els.itemPuzzleGrid.querySelectorAll('.puzzle-tile').forEach((tile) => {
  tile.addEventListener('click', () => {
    const idx = Number(tile.dataset.tile);
    revealAppraisalTile(idx);
  });
});
els.btnItemCashout.addEventListener('click', handleEarlyCashout);

els.modeRadios.forEach((label) => {
  label.addEventListener('click', () => {
    els.modeRadios.forEach((l) => l.classList.remove('active'));
    label.classList.add('active');
    const r = label.querySelector('input');
    if (r) r.checked = true;
  });
});

els.btnStartShow.addEventListener('click', async () => {
  const checked = document.querySelector('input[name="start-mode"]:checked');
  const chosenMode = checked ? checked.value : initialMode;
  els.introOverlay.classList.add('hidden');
  audio.startBgm();
  audio.sfxSelectPersonal();

  // Play 4-panel Prologue Comic (Bankruptcy -> Debt Collectors/限高 -> TV Flyer -> Rush into Studio!)
  await playStoryComic('prologue');
  await cutin.play('INTRO_SHOWTIME');
  fx.burstGold(34);

  if (chosenMode !== engine.mode) {
    engine.reset({ mode: chosenMode, seed: initialSeed });
  }
  launchAct1Tv();
});

els.btnAudio.addEventListener('click', () => {
  audio.ensureReady();
  if (!audio.isPlaying) audio.startBgm();
  audio.setMuted(!audio.muted);
  els.btnAudio.innerHTML = uiIco(audio.muted ? 'mute' : 'sound', 'solo');
});

els.btnMode.addEventListener('click', () => {
  const nextMode = engine.mode === 'abyss' ? 'classic' : 'abyss';
  restartWholeGame(nextMode);
});
els.btnRestart.addEventListener('click', () => restartWholeGame(engine.mode));
els.btnPlayAgain.addEventListener('click', () => restartWholeGame(engine.mode));
els.btnRules.addEventListener('click', () => els.rulesOverlay.classList.remove('hidden'));
els.btnCloseRules.addEventListener('click', () => els.rulesOverlay.classList.add('hidden'));
els.btnRulesOk.addEventListener('click', () => els.rulesOverlay.classList.add('hidden'));

// Act 1 overlays
els.btnRevealContinue.addEventListener('click', closeAct1Reveal);
els.glassCover.addEventListener('click', () => {
  if (glassLifted) return;
  glassLifted = true;
  audio.sfxGlassLift();
  els.glassCover.classList.add('lifted');
  els.btnDeal.disabled = false;
});
els.btnDeal.addEventListener('click', () => {
  if (!glassLifted) return;
  audio.sfxDealHammer();
  fx.burstGold(55);
  const snap = engine.acceptDeal();
  els.bankerOverlay.classList.add('hidden');
  els.hostDialogueText.textContent = getYuanyingLine('deal', { offer: snap.dealAmount });
  renderAct1(snap);
  if (snap.phase === 'GAME_OVER') showBridgeModal(snap);
});
els.btnGamblerVow.addEventListener('click', () => {
  armedGamblerVow = !armedGamblerVow;
  audio.sfxCaseLatch();
  els.btnGamblerVow.classList.toggle('armed', armedGamblerVow);
  els.gamblerVowText.textContent = armedGamblerVow
    ? '已签赌狗立誓！点下方 NO DEAL 立即生效：下轮不爆$10万+ ➔ 倍率 +0.25 & 保底 +$5k！'
    : '赌狗立誓（点此押注）：下轮不爆$10万+ ➔ 倍率 +0.25 & 保底 +$5k！';
});

els.btnNoDeal.addEventListener('click', () => {
  const prevOffer = engine.currentOfferObj ? engine.currentOfferObj.offer : 0;
  const vow = armedGamblerVow;
  armedGamblerVow = false;
  audio.sfxGlassSlam();
  const snap = engine.rejectDeal({ takeGamblerVow: vow });
  els.bankerOverlay.classList.add('hidden');
  renderAct1(snap);
  if (snap.phase === 'FINAL_SWAP') {
    const remVals = (snap.prizeBoard || [])
      .filter((s) => !s.opened)
      .map((s) => s.value)
      .sort((a, b) => a - b);
    els.swapValA.textContent = formatMoney(remVals[0] ?? 0);
    els.swapValB.textContent = formatMoney(remVals[remVals.length - 1] ?? 0);
    els.swapPersonalNum.textContent = `#${snap.personalCaseId}`;
    els.swapOtherNum.textContent = `#${snap.finalOtherCaseId}`;
    els.swapOverlay.classList.remove('hidden');
  } else {
    const rewardNote = snap.lastGadgetReward ? ` [胆识充能：${snap.lastGadgetReward}]` : '';
    const vowNote = vow ? ' [赌狗立誓生效：本轮不爆$10万+大奖即可狂飙倍率！]' : '';
    els.hostDialogueText.textContent = getYuanyingLine('no_deal', { offer: prevOffer }) + rewardNote + vowNote;
    if (snap.roguelike?.pendingRelicChoices) {
      openRogueDraftModal('relic', snap.roguelike.pendingRelicChoices);
    }
  }
});

els.btnToggleCounter.addEventListener('click', () => {
  els.counterForm.classList.toggle('hidden');
  if (!els.counterForm.classList.contains('hidden')) els.counterInput.focus();
});
els.btnSubmitCounter.addEventListener('click', () => {
  const ask = Number(els.counterInput.value);
  if (!Number.isFinite(ask) || ask <= 0) return;
  audio.sfxCaseLatch();
  const { result, snapshot } = engine.submitCounterOffer(ask);
  if (result.decision === 'invalid') return;
  els.counterForm.classList.add('hidden');
  els.btnToggleCounter.disabled = snapshot.counterUsed;
  const leftCnt = snapshot.roguelike?.countersLeft ?? 0;
  els.btnToggleCounter.innerHTML = snapshot.counterUsed
    ? `${uiIco('phone')}反报价已用完`
    : `${uiIco('phone')}向一菲反报价（剩余 ${leftCnt} 次）`;
  els.yifeiQuoteText.textContent = `“${getYifeiCounterLine(snapshot.counterOutcome)}”`;

  if (result.decision === 'accept') {
    audio.sfxDealHammer();
    fx.burstGold(55);
    els.bankerOverlay.classList.add('hidden');
    renderAct1(snapshot);
    if (snapshot.phase === 'GAME_OVER') showBridgeModal(snapshot);
    return;
  }
  els.counterFeedback.innerHTML =
    result.decision === 'compromise'
      ? `${uiIco('flame')}一菲让步至 ${formatMoney(result.finalOffer)}！`
      : `${uiIco('alert')}一菲冷拒！报价维持 ${formatMoney(result.finalOffer)}`;
  els.counterFeedback.classList.remove('hidden');
  els.bankerOfferAmount.textContent = formatMoney(result.finalOffer);
  const rg = snapshot.roguelike || { finalMultiplier: 1, sideVaultCash: 0 };
  const boosted = Math.round(result.finalOffer * (rg.finalMultiplier || 1)) + (rg.sideVaultCash || 0);
  els.btnDealSub.textContent =
    boosted > result.finalOffer
      ? `实拿 ${formatShortMoney(boosted)}（含倍率/保底）`
      : `带走 ${formatShortMoney(result.finalOffer)}`;
});

els.btnKeepCase.addEventListener('click', async () => {
  audio.sfxCaseLatch();
  els.swapOverlay.classList.add('hidden');
  await cutin.play('FINAL_CLIMAX', {
    headline: '坚守最初主箱 · 真相揭晓！！',
    sub: '最后一次心跳，成王败寇！',
  });
  const snap = engine.resolveFinalSwap(false);
  renderAct1(snap);
  showBridgeModal(snap);
});
els.btnSwapCase.addEventListener('click', async () => {
  audio.sfxCaseLatch();
  els.swapOverlay.classList.add('hidden');
  await cutin.play('FINAL_CLIMAX', {
    headline: '终极换箱 · 命运翻转！！',
    sub: '交换最后一只密码箱，成败在此一举！',
  });
  const snap = engine.resolveFinalSwap(true);
  renderAct1(snap);
  showBridgeModal(snap);
});
els.btnRevealAll.addEventListener('click', () => {
  audio.sfxCaseLatch();
  const snap = engine.revealAllProveout();
  renderAct1(snap);
  showBridgeModal(snap);
});

// Bridge actions (Play 4-panel Buddy Harbor Tip Comic -> Enter Act 2!)
els.btnGoPort.addEventListener('click', async () => {
  els.bridgeOverlay.classList.add('hidden');
  await playStoryComic('port_bridge');
  enterAct2Port(act1FinalCash);
});
els.btnEvacAfterAct1.addEventListener('click', () => showTwentyTierVerdict(act1FinalCash));

// Act 2 Port actions
els.btnBid1x.addEventListener('click', () => handlePlayerBid(1));
els.btnBid2x.addEventListener('click', () => handlePlayerBid(2));
els.btnBidHammer.addEventListener('click', handleHammerDrop);
els.btnBidPass.addEventListener('click', () => {
  stopGavelTimer();
  audio.sfxGlassSlam();
  renderAct2(portEngine.passContainer());
});

els.btnItemContinue.addEventListener('click', closeItemRevealModal);
els.btnIntrAccept.addEventListener('click', () => handleInterruptDecision(true));
els.btnIntrReject.addEventListener('click', () => handleInterruptDecision(false));

els.btnToolShake.addEventListener('click', () => togglePortTool('shake'));
els.btnToolPolish.addEventListener('click', () => togglePortTool('polish'));
els.btnToolInsure.addEventListener('click', () => togglePortTool('insure'));
els.btnPortFinaleBet.addEventListener('click', () => {
  if (!portEngine) return;
  const res = portEngine.armFinaleDoubleBet();
  if (!res.ok) {
    els.portHostLine.textContent = res.reason;
    return;
  }
  audio.sfxDealHammer();
  fx.burstGold(35);
  els.portHostLine.textContent = res.message;
  renderAct2(res.snapshot);
});

els.btnNextContainer.addEventListener('click', () => {
  audio.sfxCaseLatch();
  const curSnap = portEngine.getSnapshot();
  if (curSnap.pendingPortRelicChoices && curSnap.pendingPortRelicChoices.length > 0) {
    openRogueDraftModal('port_relic', curSnap.pendingPortRelicChoices, () => {
      renderAct2(portEngine.nextContainerRound());
    });
    return;
  }
  renderAct2(portEngine.nextContainerRound());
});
els.btnSummaryEvac.addEventListener('click', () => showTwentyTierVerdict(portEngine.cash));
els.btnEvacNow.addEventListener('click', () => {
  if (portEngine) showTwentyTierVerdict(portEngine.cash);
});

// Scheme C Prize Board Slide-In Drawer Toggle
const btnPrizeDrawer = document.getElementById('btn-prize-drawer');
const prizeDrawerBackdrop = document.getElementById('prize-drawer-backdrop');
if (btnPrizeDrawer) {
  btnPrizeDrawer.addEventListener('click', (e) => {
    e.stopPropagation();
    document.body.classList.toggle('prize-drawer-open');
  });
}
if (prizeDrawerBackdrop) {
  prizeDrawerBackdrop.addEventListener('click', () => {
    document.body.classList.remove('prize-drawer-open');
  });
}
document.addEventListener('click', (e) => {
  if (!document.body.classList.contains('prize-drawer-open')) return;
  if (e.target.closest('.v-ladder') || e.target.closest('#btn-prize-drawer')) return;
  document.body.classList.remove('prize-drawer-open');
});

// Wire Act 2 Lineup Reroll Button (max 3 refreshes per run)
const btnRefreshLineup = document.getElementById('btn-refresh-lineup');
if (btnRefreshLineup) {
  btnRefreshLineup.addEventListener('click', () => {
    if (!portEngine) return;
    const res = portEngine.refreshLineup();
    if (!res.ok) {
      setAct2HostLine(res.reason, '码头调度', 'normal');
      return;
    }
    audio.sfxCaseLatch();
    setAct2HostLine(res.message, '拍卖师·元莹', 'host');
    spawnDanmaku(`吊机换新柜啦！(剩${res.remaining}次)`, 'gold');
    renderAct2(res.snapshot);
  });
}

// Init
buildAct1Stage();
renderAct1(engine.getSnapshot());

// 首屏渲染完毕后，利用浏览器空闲时间静默预热第一幕核心贴图，点击进入直播间零闪烁
window.addEventListener('load', () => {
  const warm = () => {
    [
      './assets/ui_case_closed.png',
      './assets/ui_case_opened.png',
      './assets/act2_tv/yuanying_host.png',
      './assets/act2_tv/reina_idle.png',
      './assets/act2_tv/reina_happy.png',
      './assets/act2_tv/socialite.png',
      './assets/act2_tv/hero.png',
    ].forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
  };
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(warm, { timeout: 1500 });
  } else {
    window.setTimeout(warm, 600);
  }
});
