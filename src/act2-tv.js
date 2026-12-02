// 第二幕完整美式电视直播版 UI 控制器（全流程：选遗物、选柜、竞拍、拆箱、四步鉴宝、截胡、单柜结算）
// 严格遵循《给Antigravity的第二幕UI说明.md》：零规则改动，仅负责显示层包装 (skin) + 动画 + 音效联动

import { RIVAL_BIDDERS } from './container.js';

const DEBT = 1000000;
const GAVEL_MS = 6000;

export const TV_FACE = {
  matt: 'matt.png',
  twins: 'twins.png',
  yifei: 'socialite.png',
  collector: 'collector.png',
};

export const TV_NAME = {
  matt: '赌徒老马',
  twins: '纨绔双子',
  yifei: '捡漏名媛',
  collector: '古玩贩子',
};

const RENAME = [
  ['翡翠买家 · 一菲', '捡漏名媛'],
  ['港口收货王 · 老马', '赌徒老马'],
  ['翡翠一菲', '捡漏名媛'],
  ['一菲', '捡漏名媛'],
  ['暴躁老马', '赌徒老马'],
  ['淘金双子', '纨绔双子'],
  ['神秘大鳄', '识货行家'],
];

export function skin(v) {
  return JSON.parse(RENAME.reduce((t, [a, b]) => t.replaceAll(a, b), JSON.stringify(v)));
}

const money = (n) => (n < 0 ? '-' : '') + '$' + Math.abs(Math.round(n)).toLocaleString('en-US');
const short = (n) =>
  Math.abs(n) >= 10000
    ? `${n < 0 ? '-' : ''}$${+(Math.abs(n) / 10000).toFixed(1)}万`
    : money(n);

function packImg(w) {
  if (/皮箱|行李|琴|皮夹|复古大箱/.test(w)) return 'suitcase';
  if (/袋|包$|布包|小包/.test(w)) return 'bag';
  if (/纸|泡沫|外卖|收纳|档案|快递/.test(w)) return 'carton';
  if (/金属|铁|钢|铝|钛|保险|铅|航空|碳纤|密码|防爆|电脑/.test(w)) return 'metal';
  if (/绒|锦|礼|首饰|表|册|盒|亚克力|漆/.test(w)) return 'gift';
  return 'wood';
}

const SCREENS = ['tv-select', 'tv-bid', 'tv-unbox', 'tv-item', 'tv-intr', 'tv-sum', 'tv-relic'];

