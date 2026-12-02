// 神秘人一菲精准卡点报价引擎 (Prospect Theory + Risk-Aversion Certainty Equivalent + Psychological Anchoring)

/**
 * Compute key statistical & psychological metrics of remaining case values.
 */
export function computeBoardMetrics(remainingValues) {
  const sorted = [...remainingValues].sort((a, b) => a - b);
  const n = sorted.length;
  if (n === 0) {
    return {
      n: 0,
      ev: 0,
      ce: 0,
      median: 0,
      minVal: 0,
      maxVal: 0,
      highCount: 0,
      megaCount: 0,
      lowCount: 0,
      spreadRatio: 0,
      topShare: 0,
    };
  }

  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const ev = sum / n;

  // Power utility certainty equivalent (alpha = 0.65 captures realistic human risk aversion in high stakes)
  const alpha = 0.65;
  const meanUtility = sorted.reduce((acc, v) => acc + Math.pow(Math.max(v, 0.01), alpha), 0) / n;
  const ce = Math.pow(meanUtility, 1 / alpha);

  const mid = Math.floor(n / 2);
  const median = n % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];

  const minVal = sorted[0];
  const maxVal = sorted[n - 1];
  const highCount = sorted.filter((v) => v >= 1000).length;
  const megaCount = sorted.filter((v) => v >= 100000).length;
  const lowCount = sorted.filter((v) => v <= 750).length;
  const spreadRatio = ev > 0 ? (maxVal - minVal) / ev : 0;
  const topShare = sum > 0 ? maxVal / sum : 0;

  return {
    n,
    ev,
    ce,
    median,
    minVal,
    maxVal,
    highCount,
    megaCount,
    lowCount,
    spreadRatio,
    topShare,
  };
}

/**
 * Round offer to crisp, realistic TV Banker numbers (avoiding sloppy raw decimals).
 */
export function roundBankerOffer(raw, minVal, maxVal) {
  if (maxVal <= minVal) return maxVal;

  let step = 1;
  if (raw >= 250000) step = 1000;
  else if (raw >= 50000) step = 1000;
  else if (raw >= 10000) step = 500;
  else if (raw >= 2000) step = 100;
  else if (raw >= 500) step = 50;
  else if (raw >= 100) step = 10;
  else if (raw >= 20) step = 5;
  else step = 1;

  let rounded = Math.round(raw / step) * step;

  // Ensure offer sits meaningfully inside (minVal, maxVal) whenever possible
  if (rounded <= minVal) {
    rounded = minVal + Math.max(1, Math.round((maxVal - minVal) * 0.25));
  }
  if (rounded >= maxVal) {
    rounded = Math.max(minVal, Math.floor(maxVal * 0.94));
  }
  if (rounded < 1 && maxVal >= 1) rounded = 1;
  if (maxVal < 1) rounded = Number(Math.max(0.01, raw).toFixed(2));

  return rounded;
}

/**
 * Compute Yifei's agonizingly calibrated offer for the current round.
 */
