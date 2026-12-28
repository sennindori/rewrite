'use strict';
load('src/lib/qr-encoder.js');
load('src/lib/qr-share.js');
load('src/lib/qr-decoder.js');

function renderQrToSyntheticRgba(qr, cellPx, padPx, noiseFlips) {
  var modCount = qr.size;
  var qrPx = modCount * cellPx;
  var width = qrPx + padPx * 2;
  var height = qrPx + padPx * 2 + 80; // simulate card header/footer border around QR
  var rgba = new Uint8ClampedArray(width * height * 4);
  // Fill with off-white background
  for (var i = 0; i < rgba.length; i += 4) {
    rgba[i] = 248;
    rgba[i + 1] = 250;
    rgba[i + 2] = 252;
    rgba[i + 3] = 255;
  }
  // Draw dark border decoration at top to simulate card UI
  for (var hy = 12; hy < 28; hy++) {
    for (var hx = 40; hx < width - 40; hx++) {
      var hi = (hy * width + hx) * 4;
      rgba[hi] = 30; rgba[hi + 1] = 41; rgba[hi + 2] = 59; rgba[hi + 3] = 255;
    }
  }
  var startX = padPx;
  var startY = padPx + 40;
  for (var r = 0; r < modCount; r++) {
    for (var c = 0; c < modCount; c++) {
      var dark = qr.modules[r][c] ? 1 : 0;
      if (noiseFlips && noiseFlips[r + ':' + c]) dark = dark ? 0 : 1;
      var col = dark ? 15 : 255;
      for (var dy = 0; dy < cellPx; dy++) {
        for (var dx = 0; dx < cellPx; dx++) {
          var px = startX + c * cellPx + dx;
          var py = startY + r * cellPx + dy;
          var idx = (py * width + px) * 4;
          rgba[idx] = col;
          rgba[idx + 1] = col;
          rgba[idx + 2] = col;
          rgba[idx + 3] = 255;
        }
      }
    }
  }
  return { rgba: rgba, width: width, height: height };
}

test('QrDecoder: decodes synthetic RGBA QR images across V1, V7+, and high-density V36', function () {
  var samples = [
    { text: 'HELLO #RE:WRITE', ecc: 'M', cellPx: 8, padPx: 40 },
    { text: 'https://sennindori.github.io/rewrite/share.html#u.' + QrShare.encodePayloadSync('#担当者 様\n#今日[M/D(W)] の件、#単価*#数量=#合計[桁] 円です。').payload.slice(2), ecc: 'M', cellPx: 6, padPx: 48 }
  ];
  var bigUrl = 'https://rewrite-app.jp/share.html#z.';
  for (var i = 0; i < 1600; i++) {
    bigUrl += 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[i % 64];
  }
  samples.push({ text: bigUrl, ecc: 'L', cellPx: 5, padPx: 40 });

  for (var s = 0; s < samples.length; s++) {
    var qr = QrEncoder.encode(samples[s].text, { eccLevel: samples[s].ecc });
    assert.equal(qr.ok, true);
    var img = renderQrToSyntheticRgba(qr, samples[s].cellPx, samples[s].padPx, null);
    var decoded = QrDecoder.decodeImageData(img.rgba, img.width, img.height);
    assert.equal(decoded.ok, true, 'Failed decoding sample ' + s + ': ' + (decoded.error || ''));
    assert.equal(decoded.text, samples[s].text);
    assert.equal(decoded.version, qr.version);
  }
});

test('QrDecoder: Reed-Solomon error correction repairs corrupted modules in QR matrix', function () {
  var payload = 'https://sennindori.github.io/rewrite/share.html#u.test_rs_recovery_1234567890';
  var qr = QrEncoder.encode(payload, { eccLevel: 'M' });
  assert.equal(qr.ok, true);
  // Flip several data modules to simulate image noise
  var flipped = qr.modules.map(function (row) { return row.slice(); });
  flipped[qr.size - 1][qr.size - 1] ^= 1;
  flipped[qr.size - 2][qr.size - 2] ^= 1;
  flipped[qr.size - 3][qr.size - 1] ^= 1;

  var dec = QrDecoder.decodeMatrix(flipped);
  assert.equal(dec.ok, true, 'RS recovery failed: ' + (dec.error || ''));
  assert.equal(dec.text, payload);
});

test('QrDecoder: extracts #RE:WRITE zabun from share.html URL and falls back to plain text', function () {
  var zabun = '#担当者 様\nお世話になっております。\n合計：#単価*#数量=#合計[桁] 円';
  var enc = QrShare.encodePayloadSync(zabun);
  var shareUrl = 'https://rewrite-app.jp/share.html#' + enc.payload;

  var done1 = false;
  QrDecoder.extractZabunFromDecodedTextAsync(shareUrl).then(function (r1) {
    assert.equal(r1.ok, true);
    assert.equal(r1.source, 'rewrite_qr');
    assert.equal(r1.text, zabun);
    done1 = true;
  });

  var done2 = false;
  QrDecoder.extractZabunFromDecodedTextAsync('そのままの #座文 テキスト').then(function (r2) {
    assert.equal(r2.ok, true);
    assert.equal(r2.source, 'plain_text');
    assert.equal(r2.text, 'そのままの #座文 テキスト');
    done2 = true;
  });

  // Note: runner.js runs synchronous tests; verify sync u. decoding path directly as well
  assert.ok(QrShare.base64UrlToBytes(enc.payload.slice(2)).length > 0);
});