export class Act2TvController {
  constructor(rootEl) {
    this.root = rootEl;
    this.stage = rootEl.querySelector('#act2-tv-stage');
    this.eng = null;
    this.audio = null;
    this.callbacks = {};
    this.lot = 0;
    this.timer = null;
    this.left = 0;
    this.tool = null;
    this.ap = null;
    this.soldNow = null;
    this.busy = false;
    this.say = '';
    this.viewers = 26.0;
    this.opener = null;
    this.wipeTimer = null;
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
    const e = this.$('tv-wipe');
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

  snap() {
    return skin(this.eng.getSnapshot());
  }

  ticker(who, text) {
    if (!text) return;
    const t = this.$('tv-tick-text');
    const w = this.$('tv-tick-who');
    if (!t || !w) return;
    w.textContent = who;
    t.className = '';
    t.textContent = text;
    if (t.offsetWidth > t.parentElement.clientWidth) {
      t.style.setProperty('--t', `${Math.max(9, text.length * 0.32)}s`);
      t.className = 'long';
    }
    this.viewers += 0.2;
    const vEl = this.$('tv-viewers');
    if (vEl) vEl.textContent = `${this.viewers.toFixed(1)}万`;
  }

  heckle(s) {
    if (s.rivalHeckle) {
      this.ticker(s.rivalHeckle.who, s.rivalHeckle.text);
    }
  }

  hud(s) {
    const gap = DEBT - s.cash;
    this.$('tv-debt-label').textContent = gap > 0 ? '还差' : '净赚';
    this.$('tv-debt').textContent = money(Math.abs(gap));
    this.$('tv-cash').textContent = money(s.cash);
    const curLotNo = Math.min(
      s.containersCleared + (s.phase === 'CONTAINER_SUMMARY' ? 0 : 1),
      s.maxContainers
    );
    this.$('tv-round-no').textContent = `第${curLotNo}柜 共${s.maxContainers}柜`;
    this.$('tv-streak').textContent = s.profitStreak > 1 ? `连赚${s.profitStreak}柜` : '';
  }

  enter(portEngine, { audio, onLeave, onRestart } = {}) {
    this.stopTimer();
    this.eng = portEngine;
    this.audio = audio || null;
    this.callbacks = { onLeave, onRestart };
    this.lot = 0;
    this.tool = null;
    this.ap = null;
    this.soldNow = null;
    this.busy = false;
    this.say = '';
    this.viewers = 26.0;
    this.root.classList.remove('hidden');
    this.show('tv-sheet', false);
    this.fit();

    const s = this.snap();
    this.hud(s);
    this.ticker('港口直播', '第二场开始，先选一件港口遗物！');

    if (portEngine.pendingPortRelicChoices && portEngine.pendingPortRelicChoices.length > 0) {
      this.relics(portEngine.pendingPortRelicChoices, () => this.select());
    } else {
      this.select();
    }
  }

  cleanup() {
    this.stopTimer();
    if (this.wipeTimer) {
      clearTimeout(this.wipeTimer);
      this.wipeTimer = null;
    }
    const w = this.$('tv-wipe');
    if (w) w.classList.remove('go');
    this.busy = false;
    this.eng = null;
    this.ap = null;
    this.tool = null;
    this.soldNow = null;
    this.show('tv-sheet', false);
    this.root.classList.add('hidden');
  }

  // ---------- 遗物三选一 ----------
  relics(choices, after) {
    this.hud(this.snap());
    this.only('tv-relic');
    const box = this.$('tv-relics');
    box.innerHTML = skin(choices)
      .map(
        (r) =>
          `<button type="button" class="relic" data-id="${r.id}"><b>${r.name}<small>${r.tag}</small></b><span>${r.desc}</span></button>`
      )
      .join('');
    box.querySelectorAll('.relic').forEach((b) => {
      b.onclick = () => {
        if (this.busy || !this.eng) return;
        this.audio?.sfxCaseLatch();
        this.eng.selectPortRelic(b.dataset.id);
        this.cut(after);
      };
    });
  }

  // ---------- 选柜 ----------
  select() {
    if (!this.eng) return;
    this.audio?.setTrack('STAGE');
    const s = this.snap();
    this.hud(s);
    this.only('tv-select');
    const lineup = s.offerLineup || [];
    if (lineup.length === 0) return;

    this.lot = ((this.lot % lineup.length) + lineup.length) % lineup.length;
    const o = lineup[this.lot];
    const closed = s.containersCleared >= s.maxContainers;

    this.$('tv-lot-grade').textContent = `${o.gradeLabel}　${o.serial}`;
    this.$('tv-lot-name').textContent = o.theme.name;
    const img = this.$('tv-lot-img');
    img.className = `lot-img g-${o.grade}`;
    img.alt = o.theme.name;

    this.$('tv-lot-range').textContent = o.priceRangeLabel.replace(' ~ ', '～');
    this.$('tv-lot-start').textContent = money(o.startBid);
    this.$('tv-lot-step').textContent = `起拍　每档 ${short(o.bidStep)}`;
    this.$('tv-lot-mut').textContent = o.mutator ? `${o.mutator.name}　${o.mutator.badge}` : '无词条';
    this.$('tv-lot-who').textContent = closed || this.say ? '元莹 拍卖师' : '门缝线索';
    this.$('tv-lot-clue').textContent = closed ? '今天的拍卖已经全部结束' : this.say || o.theme.clues[0];
    this.say = '';

    this.$('tv-lot-dots').innerHTML = lineup.map((_, i) => `<i class="${i === this.lot ? 'on' : ''}"></i>`).join('');
    const btnRefresh = this.$('tv-btn-refresh');
    btnRefresh.textContent = `换柜 ${s.lineupRefreshesLeft}`;
    btnRefresh.disabled = !s.lineupRefreshesLeft || closed;

    const btnStart = this.$('tv-btn-start');
    btnStart.textContent = closed ? '拍卖结束' : o.canAfford ? '开始竞拍' : `还差 ${short(o.startBid - s.cash)}`;
    btnStart.disabled = closed || !o.canAfford;

    this.heckle(s);
  }

  turn(d) {
    if (this.busy || !this.eng) return;
    this.lot += d;
    this.select();
  }

  // ---------- 竞拍 ----------
  stopTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  drawTimer() {
    const fill = this.$('tv-gavel-fill');
    const num = this.$('tv-gavel-num');
    if (!fill || !num) return;
    fill.style.width = `${(this.left / GAVEL_MS) * 100}%`;
    num.textContent = `${(this.left / 1000).toFixed(1)}秒`;
    fill.parentElement.classList.toggle('hot', this.left <= 2000);
  }

  startTimer() {
    this.stopTimer();
    this.left = GAVEL_MS;
    this.drawTimer();
    this.timer = setInterval(() => {
      this.left = Math.max(0, this.left - 100);
      this.drawTimer();
      if (!this.left) this.hammer();
    }, 100);
  }

  bidding() {
    if (!this.eng) return;
    this.audio?.setTrack('BANKER');
    const s = this.snap();
    const a = s.activeContainer;
    const me = s.highestBidder === 'player';
    this.hud(s);
    this.only('tv-bid');

    const grade = this.eng.activeContainer.grade;
    const rival = RIVAL_BIDDERS.find((r) => r.id === s.highestBidder);
    this.$('tv-bid-serial').textContent = `正在拍卖　${a.serial}`;
    this.$('tv-bid-name').textContent = a.theme.name;
    this.$('tv-bid-img').className = `lot-img small g-${grade}`;
    this.$('tv-bid-price').textContent = money(s.currentBid);
    this.$('tv-bid-leader').textContent = me ? '你领先' : `${TV_NAME[rival.id]}领先`;
    this.$('tv-bid-price').parentElement.classList.toggle('mine', me);

    this.$('tv-bidders').innerHTML = [
      ...RIVAL_BIDDERS.map((r) => [r.id, TV_NAME[r.id], TV_FACE[r.id]]),
      ['player', '你', 'hero.png'],
    ]
      .map(
        ([id, name, img]) =>
          `<div class="bidder${s.highestBidder === id ? ' lead' : ''}"><img src="./assets/act2_tv/${img}" alt=""><b>${name}</b></div>`
      )
      .join('');

    const log = s.biddingLog[s.biddingLog.length - 1];
    this.$('tv-bid-who').textContent = log.speaker;
    this.$('tv-bid-say').textContent = s.biddingLog.length === 1 ? `${TV_NAME[rival.id]}率先举牌！` : log.text;

    const b1 = this.$('tv-btn-b1');
    const b2 = this.$('tv-btn-b2');
    b1.textContent = '+' + short(a.bidStep);
    b2.textContent = '+' + short(a.bidStep * 2);
    b1.disabled = s.currentBid + a.bidStep > s.cash;
    b2.disabled = s.currentBid + a.bidStep * 2 > s.cash;

    this.show('tv-btn-hammer', me);
    this.$('tv-bid-dock').classList.toggle('lead', me);
    this.heckle(s);
  }

  raise(n) {
    if (this.busy || !this.eng || this.eng.phase !== 'BIDDING') return;
    const r = this.eng.playerBid(n);
    if (!r.ok) {
      this.$('tv-bid-say').textContent = r.reason;
      return;
    }
    this.audio?.sfxAuctionGavel();
    this.bidding();
    this.startTimer();
  }

  hammer() {
    if (this.busy || !this.eng || this.eng.phase !== 'BIDDING') return;
    this.stopTimer();
    const winner = RIVAL_BIDDERS.find((r) => r.id === this.eng.highestBidder);
    const { won } = this.eng.resolveHammer();
    if (won) {
      this.audio?.sfxPadlockUnlock();
      this.tool = null;
      this.soldNow = null;
      this.say = '货柜是你的了，选一件开吧！';
      this.cut(() => this.unbox());
    } else {
      this.audio?.sfxGlassSlam();
      this.lot = 0;
      this.say = `被${TV_NAME[winner.id]}拍走了，新货柜已经到港`;
      this.cut(() => this.select());
    }
  }

  // ---------- 拆箱 ----------
  netOf(extra = 0) {
    return this.eng.earnedInContainer + extra - this.eng.activeContainer.paidBid;
  }

  netText(n) {
    return n >= 0 ? `本柜净赚 ${money(n)}` : `还差 ${money(-n)} 回本`;
  }

  unbox() {
    if (!this.eng) return;
    this.audio?.setTrack('STAGE');
    const s = this.snap();
    const a = s.activeContainer;
    const paid = Math.max(1, a.paidBid);
    const net = s.earnedInContainer - a.paidBid;
    this.hud(s);
    this.only('tv-unbox');

    this.$('tv-u-paid').textContent = money(a.paidBid);
    this.$('tv-u-earned').textContent = money(s.earnedInContainer);
    this.$('tv-u-netlabel').textContent = net >= 0 ? '净赚' : '还差回本';
    this.$('tv-u-net').textContent = money(Math.abs(net));
    this.$('tv-u-netbox').className = net >= 0 ? 'win' : '';
    this.$('tv-u-fill').style.width = `${Math.max(0, Math.min(100, (s.earnedInContainer / paid) * 100))}%`;
    this.$('tv-u-mut').firstChild.textContent = a.mutator ? `${a.mutator.name}　${a.mutator.badge}` : '无词条';

    const sealed = s.items.filter((x) => !x.opened).length;
    const packsEl = this.$('tv-packs');
    packsEl.className = 'packs' + (this.tool ? ' aim' : '');
    packsEl.innerHTML = s.items
      .map((it, idx) => {
        if (it.opened) {
          return `<button type="button" class="pack open ${it.rarity}" disabled aria-label="${it.name}，${money(it.payout)}"><img src="${it.image}" alt=""><b>${short(it.payout)}</b></button>`;
        }
        const tags = [
          it.xrayGlow && '<span class="heavy">最贵一件</span>',
          it.scanRange && `<span class="${it.shakenTag}">${it.scanRange.label.replace('~', '～')}</span>`,
          it.polished && '<span>已精修</span>',
          it.insured && '<span>已投保</span>',
        ]
          .filter(Boolean)
          .join('');
        // 统一所有未开箱的外观与标签，避免看包装提前猜出价值
        return `<button type="button" class="pack${it.xrayGlow ? ' glow' : ''}" data-id="${it.id}"><span class="tags">${tags}</span><img src="./assets/act2_tv/pack_wood.png" alt=""><b>神秘盲箱 #${idx + 1}</b></button>`;
      })
      .join('');

    this.root.querySelectorAll('.tool').forEach((b) => {
      const t = b.dataset.tool;
      b.querySelector('i').textContent = s.tools[t];
      b.disabled = !s.tools[t] || !sealed;
      b.classList.toggle('active', this.tool === t);
      b.setAttribute('aria-pressed', String(this.tool === t));
    });

    const finale = sealed === 1 && !s.finaleDoubleBetArmed;
    this.show('tv-btn-finale', finale);
    if (finale) this.$('tv-btn-finale').textContent = '押成本的10%，最后一件翻倍';

    this.$('tv-u-say').textContent =
      {
        shake: '点一件包裹，看估值范围',
        polish: '点一件包裹，非废品变现增加',
        insure: '点一件包裹，开出垃圾可理赔',
      }[this.tool] ||
      this.say ||
      (s.finaleDoubleBetArmed ? '翻倍已押上，开最后一件！' : `还有${sealed}件没开，选一件！`);
    this.say = '';
    this.heckle(s);
  }

  tapPack(id) {
    if (this.busy || !this.eng || this.eng.phase !== 'UNBOXING') return;
    if (this.tool) {
      const method = { shake: 'useToolShake', polish: 'useToolPolish', insure: 'useToolInsure' }[this.tool];
      const out = this.eng[method](id);
      this.audio?.sfxCaseLatch();
      this.say = !out.ok
        ? out.reason
        : this.tool === 'shake'
        ? `透视结果 ${out.scanRange.label.replace('~', '～')}`
        : this.tool === 'polish'
        ? '精修完成！'
        : '投保成功！';
      if (out.ok) this.tool = null;
      const keep = this.tool;
      this.tool = null;
      this.unbox();
      this.tool = keep;
      this.$('tv-packs').classList.toggle('aim', !!this.tool);
      this.root.querySelectorAll('.tool').forEach((b) => b.classList.toggle('active', b.dataset.tool === this.tool));
      return;
    }

    this.busy = true;
    this.audio?.sfxCaseLatch();
    const game = this.eng;
    const res = this.eng.openMysteryItem(id, { autoSettle: false });
    this.wipe().then(() => {
      if (game !== this.eng) return;
      this.busy = false;
      if (res.requiresAppraisal) {
        this.startAppraisal(res.openedItem);
      } else {
        this.itemResult(res.openedItem, res.openedItem.note, res.portRogueEvent);
      }
    });
  }

  // ---------- 开箱结果 & 四步鉴宝 ----------
  itemBase(it) {
    this.hud(this.snap());
    this.only('tv-item');
    const img = this.$('tv-it-img');
    img.src = it.image;
    img.alt = it.name;
    this.$('tv-it-tag').textContent =
      { trash: '废品', legend: '传说珍品', epic: '史诗珍品', rare: '稀有珍品' }[it.rarity] || '开箱结果';
  }

  itemResult(it, text, event) {
    it = skin(it);
    text = text && skin(text);
    event = event && skin(event);
    this.ap = null;
    this.itemBase(it);
    const bad = it.rarity === 'trash';
    this.$('tv-item').classList.toggle('bad', bad);
    this.$('tv-it-tiles').innerHTML = '';
    this.$('tv-it-steps').innerHTML = '';
    this.$('tv-it-name').textContent = it.name;
    this.$('tv-it-val').textContent = money(it.payout);
    this.$('tv-it-pnl').textContent = this.netText(this.netOf());
    this.$('tv-it-say').textContent = event || text;
    this.$('tv-it-reina').src = `./assets/act2_tv/reina_${bad ? 'sad' : 'happy'}.png`;
    this.show('tv-it-reina', true);
    this.show('tv-it-cash', false);
    this.$('tv-it-next').textContent = '继续';
    if (bad) this.audio?.sfxRevealMega();
    else this.audio?.sfxRevealLow();
  }

  startAppraisal(it) {
    this.ap = { it, seen: 0, tiles: new Set() };
    this.itemBase(it);
    this.$('tv-item').classList.remove('bad');
    const tilesEl = this.$('tv-it-tiles');
    tilesEl.innerHTML = ['外观', '工艺', '暗标', '终检'].map((t, i) => `<button type="button" data-i="${i}">${t}</button>`).join('');
    tilesEl.querySelectorAll('button').forEach((b) => {
      b.onclick = () => this.revealTile(+b.dataset.i);
    });
    this.$('tv-it-name').textContent = '发现珍品，开始鉴宝';
    this.$('tv-it-val').textContent = '$ ? ? ?';
    this.$('tv-it-pnl').textContent = this.netText(this.netOf());
    this.$('tv-it-say').textContent = '揭开一块看一次估值，中途随时能卖';
    this.show('tv-it-reina', false);
    this.show('tv-it-cash', false);
    this.$('tv-it-next').textContent = '揭开第1块';
    this.drawSteps();
    this.heckle(this.snap());
  }

  drawSteps() {
    this.$('tv-it-steps').innerHTML = this.ap.it.appraisalSteps
      .map((st, i) =>
        i >= this.ap.seen
          ? '<li>？</li>'
          : `<li class="${!i || st.value >= this.ap.it.appraisalSteps[i - 1].value ? 'up' : 'down'}">${short(st.value)}</li>`
      )
      .join('');
  }

  revealTile(i = [0, 1, 2, 3].find((n) => !this.ap.tiles.has(n))) {
    if (this.busy || !this.ap || this.ap.tiles.has(i)) return;
    this.audio?.sfxCaseLatch();
    this.ap.tiles.add(i);
    this.$('tv-it-tiles').children[i].classList.add('off');
    const step = this.ap.it.appraisalSteps[this.ap.seen++];
    this.drawSteps();
    if (this.ap.seen === 4) return this.settleAppraisal(null);
    this.$('tv-it-val').textContent = money(step.value);
    this.$('tv-it-name').textContent = step.pieceLabel.slice(2) + '完成';
    this.$('tv-it-pnl').textContent = '现在卖：' + this.netText(this.netOf(step.value));
    this.$('tv-it-say').textContent = skin(step.comment);
    this.$('tv-it-cash').textContent = `现在卖 ${short(step.value)}`;
    this.show('tv-it-cash', true);
    this.$('tv-it-next').textContent = this.ap.seen === 3 ? '赌终检' : `揭开第${this.ap.seen + 1}块`;
  }

  settleAppraisal(step) {
    const steps = this.ap.it.appraisalSteps;
    const res = this.eng.settleProgressiveAppraisal(this.ap.it.id, { cashedOutAtStep: step });
    const d = res.appraisalDelta;
    const text =
      step === null
        ? steps[3].comment
        : d >= 0
        ? `卖得好！比真实价值多赚 ${money(d)}`
        : `卖早了！比真实价值少赚 ${money(-d)}`;
    this.itemResult(res.openedItem, text, step === null ? res.portRogueEvent : null);
    if (step !== null) {
      this.$('tv-item').classList.toggle('bad', d < 0);
      this.$('tv-it-reina').src = `./assets/act2_tv/reina_${d < 0 ? 'sad' : 'happy'}.png`;
      if (res.portRogueEvent) this.ticker('额外加成', res.portRogueEvent);
    }
  }

  routeAfterItem() {
    if (!this.eng) return;
    const p = this.eng.phase;
    if (p === 'INTERRUPT_OFFER') this.interrupt();
    else if (p === 'CONTAINER_SUMMARY') this.summary();
    else this.unbox();
  }

  // ---------- 截胡 ----------
  interrupt() {
    this.audio?.setTrack('BANKER');
    this.audio?.sfxPhoneRing();
    const s = this.snap();
    const it = s.activeInterrupt;
    const id = it.interrupter.id;
    const after = this.netOf(it.offer);
    this.hud(s);
    this.only('tv-intr');
    const img = this.$('tv-in-img');
    img.src = `./assets/act2_tv/${TV_FACE[id] || 'socialite.png'}`;
    img.alt = TV_NAME[id] || it.interrupter.name;
    this.$('tv-in-name').innerHTML = `${TV_NAME[id] || it.interrupter.name}<small>截胡买家</small>`;
    this.$('tv-in-after').textContent = after >= 0 ? `卖完赚${short(after)}` : `卖完亏${short(-after)}`;
    this.$('tv-in-say').textContent = it.quote;
    this.$('tv-in-offer').textContent = money(it.offer);
    this.$('tv-in-target').textContent =
      it.mode === 'single' ? `只买：${it.targetWrap}` : `打包买走剩下${it.targetCount}件`;
  }

  decideInterrupt(yes) {
    if (this.busy || !this.eng || this.eng.phase !== 'INTERRUPT_OFFER') return;
    if (yes) this.audio?.sfxDealHammer();
    else this.audio?.sfxGlassSlam();
    const { soldOutcome: o } = this.eng.resolveInterrupt(yes);
    if (o.accepted) {
      this.soldNow = o;
      this.say =
        o.delta >= 0
          ? `卖赚了！里面只值 ${money(o.actualValue)}`
          : `卖亏了！里面值 ${money(o.actualValue)}`;
    } else {
      this.say = '不卖，继续自己开！';
    }
    this.cut(() => this.routeAfterItem());
  }

  // ---------- 单柜结算 ----------
  summary() {
    this.audio?.setTrack('STAGE');
    const s = this.snap();
    const h = s.history[s.history.length - 1];
    const win = h.profit >= 0;
    this.hud(s);
    this.only('tv-sum');
    this.$('tv-sum').classList.toggle('bad', !win);
    this.$('tv-su-tag').textContent = win ? '本柜净赚' : '本柜亏损';
    this.$('tv-su-name').textContent = h.themeName;
    this.$('tv-su-net').textContent = (win ? '+' : '') + money(h.profit);
    this.$('tv-su-paid').textContent = money(h.paidBid);
    this.$('tv-su-earned').textContent = money(h.earned);
    this.show('tv-su-sold', !!this.soldNow);
    if (this.soldNow) {
      this.$('tv-su-sold').firstChild.textContent =
        this.soldNow.delta >= 0
          ? `卖赚了 ${money(this.soldNow.delta)}`
          : `卖亏了 ${money(-this.soldNow.delta)}`;
    }
    this.$('tv-su-img').src = `./assets/act2_tv/yuanying_${win ? 'host' : 'shock'}.png`;
    const more = s.containersCleared < s.maxContainers && s.cash >= 10;
    this.$('tv-su-say').textContent =
      s.cash >= DEBT
        ? '债已经还清了！还要继续吗？'
        : !more
        ? '拍卖到此结束！'
        : win
        ? '手气正好，再来一柜？'
        : '还有机会翻盘，再来一柜？';
    this.show('tv-su-next', more);
    this.$('tv-su-leave').parentElement.classList.toggle('one', !more);
  }

  nextLot() {
    if (this.busy || !this.eng) return;
    const go = () => {
      this.eng.nextContainerRound();
      this.lot = 0;
      this.soldNow = null;
      this.select();
    };
    const c = this.eng.pendingPortRelicChoices;
    this.cut(c && c.length ? () => this.relics(c, go) : go);
  }

  leaveToVerdict() {
    if (this.busy || !this.eng) return;
    const cash = this.eng.cash;
    this.stopTimer();
    this.show('tv-sheet', false);
    this.root.classList.add('hidden');
    this.callbacks.onLeave?.(cash);
  }

  // ---------- 弹层 ----------
  sheet(title, html) {
    this.opener = document.activeElement;
    this.$('tv-sheet-title').textContent = title;
    this.$('tv-sheet-body').innerHTML = html;
    this.show('tv-sheet', true);
    this.$('tv-sheet-close')?.focus({ preventScroll: true });
  }

  closeSheet() {
    this.show('tv-sheet', false);
    this.opener?.focus?.({ preventScroll: true });
  }

  _mutText(m) {
    return m ? `<p><b>${m.name}：</b>${m.desc}</p>` : '';
  }

  _bindEvents() {
    this.$('tv-lot-prev').onclick = () => this.turn(-1);
    this.$('tv-lot-next').onclick = () => this.turn(1);

    let sx = null;
    const sel = this.$('tv-select');
    sel.addEventListener('pointerdown', (e) => {
      sx = e.target.closest('button') ? null : e.clientX;
    });
    sel.addEventListener('pointerup', (e) => {
      if (sx !== null && Math.abs(e.clientX - sx) > 40) this.turn(e.clientX < sx ? 1 : -1);
      sx = null;
    });

    this.$('tv-btn-refresh').onclick = () => {
      if (this.busy || !this.eng) return;
      this.audio?.sfxCaseLatch();
      const r = this.eng.refreshLineup();
      this.say = r.ok ? '新一批货柜已经到港！' : r.reason;
      this.lot = 0;
      this.cut(() => this.select());
    };

    this.$('tv-btn-start').onclick = () => {
      if (this.busy || !this.eng) return;
      this.audio?.sfxAuctionGavel();
      this.eng.startBiddingForSlot(this.lot);
      // 转场结束、竞拍画面出现后再开始倒计时
      this.cut(() => {
        this.bidding();
        this.startTimer();
      });
    };

    this.$('tv-lot-info').onclick = () => {
      if (!this.eng) return;
      const o = this.snap().offerLineup[this.lot];
      if (!o) return;
      this.sheet(o.theme.name, this._mutText(o.mutator) + o.theme.clues.map((c) => `<p>${c}</p>`).join(''));
    };

    this.$('tv-btn-leave').onclick = () => this.leaveToVerdict();
    this.$('tv-su-leave').onclick = () => this.leaveToVerdict();

    this.$('tv-btn-b1').onclick = () => this.raise(1);
    this.$('tv-btn-b2').onclick = () => this.raise(2);
    this.$('tv-btn-hammer').onclick = () => {
      if (this.eng?.highestBidder === 'player') this.hammer();
    };
    this.$('tv-btn-pass').onclick = () => {
      if (this.busy || !this.eng || this.eng.phase !== 'BIDDING') return;
      this.stopTimer();
      this.audio?.sfxGlassSlam();
      this.eng.passContainer();
      this.lot = 0;
      this.say = '你放弃了，新货柜已经到港';
      this.cut(() => this.select());
    };

    this.$('tv-packs').addEventListener('click', (e) => {
      const b = e.target.closest('.pack[data-id]');
      if (b) this.tapPack(+b.dataset.id);
    });

    this.root.querySelectorAll('.tool').forEach((b) => {
      b.onclick = () => {
        if (this.busy || !this.eng) return;
        this.tool = this.tool === b.dataset.tool ? null : b.dataset.tool;
        this.unbox();
      };
    });

    this.$('tv-u-mut').onclick = () => {
      const m = this.eng?.activeContainer?.mutator;
      this.sheet('本柜词条', this._mutText(m));
    };

    this.$('tv-btn-finale').onclick = () => {
      if (this.busy || !this.eng) return;
      this.audio?.sfxDealHammer();
      const r = this.eng.armFinaleDoubleBet();
      this.say = r.ok ? `押了 ${money(r.stake)}，最后一件翻倍！` : r.reason;
      this.unbox();
    };

    this.$('tv-it-next').onclick = () => {
      if (this.busy) return;
      if (this.ap) this.revealTile();
      else this.cut(() => this.routeAfterItem());
    };

    this.$('tv-it-cash').onclick = () => {
      if (!this.busy && this.ap && this.ap.seen) {
        this.audio?.sfxDealHammer();
        this.settleAppraisal(this.ap.seen - 1);
      }
    };

    this.$('tv-in-yes').onclick = () => this.decideInterrupt(true);
    this.$('tv-in-no').onclick = () => this.decideInterrupt(false);
    this.$('tv-su-next').onclick = () => this.nextLot();

    this.$('tv-su-sold').onclick = () => {
      if (!this.soldNow) return;
      this.sheet(
        '卖掉的东西',
        `<p>卖了 ${money(this.soldNow.offer)}，实际值 ${money(this.soldNow.actualValue)}</p><div class="list">${this.soldNow.revealedItems
          .map((i) => `<div><img src="${i.image}" alt=""><span>${i.name}</span><b>${money(i.value)}</b></div>`)
          .join('')}</div>`
      );
    };

    this.$('tv-btn-menu').onclick = () => {
      if (!this.eng) return;
      const r = skin(this.eng.portRelics || []);
      this.sheet(
        '菜单',
        `${
          r.length
            ? '<p>已有遗物：</p>' + r.map((x) => `<p><b>${x.name}：</b>${x.desc}</p>`).join('')
            : '<p>还没有遗物。</p>'
        }<button type="button" id="tv-m-restart" class="btn red">重新开始</button>`
      );
      const btn = this.root.querySelector('#tv-m-restart');
      if (btn) {
        btn.onclick = () => {
          this.closeSheet();
          this.callbacks.onRestart?.();
        };
      }
    };

    this.$('tv-sheet-close').onclick = () => this.closeSheet();
    this.$('tv-sheet').addEventListener('click', (e) => {
      if (e.target === this.$('tv-sheet')) this.closeSheet();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.$('tv-sheet').classList.contains('hidden')) {
        this.closeSheet();
      }
    });
  }
}
