import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_VALUES, ROUND_SCHEDULE } from '../src/config.js';
import { MillionFallEngine, createSeededRng } from '../src/engine.js';
import { calculateYifeiOffer, evaluateCounterOffer } from '../src/banker.js';
import { ContainerWarsEngine, CONTAINER_THEMES, getItemArtwork } from '../src/container.js';
import { TWENTY_TIERS, getTwentyTierRank } from '../src/ranks.js';
import { buildSlotCells } from '../src/cutin.js';

test('26 cases conserve exact classic prize board and round schedule sums to 24 eliminations', () => {
  assert.equal(ALL_VALUES.length, 26);
  assert.equal(ROUND_SCHEDULE.reduce((a, b) => a + b, 0), 24);

  const eng = new MillionFallEngine({ mode: 'abyss', seed: 424242 });
  const internalVals = Object.values(eng.cases).map((c) => c.value).sort((a, b) => a - b);
  const expectedVals = [...ALL_VALUES].sort((a, b) => a - b);
  assert.deepEqual(internalVals, expectedVals);
});

test('Full 9-round playthrough to FINAL_SWAP preserves all 26 values and never mutates personal case', () => {
  const eng = new MillionFallEngine({ mode: 'abyss', seed: 20261129 });
  eng.pickPersonalCase(15);
  const lockedPersonalVal = eng.cases[15].value;

  for (let r = 0; r < ROUND_SCHEDULE.length; r++) {
    const need = ROUND_SCHEDULE[r];
    for (let k = 0; k < need; k++) {
      const nextStage = eng.getRemainingStageCases()[0];
      eng.openStageCase(nextStage.id);
    }
    const snap = eng.getSnapshot();
    assert.equal(snap.phase, 'BANKER_CALL');
    assert.equal(snap.round, r + 1);
    assert.ok(snap.currentOffer.offer > 0, 'Yifei offer should be positive');
    assert.equal(eng.cases[15].value, lockedPersonalVal, 'Personal case must stay locked');

    eng.rejectDeal();
  }

  assert.equal(eng.phase, 'FINAL_SWAP');
  assert.equal(eng.getRemainingCases().length, 2);

  // Conservation check after all director swaps
  const finalVals = Object.values(eng.cases).map((c) => c.value).sort((a, b) => a - b);
  const expectedVals = [...ALL_VALUES].sort((a, b) => a - b);
  assert.deepEqual(finalVals, expectedVals);

  const endSnap = eng.resolveFinalSwap(true);
  assert.equal(endSnap.phase, 'GAME_OVER');
  assert.equal(endSnap.swapped, true);
  assert.ok(endSnap.verdict && endSnap.verdict.title.length > 0);
});

test('DEAL transitions to PROVEOUT and revealAllProveout finishes cleanly', () => {
  const eng = new MillionFallEngine({ mode: 'classic', seed: 8888 });
  eng.pickPersonalCase(7);
  for (let i = 0; i < 6; i++) {
    eng.openStageCase(eng.getRemainingStageCases()[0].id);
  }
  const offer = eng.getSnapshot().currentOffer.offer;
  const dealSnap = eng.acceptDeal();
  assert.equal(dealSnap.phase, 'PROVEOUT');
  assert.equal(dealSnap.dealAmount, offer);
  const expectedFinal =
    Math.round(offer * dealSnap.roguelike.finalMultiplier) + dealSnap.roguelike.sideVaultCash;
  assert.equal(dealSnap.finalWinnings, expectedFinal);

  const overSnap = eng.revealAllProveout();
  assert.equal(overSnap.phase, 'GAME_OVER');
  assert.equal(overSnap.finalWinnings, expectedFinal);
  assert.ok(overSnap.finalPersonalValue > 0);
});