export function calculateYifeiOffer({
  remainingValues,
  round, // 1..9
  previousOffer = null,
  peakOffer = 0,
  eliminatedThisRound = [],
  rng = Math.random,
}) {
  const m = computeBoardMetrics(remainingValues);
  if (m.n === 0) {
    return {
      offer: 0,
      ev: 0,
      ce: 0,
      ratioToEv: 0,
      tensionTag: '空局',
      tactic: 'empty',
    };
  }

  // Round-by-round generosity curve (authentic Deal or No Deal escalation)
  // Early rounds stay tempting yet clearly below EV; late rounds tighten right onto the nerve!
  const roundFactors = [0.31, 0.45, 0.58, 0.69, 0.78, 0.84, 0.89, 0.92, 0.93];
  const baseFactor = roundFactors[Math.min(Math.max(round - 1, 0), roundFactors.length - 1)];

  // Blend EV with Certainty Equivalent (CE) so polarized boards create gut-wrenching squeezes.
  // Early rounds lean more on EV (bigger tempting number), late rounds lean on CE + EV blend
  // right on the human risk-aversion razor edge.
  let ceWeight = 0.24;
  if (m.n <= 2) {
    // 2-case showdown: e.g., $5 vs $750,000 -> EV=$375k, CE=$260k -> blend ~ $330k (~88% of EV!)
    // If both cases are high ($100k vs $1M), CE is close to EV -> offer sits right around ~$500k!
    const lowFloorRatio = m.minVal / Math.max(m.maxVal, 1);
    ceWeight = lowFloorRatio < 0.05 ? 0.28 : 0.14;
  } else if (m.n <= 4) {
    ceWeight = 0.30;
  } else if (m.n <= 6) {
    ceWeight = 0.26;
  }

  const psychologicalBase = m.ev * (1 - ceWeight) + m.ce * ceWeight;
  let rawOffer = psychologicalBase * baseFactor;

  // Special Final-2 precision calibration (e.g. $5 vs $750k -> right around $325k-$345k; $750k vs $1M -> ~$870k)
  if (m.n === 2) {
    const lowRatio = m.minVal / Math.max(m.maxVal, 1);
    if (lowRatio < 0.02) {
      // Classic "Abyss Coin-Flip": right at 85% - 90% of EV (just under half the top prize)
      rawOffer = m.ev * (0.855 + (rng() - 0.5) * 0.05);
    } else if (lowRatio < 0.2) {
      // Medium cushion vs mega prize: 88% - 94% of EV
      rawOffer = m.ev * (0.905 + (rng() - 0.5) * 0.045);
    } else {
      // Both high prizes! Generous squeeze near 95% - 99% of EV
      rawOffer = m.ev * (0.965 + (rng() - 0.5) * 0.03);
    }
  }

  // Detect what happened this round to tailor Yifei's psychological tactic
  const maxEliminated = eliminatedThisRound.length > 0 ? Math.max(...eliminatedThisRound) : 0;
  const hitMega = maxEliminated >= 100000;
  const wipedLowOnly = eliminatedThisRound.length > 0 && maxEliminated <= 750;

  let tactic = 'balanced';
  let tensionTag = '精准试探';

  if (m.n === 2 && m.minVal <= 1000 && m.maxVal >= 100000) {
    tactic = 'abyss_coinflip';
    tensionTag = '生死半价 · 极度纠结';
  } else if (m.n === 2 && m.minVal >= 50000) {
    tactic = 'royal_duel';
    tensionTag = '巅峰保底 · 贪念试探';
  } else if (hitMega && previousOffer && rawOffer < previousOffer) {
    // Player just lost a huge prize after saying NO DEAL — Yifei offers a slightly boosted "mercy trap"
    // that is painfully below their previous peak, twisting the knife of sunk-cost regret!
    rawOffer *= 1.045;
    tactic = 'regret_twist';
    tensionTag = '止损陷阱 · 预期重挫';
  } else if (wipedLowOnly && round >= 2) {
    // Player had a clean round! Yifei bumps slightly to lure them into taking profit right now.
    rawOffer *= 1.05;
    tactic = 'lure_high';
    tensionTag = '加码诱降 · 见好就收';
  } else if (m.megaCount === 1 && m.lowCount >= Math.max(2, m.n - 2)) {
    // Single lifeline mega prize surrounded by tiny poison cases — maximum dread!
    rawOffer *= 0.96;
    tactic = 'single_lifeline';
    tensionTag = '独苗威慑 · 悬崖边缘';
  } else if (m.maxVal <= 10000) {
    // Board already devastated — small salvage offer
    rawOffer = Math.max(rawOffer, m.ev * Math.min(0.95, baseFactor + 0.14));
    tactic = 'salvage';
    tensionTag = '残局清仓 · 黯然止损';
  }

  // Mild seeded personality jitter (±2.2%) so offers never look formulaic
  const jitter = 1 + (rng() - 0.5) * 0.044;
  rawOffer *= jitter;

  // Guard rails: never exceed 97% of maxVal, never drop below minVal
  rawOffer = Math.min(rawOffer, m.maxVal * 0.965);
  rawOffer = Math.max(rawOffer, m.minVal);

  const offer = roundBankerOffer(rawOffer, m.minVal, m.maxVal);
  const ratioToEv = m.ev > 0 ? offer / m.ev : 0;

  return {
    offer,
    ev: m.ev,
    ce: m.ce,
    ratioToEv,
    tensionTag,
    tactic,
    droppedFromPeak: peakOffer > 0 && offer < peakOffer,
    peakDelta: peakOffer > 0 ? offer - peakOffer : 0,
  };
}

/**
 * Evaluate the player's once-per-game Counter Offer to Yifei.
 */
export function evaluateCounterOffer({
  askAmount,
  currentOffer,
  remainingValues,
  round,
  rng = Math.random,
}) {
  const m = computeBoardMetrics(remainingValues);
  const ask = Number(askAmount);
  if (!Number.isFinite(ask) || ask <= 0) {
    return { decision: 'invalid', finalOffer: currentOffer, reason: '请输入有效金额。' };
  }

  // Yifei's hidden ceiling: willing to budge 6%~14% depending on round & spread, capped near EV
  const maxBump = 1.07 + Math.min(round, 9) * 0.008 + (rng() - 0.5) * 0.025;
  const ceiling = Math.min(
    currentOffer * maxBump,
    Math.max(m.ev * 1.03, currentOffer * 1.04),
    m.maxVal * 0.95
  );

  if (ask <= currentOffer) {
    return {
      decision: 'accept',
      finalOffer: currentOffer,
      ceiling,
      mood: 'amused',
    };
  }

  if (ask <= ceiling) {
    const cleanAsk = roundBankerOffer(ask, m.minVal, m.maxVal);
    return {
      decision: 'accept',
      finalOffer: Math.max(cleanAsk, currentOffer),
      ceiling,
      mood: 'respect',
    };
  }

  if (ask <= ceiling * 1.15) {
    const compromiseRaw = currentOffer + (ceiling - currentOffer) * 0.75;
    const compromise = Math.max(
      currentOffer,
      roundBankerOffer(compromiseRaw, m.minVal, m.maxVal)
    );
    return {
      decision: 'compromise',
      finalOffer: compromise,
      ceiling,
      mood: 'cool',
    };
  }

  // Outrageous greed: Yifei coldly shuts it down and docks 3% if ask > 1.4x EV
  const greedyPenalty = ask > m.ev * 1.35 && round < 9 ? 0.97 : 1.0;
  const fallback =
    greedyPenalty < 1
      ? roundBankerOffer(currentOffer * greedyPenalty, m.minVal, m.maxVal)
      : currentOffer;

  return {
    decision: 'reject',
    finalOffer: fallback,
    ceiling,
    mood: 'cold',
    penalized: fallback < currentOffer,
  };
}
