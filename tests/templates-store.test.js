load('src/lib/safe-storage.js');
load('src/lib/tag-engine.js');
load('src/lib/templates-store.js');

test('TemplatesStore: provides 8 curated default tabs (20 slots each, 88 zabuns) with clean choice parsing', function () {
  var tabs = TemplatesStore.createDefaultTabs();
  assert.equal(tabs.length, 8);
  assert.deepEqual(
    tabs.map(function (t) { return t.name; }),
    ['ビジネス', 'バイト・現場', '幹事・割り勘', '売買・交換', '教育・家庭', '断り・謝罪・催促', 'ゲーム', '告知']
  );
  var totalSlots = 0;
  for (var i = 0; i < tabs.length; i++) {
    assert.equal(tabs[i].slots.length, 20);
    var populatedInTab = 0;
    for (var s = 0; s < 20; s++) {
      var slot = tabs[i].slots[s];
      if (!slot.label && !slot.text) continue;
      populatedInTab += 1;
      assert.ok(slot.label.length > 0, 'slot label should not be empty');
      assert.ok(slot.text.length > 0, 'slot text should not be empty');
      var ext = TagEngine.extractFields(slot.text);
      assert.ok(ext.tagCount > 0, 'slot should use #RE:WRITE tags: ' + slot.label);
      assert.equal(ext.overflowTagCount, 0, 'slot should stay within 30 unique gems: ' + slot.label);
      var rendered = TagEngine.renderTemplate(slot.text, TagEngine.getDefaultValues(slot.text));
      assert.ok(typeof rendered.text === 'string' && rendered.text.length > 0);
      // Verify no choice gem broke halfway leaving stray "/選択肢" fragments in plain text across ALL 8 tabs
      var stripped = rendered.text
        .replace(/#複数\[[^\]]+\](?:\[[^\]]*\])?/g, '')
        .replace(/\d{1,4}\/\d{1,2}(\/\d{1,2})?/g, '')
        .replace(/ランク\/帯|条件\/メモ|使用キャラ\/編成|服装\/目印|交通\/宿泊費/g, '');
      assert.equal(
        /\/[^\s\/\n]{2,}/.test(stripped),
        false,
        'Unexpected unparsed slash fragment in [' + tabs[i].name + '] ' + slot.label + ': ' + rendered.text
      );
      // Verify no hardcoded 〇〇 / 〇月〇日 or template memo brackets remain in rendered output
      assert.equal(
        /〇〇(?!時)|〇月〇日|（考えて）|（皆様）|（自社名）/.test(rendered.text),
        false,
        'Unexpected unexpanded placeholder in [' + tabs[i].name + '] ' + slot.label + ': ' + rendered.text
      );
      // Verify every #条件[#KEY=...] references an extracted field so buttons always appear
      var condRe = /#条件\[#([^=\]!]+)=/g;
      var cm;
      while ((cm = condRe.exec(slot.text)) !== null) {
        var refKey = cm[1].trim();
        var hasRef = ext.fields.some(function (f) { return f.key === refKey; });
        assert.ok(hasRef, 'Unreferenced #条件 key "' + refKey + '" in [' + tabs[i].name + '] ' + slot.label);
      }
      totalSlots += 1;
    }
    assert.equal(populatedInTab, 11, 'Tab [' + tabs[i].name + '] should have 11 curated zabuns');
  }
  assert.equal(totalSlots, 88);
});

test('TemplatesStore: loads and saves compatible Ver.0.9.2 localStorage keys (pads My Tab to 9 slots)', function () {
  var backing = {
    ht_tabs_data_v1: JSON.stringify([
      {
        id: 'tab-old-1',
        name: '既存マイタブ',
        slots: [{ label: '挨拶', text: '#担当者 様' }]
      }
    ]),
    ht_active_tab_v1: 'tab-old-1',
    ht_var_history_v1: JSON.stringify({ 担当者: ['山田', '佐藤'] }),
    ht_ext_modules_v1: JSON.stringify({
      module1: { type: 'custom', enabled: true, config: { k: 1 }, items: ['a'] }
    })
  };
  var mockStorage = {
    getItem: function (k) {
      return Object.prototype.hasOwnProperty.call(backing, k) ? backing[k] : null;
    },
    setItem: function (k, v) {
      backing[k] = String(v);
    },
    removeItem: function (k) {
      delete backing[k];
    }
  };

  var safe = SafeStorage.createRaw(mockStorage);
  var loaded = TemplatesStore.loadAll(safe);
  assert.equal(loaded.presetTabs.length, 8);
  assert.equal(loaded.myTabs.length, 1);
  assert.equal(loaded.myTabs[0].id, 'tab-old-1');
  assert.equal(loaded.myTabs[0].slots.length, 9);
  assert.equal(loaded.myTabs[0].slots[0].label, '挨拶');
  assert.equal(loaded.myTabs[0].slots[8].label, '');
  assert.equal(loaded.activeMyTabId, 'tab-old-1');
  assert.deepEqual(loaded.varHistory['担当者'], ['山田', '佐藤']);
  assert.equal(loaded.extModules.module1.enabled, true);

  loaded.varHistory = TemplatesStore.recordHistory(loaded.varHistory, { 担当者: '佐藤' });
  assert.deepEqual(loaded.varHistory['担当者'], ['佐藤', '山田']);

  loaded.activeScope = 'my';
  TemplatesStore.saveAll(safe, loaded);
  assert.equal(backing.ht_active_tab_v1, 'tab-old-1');
  assert.ok(JSON.parse(backing.ht_var_history_v1)['担当者'][0] === '佐藤');
});

test('TemplatesStore: keeps presetTabs immutable and saves modified preset templates into myTabs', function () {
  var presets = TemplatesStore.getPresetTabs();
  var origTitle = presets[0].slots[0].label;
  var origText = presets[0].slots[0].text;
  var myTabs = TemplatesStore.createDefaultMyTabs();

  var saved = TemplatesStore.saveCopyToMyTabs(myTabs, myTabs[0].id, 'アレンジ確認', '#担当者 様\nカスタム本文');
  assert.equal(saved.ok, true);
  assert.equal(saved.slotIdx, 0);
  assert.equal(saved.myTabs[0].slots[0].label, 'アレンジ確認');

  // Preset tab remains 100% untouched
  var presetsAgain = TemplatesStore.getPresetTabs();
  assert.equal(presetsAgain[0].slots[0].label, origTitle);
  assert.equal(presetsAgain[0].slots[0].text, origText);

  // Fill all 9 slots of mytab-1 -> 10th copy auto-creates mytab-2
  var tabs = saved.myTabs;
  for (var i = 1; i < 9; i++) {
    tabs = TemplatesStore.updateSlot(tabs, tabs[0].id, i, '項目' + i, '#x');
  }
  // Free plan (maxTabs = 1) blocks auto-creating 2nd tab when all 9 slots are full
  var blockedFree = TemplatesStore.saveCopyToMyTabs(tabs, tabs[0].id, '10個目', '#y', 1);
  assert.equal(blockedFree.ok, false);
  assert.equal(blockedFree.requiresUpgrade, true);

  var blockedAdd = TemplatesStore.addTab(tabs, '2タブ目', 1);
  assert.equal(blockedAdd.ok, false);
  assert.equal(blockedAdd.requiresUpgrade, true);

  // Pro plan (maxTabs = 10) auto-creates mytab-2
  var overflowSaved = TemplatesStore.saveCopyToMyTabs(tabs, tabs[0].id, '10個目', '#y', 10);
  assert.equal(overflowSaved.ok, true);
  assert.equal(overflowSaved.myTabs.length, 2);
  assert.equal(overflowSaved.slotIdx, 0);
  assert.equal(overflowSaved.myTabs[1].slots[0].label, '10個目');

  // Cross-scope search searches both myTabs and presetTabs
  var hits = TemplatesStore.searchAllSlots(presetsAgain, overflowSaved.myTabs, 'アレンジ確認');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].scope, 'my');
  var presetHits = TemplatesStore.searchAllSlots(presetsAgain, overflowSaved.myTabs, '見積');
  assert.equal(presetHits[0].scope, 'preset');
});