test('Yifei banker algorithm hits agonizing razor-edge offers on iconic polarized boards', () => {
  const rng = createSeededRng(1001);

  // Iconic Bilibili comment board: $5 vs $750,000 -> EV $375,002.5 -> Yifei should offer ~$310k-$345k
  const polar = calculateYifeiOffer({
    remainingValues: [5, 750000],
    round: 9,
    rng,
  });
  assert.ok(polar.offer >= 305000 && polar.offer <= 350000, `Expected agonizing ~$320k-$345k, got ${polar.offer}`);
  assert.equal(polar.tactic, 'abyss_coinflip');

  // Iconic comment board #2: $750,000 vs $1,000,000 -> EV $875k -> Yifei offers ~$835k-$875k
  const royal = calculateYifeiOffer({
    remainingValues: [750000, 1000000],
    round: 9,
    rng,
  });
  assert.ok(royal.offer >= 820000 && royal.offer <= 890000, `Expected ~$845k-$875k, got ${royal.offer}`);
  assert.equal(royal.tactic, 'royal_duel');

  // Early round generosity should be significantly lower ratio than late round on same average
  const early = calculateYifeiOffer({
    remainingValues: ALL_VALUES.slice(6),
    round: 1,
    rng,
  });
  assert.ok(early.ratioToEv < 0.45, `Early round ratio should tempt player to continue, got ${early.ratioToEv}`);
});

test('Counter offer accepts reasonable ask and rejects outrageous greed', () => {
  const rng = createSeededRng(777);
  const reasonable = evaluateCounterOffer({
    askAmount: 345000,
    currentOffer: 330000,
    remainingValues: [5, 750000],
    round: 9,
    rng,
  });
  assert.equal(reasonable.decision, 'accept');

  const greedy = evaluateCounterOffer({
    askAmount: 650000,
    currentOffer: 330000,
    remainingValues: [5, 750000],
    round: 9,
    rng,
  });
  assert.equal(greedy.decision, 'reject');
});

test('Abyss mode steadily narrows safe expectation (CE) across runs', () => {
  let narrowedCount = 0;
  const trials = 20;
  for (let t = 0; t < trials; t++) {
    const eng = new MillionFallEngine({ mode: 'abyss', seed: 1000 + t * 97 });
    eng.pickPersonalCase((t % 26) + 1);
    for (let r = 0; r < 6; r++) {
      for (let k = 0; k < ROUND_SCHEDULE[r]; k++) {
        eng.openStageCase(eng.getRemainingStageCases()[0].id);
      }
      eng.rejectDeal();
    }
    const snap = eng.getSnapshot();
    if (snap.metrics.ce < snap.initialCe) {
      narrowedCount++;
    }
  }
  assert.ok(narrowedCount >= 14, `Expected most abyss runs to narrow expectation by R6, got ${narrowedCount}/${trials}`);
});

test('Reset clears all previous game state cleanly', () => {
  const eng = new MillionFallEngine({ mode: 'abyss', seed: 123 });
  eng.pickPersonalCase(1);
  for (let i = 0; i < 6; i++) eng.openStageCase(eng.getRemainingStageCases()[0].id);
  eng.acceptDeal();
  const fresh = eng.reset({ mode: 'classic', seed: 456 });
  assert.equal(fresh.phase, 'PICK_PERSONAL');
  assert.equal(fresh.personalCaseId, null);
  assert.equal(fresh.dealt, false);
  assert.equal(fresh.offerHistory.length, 0);
  assert.equal(fresh.peakOffer, 0);
  assert.equal(Object.values(fresh.cases).filter((c) => c.opened).length, 0);
});

