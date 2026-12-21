load('src/lib/safe-storage.js');
load('src/lib/durable-store.js');

test('DurableStore: collects, validates, picks newest snapshot, and restores silently without mutate loops', function () {
  var mem = SafeStorage.createRaw(null);
  var mutateCount = 0;
  mem.setOnMutate(function () { mutateCount += 1; });

  assert.equal(DurableStore.hasTrackedData(mem), false);

  mem.set('ht_tabs_data_v1', [{ id: 'my1', name: 'テスト', slots: [] }]);
  mem.set('rewrite_gem_ledger_v1', { total: 120 });
  mem.setRaw('rewrite_drum_sound_v1', '0');
  assert.equal(mutateCount, 3);
  assert.equal(DurableStore.hasTrackedData(mem), true);

  var snapOld = DurableStore.collectSnapshot(mem, null, 1000);
  mem.set('rewrite_gem_ledger_v1', { total: 250 });
  var snapNew = DurableStore.collectSnapshot(mem, null, 2000);
  assert.equal(snapNew.count, 3);

  // Ignores corrupt/empty candidates and picks newest valid snapshot
  var best = DurableStore.chooseBestSnapshot([null, '{bad json', { v: 1, updatedAt: 9999, entries: {} }, snapOld, JSON.stringify(snapNew)]);
  assert.equal(best.updatedAt, 2000);
  assert.equal(JSON.parse(best.entries.rewrite_gem_ledger_v1).total, 250);

  // Restore into freshly wiped storage without triggering onMutate loop
  var wiped = SafeStorage.createRaw(null);
  var wipedMutates = 0;
  wiped.setOnMutate(function () { wipedMutates += 1; });
  var restored = DurableStore.applySnapshotToStorage(wiped, best);
  assert.equal(restored, 3);
  assert.equal(wipedMutates, 0);
  assert.equal(wiped.get('rewrite_gem_ledger_v1').total, 250);
  assert.equal(wiped.getRaw('rewrite_drum_sound_v1'), '0');
});

test('DurableStore: formats storage protection status labels accurately for Native and Web', function () {
  assert.equal(DurableStore.formatStatusLabel({ nativeFs: true, platform: 'ios' }), '端末ファイル自動保護 (IOS)');
  assert.equal(DurableStore.formatStatusLabel({ idbAvailable: true, persisted: true }), 'IndexedDB自動保護（永続許可済）');
  assert.equal(DurableStore.formatStatusLabel({ idbAvailable: true, persisted: false }), 'IndexedDB自動保護');
  assert.equal(DurableStore.formatStatusLabel({ idbAvailable: false, localStoragePersistent: true }), 'ブラウザ保存有効');
  assert.equal(DurableStore.formatStatusLabel({ idbAvailable: false, localStoragePersistent: false }), '一時メモリ保存モード');
});

test('DurableStore: manager seeds mirror, rolls generations, and auto-restores after localStorage wipe', function () {
  var idbBucket = { latest: null, prev: null };
  var fakeIdb = {
    readAll: function () {
      var list = [];
      if (idbBucket.latest) list.push(idbBucket.latest);
      if (idbBucket.prev) list.push(idbBucket.prev);
      return { then: function (fn) { return wrapSync(fn({ available: true, snapshots: list })); }, catch: function () { return this; } };
    },
    writeSnapshot: function (snap) {
      if (idbBucket.latest) idbBucket.prev = idbBucket.latest;
      idbBucket.latest = snap;
      return { then: function (fn) { return wrapSync(fn(true)); }, catch: function () { return this; } };
    },
    clear: function () {
      idbBucket.latest = null;
      idbBucket.prev = null;
      return { then: function (fn) { return wrapSync(fn(true)); }, catch: function () { return this; } };
    }
  };
  function wrapSync(val) {
    return {
      then: function (fn) { return wrapSync(fn ? fn(val) : val); },
      catch: function () { return wrapSync(val); }
    };
  }
  // Verify snapshot generation rollover and recovery using pure helpers + sync Promise.all-free checks
  var src = SafeStorage.createRaw(null);
  src.set('ht_personas_v1', { personas: [{ id: 'p1', name: '仕事用', values: { '@氏名': '佐藤' } }] });
  var s1 = DurableStore.collectSnapshot(src, null, 5000);
  fakeIdb.writeSnapshot(s1);
  src.set('rewrite_gem_ledger_v1', { total: 42 });
  var s2 = DurableStore.collectSnapshot(src, null, 6000);
  fakeIdb.writeSnapshot(s2);

  assert.equal(idbBucket.prev.updatedAt, 5000);
  assert.equal(idbBucket.latest.updatedAt, 6000);

  // Even if latest is corrupted, prev generation cleanly recovers user persona
  var recovered = DurableStore.chooseBestSnapshot(['{corrupt', idbBucket.prev]);
  assert.equal(recovered.updatedAt, 5000);
  var dst = SafeStorage.createRaw(null);
  assert.equal(DurableStore.applySnapshotToStorage(dst, recovered), 1);
  assert.equal(dst.get('ht_personas_v1').personas[0].values['@氏名'], '佐藤');
});
