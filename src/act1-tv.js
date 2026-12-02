// 第一幕（原版 26 箱玩法）· 纯正美式电视直播版 UI 控制器
// 与第二幕 act2-tv.js 保持 100% 一致的极简文字风格、布局结构、双框连线与斜条转场
// 零规则改动：完全驱动原版 MillionFallEngine（26 箱 / 9 轮 / DEAL / FINAL_SWAP / 12 流派 / 18 遗物）

import { SPECIAL_CASE_TYPES } from './roguelike.js';
import { formatMoney, formatShortMoney } from './config.js';
import { getYifeiBankerLine, getYifeiCounterLine, getReinaOpenLine } from './dialogue.js';

const ROWS = [
  [22, 23, 24, 25, 26],
  [17, 18, 19, 20, 21],
  [11, 12, 13, 14, 15, 16],
  [6, 7, 8, 9, 10],
  [1, 2, 3, 4, 5],
];

const SCREENS = ['a1-tv-main', 'a1-tv-reveal', 'a1-tv-call', 'a1-tv-swap', 'a1-tv-bridge', 'a1-tv-draft'];

export class Act1TvController {
  constructor(rootEl) {
    this.root = rootEl;
    this.stage = rootEl.querySelector('#act1-tv-stage');
    this.eng = null;
    this.audio = null;
    this.callbacks = {};
    this.tool = null;
    this.busy = false;
    this.vowArmed = false;
    this.viewers = 14.2;
    this.wipeTimer = null;
    this.pendingBanker = false;
    this.calm = window.matchMedia('(prefers-reduced-motion:reduce)').matches;

    this._bindEvents();
    this._ro = new ResizeObserver(() => this.fit());
    this._ro.observe(document.documentElement);
    this.fit();
  }

  $(id) {
    return this.root.querySelector(`#${id}`);
  }

  show(id, on) {
    const el = this.$(id);
    if (el) el.classList.toggle('hidden', !on);
  }

  only(id) {
    SCREENS.forEach((s) => this.show(s, s === id));
  }

  wait(ms) {
    return new Promise((r) => setTimeout(r, this.calm ? Math.min(ms, 30) : ms));
  }

  fit() {
    if (!this.stage) return;
    const { clientWidth: W, clientHeight: H } = document.documentElement;
    const k = Math.min(W / 390, H / 694);
    const h = Math.min(H / k, 844);
    this.stage.style.height = `${h}px`;
    this.stage.style.transform = `scale(${k}) translateX(-50%)`;
    this.stage.style.top = `${Math.max(0, (H - h * k) / 2)}px`;
  }

  async wipe() {
    if (this.calm) return;
    const e = this.$('a1-tv-wipe');
    if (!e) return;
    e.classList.remove('go');
    void e.offsetWidth;
    e.classList.add('go');
    if (this.wipeTimer) clearTimeout(this.wipeTimer);
    this.wipeTimer = setTimeout(() => e.classList.remove('go'), 900);
    await this.wait(420);
  }

  async cut(fn) {
    if (this.busy) return;
    this.busy = true;
    const game = this.eng;
    await this.wipe();
    if (game === this.eng) {
      this.busy = false;
      fn();
    }
  }

  ticker(who, text) {
    if (!text) return;
    const t = this.$('a1-tick-text');
    const w = this.$('a1-tick-who');
    if (!t || !w) return;
    w.textContent = who;
    t.className = '';
    t.textContent = text;
    if (t.offsetWidth > t.parentElement.clientWidth) {
      t.style.setProperty('--t', `${Math.max(9, text.length * 0.32)}s`);
      t.className = 'long';
    }
    this.viewers += 0.4;
    this.$('a1-viewers').textContent = `${this.viewers.toFixed(1)}万`;

    // 同步推送 1 条精简直播热评到舞台中央浮条（最多保留 2 条，不遮挡任何点击）
    const feed = this.$('a1-live-feed');
    if (feed) {
      const span = document.createElement('span');
      span.innerHTML = `<b>${who}</b>${text}`;
      feed.appendChild(span);
      while (feed.children.length > 2) feed.firstChild.remove();
    }
  }