test('TemplatesStore: enforces tab limits, slot swaps, and history cap of 6', function () {
  var tabs = TemplatesStore.createDefaultTabs();
  for (var i = 0; i < 2; i++) {
    var added = TemplatesStore.addTab(tabs, '追加タブ' + (i + 1));
    assert.equal(added.ok, true);
    tabs = added.tabs;
  }
  assert.equal(tabs.length, 10);
  var over = TemplatesStore.addTab(tabs, '11個目');
  assert.equal(over.ok, false);

  var swapped = TemplatesStore.swapSlots(tabs, tabs[0].id, 0, 1);
  assert.equal(swapped[0].slots[0].label, tabs[0].slots[1].label);

  var hist = {};
  for (var h = 1; h <= 8; h++) {
    hist = TemplatesStore.recordHistory(hist, { 名前: 'ユーザー' + h });
  }
  assert.equal(hist['名前'].length, 6);
  assert.equal(hist['名前'][0], 'ユーザー8');
});

test('TemplatesStore: searchSlots finds matching templates across all 8 curated genre tabs', function () {
  var tabs = TemplatesStore.createDefaultTabs();
  var bizHits = TemplatesStore.searchSlots(tabs, '見積・請求書');
  assert.equal(bizHits.length, 1);
  assert.equal(bizHits[0].tabName, 'ビジネス');
  assert.equal(bizHits[0].slot.label, '見積・請求書送付');

  var shiftHits = TemplatesStore.searchSlots(tabs, 'シフト希望');
  assert.equal(shiftHits[0].tabName, 'バイト・現場');

  var splitHits = TemplatesStore.searchSlots(tabs, '傾斜割り勘');
  assert.equal(splitHits[0].tabName, '幹事・割り勘');

  var tradeHits = TemplatesStore.searchSlots(tabs, '推し活グッズ交換');
  assert.equal(tradeHits[0].tabName, '売買・交換');

  var eduHits = TemplatesStore.searchSlots(tabs, '学校・園への欠席');
  assert.equal(eduHits[0].tabName, '教育・家庭');

  var declineHits = TemplatesStore.searchSlots(tabs, '角が立たない断り');
  assert.equal(declineHits[0].tabName, '断り・謝罪・催促');

  var gameHits = TemplatesStore.searchSlots(tabs, 'レイド日程調整');
  assert.equal(gameHits[0].tabName, 'ゲーム');

  var announceHits = TemplatesStore.searchSlots(tabs, 'イベント・ライブ開催告知');
  assert.equal(announceHits[0].tabName, '告知');

  assert.equal(TemplatesStore.searchSlots(tabs, '   ').length, 0);
});

