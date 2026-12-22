(function (root) {
  'use strict';

  // 本公開時の独自ドメイン切替時は、この1行のみ独自ドメイン（末尾スラッシュ付き）へ更新する
  var PUBLIC_SITE_URL = 'https://sennindori.github.io/rewrite/';
  var SHARE_BASE_URL = PUBLIC_SITE_URL + 'share.html';
  var MAX_QR_URL_BYTES = 2953;

  var B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

  function bytesToBase64Url(bytes) {
    var out = '';
    var len = bytes.length;
    for (var i = 0; i < len; i += 3) {
      var b0 = bytes[i];
      var b1 = i + 1 < len ? bytes[i + 1] : 0;
      var b2 = i + 2 < len ? bytes[i + 2] : 0;
      out += B64_CHARS[b0 >> 2];
      out += B64_CHARS[((b0 & 3) << 4) | (b1 >> 4)];
      if (i + 1 < len) out += B64_CHARS[((b1 & 15) << 2) | (b2 >> 6)];
      if (i + 2 < len) out += B64_CHARS[b2 & 63];
    }
    return out;
  }

  function base64UrlToBytes(str) {
    var clean = String(str || '').replace(/[^A-Za-z0-9\-_]/g, '');
    var len = clean.length;
    var out = [];
    for (var i = 0; i < len; i += 4) {
      var c0 = B64_CHARS.indexOf(clean[i]);
      var c1 = i + 1 < len ? B64_CHARS.indexOf(clean[i + 1]) : -1;
      var c2 = i + 2 < len ? B64_CHARS.indexOf(clean[i + 2]) : -1;
      var c3 = i + 3 < len ? B64_CHARS.indexOf(clean[i + 3]) : -1;
      if (c0 < 0 || c1 < 0) break;
      out.push((c0 << 2) | (c1 >> 4));
      if (c2 >= 0) out.push(((c1 & 15) << 4) | (c2 >> 2));
      if (c3 >= 0) out.push(((c2 & 3) << 6) | c3);
    }
    return new Uint8Array(out);
  }

  function utf8ToUint8(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(String(str || ''));
    }
    var arr = root.QrEncoder ? root.QrEncoder.utf8ToBytes(str) : [];
    return new Uint8Array(arr);
  }

  function uint8ToUtf8(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder('utf-8').decode(bytes);
    }
    var out = '';
    var i = 0;
    while (i < bytes.length) {
      var b0 = bytes[i++];
      if (b0 < 0x80) {
        out += String.fromCharCode(b0);
      } else if ((b0 & 0xe0) === 0xc0) {
        var b1 = bytes[i++] & 0x3f;
        out += String.fromCharCode(((b0 & 0x1f) << 6) | b1);
      } else if ((b0 & 0xf0) === 0xe0) {
        var b1e = bytes[i++] & 0x3f;
        var b2e = bytes[i++] & 0x3f;
        out += String.fromCharCode(((b0 & 0x0f) << 12) | (b1e << 6) | b2e);
      } else {
        var b1f = bytes[i++] & 0x3f;
        var b2f = bytes[i++] & 0x3f;
        var b3f = bytes[i++] & 0x3f;
        var cp = ((b0 & 0x07) << 18) | (b1f << 12) | (b2f << 6) | b3f;
        cp -= 0x10000;
        out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      }
    }
    return out;
  }

  function readAllStream(readable) {
    var reader = readable.getReader();
    var chunks = [];
    var totalLen = 0;
    function pump() {
      return reader.read().then(function (res) {
        if (res.done) {
          var merged = new Uint8Array(totalLen);
          var offset = 0;
          for (var i = 0; i < chunks.length; i++) {
            merged.set(chunks[i], offset);
            offset += chunks[i].length;
          }
          return merged;
        }
        chunks.push(res.value);
        totalLen += res.value.length;
        return pump();
      });
    }
    return pump();
  }

  function deflateRawBytes(rawBytes) {
    if (typeof CompressionStream === 'undefined') {
      return Promise.resolve(null);
    }
    try {
      var cs = new CompressionStream('deflate-raw');
      var writer = cs.writable.getWriter();
      writer.write(rawBytes);
      writer.close();
      return readAllStream(cs.readable).catch(function () {
        return null;
      });
    } catch (_err) {
      return Promise.resolve(null);
    }
  }

  function inflateRawBytes(compBytes) {
    if (typeof DecompressionStream === 'undefined') {
      return Promise.reject(new Error('DecompressionStream not available'));
    }
    var ds = new DecompressionStream('deflate-raw');
    var writer = ds.writable.getWriter();
    writer.write(compBytes);
    writer.close();
    return readAllStream(ds.readable);
  }

  function encodePayloadSync(text) {
    var rawBytes = utf8ToUint8(text);
    return {
      mode: 'u',
      payload: 'u.' + bytesToBase64Url(rawBytes),
      rawBytes: rawBytes.length,
      encodedBytes: rawBytes.length
    };
  }

  function resolveShareBaseUrl(locationHref, fallbackUrl) {
    var fallback = String(fallbackUrl || SHARE_BASE_URL);
    var href = typeof locationHref === 'string' && locationHref
      ? locationHref
      : (typeof window !== 'undefined' && window.location && window.location.href ? String(window.location.href) : '');
    if (!href) return fallback;
    if (!/^https?:\/\//i.test(href)) return fallback;
    if (/googleusercontent\.com/i.test(href)) return fallback;
    if (/^https:\/\/localhost(?::\d+)?(?:\/|$)/i.test(href)) return fallback;

    var stripped = href.split('#')[0].split('?')[0];
    var slashIdx = stripped.lastIndexOf('/');
    if (slashIdx < 8) return fallback;
    return stripped.slice(0, slashIdx + 1) + 'share.html';
  }

  function extractSharePayloadFromHash(hashStr) {
    var raw = String(hashStr || '').trim().replace(/^#/, '');
    if (raw.indexOf('share=') !== 0) return '';
    return raw.slice(6).trim();
  }

  function buildShareUrlAsync(text, baseUrl) {
    var base = String(baseUrl || resolveShareBaseUrl());
    var rawBytes = utf8ToUint8(text);
    var rawPayload = 'u.' + bytesToBase64Url(rawBytes);

    return deflateRawBytes(rawBytes).then(function (compressed) {
      var chosenMode = 'u';
      var chosenPayload = rawPayload;
      var payloadBytes = rawBytes.length;

      if (compressed && compressed.length > 0) {
        var zPayload = 'z.' + bytesToBase64Url(compressed);
        if (zPayload.length < rawPayload.length) {
          chosenMode = 'z';
          chosenPayload = zPayload;
          payloadBytes = compressed.length;
        }
      }

      var url = base + '#' + chosenPayload;
      return {
        ok: url.length <= MAX_QR_URL_BYTES,
        url: url,
        mode: chosenMode,
        rawBytes: rawBytes.length,
        compressedBytes: payloadBytes,
        urlLength: url.length,
        maxUrlBytes: MAX_QR_URL_BYTES
      };
    });
  }

  function decodePayloadAsync(hashOrPayload) {
    var raw = String(hashOrPayload || '').trim().replace(/^#/, '');
    if (!raw) {
      return Promise.resolve({ ok: false, error: '共有データが見つかりません' });
    }
    if (raw.indexOf('u.') === 0) {
      try {
        var uBytes = base64UrlToBytes(raw.slice(2));
        return Promise.resolve({ ok: true, mode: 'u', text: uint8ToUtf8(uBytes) });
      } catch (_err) {
        return Promise.resolve({ ok: false, error: '共有データの復元に失敗しました' });
      }
    }
    if (raw.indexOf('z.') === 0) {
      var zBytes = base64UrlToBytes(raw.slice(2));
      return inflateRawBytes(zBytes).then(
        function (inflated) {
          return { ok: true, mode: 'z', text: uint8ToUtf8(inflated) };
        },
        function () {
          return { ok: false, error: '圧縮データの復元に失敗しました（対応ブラウザで開いてください）' };
        }
      );
    }
    return Promise.resolve({ ok: false, error: '未対応の共有フォーマットです' });
  }

  root.QrShare = {
    PUBLIC_SITE_URL: PUBLIC_SITE_URL,
    SHARE_BASE_URL: SHARE_BASE_URL,
    MAX_QR_URL_BYTES: MAX_QR_URL_BYTES,
    resolveShareBaseUrl: resolveShareBaseUrl,
    extractSharePayloadFromHash: extractSharePayloadFromHash,
    bytesToBase64Url: bytesToBase64Url,
    base64UrlToBytes: base64UrlToBytes,
    encodePayloadSync: encodePayloadSync,
    buildShareUrlAsync: buildShareUrlAsync,
    decodePayloadAsync: decodePayloadAsync
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