  enter(engine, { audio, onEnterPort, onLeaveVerdict, onRestart, onToggleMode } = {}) {
    this.eng = engine;
    this.audio = audio || null;
    this.callbacks = { onEnterPort, onLeaveVerdict, onRestart, onToggleMode };
    this.tool = null;
    this.busy = false;
    this.vowArmed = false;
    this.pendingBanker = false;
    this.viewers = 14.2;
    this.root.classList.remove('hidden');
    this.show('a1-tv-sheet', false);
    this.fit();

    const s = this.eng.getSnapshot();
    this.ticker('演播厅', '26只密码箱，最高100万，今晚翻身！');
    if (!s.roguelike?.selectedBuild && s.roguelike?.startingBuildChoices?.length) {
      this.showDraft('build', s.roguelike.startingBuildChoices);
    } else {
      this.renderMain();
    }
  }

  hide() {
    this.root.classList.add('hidden');
  }

  cleanup() {
    if (this.wipeTimer) {
      clearTimeout(this.wipeTimer);
      this.wipeTimer = null;
    }
    const w = this.$('a1-tv-wipe');
    if (w) w.classList.remove('go');
    this.busy = false;
    this.tool = null;
    this.show('a1-tv-sheet', false);
    this.root.classList.add('hidden');
  }

  hud(s) {
    this.$('a1-debt').textContent = '$1,000,000';
    const rg = s.roguelike || { finalMultiplier: 1, sideVaultCash: 0 };
    if (s.phase === 'PICK_PERSONAL') {
      this.$('a1-round-no').textContent = '选幸运主箱';
    } else if (s.phase === 'FINAL_SWAP') {
      this.$('a1-round-no').textContent = '最后2箱';
    } else if (s.phase === 'PROVEOUT') {
      this.$('a1-round-no').textContent = '已成交验箱';
    } else {
      this.$('a1-round-no').textContent = `第${s.round}轮 共${s.totalRounds}轮`;
    }
    this.$('a1-ev').textContent = formatShortMoney(s.metrics.ev);
    const extras = [];
    if ((rg.finalMultiplier || 1) > 1.001) extras.push(`×${rg.finalMultiplier.toFixed(2)}`);
    if ((rg.sideVaultCash || 0) > 0) extras.push(`+${formatShortMoney(rg.sideVaultCash)}`);
    this.$('a1-streak').textContent = extras.join(' ');
  }

  // ---------- 流派 / 遗物三选一 ----------
  showDraft(kind, choices) {
    const s = this.eng.getSnapshot();
    this.hud(s);
    this.only('a1-tv-draft');
    this.$('a1-draft-tag').textContent = kind === 'build' ? '开局流派' : '肉鸽遗物';
    const box = this.$('a1-draft-list');
    box.innerHTML = choices
      .map(
        (c) =>
          `<button type="button" class="relic" data-id="${c.id}"><b>${c.name}<small>${c.tag || ''}</small></b><span>${c.desc}</span></button>`
      )
      .join('');
    box.querySelectorAll('.relic').forEach((b) => {
      b.onclick = () => {
        if (this.busy || !this.eng) return;
        this.audio?.sfxCaseLatch();
        if (kind === 'build') {
          this.eng.selectStartingBuild(b.dataset.id);
          this.ticker('流派激活', b.querySelector('b').firstChild.textContent);
        } else {
          this.eng.selectRelic(b.dataset.id);
          this.ticker('获得遗物', b.querySelector('b').firstChild.textContent);
        }
        this.cut(() => this.renderMain());
      };
    });
  }

