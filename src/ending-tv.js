// 20 档结局美式电视直播版控制器（严格移植自 ending.html，不修改 src/ranks.js）

import { getTwentyTierRank, MILLION_TARGET, TWENTY_TIERS } from './ranks.js';

const RENAME = [
  ['演播厅连带 26 个箱子我出价收购', '演播厅我出价收购'],
  ['考虑 Deal or No Deal 了', '考虑卖不卖了'],
  ['暴躁老马', '赌徒老马'],
  ['淘金双子', '纨绔双子'],
  ['翡翠一菲', '捡漏名媛'],
  ['一菲', '捡漏名媛'],
];

const BREAK = { 6: '科目三 ', 7: '哈士奇', 9: '紧身衣', 16: '包厢' };

const skinText = (v) => RENAME.reduce((s, [a, b]) => s.replaceAll(a, b), String(v ?? ''));
const lines = (r) => {
  const t = skinText(r.title);
  const b = BREAK[r.tier];
  return b ? t.replace(b, `${b.trimEnd()}\n`) : t.replace(' · ', ' ·\n');
};
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const artPath = (tier) => `./assets/act2_tv/ending_${String(tier).padStart(2, '0')}.jpg`;

export class EndingTvController {
  constructor(rootEl) {
    this.root = rootEl;
    this.stage = rootEl.querySelector('#ending-tv-stage');
    this.onAgain = null;
    this._bindEvents();
    this._ro = new ResizeObserver(() => this.fit());
    this._ro.observe(document.documentElement);
    this.fit();
  }

  $(id) {
    return this.root.querySelector(`#${id}`);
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

  show(finalCash, { audio, onAgain } = {}) {
    this.onAgain = onAgain || null;
    const r = getTwentyTierRank(finalCash);
    this.$('en-ending').classList.toggle('ok', r.debtCleared);
    const img = this.$('en-art');
    img.src = artPath(r.tier);
    img.alt = skinText(r.title);
    this.$('en-no').textContent = `结局${r.tier}，共${TWENTY_TIERS.length}个`;
    this.$('en-stamp').textContent = r.stampText;
    this.$('en-kind').textContent = r.debtCleared ? '债务已还清' : '债务没还清';
    this.$('en-title').textContent = lines(r);
    this.$('en-cash').textContent = money(r.amount);
    this.$('en-gap-label').textContent = r.debtCleared ? '还清后净赚' : '还差';
    this.$('en-gap').textContent = money(Math.abs(MILLION_TARGET - r.amount));
    this.$('en-tiers').innerHTML = TWENTY_TIERS.map(
      (t) => `<i class="${t.tier < r.tier ? 'past' : t.tier === r.tier ? 'now' : ''}${t.tier === 11 ? ' line' : ''}"></i>`
    ).join('');
    this.$('en-tiers').setAttribute('aria-label', `第${r.tier}档，共${TWENTY_TIERS.length}档，第11档起还清债务`);
    this.$('en-text1').textContent = skinText(r.roast);
    this.$('en-text2').textContent = skinText(r.taunt);
    this.$('en-sheet').classList.add('hidden');
    this.root.classList.remove('hidden');
    this.fit();

    if (r.debtCleared) audio?.sfxDealHammer();
    else audio?.sfxRevealMega();
  }

  hide() {
    this.$('en-sheet').classList.add('hidden');
    this.root.classList.add('hidden');
  }

  _bindEvents() {
    this.$('en-roast').onclick = () => {
      this.$('en-sheet').classList.remove('hidden');
      this.$('en-sheet-close')?.focus({ preventScroll: true });
    };
    const close = () => {
      this.$('en-sheet').classList.add('hidden');
      this.$('en-roast')?.focus({ preventScroll: true });
    };
    this.$('en-sheet-close').onclick = close;
    this.$('en-sheet').onclick = (e) => {
      if (e.target === this.$('en-sheet')) close();
    };
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.$('en-sheet').classList.contains('hidden')) close();
    });
    this.$('en-again').onclick = () => {
      this.hide();
      this.onAgain?.();
    };
  }
}