test('TemplatesStore: resetMyTabs resets myTabs cleanly while keeping 8 presetTabs intact', function () {
  var backing = {};
  var mockStorage = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(backing, k) ? backing[k] : null; },
    setItem: function (k, v) { backing[k] = String(v); },
    removeItem: function (k) { delete backing[k]; }
  };
  var safe = SafeStorage.createRaw(mockStorage);
  var custom = {
    presetTabs: TemplatesStore.getPresetTabs(),
    myTabs: [{ id: 'custom-1', name: '仮タブ', slots: [{ label: '仮', text: 'abc' }] }],
    activeScope: 'my',
    activeMyTabId: 'custom-1',
    varHistory: { 担当者: ['山田'] },
    extModules: TemplatesStore.createDefaultExtModules()
  };

  var resetState = TemplatesStore.resetMyTabs(safe, custom);
  assert.equal(resetState.presetTabs.length, 8);
  assert.equal(resetState.myTabs.length, 1);
  assert.equal(resetState.myTabs[0].name, 'マイタブ1');
  assert.equal(resetState.myTabs[0].slots[0].label, '');
  assert.deepEqual(resetState.varHistory['担当者'], ['山田']);

  var cleared = TemplatesStore.clearVarHistory(safe, resetState);
  assert.deepEqual(cleared.varHistory, {});
  assert.equal(cleared.presetTabs.length, 8);
  assert.equal(cleared.myTabs.length, 1);
});