  // ---------- 主舞台：26 箱 ----------
  renderMain() {
    if (!this.eng) return;
    this.audio?.setTrack('STAGE');
    const s = this.eng.getSnapshot();
    this.hud(s);
    this.only('a1-tv-main');
    if (s.phase !== 'OPENING') this.tool = null;

    // 26 档顶部记分牌
    const lo = (s.prizeBoard || []).slice(0, 13);
    const hi = (s.prizeBoard || []).slice(13);
    this.$('a1-board-lo').innerHTML = lo
      .map((x) => `<span class="${x.opened ? 'gone' : ''}">${formatShortMoney(x.value)}</span>`)
      .join('');
    this.$('a1-board-hi').innerHTML = hi
      .map(
        (x) =>
          `<span class="${x.value >= 100000 ? 'mega' : ''}${x.opened ? ' gone' : ''}">${formatShortMoney(x.value)}</span>`
      )
      .join('');

    // 26 箱金字塔
    const wall = this.$('a1-cases-wall');
    wall.className = 'cases-wall' + (this.tool ? ' aim' : '');
    const radarMap = s.rowRadarResults || {};
    wall.innerHTML = ROWS.map((rowIds, rIdx) => {
      const rInfo = radarMap[rIdx];
      const radarTag = rInfo ? `<span class="c-radar">${rInfo.remainingHighCount}大</span>` : '';
      const boxes = rowIds
        .map((id) => {
          const c = s.cases[id];
          const sp = !c.opened && !c.isPersonal && c.specialType ? SPECIAL_CASE_TYPES[c.specialType] : null;
          const spCls = c.specialType === 'CURSE' ? 'curse' : c.specialType === 'MULTIPLIER' ? 'mult' : c.specialType === 'VAULT' ? 'vault' : '';
          const spHtml = sp ? `<span class="c-sp ${spCls}">${sp.short}</span>` : '';
          const scanHtml = !c.opened && c.scannedTag ? `<span class="c-scan ${c.scannedTag}">${c.scannedTag === 'hot' ? '热' : '冷'}</span>` : '';
          const canTap =
            !c.opened &&
            (s.phase === 'PICK_PERSONAL' ||
              (s.phase === 'OPENING' && (!c.isPersonal || this.tool === 'radar')) ||
              (s.phase === 'PROVEOUT' && !c.isPersonal));
          const label = c.opened ? formatShortMoney(c.value) : String(id);
          return `<button type="button" class="c-box${c.isPersonal ? ' mine' : ''}${c.opened ? ' open' : ''}${c.opened && c.value >= 1000 ? ' hi' : ''}" data-id="${id}" data-row="${rIdx}" ${canTap ? '' : 'disabled'}>${spHtml}<span class="c-no">${label}</span>${scanHtml}</button>`;
        })
        .join('');
      return `<div class="c-row${rowIds.length === 6 ? ' row-6' : ''}">${boxes}${radarTag}</div>`;
    }).join('');

    // 极简下三分之一播报条
    let prompt = '选 1 个幸运主箱';
    if (this.tool === 'scan') prompt = '点 1 个箱子扫描冷热';
    else if (this.tool === 'radar') prompt = '点任意一排查大奖数';
    else if (this.tool === 'swap') prompt = '点 1 个箱子暗换主箱';
    else if (s.phase === 'OPENING') prompt = `再开 ${s.picksRemainingInRound} 箱，一菲来电`;
    else if (s.phase === 'PROVEOUT') prompt = `已成交 ${formatShortMoney(s.finalWinnings ?? s.dealAmount)}，点箱验真假`;
    this.$('a1-prompt-who').textContent = s.roguelike?.selectedBuild ? s.roguelike.selectedBuild.name : '主持 元莹';
    this.$('a1-prompt-text').textContent = prompt;

    // 底栏：普通操作 vs 验箱一键进港口
    const isProveout = s.phase === 'PROVEOUT';
    this.show('a1-dock-normal', !isProveout);
    this.show('a1-dock-proveout', isProveout);

    const g = s.gadgets || { scan: 0, radar: 0, swap: 0 };
    const canTool = s.phase === 'OPENING';
    this.$('a1-pool-best').textContent = formatShortMoney(s.metrics.maxVal);
    this.root.querySelectorAll('#a1-dock-normal .tool').forEach((b) => {
      const t = b.dataset.tool;
      b.querySelector('i').textContent = g[t];
      b.disabled = !canTool || !g[t];
      b.classList.toggle('active', this.tool === t);
    });
  }

