(function (root) {
  'use strict';

  function getCapacitor(capOverride) {
    if (capOverride !== undefined) return capOverride;
    return typeof root !== 'undefined' && root.Capacitor ? root.Capacitor : null;
  }

  function getPlatform(capOverride) {
    var cap = getCapacitor(capOverride);
    if (!cap) return 'web';
    try {
      if (typeof cap.getPlatform === 'function') {
        var p = String(cap.getPlatform() || 'web').toLowerCase();
        if (p === 'ios' || p === 'android') return p;
      }
    } catch (_err) {}
    return 'web';
  }

  function isNative(capOverride) {
    var cap = getCapacitor(capOverride);
    if (!cap) return false;
    try {
      if (typeof cap.isNativePlatform === 'function') {
        return Boolean(cap.isNativePlatform());
      }
    } catch (_err) {}
    var p = getPlatform(cap);
    return p === 'ios' || p === 'android';
  }

  function getPlugin(name, capOverride) {
    var cap = getCapacitor(capOverride);
    if (!cap || !cap.Plugins) return null;
    return cap.Plugins[name] || null;
  }

  function copyText(text, capOverride) {
    if (!isNative(capOverride)) return Promise.resolve(false);
    var clip = getPlugin('Clipboard', capOverride);
    if (!clip || typeof clip.write !== 'function') return Promise.resolve(false);
    try {
      return Promise.resolve(clip.write({ string: String(text || '') })).then(
        function () { return true; },
        function () { return false; }
      );
    } catch (_err) {
      return Promise.resolve(false);
    }
  }

  function getCurrentPosition(capOverride) {
    if (!isNative(capOverride)) {
      return Promise.resolve({ ok: false, reason: 'not_native' });
    }
    var geo = getPlugin('Geolocation', capOverride);
    if (!geo || typeof geo.getCurrentPosition !== 'function') {
      return Promise.resolve({ ok: false, reason: 'no_plugin' });
    }
    var reqPerm = typeof geo.requestPermissions === 'function'
      ? Promise.resolve(geo.requestPermissions()).catch(function () { return null; })
      : Promise.resolve(null);

    return reqPerm.then(function () {
      return geo.getCurrentPosition({ enableHighAccuracy: true, timeout: 12000 });
    }).then(function (pos) {
      var coords = pos && pos.coords ? pos.coords : null;
      if (!coords || typeof coords.latitude !== 'number' || typeof coords.longitude !== 'number') {
        return { ok: false, reason: 'invalid_coords', error: '現在地を取得できませんでした' };
      }
      var lat = coords.latitude;
      var lng = coords.longitude;
      var acc = typeof coords.accuracy === 'number' && Number.isFinite(coords.accuracy)
        ? Math.round(coords.accuracy)
        : null;
      var url = root.LocationHelper && typeof root.LocationHelper.buildCoordMapUrl === 'function'
        ? root.LocationHelper.buildCoordMapUrl(lat, lng)
        : 'https://www.google.com/maps/search/?api=1&query=' + lat.toFixed(6) + ',' + lng.toFixed(6);
      return { ok: true, lat: lat, lng: lng, accuracy: acc, url: url };
    }, function (err) {
      var msg = (err && err.message) ? String(err.message) : '位置情報の取得が許可されませんでした';
      return { ok: false, reason: 'gps_error', error: msg };
    });
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      if (!blob || typeof FileReader === 'undefined') {
        reject(new Error('FileReader unavailable'));
        return;
      }
      var reader = new FileReader();
      reader.onloadend = function () {
        var dataUrl = String(reader.result || '');
        var idx = dataUrl.indexOf(',');
        resolve(idx !== -1 ? dataUrl.slice(idx + 1) : dataUrl);
      };
      reader.onerror = function () {
        reject(new Error('Failed to read blob'));
      };
      reader.readAsDataURL(blob);
    });
  }

  function shareImageBlob(blob, filename, title, capOverride) {
    if (!isNative(capOverride)) {
      return Promise.resolve({ ok: false, reason: 'not_native' });
    }
    var fs = getPlugin('Filesystem', capOverride);
    var share = getPlugin('Share', capOverride);
    if (!fs || !share || typeof fs.writeFile !== 'function' || typeof share.share !== 'function') {
      return Promise.resolve({ ok: false, reason: 'no_plugin' });
    }
    var safeName = String(filename || 'rewrite-image.png').replace(/[^A-Za-z0-9._-]/g, '_');
    return blobToBase64(blob).then(function (b64) {
      return fs.writeFile({
        path: safeName,
        data: b64,
        directory: 'CACHE'
      });
    }).then(function (written) {
      if (written && written.uri) return { uri: written.uri };
      if (typeof fs.getUri === 'function') {
        return fs.getUri({ path: safeName, directory: 'CACHE' });
      }
      return { uri: '' };
    }).then(function (uriRes) {
      if (!uriRes || !uriRes.uri) {
        return { ok: false, reason: 'no_uri' };
      }
      return share.share({
        title: title || '#RE:WRITE',
        url: uriRes.uri,
        dialogTitle: title || '画像を保存・共有'
      }).then(function () {
        return { ok: true, uri: uriRes.uri };
      });
    }).catch(function (err) {
      return { ok: false, reason: 'share_error', error: err && err.message ? String(err.message) : '' };
    });
  }

  function hapticImpact(style, capOverride) {
    if (!isNative(capOverride)) return false;
    var haptics = getPlugin('Haptics', capOverride);
    if (!haptics || typeof haptics.impact !== 'function') return false;
    try {
      haptics.impact({ style: style || 'LIGHT' });
      return true;
    } catch (_err) {
      return false;
    }
  }

  function setupAppLifecycle(handlers, capOverride) {
    if (!isNative(capOverride)) return false;
    var opts = handlers || {};

    var sb = getPlugin('StatusBar', capOverride);
    if (sb) {
      try {
        if (typeof sb.setStyle === 'function') sb.setStyle({ style: 'DARK' });
        if (getPlatform(capOverride) === 'android' && typeof sb.setBackgroundColor === 'function') {
          sb.setBackgroundColor({ color: '#050812' });
        }
      } catch (_err) {}
    }

    var appPlugin = getPlugin('App', capOverride);
    if (appPlugin && typeof appPlugin.addListener === 'function' && typeof opts.onBackButton === 'function') {
      try {
        appPlugin.addListener('backButton', function (info) {
          var handled = opts.onBackButton(info);
          if (!handled && typeof appPlugin.exitApp === 'function') {
            appPlugin.exitApp();
          }
        });
      } catch (_err2) {}
    }
    return true;
  }

  function writeAppDataFile(filename, utf8Text, capOverride) {
    if (!isNative(capOverride)) return Promise.resolve(false);
    var fs = getPlugin('Filesystem', capOverride);
    if (!fs || typeof fs.writeFile !== 'function') return Promise.resolve(false);
    var safeName = String(filename || 'rewrite-durable-state.json').replace(/[^A-Za-z0-9._-]/g, '_');
    try {
      return Promise.resolve(fs.writeFile({
        path: safeName,
        data: String(utf8Text == null ? '' : utf8Text),
        directory: 'DATA',
        encoding: 'utf8'
      })).then(function () { return true; }, function () { return false; });
    } catch (_err) {
      return Promise.resolve(false);
    }
  }

  function readAppDataFile(filename, capOverride) {
    if (!isNative(capOverride)) return Promise.resolve(null);
    var fs = getPlugin('Filesystem', capOverride);
    if (!fs || typeof fs.readFile !== 'function') return Promise.resolve(null);
    var safeName = String(filename || 'rewrite-durable-state.json').replace(/[^A-Za-z0-9._-]/g, '_');
    try {
      return Promise.resolve(fs.readFile({
        path: safeName,
        directory: 'DATA',
        encoding: 'utf8'
      })).then(function (res) {
        return res && typeof res.data === 'string' ? res.data : null;
      }, function () { return null; });
    } catch (_err) {
      return Promise.resolve(null);
    }
  }

  function deleteAppDataFile(filename, capOverride) {
    if (!isNative(capOverride)) return Promise.resolve(false);
    var fs = getPlugin('Filesystem', capOverride);
    if (!fs || typeof fs.deleteFile !== 'function') return Promise.resolve(false);
    var safeName = String(filename || 'rewrite-durable-state.json').replace(/[^A-Za-z0-9._-]/g, '_');
    try {
      return Promise.resolve(fs.deleteFile({
        path: safeName,
        directory: 'DATA'
      })).then(function () { return true; }, function () { return false; });
    } catch (_err) {
      return Promise.resolve(false);
    }
  }

  root.NativeBridge = {
    getPlatform: getPlatform,
    isNative: isNative,
    copyText: copyText,
    getCurrentPosition: getCurrentPosition,
    shareImageBlob: shareImageBlob,
    writeAppDataFile: writeAppDataFile,
    readAppDataFile: readAppDataFile,
    deleteAppDataFile: deleteAppDataFile,
    hapticImpact: hapticImpact,
    setupAppLifecycle: setupAppLifecycle
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
