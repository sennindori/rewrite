(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.DrumSound = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  var STORAGE_KEY = 'rewrite_drum_sound_v1';
  var DEFAULT_ENABLED = true;
  var MIN_TICK_INTERVAL_MS = 34;

  function loadEnabled(storage) {
    if (!storage) return DEFAULT_ENABLED;
    try {
      var raw = null;
      if (typeof storage.getRaw === 'function') {
        raw = storage.getRaw(STORAGE_KEY, null);
      } else if (typeof storage.getItem === 'function') {
        raw = storage.getItem(STORAGE_KEY);
      }
      if (raw === '0' || raw === 'false') return false;
      if (raw === '1' || raw === 'true') return true;
    } catch (_) {
      return DEFAULT_ENABLED;
    }
    return DEFAULT_ENABLED;
  }

  function saveEnabled(storage, enabled) {
    var flag = Boolean(enabled);
    if (storage) {
      try {
        var val = flag ? '1' : '0';
        if (typeof storage.setRaw === 'function') {
          storage.setRaw(STORAGE_KEY, val);
        } else if (typeof storage.setItem === 'function') {
          storage.setItem(STORAGE_KEY, val);
        }
      } catch (_) {
        // Ignore storage write failures in restricted iframes
      }
    }
    return flag;
  }

  function shouldPlayTick(enabled, lastTickTs, nowTs, minIntervalMs) {
    if (!enabled) return false;
    var interval = Number(minIntervalMs);
    if (!Number.isFinite(interval) || interval < 0) interval = MIN_TICK_INTERVAL_MS;
    var prev = Number(lastTickTs) || 0;
    var now = Number(nowTs) || 0;
    if (prev > 0 && now - prev < interval) return false;
    return true;
  }

  function getTickParams(isDetent) {
    if (isDetent) {
      return {
        filterFreq: 3400,
        filterQ: 3.4,
        clickGain: 0.16,
        clickDur: 0.011,
        bodyStartHz: 980,
        bodyEndHz: 340,
        bodyGain: 0.072,
        bodyDur: 0.015
      };
    }
    return {
      filterFreq: 2650,
      filterQ: 3.0,
      clickGain: 0.11,
      clickDur: 0.009,
      bodyStartHz: 720,
      bodyEndHz: 240,
      bodyGain: 0.048,
      bodyDur: 0.013
    };
  }

  function buildClickNoiseBuffer(ctx) {
    var sampleRate = ctx.sampleRate || 44100;
    var length = Math.max(64, Math.floor(sampleRate * 0.018));
    var buffer = ctx.createBuffer(1, length, sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      var env = Math.exp(-i / (length * 0.22));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    return buffer;
  }

  function createController(options) {
    var opts = options || {};
    var enabled = opts.enabled === undefined ? DEFAULT_ENABLED : Boolean(opts.enabled);
    var minIntervalMs = opts.minIntervalMs === undefined ? MIN_TICK_INTERVAL_MS : opts.minIntervalMs;
    var ctx = null;
    var noiseBuffer = null;
    var unlockedOnce = false;
    var lastTickTs = 0;
    var playCount = 0;

    function getAudioCtxCtor() {
      if (typeof opts.AudioContextCtor === 'function') return opts.AudioContextCtor;
      if (typeof window === 'undefined') return null;
      return window.AudioContext || window.webkitAudioContext || null;
    }

    function unlock() {
      try {
        if (!ctx) {
          var Ctor = getAudioCtxCtor();
          if (!Ctor) return null;
          ctx = new Ctor();
          noiseBuffer = buildClickNoiseBuffer(ctx);
        }
        if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          var p = ctx.resume();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        }
        // iOS Safari / WKWebView silent 1-sample warm-up inside user gesture
        if (ctx && !unlockedOnce && typeof ctx.createBuffer === 'function' && typeof ctx.createBufferSource === 'function') {
          unlockedOnce = true;
          try {
            var warm = ctx.createBuffer(1, 1, 22050);
            var warmSrc = ctx.createBufferSource();
            warmSrc.buffer = warm;
            warmSrc.connect(ctx.destination);
            warmSrc.start(0);
          } catch (_) {
            // Ignore warm-up failure
          }
        }
        return ctx;
      } catch (_) {
        return null;
      }
    }

    function synthesizeTick(audioCtx, isDetent) {
      if (!audioCtx || audioCtx.state === 'closed') return;
      var t = audioCtx.currentTime || 0;
      var p = getTickParams(Boolean(isDetent));

      // Layer 1: Bandpass-filtered tactile click transient ("カチ")
      if (noiseBuffer) {
        var src = audioCtx.createBufferSource();
        src.buffer = noiseBuffer;
        var filter = audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(p.filterFreq, t);
        filter.Q.setValueAtTime(p.filterQ, t);
        var nGain = audioCtx.createGain();
        nGain.gain.setValueAtTime(p.clickGain, t);
        nGain.gain.exponentialRampToValueAtTime(0.0001, t + p.clickDur);
        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(audioCtx.destination);
        src.start(t);
        src.stop(t + p.clickDur + 0.004);
      }

      // Layer 2: Short pitch-dropping mechanical body resonance (sine)
      var osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.bodyStartHz, t);
      osc.frequency.exponentialRampToValueAtTime(p.bodyEndHz, t + p.bodyDur);
      var oGain = audioCtx.createGain();
      oGain.gain.setValueAtTime(p.bodyGain, t);
      oGain.gain.exponentialRampToValueAtTime(0.0001, t + p.bodyDur);
      osc.connect(oGain);
      oGain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + p.bodyDur + 0.004);
    }

    function playTick(isDetent, nowTs) {
      var ts = typeof nowTs === 'number' ? nowTs : Date.now();
      if (!shouldPlayTick(enabled, lastTickTs, ts, minIntervalMs)) {
        return false;
      }
      lastTickTs = ts;
      playCount += 1;
      try {
        var audioCtx = unlock();
        if (!audioCtx) return true;
        if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
          var resumed = audioCtx.resume();
          if (resumed && typeof resumed.then === 'function') {
            resumed.then(function () {
              if (audioCtx.state === 'running') synthesizeTick(audioCtx, isDetent);
            }).catch(function () {});
          }
        } else {
          synthesizeTick(audioCtx, isDetent);
        }
      } catch (_) {
        // Never break drum interaction if audio fails
      }
      return true;
    }

    return {
      isEnabled: function () { return enabled; },
      setEnabled: function (flag) { enabled = Boolean(flag); return enabled; },
      unlock: unlock,
      playTick: playTick,
      getStats: function () {
        return {
          enabled: enabled,
          playCount: playCount,
          lastTickTs: lastTickTs,
          audioState: ctx ? ctx.state : 'uninitialized'
        };
      }
    };
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_ENABLED: DEFAULT_ENABLED,
    MIN_TICK_INTERVAL_MS: MIN_TICK_INTERVAL_MS,
    loadEnabled: loadEnabled,
    saveEnabled: saveEnabled,
    shouldPlayTick: shouldPlayTick,
    getTickParams: getTickParams,
    createController: createController
  };
});
