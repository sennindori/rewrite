load('src/lib/safe-storage.js');
load('src/lib/tag-engine.js');
load('src/lib/templates-store.js');

test('TemplatesStore: provides 6 default tabs x 9 slots = 54 templates with clean choice parsing', function () {
  var tabs = TemplatesStore.createDefaultTabs();
  assert.equal(tabs.length, 6);
  assert.deepEqual(
    tabs.map(function (t) { return t.name; }),
    ['ビジネス', '教育', 'ゲーム', '推し活', '言い出しにくいこと①', '言い出しにくいこと②']
  );
  var totalSlots = 0;
  for (var i = 0; i < tabs.length; i++) {
    assert.equal(tabs[i].slots.length, 9);
    for (var s = 0; s < 9; s++) {
      var slot = tabs[i].slots[s];
      assert.ok(slot.label.length > 0, 'slot label should not be empty');
      assert.ok(slot.text.length > 0, 'slot text should not be empty');
      var ext = TagEngine.extractFields(slot.text);
      assert.ok(ext.tagCount > 0, 'slot should use #RE:WRITE tags: ' + slot.label);
      assert.equal(ext.overflowTagCount, 0, 'slot should stay within 30 unique gems: ' + slot.label);
      var rendered = TagEngine.renderTemplate(slot.text, TagEngine.getDefaultValues(slot.text));
      assert.ok(typeof rendered.text === 'string' && rendered.text.length > 0);
      // Verify no choice gem broke halfway leaving stray "/選択肢" fragments in plain text across ALL 6 tabs
      // (ignores date slashes like 12/17 or 2026/12/31 and natural slash labels like ランク/帯, 交通/宿泊費)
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
  }
  assert.equal(totalSlots, 54);
});

test('TemplatesStore: loads and saves compatible Ver.0.9.2 localStorage keys', function () {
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
  assert.equal(loaded.presetTabs.length, 6);
  assert.equal(loaded.myTabs.length, 1);
  assert.equal(loaded.myTabs[0].id, 'tab-old-1');
  assert.equal(loaded.myTabs[0].slots.length, 9);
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
  var presetHits = TemplatesStore.searchAllSlots(presetsAgain, overflowSaved.myTabs, '御見積');
  assert.equal(presetHits[0].scope, 'preset');
});

test('TemplatesStore: enforces tab limits, slot swaps, and history cap of 6', function () {
  var tabs = TemplatesStore.createDefaultTabs();
  for (var i = 0; i < 4; i++) {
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

test('TemplatesStore: searchSlots finds matching templates across all 4 genre tabs', function () {
  var tabs = TemplatesStore.createDefaultTabs();
  var bizHits = TemplatesStore.searchSlots(tabs, '御見積');
  assert.equal(bizHits.length, 1);
  assert.equal(bizHits[0].tabName, 'ビジネス');
  assert.equal(bizHits[0].slot.label, '御見積・税込');

  var eduHits = TemplatesStore.searchSlots(tabs, '欠席連絡');
  assert.equal(eduHits[0].tabName, '教育');

  var gameHits = TemplatesStore.searchSlots(tabs, 'ガチャ');
  assert.equal(gameHits[0].tabName, 'ゲーム');

  var oshiHits = TemplatesStore.searchSlots(tabs, 'グッズ交換');
  assert.equal(oshiHits[0].tabName, '推し活');

  var hard1Hits = TemplatesStore.searchSlots(tabs, '退職・休職');
  assert.equal(hard1Hits[0].tabName, '言い出しにくいこと①');

  var hard2Hits = TemplatesStore.searchSlots(tabs, 'マルチ勧誘');
  assert.equal(hard2Hits[0].tabName, '言い出しにくいこと②');

  assert.equal(TemplatesStore.searchSlots(tabs, '   ').length, 0);
});

test('TemplatesStore: resetMyTabs resets myTabs cleanly while keeping 6 presetTabs intact', function () {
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
  assert.equal(resetState.presetTabs.length, 6);
  assert.equal(resetState.myTabs.length, 1);
  assert.equal(resetState.myTabs[0].name, 'マイタブ1');
  assert.equal(resetState.myTabs[0].slots[0].label, '');
  assert.deepEqual(resetState.varHistory['担当者'], ['山田']);

  var cleared = TemplatesStore.clearVarHistory(safe, resetState);
  assert.deepEqual(cleared.varHistory, {});
  assert.equal(cleared.presetTabs.length, 6);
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
      for (var k = 0; k < 9; k++) curTab.slots.push({ label: '', text: '' });
      parsedTabs.push(curTab);
      continue;
    }
    if (!curTab) continue;
    var sm = l.match(/^\[([1-9])\]\s*(.+?)\s*$/);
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