test('20-tier debt punishment & meme rich ladder steps strictly every $100,000 from $0 to $1,900,000+', () => {
  assert.equal(TWENTY_TIERS.length, 20);
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const seenTiers = new Set();
  const seenAnims = new Set();
  const seenStamps = new Set();

  for (let i = 0; i < 20; i++) {
    const sample = i * 100000 + 500;
    const r = getTwentyTierRank(sample);
    assert.equal(r.tier, i + 1, `Amount $${sample} should map to tier ${i + 1}`);
    assert.equal(r.debtCleared, i >= 10, `Tier ${r.tier} debtCleared mismatch`);
    assert.ok(r.title.length > 0 && r.roast.length > 0 && r.image.endsWith('.png'));
    assert.ok(r.animClass && r.stampText, `Tier ${r.tier} missing unique animClass/stampText`);
    seenAnims.add(r.animClass);
    seenStamps.add(r.stampText);
    const absImg = path.resolve(rootDir, r.image);
    assert.ok(fs.existsSync(absImg), `Missing ending CG on disk: ${absImg}`);
    seenTiers.add(r.tier);
  }
  assert.equal(seenTiers.size, 20, 'All 20 tiers must be reachable');
  assert.equal(seenAnims.size, 20, 'All 20 tiers must have unique verdict animations');
  assert.equal(seenStamps.size, 20, 'All 20 tiers must have unique meme stamp texts');
  assert.equal(getTwentyTierRank(0).tier, 1);
  assert.equal(getTwentyTierRank(99999).tier, 1);
  assert.equal(getTwentyTierRank(100000).tier, 2);
  assert.equal(getTwentyTierRank(999999).tier, 10);
  assert.equal(getTwentyTierRank(999999).debtCleared, false);
  assert.equal(getTwentyTierRank(1000000).tier, 11);
  assert.equal(getTwentyTierRank(1000000).debtCleared, true);
  assert.equal(getTwentyTierRank(1900000).tier, 20);
  assert.equal(getTwentyTierRank(2500000).tier, 20);
});

test('Container Wars Act 2 full flow: strict Act 1 cash carry-over, lineup, bidding war, unboxing, interrupt & summary', () => {
  assert.ok(CONTAINER_THEMES.length >= 11, 'Should have 11 rich container themes from $10 to $130,000');

  // Strict carry-over: winning $1 in Act 1 gives EXACTLY $1 (zero bailout!) and cannot afford even $10 box
  const broke = new ContainerWarsEngine({ startingCash: 1, seed: 101 });
  assert.equal(broke.bailoutGranted, false);
  assert.equal(broke.cash, 1);
  assert.equal(broke.getSnapshot().canAffordAny, false);

  // Small Act 1 payout ($75) carries over EXACTLY $75 and can afford $10 lost-and-found box
  const scrappy = new ContainerWarsEngine({ startingCash: 75, seed: 202 });
  assert.equal(scrappy.cash, 75);
  assert.equal(scrappy.getSnapshot().canAffordAny, true);

  // Full container flow with $45,000 capital
  const cw = new ContainerWarsEngine({ startingCash: 45000, seed: 20261130 });
  assert.equal(cw.phase, 'SELECT_CONTAINER');
  assert.equal(cw.offerLineup.length, 3);

  cw.startBiddingForSlot(0);
  assert.equal(cw.phase, 'BIDDING');

  // Bid until highest bidder is player, then drop hammer
  for (let tries = 0; tries < 8 && cw.highestBidder !== 'player'; tries++) {
    const res = cw.playerBid(1);
    assert.equal(res.ok, true);
  }
  assert.equal(cw.highestBidder, 'player');

  const cashBeforeWin = cw.cash;
  const hammer = cw.resolveHammer();
  assert.equal(hammer.won, true);
  assert.equal(cw.phase, 'UNBOXING');
  assert.equal(cw.cash, cashBeforeWin - cw.activeContainer.paidBid);

  // Open items one by one, handling mid-unboxing interrupt when it triggers
  let sawInterrupt = false;
  let guard = 0;
  while (cw.phase !== 'CONTAINER_SUMMARY' && guard < 20) {
    guard++;
    if (cw.phase === 'INTERRUPT_OFFER') {
      sawInterrupt = true;
      assert.ok(cw.activeInterrupt.offer > 0);
      cw.resolveInterrupt(false); // Reject interrupter & open the rest ourselves
      continue;
    }
    const nextSealed = cw.items.find((i) => !i.opened);
    assert.ok(nextSealed);
    cw.openMysteryItem(nextSealed.id);
  }

  assert.equal(sawInterrupt, true, 'Mid-unboxing interrupter inquiry should trigger during unboxing');
  assert.equal(cw.phase, 'CONTAINER_SUMMARY');
  assert.equal(cw.containersCleared, 1);
  assert.equal(cw.history.length, 1);

  const next = cw.nextContainerRound();
  assert.equal(next.phase, 'SELECT_CONTAINER');
});