  tapCase(id, rowIdx) {
    if (this.busy || !this.eng) return;
    const s = this.eng.getSnapshot();

    if (s.phase === 'PICK_PERSONAL') {
      this.audio?.sfxSelectPersonal();
      this.eng.pickPersonalCase(id);
      this.ticker('主持 元莹', `#${id} 号主箱已锁定，开箱开始！`);
      this.renderMain();
      return;
    }

    if (s.phase === 'OPENING' && this.tool) {
      const used = this.tool;
      this.tool = null;
      if (used === 'scan') {
        const r = this.eng.useThermalScan(id);
        this.audio?.sfxPadlockUnlock();
        this.ticker('扫描结果', r.ok ? (r.tag === 'hot' ? `#${id} 是热箱（≥$1,000）` : `#${id} 是冷箱（<$1,000）`) : r.reason);
      } else if (used === 'radar') {
        const r = this.eng.useRowRadar(rowIdx, ROWS[rowIdx]);
        this.audio?.sfxPadlockUnlock();
        this.ticker('整排雷达', r.ok ? `这一排藏着 ${r.highCount} 个万元大奖` : r.reason);
      } else if (used === 'swap') {
        const r = this.eng.useSecretSwap(id);
        this.audio?.sfxDealHammer();
        this.ticker('暗换主箱', r.ok ? `主箱已换成 #${r.newPersonalId} 号！` : r.reason);
      }
      this.renderMain();
      return;
    }

    if (s.phase === 'OPENING' || s.phase === 'PROVEOUT') {
      this.audio?.sfxCaseLatch();
      const { openedCase, roguelikeEvent, roundComplete, snapshot } = this.eng.openStageCase(id);
      this.pendingBanker = roundComplete && snapshot.phase === 'BANKER_CALL';
      this.cut(() => this.showReveal(openedCase, snapshot, roguelikeEvent));
    }
  }

  // ---------- 全屏开箱揭晓（带 0.55s 金额滚动悬念 + 真金属箱开盖特写） ----------
  showReveal(openedCase, snap, roguelikeEvent) {
    this.hud(snap);
    this.only('a1-tv-reveal');
    const isMega = openedCase.value >= 100000;
    const isLow = openedCase.value <= 750;
    const rvEl = this.$('a1-tv-reveal');
    rvEl.classList.remove('bad');
    this.$('a1-rv-tag').textContent = `#${openedCase.id} 号箱`;
    this.$('a1-rv-best').textContent = `最高剩 ${formatShortMoney(snap.metrics.maxVal)}`;
    const valEl = this.$('a1-rv-val');
    const subEl = this.$('a1-rv-sub');
    const nextBtn = this.$('a1-rv-next');
    subEl.classList.add('hidden');
    nextBtn.disabled = true;
    nextBtn.textContent = '开箱锁定中…';
    this.$('a1-rv-reina').src = './assets/act2_tv/reina_idle.png';
    this.$('a1-rv-say').textContent = '屏住呼吸，拜托一定要是小数字！';

    // 悬念滚数动画（0.55s）
    const fakeVals = ['$1', '$50', '$500', '$5,000', '$75,000', '$500,000', '$1,000,000'];
    let ticks = 0;
    const rollTimer = setInterval(() => {
      valEl.textContent = fakeVals[ticks++ % fakeVals.length];
      if (ticks >= 7) {
        clearInterval(rollTimer);
        rvEl.classList.toggle('bad', isMega);
        valEl.textContent = formatMoney(openedCase.value);
        if (roguelikeEvent) {
          subEl.textContent = roguelikeEvent;
          subEl.classList.remove('hidden');
        }
        this.$('a1-rv-reina').src = `./assets/act2_tv/reina_${isMega ? 'sad' : 'happy'}.png`;
        this.$('a1-rv-say').textContent = isMega
          ? '糟了！超级大奖碎裂！'
          : isLow
          ? '漂亮！扫掉一个小雷！'
          : getReinaOpenLine(openedCase.id, openedCase.value, openedCase.openedInProveout);
        nextBtn.disabled = false;
        nextBtn.textContent =
          snap.phase === 'GAME_OVER' ? '进入结算' : this.pendingBanker ? '接听一菲来电' : '继续';

        if (isMega) {
          this.audio?.sfxRevealMega();
          this.ticker('催债光头', `${formatShortMoney(openedCase.value)} 没了！朝天椒已洗好！`);
        } else if (isLow) {
          this.audio?.sfxRevealLow();
          this.ticker('老赌狗', `漂亮！排掉 ${formatShortMoney(openedCase.value)}，冲百万！`);
        } else {
          this.audio?.sfxRevealMid();
          this.ticker('直播间', `开出 ${formatShortMoney(openedCase.value)}，还有机会！`);
        }
      }
    }, 75);
  }

