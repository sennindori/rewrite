load('src/lib/safe-storage.js');
load('src/lib/tag-engine.js');
load('src/lib/gem-ledger.js');

test('GemLedger: records craft/convert counts, supports undo decrement, and unlocks milestones progressively', function () {
  var storage = SafeStorage.create('test_gem_ledger_');
  var st = GemLedger.load(storage);
  assert.equal(GemLedger.getTotal(st), 0);
  assert.equal(GemLedger.getRank(st).title, '見習い細工師');
  assert.equal(GemLedger.getLoupeLevel(st), 1);
  assert.equal(GemLedger.isThemeUnlocked(st, 'gem'), true);
  assert.equal(GemLedger.isThemeUnlocked(st, 'gem_midnight'), false);
  assert.equal(GemLedger.getPhenomenonProbability(st), 0.05);

  // Craft 60 gems (with chain record 12)
  var r1 = GemLedger.recordCraft(st, 60, { chainCount: 12 });
  assert.equal(r1.total, 60);
  assert.equal(r1.state.craftedTotal, 60);
  assert.equal(r1.state.maxChain, 12);
  assert.equal(r1.newlyUnlocked.length, 0);

  // Fill-time convert awards +1 gem without incrementing copySessions
  var rFill = GemLedger.recordConvert(r1.state, 1, { isFill: true });
  assert.equal(rFill.delta, 1);
  assert.equal(rFill.state.convertedTotal, 1);
  assert.equal(rFill.state.copySessions, 0);

  // Convert 40 gems on copy -> total 100 -> unlocks theme_midnight
  var r2 = GemLedger.recordConvert(r1.state, 40);
  assert.equal(r2.total, 100);
  assert.equal(r2.state.convertedTotal, 40);
  assert.equal(r2.state.copySessions, 1);
  assert.equal(r2.newlyUnlocked.length, 1);
  assert.equal(r2.newlyUnlocked[0].id, 'theme_midnight');
  assert.equal(GemLedger.isThemeUnlocked(r2.state, 'gem_midnight'), true);
  assert.equal(GemLedger.getRank(r2.state).title, '研磨見習い');
  assert.equal(GemLedger.getLoupeLevel(r2.state), 1);

  // Undo -10 crafted -> drops below 100, theme locks again; re-crossing doesn't double-notify
  var rUndo = GemLedger.recordCraft(r2.state, -10);
  assert.equal(rUndo.total, 90);
  assert.equal(GemLedger.isThemeUnlocked(rUndo.state, 'gem_midnight'), false);
  var rReCross = GemLedger.recordCraft(rUndo.state, 10);
  assert.equal(rReCross.total, 100);
  assert.equal(rReCross.newlyUnlocked.length, 0);

  // Save & reload via SafeStorage
  GemLedger.save(storage, rReCross.state);
  var reloaded = GemLedger.load(storage);
  assert.equal(GemLedger.getTotal(reloaded), 100);
  assert.equal(reloaded.maxChain, 12);
});

test('GemLedger: unlocks 100/500/1000/2500/10000 tiers, levels Gem Loupe 1->4, and keeps optical easter eggs secret', function () {
  var st = GemLedger.createDefaultState();
  assert.equal(GemLedger.getLoupeLevel(st), 1);
  assert.equal(GemLedger.getLoupeSpec(st).className, 'craft-loupe-lv1');

  st = GemLedger.recordCraft(st, 500).state; // 500
  assert.equal(GemLedger.getLoupeLevel(st), 2);
  assert.equal(GemLedger.getLoupeSpec(st).className, 'craft-loupe-lv2');
  assert.equal(GemLedger.getPhenomenonProbability(st), 0.10);
  assert.equal(GemLedger.isThemeUnlocked(st, 'gem_royal'), false);

  st = GemLedger.recordCraft(st, 500).state; // 1000
  assert.equal(GemLedger.isThemeUnlocked(st, 'gem_royal'), true);
  assert.equal(GemLedger.getLoupeLevel(st), 2);
  assert.equal(GemLedger.hasPrismChainBoost(st), false);

  st = GemLedger.recordCraft(st, 1500).state; // 2500
  assert.equal(GemLedger.hasPrismChainBoost(st), true);
  assert.equal(GemLedger.getLoupeLevel(st), 3);
  assert.equal(GemLedger.getLoupeSpec(st).className, 'craft-loupe-lv3');
  assert.equal(GemLedger.getPhenomenonProbability(st), 0.15);
  assert.equal(GemLedger.hasSecretPhenomenon(st), false);

  var rMax = GemLedger.recordCraft(st, 7500); // 10000
  assert.equal(GemLedger.getLoupeLevel(rMax.state), 4);
  assert.equal(GemLedger.getLoupeSpec(rMax.state).className, 'craft-loupe-lv4');
  assert.equal(GemLedger.hasSecretPhenomenon(rMax.state), true);
  assert.equal(GemLedger.getRank(rMax.state).title, '伝説の宝飾師');
  assert.equal(GemLedger.getNextUnlock(rMax.state), null);

  // Ensure zero optical-effect spoilers or percentages appear in unlock descriptions
  var unlockDump = JSON.stringify(GemLedger.UNLOCKS);
  assert.ok(unlockDump.indexOf('%') === -1, 'UNLOCKS must not reveal percentage odds');
  assert.ok(unlockDump.indexOf('光学効果') === -1, 'UNLOCKS must not spoil optical effects');
  assert.ok(unlockDump.indexOf('極彩光輪') === -1, 'UNLOCKS must not spoil secret phenomenon name');
  assert.ok(unlockDump.indexOf('フェノメノン') === -1, 'UNLOCKS must not spoil phenomenon wording');

  // Count gems in template (excludes ## escape)
  var tpl = '@所属 の @氏名 です。\n#担当者 様、##推し活 で #単価*#数量 円。';
  var gemCount = GemLedger.countGemsInTemplate(tpl, TagEngine);
  assert.equal(gemCount, 4);
});
