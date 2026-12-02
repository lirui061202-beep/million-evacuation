// Canvas Stage Lighting, Sweeping Spotlights, Shatter Shards & Golden Confetti Engine

export class StageFX {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.pressure = 0.1; // 0..1
    this.bankerActive = false;
    this.rafId = null;
    this.lastTime = 0;

    this._resize = this._resize.bind(this);
    this._loop = this._loop.bind(this);
    window.addEventListener('resize', this._resize);
    this._resize();
    this.start();
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setMood({ pressure = 0.1, bankerActive = false }) {
    this.pressure = Math.max(0, Math.min(1, pressure));
    this.bankerActive = Boolean(bankerActive);
  }

  burstGold(count = 48) {
    const cx = this.w * 0.5;
    const cy = this.h * 0.45;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 340;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 160,
        y: cy + (Math.random() - 0.5) * 80,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 140,
        size: 4 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        life: 1.2 + Math.random() * 0.9,
        maxLife: 2.1,
        color: Math.random() < 0.6 ? '#ffd86b' : Math.random() < 0.5 ? '#fff3c4' : '#ff9f43',
        shape: 'confetti',
      });
    }
  }

  burstShatter(count = 40) {
    const cx = this.w * 0.5;
    const cy = this.h * 0.44;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 160 + Math.random() * 380;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 200,
        y: cy + (Math.random() - 0.5) * 100,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 6 + Math.random() * 10,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        life: 0.9 + Math.random() * 0.7,
        maxLife: 1.6,
        color: Math.random() < 0.65 ? '#ff4757' : '#ffbe76',
        shape: 'shard',
      });
    }
  }

  burstRelief(count = 26) {
    const cx = this.w * 0.5;
    const cy = this.h * 0.45;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 220;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        size: 3 + Math.random() * 5,
        rot: 0,
        vrot: 4,
        life: 0.8 + Math.random() * 0.5,
        maxLife: 1.3,
        color: Math.random() < 0.5 ? '#55efc4' : '#74b9ff',
        shape: 'spark',
      });
    }
  }

  start() {
    if (this.rafId) return;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this._loop);
  }

  _loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const t = now / 1000;
    const ctx = this.ctx;

    ctx.clearRect(0, 0, this.w, this.h);

    // Sweeping studio spotlights
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const beams = [
      { ox: this.w * 0.14, oy: -20, sweep: Math.sin(t * 0.55) * 0.24 + 0.22, color: this.bankerActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255, 210, 102, 0.11)' },
      { ox: this.w * 0.86, oy: -20, sweep: -Math.sin(t * 0.48 + 1.2) * 0.24 - 0.22, color: this.bankerActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255, 107, 129, 0.09)' },
      { ox: this.w * 0.5, oy: -30, sweep: Math.sin(t * 0.35) * 0.14, color: this.bankerActive ? 'rgba(52, 211, 153, 0.14)' : `rgba(255, ${Math.round(205 - this.pressure * 120)}, 90, 0.10)` },
    ];
    for (const b of beams) {
      ctx.save();
      ctx.translate(b.ox, b.oy);
      ctx.rotate(b.sweep);
      const grad = ctx.createLinearGradient(0, 0, 0, this.h * 0.92);
      grad.addColorStop(0, b.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.lineTo(26, 0);
      ctx.lineTo(190, this.h * 0.92);
      ctx.lineTo(-190, this.h * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Heartbeat crimson/emerald edge vignette under high pressure or banker call
    if (this.pressure > 0.35 || this.bankerActive) {
      const pulseSpeed = this.bankerActive ? 4.4 : 2.2 + this.pressure * 3.5;
      const pulse = (Math.sin(t * pulseSpeed) * 0.5 + 0.5) * (this.bankerActive ? 0.24 : this.pressure * 0.22);
      const rad = ctx.createRadialGradient(this.w / 2, this.h / 2, this.h * 0.3, this.w / 2, this.h / 2, this.w * 0.72);
      rad.addColorStop(0, 'rgba(0,0,0,0)');
      rad.addColorStop(1, this.bankerActive ? `rgba(6, 95, 70, ${pulse + 0.14})` : `rgba(180, 20, 45, ${pulse})`);
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, this.w, this.h);
    }

    // Update & render particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += 460 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;

      const alpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.6)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'confetti') {
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      } else if (p.shape === 'shard') {
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.65, p.size * 0.4);
        ctx.lineTo(-p.size * 0.5, p.size * 0.7);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    this.rafId = requestAnimationFrame(this._loop);
  }
}
