(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.DurableStore = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  'use strict';

  var DB_NAME = 'rewrite_durable_db_v1';
  var STORE_NAME = 'snapshots';
  var FS_LATEST = 'rewrite-durable-state.json';
  var FS_PREV = 'rewrite-durable-state.prev.json';

  var TRACKED_KEYS = [
    'ht_tabs_data_v1',
    'ht_active_tab_v1',
    'ht_active_scope_v1',
    'ht_var_history_v1',
    'ht_ext_modules_v1',
    'ht_personas_v1',
    'ht_plan_state_v1',
    'ht_gps_helper_url_v1',
    'rewrite_gem_ledger_v1',
    'rewrite_drum_sound_v1',
    'ht_cert_user_id_v1',
    'ht_favorites_v1',
    'ht_qr_favorites_v1'
  ];

  function collectSnapshot(storage, keys, nowTs) {
    var list = Array.isArray(keys) && keys.length > 0 ? keys : TRACKED_KEYS;
    var entries = Object.create(null);
    var count = 0;
    if (storage && typeof storage.getRaw === 'function') {
      for (var i = 0; i < list.length; i++) {
        var k = list[i];
        var raw = storage.getRaw(k, null);
        if (raw !== null && raw !== undefined) {
          entries[k] = String(raw);
          count += 1;
        }
      }
    }
    return {
      v: 1,
      updatedAt: typeof nowTs === 'number' ? nowTs : Date.now(),
      count: count,
      entries: entries
    };
  }

  function hasTrackedData(storage, keys) {
    var snap = collectSnapshot(storage, keys, 0);
    return snap.count > 0;
  }

  function parseSnapshot(raw) {
    if (!raw) return null;
    var obj = raw;
    if (typeof raw === 'string') {
      try {
        obj = JSON.parse(raw);
      } catch (_err) {
        return null;
      }
    }
    if (!obj || typeof obj !== 'object' || !obj.entries || typeof obj.entries !== 'object') {
      return null;
    }
    var entries = Object.create(null);
    var count = 0;
    var keys = Object.keys(obj.entries);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (obj.entries[k] !== null && obj.entries[k] !== undefined) {
        entries[k] = String(obj.entries[k]);
        count += 1;
      }
    }
    if (count === 0) return null;
    var updatedAt = Number(obj.updatedAt);
    return {
      v: 1,
      updatedAt: Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : 1,
      count: count,
      entries: entries
    };
  }

  function chooseBestSnapshot(candidates) {
    if (!Array.isArray(candidates) || candidates.length === 0) return null;
    var best = null;
    for (var i = 0; i < candidates.length; i++) {
      var snap = parseSnapshot(candidates[i]);
      if (!snap) continue;
      if (!best || snap.updatedAt > best.updatedAt || (snap.updatedAt === best.updatedAt && snap.count > best.count)) {
        best = snap;
      }
    }
    return best;
  }

  function applySnapshotToStorage(storage, snapshot, keys) {
    var snap = parseSnapshot(snapshot);
    if (!storage || !snap) return 0;
    var allow = Array.isArray(keys) && keys.length > 0 ? keys : TRACKED_KEYS;
    var allowMap = Object.create(null);
    for (var i = 0; i < allow.length; i++) allowMap[allow[i]] = true;

    var restored = 0;
    var writeFn = typeof storage.setRawSilent === 'function' ? storage.setRawSilent : storage.setRaw;
    if (typeof writeFn !== 'function') return 0;

    var entryKeys = Object.keys(snap.entries);
    for (var j = 0; j < entryKeys.length; j++) {
      var k = entryKeys[j];
      if (!allowMap[k]) continue;
      writeFn(k, snap.entries[k]);
      restored += 1;
    }
    return restored;
  }

  function formatStatusLabel(status) {
    var st = status || {};
    if (st.nativeFs) {
      var plat = st.platform ? String(st.platform).toUpperCase() : 'APP';
      return '端末ファイル自動保護 (' + plat + ')';
    }
    if (st.idbAvailable) {
      return st.persisted ? 'IndexedDB自動保護（永続許可済）' : 'IndexedDB自動保護';
    }
    return st.localStoragePersistent ? 'ブラウザ保存有効' : '一時メモリ保存モード';
  }

  function createIndexedDbAdapter() {
    var dbPromise = null;

    function openDb() {
      if (dbPromise) return dbPromise;
      var idb = typeof root !== 'undefined' && root.indexedDB ? root.indexedDB : null;
      if (!idb || typeof idb.open !== 'function') {
        return Promise.resolve(null);
      }
      dbPromise = new Promise(function (resolve) {
        try {
          var req = idb.open(DB_NAME, 1);
          req.onupgradeneeded = function () {
            var db = req.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
              db.createObjectStore(STORE_NAME);
            }
          };
          req.onsuccess = function () { resolve(req.result); };
          req.onerror = function () { resolve(null); };
          req.onblocked = function () { resolve(null); };
        } catch (_err) {
          resolve(null);
        }
      });
      return dbPromise;
    }

    function readKey(db, key) {
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE_NAME, 'readonly');
          var req = tx.objectStore(STORE_NAME).get(key);
          req.onsuccess = function () { resolve(req.result || null); };
          req.onerror = function () { resolve(null); };
        } catch (_err) {
          resolve(null);
        }
      });
    }

    function readAll() {
      return openDb().then(function (db) {
        if (!db) return { available: false, snapshots: [] };
        return Promise.all([readKey(db, 'latest'), readKey(db, 'prev')]).then(function (list) {
          return { available: true, snapshots: list.filter(Boolean) };
        });
      });
    }

    function writeSnapshot(snapshot) {
      return openDb().then(function (db) {
        if (!db) return false;
        return readKey(db, 'latest').then(function (existing) {
          return new Promise(function (resolve) {
            try {
              var tx = db.transaction(STORE_NAME, 'readwrite');
              var store = tx.objectStore(STORE_NAME);
              if (existing) store.put(existing, 'prev');
              store.put(snapshot, 'latest');
              tx.oncomplete = function () { resolve(true); };
              tx.onerror = function () { resolve(false); };
              tx.onabort = function () { resolve(false); };
            } catch (_err) {
              resolve(false);
            }
          });
        });
      });
    }

    function clear() {
      return openDb().then(function (db) {
        if (!db) return false;
        return new Promise(function (resolve) {
          try {
            var tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).clear();
            tx.oncomplete = function () { resolve(true); };
            tx.onerror = function () { resolve(false); };
          } catch (_err) {
            resolve(false);
          }
        });
      });
    }

    return { readAll: readAll, writeSnapshot: writeSnapshot, clear: clear };
  }

  function createNativeFsAdapter(nativeBridge) {
    var bridge = nativeBridge || (typeof root !== 'undefined' ? root.NativeBridge : null);

    function isAvailable() {
      return Boolean(bridge && typeof bridge.isNative === 'function' && bridge.isNative() && typeof bridge.writeAppDataFile === 'function');
    }

    function readAll() {
      if (!isAvailable()) return Promise.resolve({ available: false, snapshots: [] });
      return Promise.all([
        bridge.readAppDataFile(FS_LATEST),
        bridge.readAppDataFile(FS_PREV)
      ]).then(function (list) {
        return { available: true, snapshots: list.filter(Boolean) };
      });
    }

    function writeSnapshot(snapshot) {
      if (!isAvailable()) return Promise.resolve(false);
      var json = JSON.stringify(snapshot);
      return bridge.readAppDataFile(FS_LATEST).then(function (prevRaw) {
        var savePrev = prevRaw ? bridge.writeAppDataFile(FS_PREV, prevRaw) : Promise.resolve(true);
        return savePrev.then(function () {
          return bridge.writeAppDataFile(FS_LATEST, json);
        });
      });
    }

    function clear() {
      if (!isAvailable()) return Promise.resolve(false);
      return Promise.all([
        bridge.deleteAppDataFile(FS_LATEST),
        bridge.deleteAppDataFile(FS_PREV)
      ]).then(function () { return true; });
    }

    return { isAvailable: isAvailable, readAll: readAll, writeSnapshot: writeSnapshot, clear: clear };
  }

  function requestPersistentStorage() {
    var nav = typeof root !== 'undefined' && root.navigator ? root.navigator : null;
    if (!nav || !nav.storage) return Promise.resolve(false);
    try {
      var check = typeof nav.storage.persisted === 'function'
        ? Promise.resolve(nav.storage.persisted()).catch(function () { return false; })
        : Promise.resolve(false);
      return check.then(function (already) {
        if (already) return true;
        if (typeof nav.storage.persist !== 'function') return false;
        return Promise.resolve(nav.storage.persist()).catch(function () { return false; });
      });
    } catch (_err) {
      return Promise.resolve(false);
    }
  }

  function createManager(options) {
    var opts = options || {};
    var storage = opts.storage;
    var keys = opts.keys || TRACKED_KEYS;
    var idb = opts.idbAdapter || createIndexedDbAdapter();
    var fs = opts.fsAdapter || createNativeFsAdapter(opts.nativeBridge);
    var persistFn = opts.requestPersist || requestPersistentStorage;
    var debounceMs = typeof opts.debounceMs === 'number' ? opts.debounceMs : 220;
    var onRestored = typeof opts.onRestored === 'function' ? opts.onRestored : null;
    var onStatusChange = typeof opts.onStatusChange === 'function' ? opts.onStatusChange : null;

    var timer = null;
    var dirty = false;
    var status = {
      idbAvailable: false,
      nativeFs: Boolean(fs && typeof fs.isAvailable === 'function' && fs.isAvailable()),
      platform: opts.nativeBridge && typeof opts.nativeBridge.getPlatform === 'function'
        ? opts.nativeBridge.getPlatform()
        : (typeof root !== 'undefined' && root.NativeBridge ? root.NativeBridge.getPlatform() : 'web'),
      persisted: false,
      localStoragePersistent: Boolean(storage && typeof storage.isPersistent === 'function' && storage.isPersistent()),
      restoredKeys: 0,
      lastMirroredAt: 0
    };

    function emitStatus() {
      if (onStatusChange) {
        try { onStatusChange(getStatus()); } catch (_err) {}
      }
    }

    function getStatus() {
      return {
        idbAvailable: status.idbAvailable,
        nativeFs: status.nativeFs,
        platform: status.platform,
        persisted: status.persisted,
        localStoragePersistent: status.localStoragePersistent,
        restoredKeys: status.restoredKeys,
        lastMirroredAt: status.lastMirroredAt,
        label: formatStatusLabel(status)
      };
    }

    function flush() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      dirty = false;
      var snap = collectSnapshot(storage, keys);
      if (snap.count === 0) return Promise.resolve(false);
      return Promise.all([
        idb ? idb.writeSnapshot(snap).catch(function () { return false; }) : Promise.resolve(false),
        fs ? fs.writeSnapshot(snap).catch(function () { return false; }) : Promise.resolve(false)
      ]).then(function (res) {
        if (res[0]) status.idbAvailable = true;
        if (res[1]) status.nativeFs = true;
        if (res[0] || res[1]) status.lastMirroredAt = snap.updatedAt;
        emitStatus();
        return Boolean(res[0] || res[1]);
      });
    }

    function scheduleSave() {
      dirty = true;
      if (debounceMs <= 0) return flush();
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        flush();
      }, debounceMs);
      return Promise.resolve(true);
    }

    function hydrate() {
      return Promise.all([
        persistFn().catch(function () { return false; }),
        idb ? idb.readAll().catch(function () { return { available: false, snapshots: [] }; }) : Promise.resolve({ available: false, snapshots: [] }),
        fs ? fs.readAll().catch(function () { return { available: false, snapshots: [] }; }) : Promise.resolve({ available: false, snapshots: [] })
      ]).then(function (results) {
        status.persisted = Boolean(results[0]);
        var idbRes = results[1] || { available: false, snapshots: [] };
        var fsRes = results[2] || { available: false, snapshots: [] };
        status.idbAvailable = Boolean(idbRes.available);
        status.nativeFs = Boolean(fsRes.available);

        var allCandidates = (fsRes.snapshots || []).concat(idbRes.snapshots || []);
        var bestMirror = chooseBestSnapshot(allCandidates);

        if (!hasTrackedData(storage, keys) && bestMirror) {
          var restored = applySnapshotToStorage(storage, bestMirror, keys);
          status.restoredKeys = restored;
          emitStatus();
          if (restored > 0 && onRestored) {
            try { onRestored({ restoredKeys: restored, snapshot: bestMirror, status: getStatus() }); } catch (_err) {}
          }
          // Ensure both layers hold the restored snapshot
          return flush().then(function () {
            return { restored: restored > 0, restoredKeys: restored, status: getStatus() };
          });
        }

        // Existing local data found -> immediately mirror if mirror is absent
        if (hasTrackedData(storage, keys) && !bestMirror) {
          return flush().then(function () {
            return { restored: false, restoredKeys: 0, seededMirror: true, status: getStatus() };
          });
        }

        emitStatus();
        return { restored: false, restoredKeys: 0, status: getStatus() };
      });
    }

    function clearAll() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      dirty = false;
      return Promise.all([
        idb ? idb.clear().catch(function () { return false; }) : Promise.resolve(false),
        fs ? fs.clear().catch(function () { return false; }) : Promise.resolve(false)
      ]).then(function () { return true; });
    }

    return {
      hydrate: hydrate,
      scheduleSave: scheduleSave,
      flush: flush,
      clearAll: clearAll,
      isDirty: function () { return dirty; },
      getStatus: getStatus
    };
  }

  return {
    DB_NAME: DB_NAME,
    STORE_NAME: STORE_NAME,
    FS_LATEST: FS_LATEST,
    FS_PREV: FS_PREV,
    TRACKED_KEYS: TRACKED_KEYS,
    collectSnapshot: collectSnapshot,
    hasTrackedData: hasTrackedData,
    parseSnapshot: parseSnapshot,
    chooseBestSnapshot: chooseBestSnapshot,
    applySnapshotToStorage: applySnapshotToStorage,
    formatStatusLabel: formatStatusLabel,
    createManager: createManager
  };
});
