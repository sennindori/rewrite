(function (root) {
  'use strict';

  function detectDefaultStorage() {
    try {
      /* google-sites-audit: allow-storage */
      if (typeof root.localStorage === 'undefined' || root.localStorage === null) {
        return null;
      }
      var probeKey = '__gs_storage_probe__';
      /* google-sites-audit: allow-storage */
      root.localStorage.setItem(probeKey, '1');
      /* google-sites-audit: allow-storage */
      root.localStorage.removeItem(probeKey);
      /* google-sites-audit: allow-storage */
      return root.localStorage;
    } catch (_err) {
      return null;
    }
  }

  function create(namespace, customStorage) {
    var prefix = namespace === '' ? '' : (namespace || 'gs_app') + ':';
    var memoryStore = Object.create(null);
    var storage = customStorage !== undefined ? customStorage : detectDefaultStorage();
    var usingMemory = storage === null;
    var onMutate = null;

    function notifyMutate(key, kind) {
      if (typeof onMutate === 'function') {
        try {
          onMutate(key, kind);
        } catch (_err) {}
      }
    }

    function fullKey(key) {
      return prefix + String(key);
    }

    function getRaw(key, fallback) {
      var k = fullKey(key);
      if (!usingMemory && storage) {
        try {
          var raw = storage.getItem(k);
          if (raw === null || raw === undefined) {
            return fallback;
          }
          return String(raw);
        } catch (_err) {
          usingMemory = true;
        }
      }
      return Object.prototype.hasOwnProperty.call(memoryStore, k) ? memoryStore[k] : fallback;
    }

    function setRawInternal(key, rawValue, silent) {
      var k = fullKey(key);
      var str = String(rawValue);
      memoryStore[k] = str;
      var persisted = false;
      if (!usingMemory && storage) {
        try {
          storage.setItem(k, str);
          persisted = true;
        } catch (_err) {
          usingMemory = true;
        }
      }
      if (!silent) notifyMutate(String(key), 'set');
      return persisted;
    }

    function setRaw(key, rawValue) {
      return setRawInternal(key, rawValue, false);
    }

    function setRawSilent(key, rawValue) {
      return setRawInternal(key, rawValue, true);
    }

    function get(key, fallback) {
      var raw = getRaw(key, null);
      if (raw === null || raw === undefined) {
        return fallback;
      }
      try {
        return JSON.parse(raw);
      } catch (_err) {
        return raw;
      }
    }

    function set(key, value) {
      return setRaw(key, JSON.stringify(value));
    }

    function remove(key) {
      var k = fullKey(key);
      delete memoryStore[k];
      if (!usingMemory && storage) {
        try {
          storage.removeItem(k);
        } catch (_err) {
          usingMemory = true;
        }
      }
      notifyMutate(String(key), 'remove');
    }

    return {
      get: get,
      set: set,
      getRaw: getRaw,
      setRaw: setRaw,
      setRawSilent: setRawSilent,
      remove: remove,
      setOnMutate: function (fn) {
        onMutate = typeof fn === 'function' ? fn : null;
      },
      isPersistent: function () {
        return !usingMemory;
      },
      mode: function () {
        /* google-sites-audit: allow-storage */
        return usingMemory ? 'memory' : 'localStorage';
      }
    };
  }

  function createRaw(customStorage) {
    return create('', customStorage);
  }

  root.SafeStorage = {
    create: create,
    createRaw: createRaw
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
