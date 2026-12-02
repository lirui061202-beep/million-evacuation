// Single source of truth for 《百万撤离 · 星光演播厅》

export const GAME_TITLE = '百万撤离';

export const LOW_VALUES = [
  0.01, 1, 5, 10, 25, 50, 75, 100, 200, 300, 400, 500, 750,
];

export const HIGH_VALUES = [
  1000, 5000, 10000, 25000, 50000, 75000, 100000, 200000, 300000, 400000,
  500000, 750000, 1000000,
];

export const ALL_VALUES = [...LOW_VALUES, ...HIGH_VALUES];

// Exact 4-tier stage layout observed in BV1vwjB6VEyk (26 cases total)
export const STAGE_TIERS = [
  [22, 23, 24, 25, 26], // Top tier (5)
  [14, 15, 16, 17, 18, 19, 20, 21], // Tier 3 (8)
  [7, 8, 9, 10, 11, 12, 13], // Tier 2 (7)
  [1, 2, 3, 4, 5, 6], // Bottom tier (6)
];

// Classic Deal or No Deal 9-round elimination schedule: 6+5+4+3+2+1+1+1+1 = 24 eliminated -> 2 left
export const ROUND_SCHEDULE = [6, 5, 4, 3, 2, 1, 1, 1, 1];

// Reality expectation milestones that shatter as top prizes disappear
export const EXPECTATION_MILESTONES = [
  { threshold: 750000, id: 'freedom', label: '百万撤离 · 财务自由', tag: '神话预期' },
  { threshold: 300000, id: 'house', label: '全款首付 · 人生重启', tag: '豪门预期' },
  { threshold: 100000, id: 'car', label: '梦想座驾 · 三年无忧', tag: '体面预期' },
  { threshold: 25000, id: 'gear', label: '顶配全家桶 · 轻奢焕新', tag: '小康预期' },
  { threshold: 5000, id: 'trip', label: '精致双人旅 · 周末慰藉', tag: '保底预期' },
  { threshold: 500, id: 'meal', label: '一顿豪华大餐 · 勉强回本', tag: '微末预期' },
  { threshold: 0, id: 'fall', label: '撤离失败 · 归零出局', tag: '深渊边缘' },
];

export const GAME_MODES = {
  abyss: {
    id: 'abyss',
    name: '高压撤离模式',
    desc: '经典综艺导演张力：前期诱敌深入，中后期带走预期步步萎缩，极限残局拷问人性。',
  },
  classic: {
    id: 'classic',
    name: '纯粹随机模式',
    desc: '100% Fisher-Yates 纯粹随机洗牌，零导演干预，支持自定义种子复盘。',
  },
};

export function formatMoney(amount) {
  if (amount === 0.01) return '$0.01';
  if (amount < 1) return `$${amount.toFixed(2)}`;
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

export function formatShortMoney(amount) {
  if (amount === 0.01) return '$0.01';
  if (amount >= 1000000) return '$100万';
  if (amount >= 10000) {
    const wan = amount / 10000;
    return `$${Number.isInteger(wan) ? wan : wan.toFixed(1)}万`;
  }
  return formatMoney(amount);
}

export function getMilestoneForAmount(amount) {
  for (const m of EXPECTATION_MILESTONES) {
    if (amount >= m.threshold) return m;
  }
  return EXPECTATION_MILESTONES[EXPECTATION_MILESTONES.length - 1];
}