  // ---------- 一菲来电（双框连线） ----------
  showCall() {
    this.audio?.setTrack('BANKER');
    this.audio?.sfxPhoneRing();
    const s = this.eng.getSnapshot();
    const o = s.currentOffer;
    if (!o) return;
    this.vowArmed = false;
    this.hud(s);
    this.only('a1-tv-call');

    const rg = s.roguelike || { finalMultiplier: 1, sideVaultCash: 0 };
    const effective = Math.round(o.offer * (rg.finalMultiplier || 1)) + (rg.sideVaultCash || 0);

    this.$('a1-call-tag').textContent = `第 ${s.round} 次来电 · 剩 ${o.remainingCount} 箱`;
    this.$('a1-call-after').textContent = effective > o.offer ? `实拿 ${formatShortMoney(effective)}` : '';
    this.$('a1-call-say').textContent = getYifeiBankerLine(o, {
      peakOffer: s.peakRefusedOffer,
      minVal: s.metrics.minVal,
      maxVal: s.metrics.maxVal,
      remainingCount: o.remainingCount,
      round: s.round,
    });
    this.$('a1-call-offer').textContent = formatMoney(effective);
    const regEl = this.$('a1-call-regret');
    if (regEl) {
      if (s.peakRefusedOffer > 0 && o.offer < s.peakRefusedOffer) {
        regEl.textContent = `曾拒 ${formatShortMoney(s.peakRefusedOffer)} · 缩水 -${formatShortMoney(s.peakRefusedOffer - o.offer)}`;
        regEl.classList.remove('hidden');
      } else {
        regEl.classList.add('hidden');
      }
    }
    this.$('a1-btn-deal-sub').textContent = `实拿 ${formatShortMoney(effective)}`;
    this.$('a1-btn-nodeal-sub').textContent = s.round >= s.totalRounds ? '终极2箱换箱' : `进入第${s.round + 1}轮`;

    this.root.querySelectorAll('#a1-tv-call .chip[data-pct]').forEach((b) => {
      b.disabled = Boolean(s.counterUsed);
    });
    const vowBtn = this.$('a1-btn-vow');
    vowBtn.classList.toggle('hidden', s.round >= s.totalRounds);
    vowBtn.classList.remove('on');
    vowBtn.textContent = '立誓 +0.25×';

    if (s.roguelike?.studioInterference) {
      this.ticker(s.roguelike.studioInterference.who, s.roguelike.studioInterference.text);
    }
  }

  // ---------- 终极 2 箱换箱 ----------
  showSwap() {
    const s = this.eng.getSnapshot();
    this.hud(s);
    this.only('a1-tv-swap');
    const rem = (s.prizeBoard || [])
      .filter((x) => !x.opened)
      .map((x) => x.value)
      .sort((a, b) => a - b);
    const other = Object.values(s.cases).find((c) => !c.opened && !c.isPersonal);
    this.$('a1-sw-a').textContent = formatMoney(rem[0] ?? 0);
    this.$('a1-sw-b').textContent = formatMoney(rem[rem.length - 1] ?? 0);
    this.$('a1-btn-keep').innerHTML = `<span>坚守主箱 #${s.personalCaseId}</span>`;
    this.$('a1-btn-swap').innerHTML = `<span>交换 #${other ? other.id : '?'} 号箱</span>`;
  }