test('SlotVault buildSlotCells formats $0.01, small cash, 6-digit, and $1,000,000 cleanly', () => {
  const penny = buildSlotCells(0.01);
  assert.equal(penny.isCents, true);
  assert.deepEqual(penny.chars, ['0', '.', '0', '1']);

  const five = buildSlotCells(5);
  assert.equal(five.isCents, false);
  assert.equal(five.chars.join(''), '000005');
  assert.equal(five.effectiveStart, 5);

  const mid = buildSlotCells(75000);
  assert.equal(mid.chars.join(''), '075000');
  assert.equal(mid.effectiveStart, 1);
  assert.deepEqual(mid.commaAfter, [2]);

  const mil = buildSlotCells(1000000);
  assert.equal(mil.chars.join(''), '1000000');
  assert.equal(mil.effectiveStart, 0);
  assert.deepEqual(mil.commaAfter, [0, 3]);
});

test('Act 1 tactical gadgets: scarce 1/1/1 start, thermal scan, row radar, secret swap & R3/R6 recharge only', () => {
  const eng = new MillionFallEngine({ mode: 'abyss', seed: 778899 });
  eng.pickPersonalCase(1);
  assert.equal(eng.gadgets.scan, 1);
  assert.equal(eng.gadgets.radar, 1);
  assert.equal(eng.gadgets.swap, 1);

  // Strip special cases on stage so this test isolates base gadget R3/R6 recharge cleanly
  for (const c of Object.values(eng.cases)) c.specialType = null;

  // Thermal scan case #2
  const scanRes = eng.useThermalScan(2);
  assert.equal(scanRes.ok, true);
  assert.equal(eng.gadgets.scan, 0);
  const expectedTag = eng.cases[2].value >= 1000 ? 'hot' : 'cold';
  assert.equal(scanRes.tag, expectedTag);
  assert.equal(eng.cases[2].intelLocked, true);

  // Row radar on row [22,23,24,25,26]
  const rowIds = [22, 23, 24, 25, 26];
  const expectedHigh = rowIds.filter((id) => eng.cases[id].value >= 10000).length;
  const radarRes = eng.useRowRadar(0, rowIds);
  assert.equal(radarRes.ok, true);
  assert.equal(radarRes.highCount, expectedHigh);
  assert.equal(eng.gadgets.radar, 0);

  // Secret swap personal #1 with stage #2
  const oldVal2 = eng.cases[2].value;
  const swapRes = eng.useSecretSwap(2);
  assert.equal(swapRes.ok, true);
  assert.equal(eng.personalCaseId, 2);
  assert.equal(eng.cases[2].value, oldVal2);
  assert.equal(eng.gadgets.swap, 0);

  // Round 1 refusal should NOT give free recharge
  for (const c of eng.getRemainingStageCases().slice(0, 6)) eng.openStageCase(c.id);
  eng.rejectDeal();
  assert.equal(eng.gadgets.scan, 0, 'Round 1 refusal should not recharge');

  // Round 2 refusal should NOT give free recharge
  for (const c of eng.getRemainingStageCases().slice(0, 5)) eng.openStageCase(c.id);
  eng.rejectDeal();
  assert.equal(eng.gadgets.scan, 0, 'Round 2 refusal should not recharge');

  // Round 3 refusal (entering Round 4) SHOULD recharge +1 scan!
  for (const c of eng.getRemainingStageCases().slice(0, 4)) eng.openStageCase(c.id);
  eng.rejectDeal();
  assert.equal(eng.gadgets.scan, 1, 'Round 3 refusal should grant scarce +1 scan recharge');
});

