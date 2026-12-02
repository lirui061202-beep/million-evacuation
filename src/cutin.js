// Cinema Anime Cut-In Intermissions + Mechanical Padlock & Slot-Reel Vault Reveal Engine

import { formatMoney } from './config.js';

/**
 * Format an amount into fixed 7 slot cells: [M, Hk, Tk, k, H, T, O] or special cents mode ($0.01)
 */
export function buildSlotCells(amount) {
  if (amount === 0.01) {
    return {
      isCents: true,
      chars: ['0', '.', '0', '1'],
      commaAfter: [],
    };
  }
  const intVal = Math.max(0, Math.round(amount));
  const str = String(intVal);
  // Pad cleanly to at least 4 reels (or 7 if >= 1,000,000, 6 if >= 10,000, 5 if >= 1,000)
  const targetLen = intVal >= 1000000 ? 7 : 6;
  const padded = str.padStart(targetLen, '0');
  const chars = padded.split('');
  // Leading zeros become dim/blank once locked except the ones digit
  const firstNonZero = chars.findIndex((c) => c !== '0');
  const effectiveStart = firstNonZero === -1 ? chars.length - 1 : firstNonZero;
  return {
    isCents: false,
    chars,
    effectiveStart,
    commaAfter: targetLen === 7 ? [0, 3] : [2],
  };
}

/**
 * Controller for the full-screen portrait anime cut-in intermissions:
 * 1. INTRO_SHOWTIME (开场入场)
 * 2. REINA_KEY_OPEN (玲奈开关键大箱)
 * 3. INTRUDER_ALERT (有人来问要不要卖)
 * 4. CONTAINER_UNLOCK (拍下集装箱破锁破门)
 * 5. FINAL_CLIMAX (终局最后开箱)
 */
// Optional local MP4 video cut-ins (drop files into assets/video/ & list keys here to enable)
export const CUTIN_VIDEO_MAP = {};

export class CinemaCutInController {
  constructor(overlayEl, audio) {
    this.el = overlayEl;
    this.audio = audio;
    this.activeTimer = null;
    this.resolver = null;
    this.availableVideos = new Set(Object.keys(CUTIN_VIDEO_MAP));

    this.el.addEventListener('click', () => this.skip());
  }

  skip() {
    if (this.activeTimer) {
      clearTimeout(this.activeTimer);
      this.activeTimer = null;
    }
    const vid = this.el.querySelector('video');
    if (vid) {
      try {
        vid.pause();
        vid.removeAttribute('src');
        vid.load();
      } catch {
        // ignore
      }
    }
    this.el.classList.add('hidden');
    this.el.innerHTML = '';
    if (this.resolver) {
      const r = this.resolver;
      this.resolver = null;
      r();
    }
  }