  // ---------- 第一幕结算 → 进港口 ----------
  showBridge() {
    const s = this.eng.getSnapshot();
    const won = Math.max(0, Number(s.finalWinnings || 0));
    this.hud(s);
    this.only('a1-tv-bridge');
    const tooBroke = won < 10;
    this.$('a1-tv-bridge').classList.toggle('bad', tooBroke);
    this.$('a1-br-val').textContent = formatMoney(won);
    this.$('a1-br-personal').textContent = formatMoney(s.finalPersonalValue || 0);
    this.$('a1-br-gap').textContent = won >= 1000000 ? '已还清！' : formatMoney(1000000 - won);
    this.$('a1-br-reina').src = `./assets/act2_tv/reina_${won >= 10000 ? 'happy' : 'sad'}.png`;
    this.$('a1-br-say').textContent = tooBroke ? '本金不够$10，无法进港口！' : `带着 ${formatShortMoney(won)} 杀入港口赌货柜！`;
    const goBtn = this.$('a1-btn-go-port');
    goBtn.disabled = tooBroke;
    goBtn.textContent = tooBroke ? '本金不足 $10' : '杀入港口冲百万';
  }

  sheet(title, html) {
    this.$('a1-sheet-title').textContent = title;
    this.$('a1-sheet-body').innerHTML = html;
    this.show('a1-tv-sheet', true);
  }