test('TemplatesStore: enforces MAX_SLOT_TEXT (1000 chars) on updateSlot, sanitizeTabs, and all 54 presets', function () {
  assert.equal(TemplatesStore.MAX_SLOT_TEXT, 1000);
  var longText = '';
  for (var i = 0; i < 1500; i++) longText += 'あ';

  var myTabs = TemplatesStore.createDefaultMyTabs();
  var updated = TemplatesStore.updateSlot(myTabs, myTabs[0].id, 0, '長文テスト', longText);
  assert.equal(updated[0].slots[0].text.length, 1000);

  var sanitized = TemplatesStore.sanitizeTabs([
    { id: 'custom-long', name: '長文タブ', slots: [{ label: '長文', text: longText }] }
  ]);
  assert.equal(sanitized[0].slots[0].text.length, 1000);

  var presets = TemplatesStore.getPresetTabs();
  for (var t = 0; t < presets.length; t++) {
    for (var s = 0; s < presets[t].slots.length; s++) {
      assert.ok(
        presets[t].slots[s].text.length <= TemplatesStore.MAX_SLOT_TEXT,
        'Preset "' + presets[t].name + ' / ' + presets[t].slots[s].label + '" exceeds 1000 chars'
      );
    }
  }

  // Also verify MAX_HISTORY_KEYS (150) bounds localStorage varHistory growth
  assert.equal(TemplatesStore.MAX_HISTORY_KEYS, 150);
  var bulkVals = {};
  for (var h = 1; h <= 200; h++) bulkVals['キー' + h] = '値' + h;
  var cappedHist = TemplatesStore.recordHistory({}, bulkVals);
  assert.equal(Object.keys(cappedHist).length, 150);
  assert.equal(cappedHist['キー200'][0], '値200');
});

test('TemplatesStore: preset tabs never include @ persona tags (prevent accidental personal-info leak)', function () {
  var presets = TemplatesStore.getPresetTabs();
  for (var t = 0; t < presets.length; t++) {
    for (var s = 0; s < presets[t].slots.length; s++) {
      var slot = presets[t].slots[s];
      var ext = TagEngine.extractFields(slot.text);
      for (var f = 0; f < ext.fields.length; f++) {
        assert.ok(
          ext.fields[f].kind !== 'persona',
          'Preset template "' + presets[t].name + ' / ' + slot.label + '" must not contain persona tag: ' + ext.fields[f].key
        );
      }
    }
  }
});

test('TemplatesStore: all 8 practical tutorial lessons resolve cleanly with sampleValues', function () {
  var steps = TemplatesStore.TUTORIAL_STEPS;
  assert.equal(steps.length, 8);
  var fixedNow = new Date(2026, 11, 11, 9, 0);

  for (var i = 0; i < steps.length; i++) {
    var st = steps[i];
    assert.ok(st.tags && st.tags.length > 0, 'Lesson ' + st.step + ' should list tags');
    assert.ok(st.tips && st.mission, 'Lesson ' + st.step + ' should have tips and mission');

    var vals = TagEngine.getDefaultValues(st.template, fixedNow);
    var keys = Object.keys(st.sampleValues || {});
    for (var k = 0; k < keys.length; k++) {
      vals[keys[k]] = st.sampleValues[keys[k]];
    }
    var rendered = TagEngine.renderTemplate(st.template, vals, { now: fixedNow });
    assert.equal(rendered.missingCount, 0, 'Lesson ' + st.step + ' had unresolved tags: ' + rendered.text);
  }

  // Verify Lesson 1 starts beginner-friendly (no #法人格) and #法人格 is placed in the latter half (Lesson 7)
  assert.equal(steps[0].template.indexOf('#法人格'), -1, 'Lesson 1 must not introduce #法人格');
  assert.ok(steps[6].template.indexOf('#法人格') !== -1, 'Lesson 7 should cover #法人格 as a latter-half step-up');

  // Spot-check Lesson 5 (8% food tax + split bill) & Lesson 6 (SNS ## / ### hashtags)
  var s5 = steps[4];
  // 800*4=3200, 8%=256, +100=3556, /3=1185
  var r5 = TagEngine.renderTemplate(s5.template, s5.sampleValues, { now: fixedNow });
  assert.ok(r5.text.indexOf('3,200円') !== -1);
  assert.ok(r5.text.indexOf('256円') !== -1);
  assert.ok(r5.text.indexOf('3,556円') !== -1);
  assert.ok(r5.text.indexOf('1,185円') !== -1);

  var s6 = steps[5];
  var r6 = TagEngine.renderTemplate(s6.template, s6.sampleValues, { now: fixedNow });
  assert.ok(r6.text.indexOf('#推し活レポ') !== -1, '## escape should output literal #推し活レポ');
  assert.ok(r6.text.indexOf('#スターライト') !== -1, '### dynamic hashtag should output #スターライト');
});

