// Core deterministic state machine for 《百万撤离 · 星光演播厅》（含第一幕肉鸽构筑系统）
import { ALL_VALUES, ROUND_SCHEDULE, getMilestoneForAmount } from './config.js';
import { calculateYifeiOffer, computeBoardMetrics, evaluateCounterOffer } from './banker.js';
import {
  ROGUE_BUILDS,
  ROGUE_RELICS,
  SPECIAL_CASE_TYPES,
  rollStudioInterference,
  pickDistinct,
} from './roguelike.js';

export function createSeededRng(seed) {
  let s = (Number(seed) || Date.now()) >>> 0;
  return function rng() {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleArray(arr, rng) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class MillionFallEngine {
  constructor({ mode = 'abyss', seed = null } = {}) {
    this.mode = mode === 'classic' ? 'classic' : 'abyss';
    this.seed = seed !== null && seed !== undefined ? Number(seed) : Math.floor(Math.random() * 900000000) + 100000;
    this.rng = createSeededRng(this.seed);
    this.reset({ mode: this.mode, seed: this.seed });
  }

  reset({ mode = this.mode, seed = null } = {}) {
    this.mode = mode === 'classic' ? 'classic' : 'abyss';
    this.seed = seed !== null && seed !== undefined ? Number(seed) : Math.floor(Math.random() * 900000000) + 100000;
    this.rng = createSeededRng(this.seed);

    const shuffled = shuffleArray(ALL_VALUES, this.rng);
    this.cases = {};
    for (let id = 1; id <= 26; id++) {
      this.cases[id] = {
        id,
        value: shuffled[id - 1],
        originalValue: shuffled[id - 1],
        boosted: false,
        opened: false,
        isPersonal: false,
        openedInRound: null,
        openedInProveout: false,
        scannedTag: null, // null | 'cold' (<$1,000) | 'hot' (>=$1,000)
        intelLocked: false, // Once player gathers intel on a case/row, director NEVER swaps it!
        specialType: null, // null | 'RECHARGE' | 'MULTIPLIER' | 'VAULT' | 'CURSE'
      };
    }

    // Stamp 6 Roguelike Special Briefcases onto the 26-case grid so every pick has tactical drama!
    this._assignSpecialCases();

    // Roguelike Build, Relic, Gambler Streak/Fever & Side-Bet State
    this.startingBuildChoices = pickDistinct(ROGUE_BUILDS, 3, this.rng);
    this.selectedBuild = null;
    this.relics = [];
    this.pendingRelicChoices = null;
    this.sideVaultCash = 0; // Guaranteed bonus cash carried out of Act 1 even if main case is $0.01!
    this.finalMultiplier = 1.0; // Multiplier on Act 1 Deal / FinalSwap base payout
    this.offerBonusPct = 0; // Permanent % modifier on Yifei offers
    this.nextOfferPenaltyPct = 0; // Temporary 1-round penalty (e.g. from popping a CURSE case)
    this.maxCounters = 1;
    this.countersUsedCount = 0;
    this.tinyCaseCounter = 0;
    this.skipNextRoundPick = 0;
    this.safeStreak = 0; // Consecutive <$1,000 safe eliminations
    this.feverState = 'CALM'; // CALM | HOT | ON_FIRE | TILT_RED
    this.gamblerVowActive = false; // Push-your-luck vow for current round: survive w/o popping >=$100k -> +0.25x & +$5k!
    this.gamblerVowBroken = false;
    this.personalScannedTag = null; // Revealed by 'peek_personal' relic ('cold' | 'hot')
    this.studioInterference = null; // Crowd / Host random shake or provoke interference
    this.portPerks = {
      portCapitalBonusPct: 0,
      portDiscountPct: 0,
      earlyCashoutBonusPct: 0,
    };
    this.lastRoguelikeEvent = null;

    // Tactical Act 1 Gadgets (Tightened scarce economy: 1+1+1 start, plus roguelike synergies!)
    this.gadgets = {
      scan: 1,  // 热感扫描仪：探测单箱冷(<$1,000)或热(>=$1,000)
      radar: 1, // 整排高额雷达：探测整排藏有几个 $1万+ 高额箱
      swap: 1,  // 暗中换主箱券：将主箱与台上任意未开箱悄悄调包
    };
    this.rowRadarResults = {}; // rowIndex -> { totalUnopened, highCount, round }
    this.lastGadgetReward = null;
    this.secretSwapUsedCount = 0;

    this.phase = 'PICK_PERSONAL'; // PICK_PERSONAL | OPENING | BANKER_CALL | FINAL_SWAP | PROVEOUT | GAME_OVER
    this.personalCaseId = null;
    this.round = 1; // 1..9
    this.picksRemainingInRound = ROUND_SCHEDULE[0];
    this.eliminatedThisRound = [];
    this.lastOpenedCase = null;

    this.currentOfferObj = null;
    this.offerHistory = [];
    this.peakOffer = 0;
    this.peakRefusedOffer = 0;
    this.counterUsed = false;
    this.counterOutcome = null;

    this.dealt = false;
    this.dealAmount = null;
    this.dealRound = null;
    this.swapped = false;
    this.finalWinnings = null;
    this.finalPersonalValue = null;
    this.finalOtherCaseId = null;
    this.finalOtherValue = null;

    const initMetrics = computeBoardMetrics(ALL_VALUES);
    this.initialEv = initMetrics.ev;
    this.initialCe = initMetrics.ce;

    // Tracks how the player's realistic takeaway expectation evolves & shrinks!
    this.expectationHistory = [
      {
        label: '开局',
        ev: initMetrics.ev,
        ce: initMetrics.ce,
        offer: null,
        maxVal: initMetrics.maxVal,
      },
    ];
    this.shatteredMilestones = [];
    this.abyssPressure = 8; // 0..100
    this.directorSwaps = 0;

    return this.getSnapshot();
  }

  _assignSpecialCases() {
    const allIds = shuffleArray(
      Array.from({ length: 26 }, (_, i) => i + 1),
      this.rng
    );
    const used = new Set();

    // 1 CURSE case: 85% placed on a low-value (<$1,000) case & intel-locked as a tempting poison-pill mine!
    const lowIds = allIds.filter((id) => this.cases[id].value < 1000);
    const curseId = this.rng() < 0.85 && lowIds.length > 0 ? lowIds[0] : allIds[0];
    this.cases[curseId].specialType = 'CURSE';
    this.cases[curseId].intelLocked = true;
    used.add(curseId);

    const pickFree = () => {
      const id = allIds.find((x) => !used.has(x));
      if (id) used.add(id);
      return id;
    };

    // 2 RECHARGE (+道具), 2 MULTIPLIER (×1.15), 1 VAULT (+$8k)
    for (const type of ['RECHARGE', 'RECHARGE', 'MULTIPLIER', 'MULTIPLIER', 'VAULT']) {
      const id = pickFree();
      if (id) this.cases[id].specialType = type;
    }
  }

  _hasRelic(relicId) {
    return this.relics.some((r) => r.id === relicId);
  }

  _autoMarkOneColdCase() {
    const candidates = this.getRemainingStageCases().filter(
      (c) => !c.scannedTag && c.value < 1000
    );
    if (candidates.length === 0) return null;
    const picked = candidates[Math.floor(this.rng() * candidates.length)];
    picked.intelLocked = true;
    picked.scannedTag = 'cold';
    return picked.id;
  }

  _autoMarkOneHotCase() {
    const candidates = this.getRemainingStageCases().filter(
      (c) => !c.scannedTag && c.value >= 10000
    );
    if (candidates.length === 0) return null;
    const picked = candidates[Math.floor(this.rng() * candidates.length)];
    picked.intelLocked = true;
    picked.scannedTag = 'hot';
    return picked.id;
  }

  _boostCaseValue(c, newVal) {
    if (!c) return;
    c.value = Math.max(c.value, newVal);
    if (c.value > c.originalValue) {
      c.boosted = true;
    }
  }

  selectStartingBuild(buildId) {
    const build = ROGUE_BUILDS.find((b) => b.id === buildId);
    if (!build) throw new Error(`Unknown roguelike build: ${buildId}`);
    if (this.selectedBuild) return this.getSnapshot();

    this.selectedBuild = build;
    const fx = build.effects || {};
    if (fx.extraScan) this.gadgets.scan += fx.extraScan;
    if (fx.extraRadar) this.gadgets.radar += fx.extraRadar;
    if (fx.extraSwap) this.gadgets.swap += fx.extraSwap;
    if (fx.startMultBonus) {
      this.finalMultiplier = Number((this.finalMultiplier + fx.startMultBonus).toFixed(2));
    }
    if (fx.offerBonusPct) this.offerBonusPct += fx.offerBonusPct;
    if (fx.maxCounters) this.maxCounters = Math.max(this.maxCounters, fx.maxCounters);
    if (fx.portCapitalBonusPct) this.portPerks.portCapitalBonusPct += fx.portCapitalBonusPct;
    if (fx.portDiscountPct) this.portPerks.portDiscountPct += fx.portDiscountPct;

    if (fx.doubleMidCases) {
      const mids = shuffleArray(
        Object.values(this.cases).filter((c) => !c.opened && c.value >= 1000 && c.value <= 50000),
        this.rng
      ).slice(0, fx.doubleMidCases);
      for (const c of mids) {
        this._boostCaseValue(c, c.value * 2);
        c.intelLocked = true;
      }
    }

    this.lastRoguelikeEvent = `已激活开局流派【${build.name}】：${build.desc}`;
    return this.getSnapshot();
  }

  selectRelic(relicId) {
    if (!this.pendingRelicChoices) {
      throw new Error('No pending roguelike relic draft');
    }
    const relic = this.pendingRelicChoices.find((r) => r.id === relicId);
    if (!relic) throw new Error(`Relic ${relicId} not in current draft choices`);

    this.relics.push(relic);
    this.pendingRelicChoices = null;

    let msg = `获得肉鸽遗物【${relic.name}】！`;
    if (relic.id === 'thermal_overdrive') {
      this.gadgets.scan += 1;
      const marked = this._autoMarkOneColdCase();
      msg = marked
        ? `【热感过载】SCAN +1，并免费标出 #${marked} 号安全冷箱！`
        : '【热感过载】SCAN +1！';
    } else if (relic.id === 'sonar_sweep') {
      this.gadgets.radar += 1;
      msg = '【声呐悬赏】RADAR +1，扫出安全排保底金库 +$5,000！';
    } else if (relic.id === 'phantom_swap') {
      this.gadgets.swap += 1;
      msg = '【鬼手调包】SWAP +1，发动换箱终局再享 +15% 倍率！';
    } else if (relic.id === 'safe_stash') {
      this.sideVaultCash += 8000;
      msg = '【保底小金库】保底金库立刻存入 +$8,000！';
    } else if (relic.id === 'yifei_nemesis') {
      this.offerBonusPct += 0.12;
      msg = '【一菲克星】一菲后续现金报价永久 +12%！';
    } else if (relic.id === 'nerve_multiplier') {
      this.finalMultiplier = Number((this.finalMultiplier + 0.18).toFixed(2));
      msg = `【胆识倍增器】终局倍率提升至 ×${this.finalMultiplier.toFixed(2)}！`;
    } else if (relic.id === 'jackpot_inflate') {
      const top2 = this.getRemainingCases()
        .sort((a, b) => b.value - a.value)
        .slice(0, 2);
      for (const c of top2) {
        this._boostCaseValue(c, Math.round((c.value * 1.2) / 100) * 100);
        c.intelLocked = true;
      }
      msg = '【大奖膨胀】场上最高 2 个大奖箱金额永久膨胀 +20%（右侧赏金榜已刷新）！';
    } else if (relic.id === 'red_tilt_double') {
      const top1 = this.getRemainingCases().sort((a, b) => b.value - a.value)[0];
      this.sideVaultCash = 0;
      if (top1) {
        this._boostCaseValue(top1, top1.value * 2);
        top1.intelLocked = true;
        msg = `【红温翻倍契约】保底金库清零！场上最高大奖直接翻倍至 $${top1.value.toLocaleString()}！！`;
      }
    } else if (relic.id === 'death_pact') {
      this.finalMultiplier = Number((this.finalMultiplier + 0.35).toFixed(2));
      this.countersUsedCount = this.maxCounters;
      this.counterUsed = true;
      msg = `【亡命不回头】放弃反报价！终局倍率狂飙至 ×${this.finalMultiplier.toFixed(2)}！！`;
    } else if (relic.id === 'lucky_wheel') {
      const lows = shuffleArray(
        this.getRemainingCases().filter((c) => c.value < 1000),
        this.rng
      ).slice(0, 3);
      for (const c of lows) {
        this._boostCaseValue(c, 25000);
        c.intelLocked = true;
      }
      msg = `【幸运转盘洗牌】场上 ${lows.length} 个低额垃圾箱已秘密镀金升级为 $25,000（赏金榜已同步）！`;
    } else if (relic.id === 'peek_personal') {
      this.gadgets.swap += 1;
      const pCase = this.cases[this.personalCaseId];
      if (pCase) {
        this.personalScannedTag = pCase.value >= 10000 ? 'hot' : 'cold';
        msg =
          this.personalScannedTag === 'hot'
            ? `【主箱暗透视】SWAP +1！你的 #${pCase.id} 主箱散发滚烫金光（≥$10,000 大货！）死死抱紧它！`
            : `【主箱暗透视】SWAP +1！警告：你的 #${pCase.id} 主箱冰凉（<$10,000 小箱），快找机会用 SWAP 调包或套一菲高价！`;
      }
    } else if (relic.id === 'yifei_tilt') {
      msg = '【气急败坏溢价】只要后续报价低于曾拒峰值，一菲被气到红温自动追加 +18%！';
    } else if (relic.id === 'fever_overclock') {
      msg = '【手热滚烫芯片】每达成 3 连安全扫雷，终局倍率 +8% 且保底金库 +$4,000！';
    } else if (relic.id === 'round_skip_one') {
      if (this.phase === 'OPENING' && this.picksRemainingInRound > 1) {
        this.picksRemainingInRound--;
        msg = `【演播厅特权】本轮少淘汰 1 箱（当前仅需开 ${this.picksRemainingInRound} 箱）！`;
      } else {
        this.skipNextRoundPick++;
        msg = '【演播厅特权】下轮需淘汰箱数 -1！';
      }
    } else if (relic.id === 'floor_shield') {
      msg = '【绝底护身符】已护体：若终局基础金额 <$5,000，自动触发 +$22,000 补偿！';
    } else if (relic.id === 'mid_board_surge') {
      const mids = this.getRemainingCases().filter((c) => c.value >= 1000 && c.value <= 75000);
      for (const c of mids) {
        this._boostCaseValue(c, Math.round((c.value * 1.25) / 100) * 100);
        c.intelLocked = true;
      }
      msg = `【中盘集体膨胀】场上 ${mids.length} 个中额箱全部涨价 +25%（赏金榜已同步）！`;
    }

    this.lastRoguelikeEvent = msg;
    return { relic, message: msg, snapshot: this.getSnapshot() };
  }

  getRemainingCases() {
    return Object.values(this.cases).filter((c) => !c.opened);
  }

  getRemainingStageCases() {
    return Object.values(this.cases).filter((c) => !c.opened && !c.isPersonal);
  }

  getRemainingValues() {
    return this.getRemainingCases().map((c) => c.value);
  }

  pickPersonalCase(caseId) {
    if (this.phase !== 'PICK_PERSONAL') {
      throw new Error(`Cannot pick personal case in phase ${this.phase}`);
    }
    const target = this.cases[caseId];
    if (!target) throw new Error(`Invalid case id ${caseId}`);

    target.isPersonal = true;
    this.personalCaseId = caseId;
    this.phase = 'OPENING';
    this.round = 1;
    this.picksRemainingInRound = ROUND_SCHEDULE[0];
    this.eliminatedThisRound = [];

    const startEvents = [];
    if (this.selectedBuild?.effects?.autoPeekPersonal) {
      this.personalScannedTag = target.value >= 10000 ? 'hot' : 'cold';
      startEvents.push(
        this.personalScannedTag === 'hot'
          ? `【底牌先知】感应到你的 #${caseId} 主箱滚烫（≥$10,000 高货！）死死护住！`
          : `【底牌先知】警告：你的 #${caseId} 主箱冰凉（<$10,000 小箱），找机会用 SWAP 调包或套现！`
      );
    }
    if (this.selectedBuild?.effects?.autoMarkColdEachRound) {
      const marked = this._autoMarkOneColdCase();
      if (marked) startEvents.push(`【金手指直觉】第 1 轮感应到 #${marked} 号箱是安全冷箱！`);
    }
    if (this.selectedBuild?.effects?.autoMarkHotEachRound) {
      const markedHot = this._autoMarkOneHotCase();
      if (markedHot) startEvents.push(`【情报黑客】警告：#${markedHot} 号箱藏着高额热奖，千万别踩爆！`);
    }
    if (startEvents.length > 0) {
      this.lastRoguelikeEvent = startEvents.join(' ');
    }

    return this.getSnapshot();
  }

  /**
   * Subtle TV-show pacing director:
   * - Never alters the player's personal case OR any case/row the player has gathered intel on (intelLocked).
   * - Preserves exact 26-value conservation at all times.
   * - Early pre-buyout rounds (R1-R3): gently moderates high-value hit rate (~62-72% of raw odds) so
   *   big prizes don't all vanish immediately and mid/late-game mind games stay razor-sharp!
   * - Mid/late rounds (R2-R8 in abyss mode): steadily narrows safe expectation (CE) while protecting suspense.
   */
  _applyAbyssDirectorIfNeeded(chosenCase) {
    if (chosenCase.intelLocked) return;

    const stageCases = this.getRemainingStageCases().filter(
      (c) => c.id !== chosenCase.id && !c.intelLocked
    );
    if (stageCases.length < 2) return;

    const remainingAll = this.getRemainingValues();
    const megaRemaining = remainingAll.filter((v) => v >= 200000).length;
    const highRemaining = remainingAll.filter((v) => v >= 25000).length;

    // 0. Gentle pre-buyout high-value moderation in R1-R3 (both modes, never absurd — ~35% gentle deflection)
    // Keeps more big prizes alive into mid/late rounds so Banker buyouts & gadgets have real stakes!
    if (!this.dealt && this.round <= 3 && chosenCase.value >= 50000) {
      const deflectChance = this.round === 1 ? 0.42 : this.round === 2 ? 0.34 : 0.24;
      const softerTargets = stageCases.filter((c) => c.value < 50000);
      if (softerTargets.length > 0 && this.rng() < deflectChance) {
        const swapWith = softerTargets[Math.floor(this.rng() * softerTargets.length)];
        [chosenCase.value, swapWith.value] = [swapWith.value, chosenCase.value];
        this.directorSwaps++;
        return;
      }
    }

    if (this.mode !== 'abyss') return;

    // 1. Round 1 early protection: don't kill $1,000,000 on the very first 2 clicks
    if (this.round === 1 && this.eliminatedThisRound.length < 2 && chosenCase.value >= 750000) {
      const midOrLow = stageCases.filter((c) => c.value <= 50000);
      if (midOrLow.length > 0) {
        const swapWith = midOrLow[Math.floor(this.rng() * midOrLow.length)];
        [chosenCase.value, swapWith.value] = [swapWith.value, chosenCase.value];
        this.directorSwaps++;
      }
      return;
    }

    // 2. Round 2-8 Expectation Erosion ("带走钱财的预期越来越少"):
    if (this.round >= 2 && this.round <= 8) {
      const currentMetrics = computeBoardMetrics(remainingAll);
      const targetCeCeiling = this.initialCe * Math.max(0.32, 1.02 - (this.round - 1) * 0.11);
      const stageHigh = stageCases.filter((c) => c.value >= 25000);
      const stageMega = stageCases.filter((c) => c.value >= 200000);

      // Protect the very last mega-prize from dying TOO early (before round 6) so extreme climax survives
      if (this.round <= 5 && megaRemaining === 1 && chosenCase.value >= 200000) {
        const nonMega = stageCases.filter((c) => c.value < 200000 && c.value >= 1000);
        if (nonMega.length > 0 && this.rng() < 0.72) {
          const swapWith = nonMega[Math.floor(this.rng() * nonMega.length)];
          [chosenCase.value, swapWith.value] = [swapWith.value, chosenCase.value];
          this.directorSwaps++;
          return;
        }
      }

      // Erode upper-middle expectations steadily from Round 3 onward (and gently in R2 if very bloated)
      const isBloated = currentMetrics.ce > targetCeCeiling;
      const erosionChance =
        this.round === 2
          ? isBloated
            ? 0.42
            : 0.18
          : isBloated
          ? Math.min(0.84, 0.48 + (this.round - 1) * 0.08)
          : Math.min(0.56, 0.24 + (this.round - 1) * 0.06);

      if (chosenCase.value <= 1000 && highRemaining >= 2 && stageHigh.length >= 1) {
        const eligibleTargets = stageHigh.filter((c) => {
          if (this.round <= 5 && megaRemaining <= 1 && c.value >= 200000) return false;
          if (highRemaining <= 1) return false;
          return true;
        });
        if (eligibleTargets.length > 0 && this.rng() < erosionChance) {
          eligibleTargets.sort((a, b) => b.value - a.value);
          const poolSize = this.round >= 4 ? Math.min(3, eligibleTargets.length) : Math.min(4, eligibleTargets.length);
          const pickIdx = Math.floor(this.rng() * poolSize);
          const swapWith = eligibleTargets[pickIdx];
          [chosenCase.value, swapWith.value] = [swapWith.value, chosenCase.value];
          this.directorSwaps++;
          return;
        }
      }

      // Entering final 3-4 cases: if multiple mega boxes still sit on stage, trim one so final is knife-edge
      if (this.round >= 6 && stageMega.length >= 2 && chosenCase.value <= 5000 && this.rng() < 0.72) {
        const swapWith = stageMega[Math.floor(this.rng() * stageMega.length)];
        [chosenCase.value, swapWith.value] = [swapWith.value, chosenCase.value];
        this.directorSwaps++;
      }
    }
  }

  // ==================== TACTICAL ACT 1 GADGETS ====================
  useThermalScan(caseId) {
    if (this.phase !== 'OPENING') throw new Error('Thermal scan only allowed during OPENING');
    if (this.gadgets.scan <= 0) return { ok: false, reason: '热感扫描仪电量已耗尽！拒绝一菲报价可充能' };
    const target = this.cases[caseId];
    if (!target || target.opened || target.isPersonal) {
      return { ok: false, reason: '只能扫描台上未开的密码箱！' };
    }
    if (target.scannedTag) {
      return { ok: false, reason: `#${caseId} 号箱已经扫描过了！` };
    }

    this.gadgets.scan--;
    target.intelLocked = true;
    target.scannedTag = target.value >= 1000 ? 'hot' : 'cold';
    if (target.scannedTag === 'cold' && this.selectedBuild?.effects?.scanColdBonus) {
      const bonus = this.selectedBuild.effects.scanColdBonus;
      this.sideVaultCash += bonus;
      this.lastRoguelikeEvent = `【透视老千】扫出冷箱！保底金库 +$${bonus.toLocaleString()}！`;
    }
    return {
      ok: true,
      caseId,
      tag: target.scannedTag,
      snapshot: this.getSnapshot(),
    };
  }

  useRowRadar(rowIndex, caseIdsInRow) {
    if (this.phase !== 'OPENING') throw new Error('Row radar only allowed during OPENING');
    if (this.gadgets.radar <= 0) return { ok: false, reason: '整排高额雷达已耗尽！拒绝一菲报价可充能' };

    const unopenedInRow = caseIdsInRow
      .map((id) => this.cases[id])
      .filter((c) => c && !c.opened && !c.isPersonal);

    if (unopenedInRow.length === 0) {
      return { ok: false, reason: '这一排已经没有未开的舞台箱了！' };
    }

    this.gadgets.radar--;
    let highCount = 0;
    for (const c of unopenedInRow) {
      c.intelLocked = true; // Lock values in this row so radar intel stays 100% honest!
      if (c.value >= 10000) highCount++;
    }

    this.rowRadarResults[rowIndex] = {
      rowIndex,
      caseIds: [...caseIdsInRow],
      highCount,
      scannedUnopened: unopenedInRow.length,
      round: this.round,
    };

    if (highCount === 0 && this._hasRelic('sonar_sweep')) {
      this.sideVaultCash += 5000;
      this.lastRoguelikeEvent = '【声呐悬赏】扫出 0 高额安全排！保底金库 +$5,000！';
    }

    return {
      ok: true,
      rowIndex,
      highCount,
      scannedUnopened: unopenedInRow.length,
      snapshot: this.getSnapshot(),
    };
  }

  useSecretSwap(targetCaseId) {
    if (this.phase !== 'OPENING') throw new Error('Secret swap only allowed during OPENING');
    if (this.gadgets.swap <= 0) return { ok: false, reason: '暗中换主箱券本局已用完！' };
    const personal = this.cases[this.personalCaseId];
    const target = this.cases[targetCaseId];
    if (!personal || !target || target.opened || target.isPersonal) {
      return { ok: false, reason: '只能与台上未开的密码箱暗中调包！' };
    }

    this.gadgets.swap--;
    this.secretSwapUsedCount++;
    personal.isPersonal = false;
    target.isPersonal = true;
    target.intelLocked = true;
    personal.intelLocked = true;
    const oldPersonalId = this.personalCaseId;
    this.personalCaseId = targetCaseId;

    if (this.personalScannedTag !== null || this.selectedBuild?.effects?.autoPeekPersonal) {
      this.personalScannedTag = target.value >= 10000 ? 'hot' : 'cold';
    }

    if (this.secretSwapUsedCount === 1 && this._hasRelic('phantom_swap')) {
      this.finalMultiplier = Number((this.finalMultiplier + 0.15).toFixed(2));
      this.lastRoguelikeEvent = `【鬼手调包】换箱成功！终局倍率升至 ×${this.finalMultiplier.toFixed(2)}！`;
    }

    return {
      ok: true,
      oldPersonalId,
      newPersonalId: targetCaseId,
      snapshot: this.getSnapshot(),
    };
  }

  openStageCase(caseId) {
    if (this.phase !== 'OPENING' && this.phase !== 'PROVEOUT') {
      throw new Error(`Cannot open case in phase ${this.phase}`);
    }
    const target = this.cases[caseId];
    if (!target) throw new Error(`Invalid case id ${caseId}`);
    if (target.opened) throw new Error(`Case ${caseId} is already opened`);
    if (target.isPersonal) throw new Error(`Cannot eliminate personal case ${caseId}`);

    if (this.phase === 'OPENING') {
      this._applyAbyssDirectorIfNeeded(target);
    }

    const prevMaxVal = Math.max(...this.getRemainingValues());
    target.opened = true;
    target.openedInRound = this.round;
    target.openedInProveout = this.phase === 'PROVEOUT';
    this.lastOpenedCase = { ...target };

    if (this.phase === 'PROVEOUT') {
      const stageLeft = this.getRemainingStageCases();
      if (stageLeft.length === 0) {
        this._finishProveout();
      }
      return {
        openedCase: { ...target },
        roundComplete: false,
        snapshot: this.getSnapshot(),
      };
    }

    this.eliminatedThisRound.push(target.value);
    this.picksRemainingInRound--;
    this.lastRoguelikeEvent = null;

    // 1. Trigger Roguelike Special Case Effects (RECHARGE / MULTIPLIER / VAULT / CURSE)
    const rogueMsgs = [];
    if (target.specialType === 'RECHARGE') {
      if (this.rng() < 0.6) {
        this.gadgets.scan += 1;
        rogueMsgs.push('【充能补给箱】获得 SCAN +1！');
      } else {
        this.gadgets.radar += 1;
        rogueMsgs.push('【充能补给箱】获得 RADAR +1！');
      }
    } else if (target.specialType === 'MULTIPLIER') {
      this.finalMultiplier = Number((this.finalMultiplier + 0.15).toFixed(2));
      rogueMsgs.push(`【倍增筹码箱】终局倍率升至 ×${this.finalMultiplier.toFixed(2)}！`);
    } else if (target.specialType === 'VAULT') {
      this.sideVaultCash += 8000;
      rogueMsgs.push('【私房金库箱】保底金库 +$8,000！');
    } else if (target.specialType === 'CURSE') {
      this.nextOfferPenaltyPct += 0.12;
      rogueMsgs.push('【诅咒低额雷】触发诅咒：一菲下轮报价将压低 12%！');
    }

    // 2. Gambler Streak, Fever Stage Reactions & Gambler Vow Check!
    if (target.value < 1000) {
      this.safeStreak++;
      this.feverState = this.safeStreak >= 3 ? 'ON_FIRE' : this.safeStreak === 2 ? 'HOT' : 'CALM';
      if (this.selectedBuild?.effects?.streakVaultUnit) {
        const streakBonus = this.selectedBuild.effects.streakVaultUnit * this.safeStreak;
        this.sideVaultCash += streakBonus;
        rogueMsgs.push(`【连击收割×${this.safeStreak}】手热保底 +$${streakBonus.toLocaleString()}！`);
      }
      if (this._hasRelic('fever_overclock') && this.safeStreak > 0 && this.safeStreak % 3 === 0) {
        this.finalMultiplier = Number((this.finalMultiplier + 0.08).toFixed(2));
        this.sideVaultCash += 4000;
        rogueMsgs.push(`【手热滚烫芯片】3连扫雷狂热！倍率 ×${this.finalMultiplier.toFixed(2)} & 保底 +$4,000！`);
      }
    } else if (target.value >= 100000) {
      this.safeStreak = 0;
      this.feverState = 'TILT_RED';
      if (this.gamblerVowActive && !this.gamblerVowBroken) {
        this.gamblerVowBroken = true;
        this.gamblerVowActive = false;
        if (this.sideVaultCash > 0) {
          const lost = Math.round(this.sideVaultCash * 0.5);
          this.sideVaultCash -= lost;
          rogueMsgs.push(`【赌狗立誓破产】踩爆高额箱！扣除保底金库 -$${lost.toLocaleString()}！`);
        } else {
          this.finalMultiplier = Number(Math.max(0.85, this.finalMultiplier - 0.10).toFixed(2));
          rogueMsgs.push(`【赌狗立誓破产】踩爆高额箱！终局倍率跌至 ×${this.finalMultiplier.toFixed(2)}！`);
        }
      }
    } else {
      this.safeStreak = 0;
      if (this.feverState === 'ON_FIRE' || this.feverState === 'HOT') this.feverState = 'CALM';
    }

    // 3. Trigger Build & Relic Passives on Case Elimination
    if (this.selectedBuild?.effects?.tinyCaseRechargeEvery && target.value <= 100) {
      this.tinyCaseCounter++;
      if (this.tinyCaseCounter % this.selectedBuild.effects.tinyCaseRechargeEvery === 0) {
        if (this.rng() < 0.6) {
          this.gadgets.scan += 1;
          rogueMsgs.push('【拆弹专家】连扫小箱充能：SCAN +1！');
        } else {
          this.gadgets.radar += 1;
          rogueMsgs.push('【拆弹专家】连扫小箱充能：RADAR +1！');
        }
      }
    }
    if (this.selectedBuild?.effects?.megaShatterVault && target.value >= 100000) {
      const payout = this.selectedBuild.effects.megaShatterVault;
      this.sideVaultCash += payout;
      rogueMsgs.push(`【碎梦吃低保】踩爆大奖反赚保底金库 +$${payout.toLocaleString()}！`);
    }
    if (this.selectedBuild?.effects?.shatterInflateRestPct && target.value >= 200000) {
      const pct = this.selectedBuild.effects.shatterInflateRestPct;
      const remHighs = this.getRemainingCases().filter((c) => c.value >= 10000);
      for (const c of remHighs) {
        this._boostCaseValue(c, Math.round((c.value * (1 + pct)) / 100) * 100);
        c.intelLocked = true;
      }
      if (remHighs.length > 0) {
        rogueMsgs.push(`【绝境翻盘手】剩余 ${remHighs.length} 个高额箱集体暴涨 +15%（赏金榜已刷新）！`);
      }
    }
    if (this._hasRelic('bounty_sweeper') && target.value < 1000) {
      this.sideVaultCash += 1500;
      rogueMsgs.push('【排雷赏金】保底金库 +$1,500！');
    }
    if (this._hasRelic('shatter_hedge') && target.value >= 50000) {
      this.sideVaultCash += 12000;
      rogueMsgs.push('【碎梦对冲险】大奖爆裂获赔保底 +$12,000！');
    }
    if (rogueMsgs.length > 0) {
      this.lastRoguelikeEvent = rogueMsgs.join(' ');
    }

    const afterMetrics = computeBoardMetrics(this.getRemainingValues());
    const prevMilestone = getMilestoneForAmount(prevMaxVal);
    const nextMilestone = getMilestoneForAmount(afterMetrics.maxVal);
    if (nextMilestone.threshold < prevMilestone.threshold) {
      this.shatteredMilestones.push({
        round: this.round,
        lostValue: target.value,
        milestone: prevMilestone,
      });
    }

    // Periodically trigger live audience/host commentary during heated picks!
    if (target.value >= 100000 || this.safeStreak >= 3) {
      this.studioInterference = rollStudioInterference(
        {
          round: this.round,
          offer: afterMetrics.ce,
          peakRefused: this.peakRefusedOffer,
          maxVal: afterMetrics.maxVal,
          streak: this.safeStreak,
          justShatteredMega: target.value >= 100000,
        },
        this.rng
      );
    }

    this._updateAbyssPressure(afterMetrics, target.value);

    let roundComplete = false;
    if (this.picksRemainingInRound === 0) {
      roundComplete = true;
      this._triggerBankerCall();
    }

    return {
      openedCase: { ...target },
      roguelikeEvent: this.lastRoguelikeEvent,
      roundComplete,
      snapshot: this.getSnapshot(),
    };
  }

  _updateAbyssPressure(metrics, openedValue) {
    // Pressure rises with round depth, lost high prizes, refused peak offers, and board polarization
    const roundScore = (this.round / 9) * 44;
    const lossShock = openedValue >= 500000 ? 18 : openedValue >= 100000 ? 12 : openedValue >= 25000 ? 6 : -3;
    const regretStress = this.peakOffer > 0 && metrics.ev < this.peakOffer ? 16 : 0;
    const polarization = metrics.maxVal >= 100000 && metrics.minVal <= 500 && metrics.n <= 6 ? 18 : 0;
    const next = Math.max(8, Math.min(100, Math.round(this.abyssPressure * 0.45 + roundScore + lossShock + regretStress + polarization)));
    this.abyssPressure = next;
  }

  _triggerBankerCall() {
    this.phase = 'BANKER_CALL';
    this.counterOutcome = null;

    const remainingValues = this.getRemainingValues();
    const prevOffer = this.offerHistory.length > 0 ? this.offerHistory[this.offerHistory.length - 1].offer : null;

    // Resolve surviving Gambler Vow at round completion!
    if (this.gamblerVowActive && !this.gamblerVowBroken) {
      this.gamblerVowActive = false;
      this.finalMultiplier = Number((this.finalMultiplier + 0.25).toFixed(2));
      this.sideVaultCash += 5000;
      this.lastRoguelikeEvent = `【赌狗立誓大捷！】整轮未爆 $10万+ 大奖！终局倍率狂飙至 ×${this.finalMultiplier.toFixed(2)} & 保底 +$5,000！！`;
    }
    this.gamblerVowBroken = false;

    const rawOfferObj = calculateYifeiOffer({
      remainingValues,
      round: this.round,
      previousOffer: prevOffer,
      peakOffer: this.peakOffer,
      eliminatedThisRound: this.eliminatedThisRound,
      rng: this.rng,
    });

    // Apply Roguelike offer modifiers (build/relic bonus + yifei_tilt minus any 1-round curse penalty)
    const tiltBonus =
      this._hasRelic('yifei_tilt') && this.peakRefusedOffer > rawOfferObj.offer ? 0.18 : 0;
    const netOfferMod = 1 + this.offerBonusPct + tiltBonus - this.nextOfferPenaltyPct;
    const adjustedOffer =
      netOfferMod === 1
        ? rawOfferObj.offer
        : Math.max(1, Math.round((rawOfferObj.offer * Math.max(0.5, netOfferMod)) / 100) * 100 || Math.round(rawOfferObj.offer * Math.max(0.5, netOfferMod)));
    const offerObj = {
      ...rawOfferObj,
      offer: adjustedOffer,
      ratioToEv: rawOfferObj.ev > 0 ? adjustedOffer / rawOfferObj.ev : rawOfferObj.ratioToEv,
      cursePenalized: this.nextOfferPenaltyPct > 0,
      tiltBoosted: tiltBonus > 0,
    };
    this.nextOfferPenaltyPct = 0;

    this.currentOfferObj = {
      ...offerObj,
      round: this.round,
      remainingCount: remainingValues.length,
    };

    // Trigger randomized live Studio Audience / Host Psychological Interference (劝退动摇 vs 起哄激将)!
    this.studioInterference = rollStudioInterference(
      {
        round: this.round,
        offer: adjustedOffer,
        peakRefused: this.peakRefusedOffer,
        maxVal: Math.max(...remainingValues),
        streak: this.safeStreak,
        justShatteredMega: this.eliminatedThisRound.some((v) => v >= 100000),
      },
      this.rng
    );

    this.expectationHistory.push({
      label: `R${this.round}`,
      ev: offerObj.ev,
      ce: offerObj.ce,
      offer: offerObj.offer,
      maxVal: Math.max(...remainingValues),
    });

    const metrics = computeBoardMetrics(remainingValues);
    this._updateAbyssPressure(metrics, 0);
  }

  submitCounterOffer(askAmount) {
    if (this.phase !== 'BANKER_CALL' || !this.currentOfferObj) {
      throw new Error('Counter offer only allowed during BANKER_CALL');
    }
    if (this.countersUsedCount >= this.maxCounters) {
      throw new Error('Counter offer already used in this game');
    }

    const result = evaluateCounterOffer({
      askAmount,
      currentOffer: this.currentOfferObj.offer,
      remainingValues: this.getRemainingValues(),
      round: this.round,
      rng: this.rng,
    });

    if (result.decision === 'invalid') {
      return { result, snapshot: this.getSnapshot() };
    }

    this.countersUsedCount++;
    this.counterUsed = this.countersUsedCount >= this.maxCounters;
    this.counterOutcome = {
      askAmount: Number(askAmount),
      ...result,
    };

    if (result.decision === 'accept') {
      // Immediate deal at the agreed counter price!
      this.currentOfferObj = {
        ...this.currentOfferObj,
        offer: result.finalOffer,
        fromCounter: true,
      };
      this.acceptDeal();
      return { result, snapshot: this.getSnapshot() };
    }

    // Compromise or Reject updates currentOfferObj for player's final Deal / No Deal click
    this.currentOfferObj = {
      ...this.currentOfferObj,
      offer: result.finalOffer,
      fromCounter: true,
    };

    return { result, snapshot: this.getSnapshot() };
  }

  acceptDeal() {
    if (this.phase !== 'BANKER_CALL' || !this.currentOfferObj) {
      throw new Error('Cannot accept deal outside BANKER_CALL');
    }

    const offer = this.currentOfferObj.offer;
    this.offerHistory.push({
      round: this.round,
      offer,
      ev: this.currentOfferObj.ev,
      decision: 'DEAL',
    });
    if (offer > this.peakOffer) this.peakOffer = offer;

    this.dealt = true;
    this.dealAmount = offer;
    this.dealRound = this.round;
    const floorBonus = this._hasRelic('floor_shield') && offer < 5000 ? 22000 : 0;
    this.finalWinnings = Math.round(offer * this.finalMultiplier) + this.sideVaultCash + floorBonus;
    this.finalPersonalValue = this.cases[this.personalCaseId].value;

    // Enter What-If Proveout mode so the player can open remaining boxes or reveal all at once!
    const remainingStage = this.getRemainingStageCases();
    if (remainingStage.length > 0) {
      this.phase = 'PROVEOUT';
    } else {
      this._finishProveout();
    }

    return this.getSnapshot();
  }

  rejectDeal({ takeGamblerVow = false } = {}) {
    if (this.phase !== 'BANKER_CALL' || !this.currentOfferObj) {
      throw new Error('Cannot reject deal outside BANKER_CALL');
    }

    const offer = this.currentOfferObj.offer;
    this.offerHistory.push({
      round: this.round,
      offer,
      ev: this.currentOfferObj.ev,
      decision: 'NO_DEAL',
    });
    if (offer > this.peakOffer) this.peakOffer = offer;
    if (offer > this.peakRefusedOffer) this.peakRefusedOffer = offer;

    if (this.selectedBuild?.effects?.refuseMultStep) {
      this.finalMultiplier = Number(
        Math.min(2.4, this.finalMultiplier + this.selectedBuild.effects.refuseMultStep).toFixed(2)
      );
    }

    // Check if that was Round 9 (only 2 cases left: personal + 1 stage case)
    if (this.round >= ROUND_SCHEDULE.length || this.getRemainingCases().length <= 2) {
      this.phase = 'FINAL_SWAP';
      const other = this.getRemainingStageCases()[0];
      this.finalOtherCaseId = other ? other.id : null;
      return this.getSnapshot();
    }

    const refusedRound = this.round;
    this.round++;
    let nextPicks = ROUND_SCHEDULE[this.round - 1];
    if (this.skipNextRoundPick > 0 && nextPicks > 1) {
      nextPicks = Math.max(1, nextPicks - this.skipNextRoundPick);
      this.skipNextRoundPick = 0;
    }
    this.picksRemainingInRound = nextPicks;
    this.eliminatedThisRound = [];
    this.currentOfferObj = null;
    this.counterOutcome = null;
    this.phase = 'OPENING';
    this.gamblerVowActive = Boolean(takeGamblerVow);
    this.gamblerVowBroken = false;

    const nextRoundMsgs = [];
    if (this.gamblerVowActive) {
      nextRoundMsgs.push('【赌狗立誓已签】本轮若不踩爆 $10万+ 大奖，倍率直接 +0.25 & 保底 +$5,000！');
    }
    if (this.selectedBuild?.effects?.autoMarkColdEachRound) {
      const marked = this._autoMarkOneColdCase();
      if (marked) nextRoundMsgs.push(`【金手指直觉】第 ${this.round} 轮感应到 #${marked} 号箱是安全冷箱！`);
    }
    if (this.selectedBuild?.effects?.autoMarkHotEachRound) {
      const markedHot = this._autoMarkOneHotCase();
      if (markedHot) nextRoundMsgs.push(`【情报黑客】警告：#${markedHot} 号箱藏有高额热奖，切勿误触！`);
    }
    if (nextRoundMsgs.length > 0) {
      this.lastRoguelikeEvent = nextRoundMsgs.join(' ');
    }

    // Scarce push-your-luck reward: ONLY refusing Round 3 (entering R4) & Round 6 (entering R7) recharges +1 scan!
    if (this.round === 4 || this.round === 7) {
      this.gadgets.scan++;
      this.lastGadgetReward = '热感扫描仪 +1（高危轮胆识充能）';
    } else {
      this.lastGadgetReward = null;
    }

    // Roguelike 3-Choose-1 Relic Draft after refusing Round 1, 3, 5, 7!
    if (refusedRound === 1 || refusedRound === 3 || refusedRound === 5 || refusedRound === 7) {
      const ownedIds = new Set(this.relics.map((r) => r.id));
      const choices = pickDistinct(ROGUE_RELICS, 3, this.rng, ownedIds);
      if (choices.length > 0) {
        this.pendingRelicChoices = choices;
      }
    }

    return this.getSnapshot();
  }

  resolveFinalSwap(shouldSwap) {
    if (this.phase !== 'FINAL_SWAP') {
      throw new Error('resolveFinalSwap only valid during FINAL_SWAP');
    }

    const personal = this.cases[this.personalCaseId];
    const other = this.getRemainingStageCases()[0];
    if (!personal || !other) {
      throw new Error('Expected exactly 2 unopened cases for FINAL_SWAP');
    }

    this.swapped = Boolean(shouldSwap);
    if (this.swapped) {
      personal.isPersonal = false;
      other.isPersonal = true;
      this.personalCaseId = other.id;
      this.finalOtherCaseId = personal.id;
    } else {
      this.finalOtherCaseId = other.id;
    }

    const finalPersonal = this.cases[this.personalCaseId];
    const finalOther = this.cases[this.finalOtherCaseId];
    finalPersonal.opened = true;
    finalOther.opened = true;

    this.finalPersonalValue = finalPersonal.value;
    this.finalOtherValue = finalOther.value;
    const floorBonus = this._hasRelic('floor_shield') && finalPersonal.value < 5000 ? 22000 : 0;
    this.finalWinnings = Math.round(finalPersonal.value * this.finalMultiplier) + this.sideVaultCash + floorBonus;
    this.phase = 'GAME_OVER';

    this.expectationHistory.push({
      label: '终局',
      ev: this.finalWinnings,
      ce: this.finalWinnings,
      offer: this.finalWinnings,
      maxVal: this.finalWinnings,
    });

    return this.getSnapshot();
  }

  revealAllProveout() {
    if (this.phase !== 'PROVEOUT') {
      throw new Error('revealAllProveout only valid during PROVEOUT');
    }
    for (const c of this.getRemainingStageCases()) {
      c.opened = true;
      c.openedInProveout = true;
    }
    this._finishProveout();
    return this.getSnapshot();
  }

  _finishProveout() {
    const personal = this.cases[this.personalCaseId];
    if (personal) {
      personal.opened = true;
      this.finalPersonalValue = personal.value;
    }
    this.phase = 'GAME_OVER';
  }

  getVerdict() {
    if (this.phase !== 'GAME_OVER') return null;
    const won = this.finalWinnings ?? 0;
    const personalVal = this.finalPersonalValue ?? 0;

    if (this.dealt) {
      const delta = won - personalVal;
      if (delta > 0) {
        return {
          grade: delta >= 100000 ? 'S' : 'A',
          title: delta >= 100000 ? '绝顶撤离 · 教科书逃顶！' : '精准撤离 · 战胜神秘人！',
          subtitle: `你在主箱仅值 ${personalVal < 1 ? '$0.01' : `$${personalVal.toLocaleString()}`} 的情况下，成功从一菲手里带走了 $${won.toLocaleString()}！`,
          isTriumph: true,
        };
      }
      if (delta === 0) {
        return {
          grade: 'A',
          title: '分毫不差 · 完美撤离',
          subtitle: `撤离成交价与主箱金额恰好一致。`,
          isTriumph: true,
        };
      }
      return {
        grade: personalVal >= 300000 ? 'C' : 'B',
        title: personalVal >= 300000 ? '提前撤离 · 卖飞血亏！' : '稳妥撤离 · 保底为安',
        subtitle: `你带走了 $${won.toLocaleString()}，但你的主箱里藏着 $${personalVal.toLocaleString()}……`,
        isTriumph: won >= 50000,
      };
    }

    // Went all the way to the end!
    if (won >= 500000) {
      return {
        grade: 'SSS',
        title: '百万撤离 · 传奇登顶！',
        subtitle: `拒绝一切诱惑走到最后，带着 $${won.toLocaleString()} 华丽撤离载入演播厅传奇！`,
        isTriumph: true,
      };
    }
    if (won >= 100000) {
      return {
        grade: 'S',
        title: '满载撤离 · 勇者无畏！',
        subtitle: `顶住一菲的全部心理施压，稳稳带走 $${won.toLocaleString()}！`,
        isTriumph: true,
      };
    }
    if (this.peakOffer >= 50000 && won <= 1000) {
      return {
        grade: 'F',
        title: '撤离失败 · 血本无归！',
        subtitle: `曾亲手拒绝一菲 $${this.peakOffer.toLocaleString()} 的撤离报价，最终只带着 ${won === 0.01 ? '$0.01' : `$${won.toLocaleString()}`} 黯然离场……`,
        isTriumph: false,
      };
    }
    if (won <= 750) {
      return {
        grade: 'D',
        title: '贪心翻车 · 惨烈出局',
        subtitle: `贪婪与运气开了一个残酷的玩笑，最终仅收获 ${won === 0.01 ? '$0.01' : `$${won.toLocaleString()}`}。`,
        isTriumph: false,
      };
    }
    return {
      grade: 'B',
      title: '惊险着陆 · 差强人意',
      subtitle: `历经九死一生带走 $${won.toLocaleString()}，${this.peakOffer > won ? `距离曾拒绝的峰值 $${this.peakOffer.toLocaleString()} 仍有一段唏嘘。` : '勉强守住了尊严。'}`,
      isTriumph: won >= 25000,
    };
  }

  getSnapshot() {
    const remainingValues = this.getRemainingValues();
    const metrics = computeBoardMetrics(remainingValues);
    const currentMilestone = getMilestoneForAmount(metrics.maxVal);
    const safeMilestone = getMilestoneForAmount(metrics.ce);

    // Expectation Retention % compared to starting certainty equivalent
    const expectationRetentionPct =
      this.initialCe > 0 ? Math.min(200, Math.round((metrics.ce / this.initialCe) * 100)) : 0;

    return {
      mode: this.mode,
      seed: this.seed,
      phase: this.phase,
      round: this.round,
      totalRounds: ROUND_SCHEDULE.length,
      picksRemainingInRound: this.picksRemainingInRound,
      personalCaseId: this.personalCaseId,
      cases: Object.fromEntries(
        Object.entries(this.cases).map(([id, c]) => [
          id,
          {
            id: c.id,
            opened: c.opened,
            isPersonal: c.isPersonal,
            value: c.opened ? c.value : null, // Never leak unopened values to normal UI!
            originalValue: c.opened ? c.originalValue : null,
            boosted: c.opened ? c.boosted : false,
            openedInRound: c.openedInRound,
            openedInProveout: c.openedInProveout,
            scannedTag: c.scannedTag,
            specialType: c.specialType,
          },
        ])
      ),
      // Live dynamic 26-slot prize board sorted ascending — reflects ALL roguelike money boosts & exact eliminations!
      prizeBoard: Object.values(this.cases)
        .map((c) => ({
          value: c.value,
          originalValue: c.originalValue,
          boosted: Boolean(c.boosted),
          opened: Boolean(c.opened),
        }))
        .sort((a, b) => a.value - b.value || (a.opened ? 1 : -1)),
      gadgets: { ...this.gadgets },
      roguelike: {
        startingBuildChoices: this.startingBuildChoices,
        selectedBuild: this.selectedBuild,
        relics: [...this.relics],
        pendingRelicChoices: this.pendingRelicChoices ? [...this.pendingRelicChoices] : null,
        sideVaultCash: this.sideVaultCash,
        finalMultiplier: this.finalMultiplier,
        offerBonusPct: this.offerBonusPct,
        nextOfferPenaltyPct: this.nextOfferPenaltyPct,
        maxCounters: this.maxCounters,
        countersLeft: Math.max(0, this.maxCounters - this.countersUsedCount),
        safeStreak: this.safeStreak,
        feverState: this.feverState,
        gamblerVowActive: this.gamblerVowActive,
        personalScannedTag: this.personalScannedTag,
        studioInterference: this.studioInterference ? { ...this.studioInterference } : null,
        portPerks: { ...this.portPerks },
        lastRoguelikeEvent: this.lastRoguelikeEvent,
      },
      rowRadarResults: Object.fromEntries(
        Object.entries(this.rowRadarResults).map(([rowIdx, info]) => {
          // Dynamically show remaining unopened high count in that radared row!
          const remHigh = info.caseIds
            .map((id) => this.cases[id])
            .filter((c) => c && !c.opened && !c.isPersonal && c.value >= 10000).length;
          return [rowIdx, { ...info, remainingHighCount: remHigh }];
        })
      ),
      lastGadgetReward: this.lastGadgetReward,
      openedValues: new Set(
        Object.values(this.cases)
          .filter((c) => c.opened)
          .map((c) => c.value)
      ),
      lastOpenedCase: this.lastOpenedCase,
      eliminatedThisRound: [...this.eliminatedThisRound],
      currentOffer: this.currentOfferObj ? { ...this.currentOfferObj } : null,
      offerHistory: [...this.offerHistory],
      peakOffer: this.peakOffer,
      peakRefusedOffer: this.peakRefusedOffer,
      counterUsed: this.counterUsed,
      counterOutcome: this.counterOutcome ? { ...this.counterOutcome } : null,
      dealt: this.dealt,
      dealAmount: this.dealAmount,
      dealRound: this.dealRound,
      swapped: this.swapped,
      finalWinnings: this.finalWinnings,
      finalPersonalValue: this.finalPersonalValue,
      finalOtherCaseId: this.finalOtherCaseId,
      finalOtherValue: this.finalOtherValue,
      metrics,
      initialEv: this.initialEv,
      initialCe: this.initialCe,
      expectationRetentionPct,
      currentMilestone,
      safeMilestone,
      expectationHistory: [...this.expectationHistory],
      shatteredMilestones: [...this.shatteredMilestones],
      abyssPressure: this.abyssPressure,
      verdict: this.getVerdict(),
    };
  }
}
