load('src/lib/templates-store.js');
load('src/lib/text-io.js');

test('TextIO: exports and re-imports Ver.0.9.2 format with ext modules accurately', function () {
  var tabs = [
    {
      id: 't1',
      name: 'テストタブ',
      slots: [
        { label: '見積', text: '小計：#単価*#数量=#消費税[桁]\n税込：#単価*#数量+#消費税[桁]' },
        { label: '', text: '' },
        { label: '挨拶', text: '#担当者 様' },
        { label: '', text: '' },
        { label: '', text: '' },
        { label: '', text: '' },
        { label: '', text: '' },
        { label: '', text: '' },
        { label: '', text: '' }
      ]
    },
    {
      id: 't2',
      name: '空タブ',
      slots: [
        { label: '', text: '' },
        { label: '', text: '' },
        { label: '', text: '' },
        { label: '', text: '' },
        { label: '', text: '' },
        { label: '', text: '' },
        { label: '', text: '' },
        { label: '', text: '' },
        { label: '', text: '' }
      ]
    }
  ];
  var ext = TemplatesStore.createDefaultExtModules();
  ext.module1 = { type: 'quick', enabled: true, config: { v: 1 }, items: ['x'] };

  var exported = TextIO.exportAllToText(tabs, ext);
  assert.ok(exported.indexOf('=== タブ: テストタブ ===') !== -1);
  assert.ok(exported.indexOf('（未登録）') !== -1);
  assert.ok(exported.indexOf('=== 拡張1 ===') !== -1);

  var parsed = TextIO.importFromText(exported);
  assert.equal(parsed.summary.tabCount, 2);
  assert.equal(parsed.summary.slotCount, 2);
  assert.equal(parsed.summary.extCount, 1);
  assert.equal(parsed.tabs[0].slots[0].label, '見積');
  assert.equal(parsed.tabs[0].slots[2].label, '挨拶');
  assert.equal(parsed.extModules.module1.type, 'quick');
});

test('TextIO: handles headerless slots and append/replace merge modes', function () {
  var raw = '[1] 単発メモ\n#担当者 さん\nよろしく！';
  var parsed = TextIO.importFromText(raw);
  assert.equal(parsed.tabs.length, 1);
  assert.equal(parsed.tabs[0].name, '取込タブ1');
  assert.equal(parsed.tabs[0].slots[0].label, '単発メモ');

  var currentTabs = TemplatesStore.createDefaultTabs();
  var appended = TextIO.mergeImportedData(currentTabs, TemplatesStore.createDefaultExtModules(), parsed, 'append', 10);
  assert.equal(appended.ok, true);
  assert.equal(appended.tabs.length, 9);

  var replaced = TextIO.mergeImportedData(currentTabs, TemplatesStore.createDefaultExtModules(), parsed, 'replace', 10);
  assert.equal(replaced.ok, true);
  assert.equal(replaced.tabs.length, 1);

  // Verify 9-slot My Tab support ([9] header)
  var raw9 = '=== タブ: 拡張確認 ===\n[1] 一番\n#名前 様\n\n[9] 九番\n#締切 まで';
  var parsed9 = TextIO.importFromText(raw9);
  assert.equal(parsed9.tabs[0].slots.length, 9);
  assert.equal(parsed9.tabs[0].slots[0].label, '一番');
  assert.equal(parsed9.tabs[0].slots[8].label, '九番');
});