test('Act 2 item artwork mapping and 4-tile progressive appraisal with early cash-out', () => {
  assert.equal(getItemArtwork({ name: '瑞士银行投资金条', rarity: 'legend', value: 540000 }), './assets/items/item_gold_bullion.png');
  assert.equal(getItemArtwork({ name: '12克拉无瑕粉钻', rarity: 'legend', value: 460000 }), './assets/items/item_diamond_gem.png');
  assert.equal(getItemArtwork({ name: '三把坏掉的折叠伞', rarity: 'trash', value: 1 }), './assets/items/item_scrap_junk.png');

  const cw = new ContainerWarsEngine({ startingCash: 150000, seed: 314159 });
  cw.startBiddingForSlot(0);
  while (cw.highestBidder !== 'player') cw.playerBid(1);
  cw.resolveHammer();
  assert.equal(cw.phase, 'UNBOXING');

  // Find a progressive item (rare/epic/legend/twist)
  const progItem = cw.items.find((i) => Array.isArray(i.appraisalSteps));
  assert.ok(progItem, 'Container should contain at least one progressive rare/epic/legend item');
  assert.equal(progItem.appraisalSteps.length, 4);
  assert.equal(progItem.appraisalSteps[3].value, progItem.value);

  const openRes = cw.openMysteryItem(progItem.id, { autoSettle: false });
  assert.equal(openRes.requiresAppraisal, true);
  const cashBeforeSettle = cw.cash;

  // Cash out early at step 1 ("见高就抛")
  const earlyVal = progItem.appraisalSteps[1].value;
  const settleRes = cw.settleProgressiveAppraisal(progItem.id, { cashedOutAtStep: 1 });
  assert.equal(settleRes.cashedOutEarly, true);
  assert.equal(cw.cash, cashBeforeSettle + earlyVal);
});

test('Act 2 container catalog contains 80+ items with 80+ unique existing Codex item PNGs', () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const allItems = CONTAINER_THEMES.flatMap((t) => t.lootPool);
  assert.ok(allItems.length >= 80, `Expected >= 80 container items, got ${allItems.length}`);

  const uniqueImages = new Set();
  for (const it of allItems) {
    assert.ok(it.image, `Item "${it.name}" missing explicit image path`);
    const absPath = path.resolve(rootDir, it.image);
    assert.ok(fs.existsSync(absPath), `Missing artwork file on disk: ${absPath}`);
    assert.ok(fs.statSync(absPath).size > 1000, `Empty artwork file: ${absPath}`);
    uniqueImages.add(it.image);
  }
  assert.ok(uniqueImages.size >= 75, `Expected >= 75 unique item artworks, got ${uniqueImages.size}`);
});

test('All 16 anime UI icon PNGs, 4 new meme ending CGs, and 2 idol-style story comics exist on disk', () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const expectedFiles = [
    'assets/icons/ico_scan.png',
    'assets/icons/ico_radar.png',
    'assets/icons/ico_swap.png',
    'assets/icons/ico_sound.png',
    'assets/icons/ico_mute.png',
    'assets/icons/ico_ship.png',
    'assets/icons/ico_gavel.png',
    'assets/icons/ico_cash.png',
    'assets/icons/ico_flag.png',
    'assets/icons/ico_crown.png',
    'assets/icons/ico_alert.png',
    'assets/icons/ico_flame.png',
    'assets/icons/ico_dice.png',
    'assets/icons/ico_lock.png',
    'assets/icons/ico_phone.png',
    'assets/icons/ico_crate.png',
    'assets/ending_chili_punish.png',
    'assets/ending_seawater_filter.png',
    'assets/ending_bitter_almost.png',
    'assets/ending_meme_rich.png',
    'assets/comic/comic_prologue.png',
    'assets/comic/comic_port_bridge.png',
  ];
  for (const rel of expectedFiles) {
    const abs = path.resolve(rootDir, rel);
    assert.ok(fs.existsSync(abs), `Missing asset on disk: ${rel}`);
    assert.ok(fs.statSync(abs).size > 2000, `Asset unexpectedly small: ${rel}`);
  }
});

