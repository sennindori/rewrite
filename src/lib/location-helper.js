(function (root) {
  'use strict';

  var STORAGE_KEY = 'ht_gps_helper_url_v1';
  var MESSAGE_TYPE = 'REWRITE_GPS_RESULT';

  function extractOrigin(urlStr) {
    var m = /^(https?:\/\/[^\/\?#]+)/i.exec(String(urlStr || '').trim());
    return m ? m[1].toLowerCase() : '';
  }

  function isLocalhostOrigin(origin) {
    return /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(origin);
  }

  function validateHelperUrl(rawUrl) {
    var trimmed = String(rawUrl || '').trim();
    if (!trimmed) {
      return { ok: true, url: '', origin: '' };
    }
    if (!/^https?:\/\//i.test(trimmed)) {
      return { ok: false, error: 'URLは https:// から始めてください。' };
    }
    var origin = extractOrigin(trimmed);
    if (!origin) {
      return { ok: false, error: '有効なURL形式ではありません。' };
    }
    var isHttps = /^https:\/\//i.test(origin);
    if (!isHttps && !isLocalhostOrigin(origin)) {
      return { ok: false, error: 'セキュリティのため https:// のURLを指定してください（ローカル検証時のみ 127.0.0.1 / localhost 可）。' };
    }
    return { ok: true, url: trimmed, origin: origin };
  }

  function createNonce() {
    var rand = Math.random().toString(36).slice(2, 10);
    var ts = Date.now().toString(36);
    return 'gps_' + ts + '_' + rand;
  }

  function buildHelperLaunchUrl(helperUrl, nonce, openerOrigin) {
    var checked = validateHelperUrl(helperUrl);
    if (!checked.ok || !checked.url) return '';
    var sep = checked.url.indexOf('?') === -1 ? '?' : '&';
    var params = 'nonce=' + encodeURIComponent(String(nonce || ''));
    if (openerOrigin && openerOrigin !== 'null' && /^https?:\/\//i.test(openerOrigin)) {
      params += '&openerOrigin=' + encodeURIComponent(openerOrigin);
    }
    return checked.url + sep + params;
  }

  function buildCoordMapUrl(lat, lng) {
    var la = Number(lat);
    var ln = Number(lng);
    if (!Number.isFinite(la) || !Number.isFinite(ln) || la < -90 || la > 90 || ln < -180 || ln > 180) {
      return '';
    }
    return 'https://maps.google.com/?q=' + la.toFixed(6) + ',' + ln.toFixed(6);
  }

  function buildMapSearchUrl(placeText) {
    var trimmed = String(placeText || '').trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(trimmed);
  }

  function parseGpsMessage(data, eventOrigin, expectedOrigin, expectedNonce) {
    if (!data || typeof data !== 'object') {
      return { ok: false, reason: 'invalid_payload' };
    }
    if (data.type !== MESSAGE_TYPE) {
      return { ok: false, reason: 'wrong_type' };
    }
    var normEventOrigin = String(eventOrigin || '').toLowerCase();
    var normExpectedOrigin = String(expectedOrigin || '').toLowerCase();
    if (!normExpectedOrigin || normEventOrigin !== normExpectedOrigin) {
      return { ok: false, reason: 'origin_mismatch' };
    }
    if (!expectedNonce || String(data.nonce || '') !== String(expectedNonce)) {
      return { ok: false, reason: 'nonce_mismatch' };
    }
    if (!data.ok) {
      return {
        ok: false,
        reason: 'gps_error',
        error: String(data.error || '位置情報を取得できませんでした。')
      };
    }

    var mapUrl = buildCoordMapUrl(data.lat, data.lng);
    if (!mapUrl) {
      return { ok: false, reason: 'invalid_coords', error: '取得した座標が不正です。' };
    }
    var accuracy = Number(data.accuracy);
    return {
      ok: true,
      lat: Number(data.lat),
      lng: Number(data.lng),
      accuracy: Number.isFinite(accuracy) ? Math.round(accuracy) : null,
      url: mapUrl
    };
  }

  function loadHelperUrl(storage) {
    if (!storage) return '';
    var raw = storage.getRaw ? storage.getRaw(STORAGE_KEY, '') : storage.get(STORAGE_KEY, '');
    var cleaned = String(raw || '').replace(/^"|"$/g, '').trim();
    var checked = validateHelperUrl(cleaned);
    return checked.ok ? checked.url : '';
  }

  function saveHelperUrl(storage, rawUrl) {
    var checked = validateHelperUrl(rawUrl);
    if (!checked.ok) return checked;
    if (storage) {
      if (storage.setRaw) storage.setRaw(STORAGE_KEY, checked.url);
      else storage.set(STORAGE_KEY, checked.url);
    }
    return checked;
  }

  root.LocationHelper = {
    STORAGE_KEY: STORAGE_KEY,
    MESSAGE_TYPE: MESSAGE_TYPE,
    validateHelperUrl: validateHelperUrl,
    createNonce: createNonce,
    buildHelperLaunchUrl: buildHelperLaunchUrl,
    buildCoordMapUrl: buildCoordMapUrl,
    buildMapSearchUrl: buildMapSearchUrl,
    parseGpsMessage: parseGpsMessage,
    loadHelperUrl: loadHelperUrl,
    saveHelperUrl: saveHelperUrl
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