test('TemplatesStore: presets/default-zabuns.txt stays 100% synchronized with createDefaultTabs()', function () {
  var raw = readFile('presets/default-zabuns.txt').replace(/\r\n?/g, '\n');
  var parsedTabs = [];
  var curTab = null;
  var curIdx = -1;
  var curLabel = '';
  var curLines = [];

  function flush() {
    if (curTab && curIdx >= 0) {
      var body = curLines.join('\n').replace(/^\n+/, '').replace(/\n+$/, '');
      curTab.slots[curIdx] = { label: curLabel, text: body };
    }
    curIdx = -1;
    curLabel = '';
    curLines = [];
  }

  var lines = raw.split('\n');
  for (var i = 0; i < lines.length; i++) {
    var l = lines[i];
    var tm = l.match(/^===\s*タブ:\s*(.+?)\s*===\s*$/);
    if (tm) {
      flush();
      curTab = { name: tm[1].trim(), slots: [] };
      for (var k = 0; k < TemplatesStore.PRESET_SLOTS_PER_TAB; k++) curTab.slots.push({ label: '', text: '' });
      parsedTabs.push(curTab);
      continue;
    }
    if (!curTab) continue;
    var sm = l.match(/^\[([1-9]|1[0-9]|20)\]\s*(.+?)\s*$/);
    if (sm) {
      flush();
      curIdx = parseInt(sm[1], 10) - 1;
      curLabel = sm[2].trim();
      continue;
    }
    if (curIdx >= 0) curLines.push(l);
  }
  flush();

  var liveTabs = TemplatesStore.createDefaultTabs();
  assert.equal(parsedTabs.length, liveTabs.length, 'Tab count mismatch between default-zabuns.txt and templates-store.js');
  for (var t = 0; t < liveTabs.length; t++) {
    assert.equal(parsedTabs[t].name, liveTabs[t].name, 'Tab name mismatch at #' + (t + 1));
    assert.equal(parsedTabs[t].slots.length, liveTabs[t].slots.length);
    for (var s = 0; s < liveTabs[t].slots.length; s++) {
      var tag = '[' + liveTabs[t].name + ' #' + (s + 1) + ']';
      assert.equal(
        parsedTabs[t].slots[s].label,
        liveTabs[t].slots[s].label,
        'Preset label drift in default-zabuns.txt ' + tag + ' (run scripts/sync-presets.rb or --export)'
      );
      assert.equal(
        parsedTabs[t].slots[s].text,
        liveTabs[t].slots[s].text,
        'Preset text drift in default-zabuns.txt ' + tag + ' (run scripts/sync-presets.rb or --export)'
      );
    }
  }
});