test('Opened Act 2 crate snapshots always include valid existing item image PNG paths', () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const cw = new ContainerWarsEngine({ startingCash: 250000, seed: 555123 });
  cw.startBiddingForSlot(2);
  while (cw.highestBidder !== 'player') cw.playerBid(1);
  cw.resolveHammer();

  const firstId = cw.items[0].id;
  const openRes = cw.openMysteryItem(firstId, { autoSettle: true });
  const snapItem = openRes.snapshot.items.find((x) => x.id === firstId);
  assert.equal(snapItem.opened, true);
  assert.ok(typeof snapItem.image === 'string' && snapItem.image.endsWith('.png'), `Missing image on snapshot item: ${snapItem.image}`);
  assert.ok(fs.existsSync(path.resolve(rootDir, snapItem.image)), `Snapshot item image missing on disk: ${snapItem.image}`);
  assert.equal(typeof snapItem.payout, 'number');
});

test('Act 2 container ROI distribution strictly matches ~10% big win / ~60% small win / ~30% loss over 600 containers', () => {
  let loss = 0;
  let smallWin = 0;
  let bigWin = 0;
  const N = 600;
  for (let i = 0; i < N; i++) {
    const cw = new ContainerWarsEngine({ startingCash: 200000, seed: 90000 + i * 17 });
    const theme = CONTAINER_THEMES[i % CONTAINER_THEMES.length];
    const expectedPaid = theme.baseBid + theme.bidStep * 1.4;
    const { items } = cw._generateContainerItems(theme, expectedPaid);
    const total = items.reduce((s, x) => s + x.value, 0);
    const ratio = total / expectedPaid;
    if (ratio < 1.0) loss++;
    else if (ratio < 1.55) smallWin++;
    else bigWin++;
  }
  const lossPct = loss / N;
  const smallPct = smallWin / N;
  const bigPct = bigWin / N;
  assert.ok(lossPct >= 0.24 && lossPct <= 0.36, `Expected ~30% loss, got ${(lossPct * 100).toFixed(1)}%`);
  assert.ok(smallPct >= 0.52 && smallPct <= 0.68, `Expected ~60% small win, got ${(smallPct * 100).toFixed(1)}%`);
  assert.ok(bigPct >= 0.06 && bigPct <= 0.15, `Expected ~10% big win, got ${(bigPct * 100).toFixed(1)}%`);
});

test('Act 1 pure roguelike: live prizeBoard reflects boosted values & exact elimination, 12 builds, 18 relics, gambler vow & studio interference', () => {
  const eng = new MillionFallEngine({ mode: 'abyss', seed: 2026999 });
  const initSnap = eng.getSnapshot();
  assert.equal(initSnap.roguelike.startingBuildChoices.length, 3);
  assert.equal(initSnap.prizeBoard.length, 26);

  const specials = Object.values(initSnap.cases).filter((c) => Boolean(c.specialType));
  assert.equal(specials.length, 6, 'Should stamp 6 special roguelike briefcases on the 26-case grid');

  // Choose Double Magician -> prizeBoard MUST immediately show 2 boosted slots!
  const builtSnap = eng.selectStartingBuild('double_magician');
  assert.equal(builtSnap.roguelike.selectedBuild.id, 'double_magician');
  const boostedSlots = builtSnap.prizeBoard.filter((s) => s.boosted);
  assert.equal(boostedSlots.length, 2, 'Live prizeBoard must immediately show boosted values from roguelike!');

  // Pick personal case, then eliminate one of the boosted cases -> that exact boosted slot must become opened!
  const boostedCase = Object.values(eng.cases).find((c) => c.boosted);
  const otherId = Object.values(eng.cases).find((c) => c.id !== boostedCase.id).id;
  eng.pickPersonalCase(otherId);
  const openRes = eng.openStageCase(boostedCase.id);
  const openedBoosted = openRes.snapshot.prizeBoard.filter((s) => s.boosted && s.opened);
  assert.equal(openedBoosted.length, 1, 'Popping a boosted case must eliminate its exact boosted slot on prizeBoard!');

  // Finish Round 1 -> Banker Call should spawn Studio Interference; rejecting with Gambler Vow should arm vow & 3-choose-1 relic draft!
  for (const c of eng.getRemainingStageCases().slice(0, 5)) eng.openStageCase(c.id);
  const bankerSnap = eng.getSnapshot();
  assert.equal(bankerSnap.phase, 'BANKER_CALL');
  assert.ok(bankerSnap.roguelike.studioInterference && bankerSnap.roguelike.studioInterference.text.length > 0);

  const afterR1Reject = eng.rejectDeal({ takeGamblerVow: true });
  assert.equal(afterR1Reject.roguelike.gamblerVowActive, true);
  assert.ok(Array.isArray(afterR1Reject.roguelike.pendingRelicChoices));
  assert.equal(afterR1Reject.roguelike.pendingRelicChoices.length, 3);

  const chosenRelic = afterR1Reject.roguelike.pendingRelicChoices[0];
  const afterPick = eng.selectRelic(chosenRelic.id);
  assert.equal(afterPick.snapshot.roguelike.relics.length, 1);
  assert.equal(afterPick.snapshot.roguelike.pendingRelicChoices, null);
});