  play(type, opts = {}) {
    this.skip();
    return new Promise((resolve) => {
      this.resolver = resolve;

      let themeClass = 'cutin-gold';
      let badge = 'SPECIAL CUT-IN';
      let headline = '百万撤离';
      let sub = '';
      let visualHtml = '';
      let durationMs = 1450;

      if (type === 'INTRO_SHOWTIME') {
        themeClass = 'cutin-gold';
        badge = 'LIVE BROADCAST · 星光启幕';
        headline = '百万撤离 · 录制开始！';
        sub = '元莹 × 玲奈 × 一菲 全员就位';
        visualHtml = `
          <div class="cutin-trio">
            <img src="./assets/yuanying_host.png" class="ct-left" alt="" />
            <img src="./assets/reina_case_hold.png" class="ct-center" alt="" />
            <img src="./assets/official/yifei_default.png" class="ct-right" alt="" />
          </div>
        `;
        durationMs = 1500;
      } else if (type === 'REINA_KEY_OPEN') {
        themeClass = 'cutin-crimson';
        badge = opts.badge || 'CRITICAL CASE · 关键时刻';
        headline = opts.headline || `玲奈揭晓 #${opts.caseId || '?'} 号箱！`;
        sub = opts.sub || '心跳飙升 · 密码锁即将弹开…';
        visualHtml = `<img src="./assets/reina_case_open.png" class="ct-hero-reina" alt="" />`;
        durationMs = 1250;
      } else if (type === 'INTRUDER_ALERT') {
        themeClass = 'cutin-emerald';
        badge = '<img class="ui-ico" src="./assets/icons/ico_alert.png" alt="" /> EMERGENCY OFFER · 中途截胡';
        headline = opts.headline || '慢着！有人来问要不要卖！';
        sub = opts.sub || `${opts.who || '神秘买家'} 突然闯入集装箱开价`;
        visualHtml = `<img src="${opts.avatar || './assets/yifei_banker.png'}" class="ct-banner-cg" alt="" />`;
        durationMs = 1450;
      } else if (type === 'CONTAINER_UNLOCK') {
        themeClass = 'cutin-amber';
        badge = '<img class="ui-ico" src="./assets/icons/ico_gavel.png" alt="" /> 落锤成交 · 破锁开柜';
        headline = opts.headline || '剪断海关封条！大门开启！';
        sub = opts.sub || '神秘集装箱内部即将曝光…';
        visualHtml = `
          <div class="ct-unlock-stage">
            <img src="./assets/container_closed.png" class="ct-cont" alt="" />
            <img src="./assets/ui_padlock_dial.png" class="ct-padlock-burst" alt="" />
          </div>
        `;
        durationMs = 1550;
      } else if (type === 'FINAL_CLIMAX') {
        themeClass = 'cutin-crimson';
        badge = 'FINAL REVEAL · 终极命运';
        headline = opts.headline || '最后时刻 · 真相揭晓！！';
        sub = opts.sub || '成王败寇，就在这一秒';
        visualHtml = `<img src="./assets/reina_case_open.png" class="ct-hero-reina" alt="" />`;
        durationMs = 1350;
      }

      const videoUrl = this.availableVideos.has(type) ? CUTIN_VIDEO_MAP[type] : null;
      if (videoUrl) {
        visualHtml = `
          <div class="ct-video-frame">
            <video class="ct-video-el" src="${videoUrl}" autoplay playsinline muted></video>
          </div>
        `;
        durationMs = 4200;
      }

      this.el.innerHTML = `
        <div class="cutin-stage ${themeClass}">
          <div class="cutin-bar top"></div>
          <div class="cutin-speedlines"></div>
          <div class="cutin-content">
            <div class="cutin-badge">${badge}</div>
            ${visualHtml}
            <div class="cutin-headline">${headline}</div>
            <div class="cutin-sub">${sub}</div>
          </div>
          <div class="cutin-skip-hint">轻点跳过 ▶</div>
          <div class="cutin-bar bottom"></div>
        </div>
      `;
      this.el.classList.remove('hidden');

      const vidEl = this.el.querySelector('.ct-video-el');
      if (vidEl) {
        vidEl.addEventListener('ended', () => this.skip(), { once: true });
        vidEl.addEventListener('error', () => this.skip(), { once: true });
        const playPromise = vidEl.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {});
        }
      }

      this.activeTimer = window.setTimeout(() => {
        this.skip();
      }, durationMs);
    });
  }
}

/**
 * Mechanical Combination Padlock + Multi-Reel Slot Machine Lock-In Controller
 * Locks digits from RIGHT to LEFT so the highest/most dramatic digit locks LAST with heartbeat slow-down!
 */
export class SlotVaultController {
  constructor(mountEl, audio, onComplete) {
    this.mountEl = mountEl;
    this.audio = audio;
    this.onComplete = onComplete;
    this.timers = [];
    this.intervals = [];
    this.running = false;
    this.finalTargetAmount = 0;
    this.finalCallback = null;

    this.mountEl.addEventListener('click', () => {
      if (this.running) this.fastFinish();
    });
  }

  clearAll() {
    this.timers.forEach((id) => clearTimeout(id));
    this.intervals.forEach((id) => clearInterval(id));
    this.timers = [];
    this.intervals = [];
    this.running = false;
  }