test('TemplatesStore: supports star favorites pinning to top, hideEmpty, swap/clear, and persistence', function () {
  var presets = TemplatesStore.getPresetTabs();
  var tab = presets[0]; // 11 populated + 9 empty slots

  var favs = {};
  var t1 = TemplatesStore.toggleFavorite(favs, tab.id, 10);
  assert.equal(t1.isFavorite, true);
  var t2 = TemplatesStore.toggleFavorite(t1.favorites, tab.id, 4);
  assert.equal(t2.isFavorite, true);
  favs = t2.favorites;

  assert.equal(TemplatesStore.isSlotFavorite(favs, tab.id, 4), true);
  assert.equal(TemplatesStore.isSlotFavorite(favs, tab.id, 10), true);
  assert.equal(TemplatesStore.isSlotFavorite(favs, tab.id, 0), false);

  // Ordered indices with hideEmpty: favorites (4, 10) pinned at top, empty slots (11..19) hidden
  var orderedPreset = TemplatesStore.getOrderedSlotIndices(tab, favs, { hideEmpty: true });
  assert.equal(orderedPreset.length, 11);
  assert.equal(orderedPreset[0], 4);
  assert.equal(orderedPreset[1], 10);
  assert.equal(orderedPreset[2], 0);

  // Toggle off slot 4 -> only slot 10 pinned
  var t3 = TemplatesStore.toggleFavorite(favs, tab.id, 4);
  assert.equal(t3.isFavorite, false);
  var orderedAfter = TemplatesStore.getOrderedSlotIndices(tab, t3.favorites, { hideEmpty: true });
  assert.equal(orderedAfter[0], 10);
  assert.equal(orderedAfter[1], 0);

  // Swap favorites moves star along with slot
  var swappedFavs = TemplatesStore.swapFavoritesForTab(t3.favorites, tab.id, 10, 2);
  assert.equal(TemplatesStore.isSlotFavorite(swappedFavs, tab.id, 2), true);
  assert.equal(TemplatesStore.isSlotFavorite(swappedFavs, tab.id, 10), false);

  // disableFavoriteSort preserves natural 0..19 order (for My Tab reorderMode)
  var rawOrder = TemplatesStore.getOrderedSlotIndices(tab, swappedFavs, { hideEmpty: false, disableFavoriteSort: true });
  assert.equal(rawOrder.length, 20);
  assert.equal(rawOrder[0], 0);
  assert.equal(rawOrder[2], 2);

  // Clear single slot & clear tab
  var clearedOne = TemplatesStore.clearFavoriteForSlot(swappedFavs, tab.id, 2);
  assert.equal(TemplatesStore.isSlotFavorite(clearedOne, tab.id, 2), false);

  var mixedFavs = TemplatesStore.toggleFavorite(
    TemplatesStore.toggleFavorite({}, 'preset-1', 1).favorites,
    'mytab-1',
    3
  ).favorites;
  var clearedTab = TemplatesStore.clearFavoritesForTab(mixedFavs, 'mytab-1');
  assert.equal(TemplatesStore.isSlotFavorite(clearedTab, 'preset-1', 1), true);
  assert.equal(TemplatesStore.isSlotFavorite(clearedTab, 'mytab-1', 3), false);

  // Persistence via loadAll/saveAll and resetMyTabs preserves preset favorites
  var backing = {};
  var mockStorage = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(backing, k) ? backing[k] : null; },
    setItem: function (k, v) { backing[k] = String(v); },
    removeItem: function (k) { delete backing[k]; }
  };
  var safe = SafeStorage.createRaw(mockStorage);
  var st = TemplatesStore.loadAll(safe);
  st.favorites = mixedFavs;
  TemplatesStore.saveAll(safe, st);

  var reloaded = TemplatesStore.loadAll(safe);
  assert.equal(TemplatesStore.isSlotFavorite(reloaded.favorites, 'preset-1', 1), true);
  assert.equal(TemplatesStore.isSlotFavorite(reloaded.favorites, 'mytab-1', 3), true);

  var afterReset = TemplatesStore.resetMyTabs(safe, reloaded);
  assert.equal(TemplatesStore.isSlotFavorite(afterReset.favorites, 'preset-1', 1), true);
  assert.equal(TemplatesStore.isSlotFavorite(afterReset.favorites, 'mytab-1', 3), false);
});

test('TemplatesStore: getFavoriteSlots collects mixed My + Preset favorites and persists fav activeScope', function () {
  var presets = TemplatesStore.getPresetTabs();
  var myTabs = TemplatesStore.updateSlot(TemplatesStore.createDefaultMyTabs(), 'mytab-1', 2, '自作定例', '#名前 お疲れ様');

  var favs = {};
  favs = TemplatesStore.toggleFavorite(favs, 'preset-1', 0).favorites;
  favs = TemplatesStore.toggleFavorite(favs, 'mytab-1', 2).favorites;
  // Favoriting an empty slot should be ignored by getFavoriteSlots
  favs = TemplatesStore.toggleFavorite(favs, 'mytab-1', 5).favorites;

  var items = TemplatesStore.getFavoriteSlots(presets, myTabs, favs);
  assert.equal(items.length, 2);
  assert.equal(items[0].scope, 'my');
  assert.equal(items[0].tabId, 'mytab-1');
  assert.equal(items[0].slotIdx, 2);
  assert.equal(items[0].slot.label, '自作定例');
  assert.equal(items[1].scope, 'preset');
  assert.equal(items[1].tabId, 'preset-1');
  assert.equal(items[1].slotIdx, 0);

  var backing = {};
  var mockStorage = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(backing, k) ? backing[k] : null; },
    setItem: function (k, v) { backing[k] = String(v); },
    removeItem: function (k) { delete backing[k]; }
  };
  var safe = SafeStorage.createRaw(mockStorage);
  var st = TemplatesStore.loadAll(safe);
  st.activeScope = 'fav';
  st.favorites = favs;
  TemplatesStore.saveAll(safe, st);

  var reloaded = TemplatesStore.loadAll(safe);
  assert.equal(reloaded.activeScope, 'fav');
  assert.equal(TemplatesStore.isSlotFavorite(reloaded.favorites, 'preset-1', 0), true);
  assert.equal(TemplatesStore.isSlotFavorite(reloaded.favorites, 'mytab-1', 2), true);
});