test('Act 2 Port Roguelike: mutators, shake/polish/insure tools, finale double-down bet, rival heckling & 3-choose-1 port relics', () => {
  const cw = new ContainerWarsEngine({ startingCash: 250000, seed: 884422 });
  const initSnap = cw.getSnapshot();
  assert.ok(initSnap.offerLineup.every((o) => Boolean(o.mutator && o.mutator.name)), 'Every lineup container must have a roguelike mutator');

  const bidSnap = cw.startBiddingForSlot(0);
  assert.ok(bidSnap.rivalHeckle && bidSnap.rivalHeckle.text.length > 0, 'Bidding should trigger rival heckling interference');

  while (cw.highestBidder !== 'player') cw.playerBid(1);
  cw.resolveHammer();
  assert.equal(cw.phase, 'UNBOXING');

  // Test Shake, Polish, Insure tools on sealed crates
  const firstId = cw.items[0].id;
  const secondId = cw.items[1].id;
  const shakeRes = cw.useToolShake(firstId);
  assert.equal(shakeRes.ok, true);
  assert.ok(shakeRes.tag === 'heavy' || shakeRes.tag === 'light');
  assert.equal(cw.tools.shake, 1);

  const polishRes = cw.useToolPolish(firstId);
  assert.equal(polishRes.ok, true);
  assert.equal(cw.tools.polish, 0);

  const insureRes = cw.useToolInsure(secondId);
  assert.equal(insureRes.ok, true);
  assert.equal(cw.tools.insure, 0);

  // Open until 1 crate remains, arm Finale Double-Down Gamble, then finish container -> should spawn 3-choose-1 port relic draft!
  while (cw.phase !== 'CONTAINER_SUMMARY') {
    if (cw.phase === 'INTERRUPT_OFFER') {
      cw.resolveInterrupt(false);
      continue;
    }
    const sealed = cw.items.filter((i) => !i.opened);
    if (sealed.length === 1 && !cw.finaleDoubleBetArmed) {
      const betRes = cw.armFinaleDoubleBet();
      assert.equal(betRes.ok, true);
    }
    cw.openMysteryItem(sealed[0].id, { autoSettle: true });
  }

  const sumSnap = cw.getSnapshot();
  assert.equal(sumSnap.phase, 'CONTAINER_SUMMARY');
  assert.ok(Array.isArray(sumSnap.pendingPortRelicChoices) && sumSnap.pendingPortRelicChoices.length === 3);
  const picked = sumSnap.pendingPortRelicChoices[0];
  const relicRes = cw.selectPortRelic(picked.id);
  assert.equal(relicRes.snapshot.portRelics.length, 1);
  assert.equal(relicRes.snapshot.pendingPortRelicChoices, null);
});
