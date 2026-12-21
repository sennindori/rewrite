load('src/lib/safe-storage.js');

test('SafeStorage: uses provided storage when available', function () {
  var backing = {};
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

  var store = SafeStorage.create('unit', mockStorage);
  assert.equal(store.mode(), 'localStorage');
  assert.equal(store.isPersistent(), true);
  assert.equal(store.set('prefs', { theme: 'light' }), true);
  assert.deepEqual(store.get('prefs', null), { theme: 'light' });
  store.remove('prefs');
  assert.equal(store.get('prefs', 'default'), 'default');
});

test('SafeStorage: createRaw supports legacy unprefixed keys and raw strings', function () {
  var backing = {
    ht_active_tab_v1: 'tab-legacy-1'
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

  var store = SafeStorage.createRaw(mockStorage);
  assert.equal(store.getRaw('ht_active_tab_v1', ''), 'tab-legacy-1');
  store.set('ht_tabs_data_v1', [{ id: 'tab-legacy-1', name: '既存', slots: [] }]);
  assert.ok(backing.ht_tabs_data_v1.indexOf('tab-legacy-1') !== -1);
  store.setRaw('ht_active_tab_v1', 'tab-legacy-2');
  assert.equal(backing.ht_active_tab_v1, 'tab-legacy-2');
});

test('SafeStorage: gracefully falls back to memory when iframe blocks storage', function () {
  var throwingStorage = {
    getItem: function () {
      throw new Error('SecurityError: Blocked a frame with origin');
    },
    setItem: function () {
      throw new Error('SecurityError: Blocked a frame with origin');
    },
    removeItem: function () {
      throw new Error('SecurityError: Blocked a frame with origin');
    }
  };

  var store = SafeStorage.createRaw(throwingStorage);
  assert.equal(store.set('count', 42), false);
  assert.equal(store.mode(), 'memory');
  assert.equal(store.isPersistent(), false);
  assert.equal(store.get('count', 0), 42);
});