test('TemplatesStore: enforces MAX_FAVORITES (99) cap and 9-slot My Tab vs 20-slot Preset Tab bounds', function () {
  assert.equal(TemplatesStore.MAX_FAVORITES, 99);
  assert.equal(TemplatesStore.MY_SLOTS_PER_TAB, 9);
  assert.equal(TemplatesStore.PRESET_SLOTS_PER_TAB, 20);

  // Fill 99 favorites across preset-1..preset-5 (20 slots each => 100 available)
  var favs = {};
  var added = 0;
  for (var t = 1; t <= 5 && added < 99; t++) {
    for (var s = 0; s < 20 && added < 99; s++) {
      var res = TemplatesStore.toggleFavorite(favs, 'preset-' + t, s);
      assert.equal(res.ok, true);
      assert.equal(res.isFavorite, true);
      favs = res.favorites;
      added += 1;
    }
  }
  assert.equal(Object.keys(favs).length, 99);

  // 100th favorite is rejected with limitReached: true
  var over = TemplatesStore.toggleFavorite(favs, 'mytab-1', 0);
  assert.equal(over.ok, false);
  assert.equal(over.limitReached, true);
  assert.ok(over.error && over.error.indexOf('99') !== -1);
  assert.equal(Object.keys(over.favorites).length, 99);

  // Removing an existing favorite still works, then adding mytab-1:0 succeeds
  var removed = TemplatesStore.toggleFavorite(favs, 'preset-1', 0);
  assert.equal(removed.ok, true);
  assert.equal(removed.isFavorite, false);
  assert.equal(Object.keys(removed.favorites).length, 98);

  var addedAfter = TemplatesStore.toggleFavorite(removed.favorites, 'mytab-1', 0);
  assert.equal(addedAfter.ok, true);
  assert.equal(addedAfter.isFavorite, true);
  assert.equal(Object.keys(addedAfter.favorites).length, 99);

  // sanitizeFavorites ignores out-of-range My Tab slot index (>= 9) while allowing Preset slot index (19)
  var sanitized = TemplatesStore.sanitizeFavorites({
    'mytab-1:8': true,
    'mytab-1:9': true,
    'preset-1:19': true,
    'preset-1:20': true
  });
  assert.equal(sanitized['mytab-1:8'], true);
  assert.equal(sanitized['mytab-1:9'], undefined);
  assert.equal(sanitized['preset-1:19'], true);
  assert.equal(sanitized['preset-1:20'], undefined);
});