  _bindEvents() {
    this.$('a1-cases-wall').addEventListener('click', (e) => {
      const b = e.target.closest('.c-box');
      if (b && !b.disabled) this.tapCase(+b.dataset.id, +b.dataset.row);
    });

    this.root.querySelectorAll('#a1-dock-normal .tool').forEach((b) => {
      b.onclick = () => {
        if (this.busy) return;
        this.tool = this.tool === b.dataset.tool ? null : b.dataset.tool;
        this.renderMain();
      };
    });

    this.$('a1-btn-pool').onclick = () => {
      const s = this.eng?.getSnapshot();
      if (!s) return;
      const html = `<div class="prizes">${(s.prizeBoard || [])
        .map(
          (x) =>
            `<span class="${x.value >= 100000 ? 'mega' : x.value >= 1000 ? 'hi' : ''}${x.opened ? ' gone' : ''}">${formatShortMoney(x.value)}</span>`
        )
        .join('')}</div>`;
      this.sheet('26 档剩余奖金', html);
    };

    this.$('a1-btn-reveal-all').onclick = () => {
      if (this.busy || !this.eng) return;
      this.audio?.sfxDealHammer();
      this.eng.revealAllProveout();
      this.cut(() => this.showBridge());
    };

    this.$('a1-rv-next').onclick = () => {
      if (this.busy || !this.eng) return;
      const s = this.eng.getSnapshot();
      if (s.phase === 'GAME_OVER') {
        this.cut(() => this.showBridge());
      } else if (this.pendingBanker && s.phase === 'BANKER_CALL') {
        this.pendingBanker = false;
        this.cut(() => this.showCall());
      } else {
        this.cut(() => this.renderMain());
      }
    };

    this.$('a1-btn-deal').onclick = () => {
      if (this.busy || !this.eng) return;
      this.audio?.sfxDealHammer();
      const s = this.eng.acceptDeal();
      this.ticker('成交落袋', `带走 ${formatMoney(s.finalWinnings)}！`);
      this.cut(() => (s.phase === 'GAME_OVER' ? this.showBridge() : this.renderMain()));
    };

    this.$('a1-btn-nodeal').onclick = () => {
      if (this.busy || !this.eng) return;
      this.audio?.sfxGlassSlam();
      const vow = this.vowArmed;
      this.vowArmed = false;
      const s = this.eng.rejectDeal({ takeGamblerVow: vow });
      if (s.phase === 'FINAL_SWAP') {
        this.cut(() => this.showSwap());
      } else if (s.roguelike?.pendingRelicChoices?.length) {
        this.cut(() => this.showDraft('relic', s.roguelike.pendingRelicChoices));
      } else {
        this.cut(() => this.renderMain());
      }
    };

    this.$('a1-btn-vow').onclick = () => {
      this.vowArmed = !this.vowArmed;
      this.audio?.sfxCaseLatch();
      const b = this.$('a1-btn-vow');
      b.classList.toggle('on', this.vowArmed);
      b.textContent = this.vowArmed ? '已立誓!' : '立誓 +0.25×';
    };

    this.root.querySelectorAll('#a1-tv-call .chip[data-pct]').forEach((b) => {
      b.onclick = () => {
        if (this.busy || !this.eng) return;
        const s = this.eng.getSnapshot();
        if (s.counterUsed || !s.currentOffer) return;
        const pct = +b.dataset.pct;
        const ask = Math.round((s.currentOffer.offer * (1 + pct / 100)) / 500) * 500 || s.currentOffer.offer + 100;
        const { result, snapshot } = this.eng.submitCounterOffer(ask);
        this.audio?.sfxCaseLatch();
        this.$('a1-call-say').textContent = getYifeiCounterLine(snapshot.counterOutcome);
        if (result.decision === 'accept') {
          this.audio?.sfxDealHammer();
          this.cut(() => (snapshot.phase === 'GAME_OVER' ? this.showBridge() : this.renderMain()));
          return;
        }
        const rg = snapshot.roguelike || { finalMultiplier: 1, sideVaultCash: 0 };
        const eff = Math.round(result.finalOffer * (rg.finalMultiplier || 1)) + (rg.sideVaultCash || 0);
        this.$('a1-call-offer').textContent = formatMoney(eff);
        this.$('a1-btn-deal-sub').textContent = `实拿 ${formatShortMoney(eff)}`;
        this.root.querySelectorAll('#a1-tv-call .chip[data-pct]').forEach((c) => {
          c.disabled = Boolean(snapshot.counterUsed);
        });
      };
    });

    this.$('a1-btn-keep').onclick = () => {
      if (this.busy || !this.eng) return;
      this.audio?.sfxDealHammer();
      this.eng.resolveFinalSwap(false);
      this.cut(() => this.showBridge());
    };
    this.$('a1-btn-swap').onclick = () => {
      if (this.busy || !this.eng) return;
      this.audio?.sfxDealHammer();
      this.eng.resolveFinalSwap(true);
      this.cut(() => this.showBridge());
    };

    this.$('a1-btn-go-port').onclick = () => {
      if (this.busy || !this.eng) return;
      const cash = Math.max(0, Number(this.eng.getSnapshot().finalWinnings || 0));
      this.hide();
      this.callbacks.onEnterPort?.(cash);
    };
    this.$('a1-btn-leave-act1').onclick = () => {
      if (this.busy || !this.eng) return;
      const cash = Math.max(0, Number(this.eng.getSnapshot().finalWinnings || 0));
      this.hide();
      this.callbacks.onLeaveVerdict?.(cash);
    };

    this.$('a1-btn-menu').onclick = () => {
      const s = this.eng?.getSnapshot();
      if (!s) return;
      const rg = s.roguelike || {};
      const buildLine = rg.selectedBuild ? `<p><b>流派：</b>${rg.selectedBuild.name} — ${rg.selectedBuild.desc}</p>` : '';
      const relicLine = rg.relics?.length
        ? `<p><b>遗物：</b>${rg.relics.map((r) => r.name).join('、')}</p>`
        : '<p>暂无遗物（拒签高危轮次报价可 3 选 1）</p>';
      const html = `${buildLine}${relicLine}<p><b>模式：</b>${s.mode === 'abyss' ? '高压撤离' : '纯粹随机'}　<b>倍率：</b>×${(rg.finalMultiplier || 1).toFixed(2)}　<b>保底：</b>${formatMoney(rg.sideVaultCash || 0)}</p><button type="button" id="a1-m-mode" class="btn plain">切换模式（${s.mode === 'abyss' ? '换纯随机' : '换高压'}）</button><button type="button" id="a1-m-restart" class="btn red">重新开始</button>`;
      this.sheet('菜单', html);
      this.root.querySelector('#a1-m-mode').onclick = () => {
        this.show('a1-tv-sheet', false);
        this.callbacks.onToggleMode?.();
      };
      this.root.querySelector('#a1-m-restart').onclick = () => {
        this.show('a1-tv-sheet', false);
        this.callbacks.onRestart?.();
      };
    };

    this.$('a1-sheet-close').onclick = () => this.show('a1-tv-sheet', false);
    this.$('a1-tv-sheet').addEventListener('click', (e) => {
      if (e.target === this.$('a1-tv-sheet')) this.show('a1-tv-sheet', false);
    });
  }
}