  /**
   * Run padlock crack -> multi-reel spin -> staggered right-to-left lock-in!
   */
  spinToAmount(targetAmount, { dramatic = false, skipPadlock = false, onDone = null } = {}) {
    this.clearAll();
    this.running = true;
    this.finalTargetAmount = targetAmount;
    this.finalCallback = onDone;

    const spec = buildSlotCells(targetAmount);
    const numReels = spec.chars.length;

    // Build mechanical vault chassis HTML
    let reelsHtml = '<span class="slot-currency">$</span>';
    for (let i = 0; i < numReels; i++) {
      const ch = spec.chars[i];
      if (ch === '.') {
        reelsHtml += '<span class="slot-sep">.</span>';
      } else {
        reelsHtml += `
          <div class="slot-reel spinning" data-idx="${i}">
            <div class="reel-digit">${Math.floor(Math.random() * 10)}</div>
            <div class="reel-lock-led"></div>
          </div>
        `;
      }
      if (spec.commaAfter.includes(i)) {
        reelsHtml += '<span class="slot-sep">,</span>';
      }
    }

    this.mountEl.innerHTML = `
      <div class="slot-vault-chassis ${dramatic ? 'is-dramatic' : ''}">
        <div class="slot-reels-window">
          ${reelsHtml}
        </div>
        ${
          skipPadlock
            ? ''
            : `<div class="vault-padlock-cover">
                 <img src="./assets/ui_padlock_dial.png" class="vault-padlock-img" alt="密码锁" />
                 <span class="vault-padlock-txt">密码解扣中…</span>
               </div>`
        }
        <div class="slot-skip-tip">轻点机框可加速定格</div>
      </div>
    `;

    const reelNodes = [...this.mountEl.querySelectorAll('.slot-reel')];
    const padlockCover = this.mountEl.querySelector('.vault-padlock-cover');

    // Phase 1: Padlock rattling & snap unlock
    const padlockDelay = skipPadlock ? 40 : 460;
    if (!skipPadlock && padlockCover) {
      for (let k = 0; k < 4; k++) {
        this.timers.push(window.setTimeout(() => this.audio.sfxPadlockTick(k), k * 90));
      }
      this.timers.push(
        window.setTimeout(() => {
          this.audio.sfxPadlockUnlock();
          padlockCover.classList.add('unlocked');
        }, padlockDelay - 60)
      );
    }

    // Phase 2: Spin all reels rapidly!
    const lockedSet = new Set();
    let tickCounter = 0;
    const spinInterval = window.setInterval(() => {
      tickCounter++;
      if (tickCounter % 2 === 0) {
        this.audio.sfxSlotTick(lockedSet.size / Math.max(1, reelNodes.length));
      }
      for (const node of reelNodes) {
        const idx = Number(node.dataset.idx);
        if (!lockedSet.has(idx)) {
          const digitEl = node.querySelector('.reel-digit');
          digitEl.textContent = String((Number(digitEl.textContent || 0) + 1 + Math.floor(Math.random() * 3)) % 10);
        }
      }
    }, 48);
    this.intervals.push(spinInterval);

    // Phase 3: Lock reels from RIGHT to LEFT so the highest digit creates maximum heartbeat suspense!
    const reelOrder = reelNodes.map((n) => Number(n.dataset.idx)).reverse();
    let cursorMs = padlockDelay + 340;

    reelOrder.forEach((idx, seqPos) => {
      const isLast = seqPos === reelOrder.length - 1;
      const isPenultimate = seqPos === reelOrder.length - 2;
      const stepGap = isLast
        ? dramatic
          ? 640
          : 420
        : isPenultimate && dramatic
        ? 340
        : 185;
      cursorMs += stepGap;

      // Heartbeat thump right before the final 2 leading digits lock!
      if ((isLast || isPenultimate) && dramatic) {
        this.timers.push(
          window.setTimeout(() => {
            this.audio.sfxHeartbeatThump(isLast);
            const chassis = this.mountEl.querySelector('.slot-vault-chassis');
            if (chassis) {
              chassis.classList.remove('heartbeat-flash');
              void chassis.offsetWidth;
              chassis.classList.add('heartbeat-flash');
            }
          }, Math.max(padlockDelay, cursorMs - 220))
        );
      }

      this.timers.push(
        window.setTimeout(() => {
          lockedSet.add(idx);
          const node = reelNodes.find((n) => Number(n.dataset.idx) === idx);
          if (node) {
            const finalChar = spec.chars[idx];
            const isLeadingZero = !spec.isCents && idx < spec.effectiveStart;
            node.classList.remove('spinning');
            node.classList.add('locked');
            if (isLeadingZero) node.classList.add('dim-zero');
            node.querySelector('.reel-digit').textContent = isLeadingZero ? '0' : finalChar;
          }
          this.audio.sfxReelLock(seqPos, isLast && dramatic);

          if (isLast) {
            this._finishCleanly();
          }
        }, cursorMs)
      );
    });
  }

  fastFinish() {
    const spec = buildSlotCells(this.finalTargetAmount);
    const reelNodes = [...this.mountEl.querySelectorAll('.slot-reel')];
    const padlockCover = this.mountEl.querySelector('.vault-padlock-cover');
    if (padlockCover) padlockCover.classList.add('unlocked');

    for (const node of reelNodes) {
      const idx = Number(node.dataset.idx);
      const isLeadingZero = !spec.isCents && idx < spec.effectiveStart;
      node.classList.remove('spinning');
      node.classList.add('locked');
      if (isLeadingZero) node.classList.add('dim-zero');
      node.querySelector('.reel-digit').textContent = spec.chars[idx];
    }
    this.audio.sfxReelLock(6, true);
    this._finishCleanly();
  }

  _finishCleanly() {
    const cb = this.finalCallback;
    this.clearAll();
    const chassis = this.mountEl.querySelector('.slot-vault-chassis');
    if (chassis) chassis.classList.add('settled');
    const tip = this.mountEl.querySelector('.slot-skip-tip');
    if (tip) tip.textContent = formatMoney(this.finalTargetAmount);
    if (cb) cb();
    if (this.onComplete) this.onComplete(this.finalTargetAmount);
  }
}