test('TemplatesStore: stores QR favorites directly without using My Tabs, enforces combined 99 cap, and persists safely', function () {
  var presets = TemplatesStore.getPresetTabs();
  var myTabs = TemplatesStore.createDefaultMyTabs();

  // Add QR favorite directly (derives clean label from first line when generic title given)
  var added1 = TemplatesStore.addQrFavorite([], 'QR読込座文', '【ランチ誘い】\n#日時 に #お店 行きませんか？', {});
  assert.equal(added1.ok, true);
  assert.equal(added1.alreadyExists, false);
  assert.equal(added1.qrFavorites.length, 1);
  assert.equal(added1.item.label, 'ランチ誘い');

  // Duplicate body does not create a second entry
  var dup = TemplatesStore.addQrFavorite(added1.qrFavorites, '別名', '【ランチ誘い】\n#日時 に #お店 行きませんか？', {});
  assert.equal(dup.ok, true);
  assert.equal(dup.alreadyExists, true);
  assert.equal(dup.qrFavorites.length, 1);

  // Appears in getFavoriteSlots (scope: 'qr') and searchAllSlots
  var favItems = TemplatesStore.getFavoriteSlots(presets, myTabs, {}, added1.qrFavorites);
  assert.equal(favItems.length, 1);
  assert.equal(favItems[0].scope, 'qr');
  assert.equal(favItems[0].qrId, added1.item.id);
  var searchHits = TemplatesStore.searchAllSlots(presets, myTabs, 'ランチ誘い', added1.qrFavorites);
  assert.equal(searchHits.length, 1);
  assert.equal(searchHits[0].scope, 'qr');

  // Combined 99-item cap across regular favorites (98) + QR favorites (1) = 99
  var favs98 = {};
  var cnt = 0;
  for (var t = 1; t <= 5 && cnt < 98; t++) {
    for (var s = 0; s < 20 && cnt < 98; s++) {
      favs98['preset-' + t + ':' + s] = true;
      cnt += 1;
    }
  }
  assert.equal(TemplatesStore.countTotalFavorites(favs98, added1.qrFavorites), 99);

  // Adding a 2nd QR favorite or another regular favorite is blocked at 99
  var blockedQr = TemplatesStore.addQrFavorite(added1.qrFavorites, '100件目QR', '#テスト 座文', favs98);
  assert.equal(blockedQr.ok, false);
  assert.equal(blockedQr.limitReached, true);
  var blockedSlot = TemplatesStore.toggleFavorite(favs98, 'mytab-1', 0, added1.qrFavorites);
  assert.equal(blockedSlot.ok, false);
  assert.equal(blockedSlot.limitReached, true);

  // Persistence via loadAll/saveAll and preservation across resetMyTabs
  var backing = {};
  var mockStorage = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(backing, k) ? backing[k] : null; },
    setItem: function (k, v) { backing[k] = String(v); },
    removeItem: function (k) { delete backing[k]; }
  };
  var safe = SafeStorage.createRaw(mockStorage);
  var st = TemplatesStore.loadAll(safe);
  st.qrFavorites = added1.qrFavorites;
  TemplatesStore.saveAll(safe, st);

  var reloaded = TemplatesStore.loadAll(safe);
  assert.equal(reloaded.qrFavorites.length, 1);
  assert.equal(reloaded.qrFavorites[0].id, added1.item.id);

  var afterReset = TemplatesStore.resetMyTabs(safe, reloaded);
  assert.equal(afterReset.qrFavorites.length, 1);

  // Removing QR favorite deletes it cleanly
  var removed = TemplatesStore.removeQrFavorite(afterReset.qrFavorites, added1.item.id);
  assert.equal(removed.ok, true);
  assert.equal(removed.removed, true);
  assert.equal(removed.qrFavorites.length, 0);

  // clearAllFavorites clears both slot favorites and QR favorites while preserving myTabs and varHistory
  var fullState = {
    presetTabs: presets,
    myTabs: TemplatesStore.updateSlot(myTabs, 'mytab-1', 0, '保持テスト', '#名前 様'),
    activeScope: 'fav',
    activePresetTabId: 'preset-1',
    activeMyTabId: 'mytab-1',
    varHistory: { 名前: ['田中'] },
    extModules: TemplatesStore.createDefaultExtModules(),
    favorites: { 'preset-1:0': true, 'mytab-1:0': true },
    qrFavorites: added1.qrFavorites
  };
  var clearedFavState = TemplatesStore.clearAllFavorites(safe, fullState);
  assert.equal(Object.keys(clearedFavState.favorites).length, 0);
  assert.equal(clearedFavState.qrFavorites.length, 0);
  assert.equal(clearedFavState.myTabs[0].slots[0].label, '保持テスト');
  assert.deepEqual(clearedFavState.varHistory['名前'], ['田中']);
  var reloadedAfterClear = TemplatesStore.loadAll(safe);
  assert.equal(Object.keys(reloadedAfterClear.favorites).length, 0);
  assert.equal(reloadedAfterClear.qrFavorites.length, 0);
});


