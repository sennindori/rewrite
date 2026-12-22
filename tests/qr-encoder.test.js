load('src/lib/qr-encoder.js');
load('src/lib/qr-share.js');

function computeExpectedTotalCodewords(version) {
  var size = version * 4 + 17;
  var totalModules = size * size;
  var funcModules = 192 + 31 + 2 * (size - 16);
  if (version >= 7) {
    funcModules += 36;
  }
  if (version >= 2) {
    var numAlign = Math.floor(version / 7) + 2;
    var alignPatterns = numAlign * numAlign - 3;
    funcModules += alignPatterns * 25 - (numAlign - 2) * 2 * 5;
  }
  return Math.floor((totalModules - funcModules) / 8);
}

// Independent GF(256) evaluator to verify Reed-Solomon syndromes === 0 on decoded blocks
var TEST_GF_EXP = new Array(512);
var TEST_GF_LOG = new Array(256);
(function () {
  var x = 1;
  for (var i = 0; i < 255; i++) {
    TEST_GF_EXP[i] = x;
    TEST_GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (var j = 255; j < 512; j++) TEST_GF_EXP[j] = TEST_GF_EXP[j - 255];
})();

function evalPolyGf(coeffs, x) {
  var y = 0;
  for (var i = 0; i < coeffs.length; i++) {
    y = (y === 0 || x === 0 ? 0 : TEST_GF_EXP[TEST_GF_LOG[y] + TEST_GF_LOG[x]]) ^ coeffs[i];
  }
  return y;
}

function decodeQrMatrixForTest(qr) {
  var m = qr.modules;
  var s = qr.size;
  var version = (s - 17) / 4;

  // 1. Read both copies of format info
  var f1 = 0;
  for (var i = 0; i <= 5; i++) f1 |= m[i][8] << i;
  f1 |= (m[7][8] << 6) | (m[8][8] << 7) | (m[8][7] << 8);
  for (var j = 9; j < 15; j++) f1 |= m[8][14 - j] << j;

  var f2 = 0;
  for (var k = 0; k < 8; k++) f2 |= m[8][s - 1 - k] << k;
  for (var n = 8; n < 15; n++) f2 |= m[s - 15 + n][8] << n;

  assert.equal(f1, f2, 'Both format info copies must match');
  assert.equal(m[s - 8][8], 1, 'Dark module must be set');

  var fmtRaw = f1 ^ 0x5412;
  var eclBits = (fmtRaw >>> 13) & 3;
  var mask = (fmtRaw >>> 10) & 7;
  var eccLevel = eclBits === 0 ? 'M' : 'L';
  assert.equal(f1, QrEncoder.computeFormatBits(eccLevel, mask), 'Format BCH must match');

  // 2. Read both copies of version info for V >= 7
  if (version >= 7) {
    var v1 = 0;
    var v2 = 0;
    for (var vi = 0; vi < 18; vi++) {
      var a = s - 11 + (vi % 3);
      var b = Math.floor(vi / 3);
      v1 |= m[b][a] << vi;
      v2 |= m[a][b] << vi;
    }
    assert.equal(v1, v2, 'Both version info copies must match');
    assert.equal(v1, QrEncoder.computeVersionBits(version), 'Version BCH must match');
  }

  // 3. Reconstruct function module mask independently
  var isFunc = [];
  for (var fy = 0; fy < s; fy++) {
    isFunc[fy] = [];
    for (var fx = 0; fx < s; fx++) isFunc[fy][fx] = 0;
  }
  for (var ti = 0; ti < s; ti++) { isFunc[ti][6] = 1; isFunc[6][ti] = 1; }
  function markBox(x0, y0, x1, y1) {
    for (var y = Math.max(0, y0); y <= Math.min(s - 1, y1); y++) {
      for (var x = Math.max(0, x0); x <= Math.min(s - 1, x1); x++) isFunc[y][x] = 1;
    }
  }
  markBox(0, 0, 8, 8);
  markBox(s - 8, 0, s - 1, 8);
  markBox(0, s - 8, 8, s - 1);
  if (version >= 7) {
    markBox(s - 11, 0, s - 9, 5);
    markBox(0, s - 11, 5, s - 9);
  }
  if (version >= 2) {
    var numAlign = Math.floor(version / 7) + 2;
    var step = version === 32 ? 26 : Math.ceil((s - 13) / (numAlign * 2 - 2)) * 2;
    var coords = [6];
    for (var pos = s - 7; coords.length < numAlign; pos -= step) coords.splice(1, 0, pos);
    for (var ai = 0; ai < coords.length; ai++) {
      for (var aj = 0; aj < coords.length; aj++) {
        if ((ai === 0 && aj === 0) || (ai === 0 && aj === coords.length - 1) || (ai === coords.length - 1 && aj === 0)) continue;
        markBox(coords[ai] - 2, coords[aj] - 2, coords[ai] + 2, coords[aj] + 2);
      }
    }
  }

  // 4. Read & unmask zigzag bitstream
  function unmaskBit(x, y) {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
      case 5: return ((x * y) % 2 + (x * y) % 3) === 0;
      case 6: return (((x * y) % 2 + (x * y) % 3) % 2) === 0;
      case 7: return (((x + y) % 2 + (x * y) % 3) % 2) === 0;
      default: return false;
    }
  }

  var bits = [];
  for (var right = s - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (var vert = 0; vert < s; vert++) {
      for (var colOff = 0; colOff < 2; colOff++) {
        var rx = right - colOff;
        var upward = ((right + 1) & 2) === 0;
        var ry = upward ? s - 1 - vert : vert;
        if (!isFunc[ry][rx]) {
          bits.push(m[ry][rx] ^ (unmaskBit(rx, ry) ? 1 : 0));
        }
      }
    }
  }

  var totalCw = Math.floor(bits.length / 8);
  var allCw = [];
  for (var c = 0; c < totalCw; c++) {
    var bVal = 0;
    for (var bi = 0; bi < 8; bi++) bVal = (bVal << 1) | bits[c * 8 + bi];
    allCw.push(bVal);
  }

  // 5. De-interleave blocks & verify RS syndromes === 0 for every block
  var info = (eccLevel === 'M' ? QrEncoder.ECC_M_TABLE : QrEncoder.ECC_L_TABLE)[version];
  var ecLen = info[0], g1Cnt = info[1], g1Len = info[2], g2Cnt = info[3], g2Len = info[4];
  var numBlocks = g1Cnt + g2Cnt;
  var blocks = [];
  for (var bi2 = 0; bi2 < numBlocks; bi2++) blocks.push([]);

  var idx = 0;
  var maxD = Math.max(g1Len, g2Len);
  for (var d = 0; d < maxD; d++) {
    for (var bl = 0; bl < numBlocks; bl++) {
      var cap = bl < g1Cnt ? g1Len : g2Len;
      if (d < cap) blocks[bl].push(allCw[idx++]);
    }
  }
  var dataStream = [];
  for (var bl2 = 0; bl2 < numBlocks; bl2++) {
    dataStream = dataStream.concat(blocks[bl2]);
  }
  for (var ec = 0; ec < ecLen; ec++) {
    for (var bl3 = 0; bl3 < numBlocks; bl3++) {
      blocks[bl3].push(allCw[idx++]);
    }
  }

  // Verify every Reed-Solomon syndrome is 0
  for (var bl4 = 0; bl4 < numBlocks; bl4++) {
    for (var syn = 0; syn < ecLen; syn++) {
      assert.equal(evalPolyGf(blocks[bl4], TEST_GF_EXP[syn]), 0, 'Non-zero RS syndrome in block ' + bl4 + ' root ' + syn);
    }
  }

  // 6. Decode Byte-mode payload
  var dbits = [];
  for (var di = 0; di < dataStream.length; di++) {
    for (var shift = 7; shift >= 0; shift--) dbits.push((dataStream[di] >>> shift) & 1);
  }
  function readBits(offset, len) {
    var v = 0;
    for (var r = 0; r < len; r++) v = (v << 1) | dbits[offset + r];
    return v;
  }
  assert.equal(readBits(0, 4), 4, 'Mode must be Byte (0100)');
  var lenBits = version <= 9 ? 8 : 16;
  var byteCount = readBits(4, lenBits);
  var outBytes = [];
  var posBit = 4 + lenBits;
  for (var ob = 0; ob < byteCount; ob++) {
    outBytes.push(readBits(posBit, 8));
    posBit += 8;
  }
  return outBytes;
}

test('QrEncoder: ECC tables and ISO/IEC 18004 BCH format/version vectors match specification', function () {
  for (var v = 1; v <= 40; v++) {
    var expected = computeExpectedTotalCodewords(v);
    var l = QrEncoder.ECC_L_TABLE[v];
    var lTotal = l[1] * (l[0] + l[2]) + l[3] * (l[0] + l[4]);
    assert.equal(lTotal, expected, 'ECC_L_TABLE mismatch at version ' + v);

    var m = QrEncoder.ECC_M_TABLE[v];
    var mTotal = m[1] * (m[0] + m[2]) + m[3] * (m[0] + m[4]);
    assert.equal(mTotal, expected, 'ECC_M_TABLE mismatch at version ' + v);
  }
  assert.equal(QrEncoder.getMaxBytePayload(40, 'L'), 2953);

  // ISO/IEC 18004 Annex C & D exact vectors
  assert.equal(QrEncoder.computeFormatBits('M', 0), 0x5412);
  assert.equal(QrEncoder.computeFormatBits('M', 2), 0x5e7c);
  assert.equal(QrEncoder.computeFormatBits('M', 3), 0x5b4b);
  assert.equal(QrEncoder.computeFormatBits('L', 0), 0x77c4);
  assert.equal(QrEncoder.computeFormatBits('L', 7), 0x6976);
  assert.equal(QrEncoder.computeVersionBits(7), 0x07c94);
  assert.equal(QrEncoder.computeVersionBits(36), 0x24b0b);
  assert.equal(QrEncoder.computeVersionBits(40), 0x28c69);
});

test('QrEncoder: full round-trip matrix decode + RS zero-syndrome proof across V1, V7+, and 2000-char V36', function () {
  var cases = [
    { text: 'HELLO', ecc: 'M' },
    { text: 'https://sennindori.github.io/rewrite/share.html#u.test_v7_payload_0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_extra_padding_to_exceed_v7_threshold_1234567890', ecc: 'M' }
  ];
  var bigPayload = QrShare.SHARE_BASE_URL + '#z.';
  for (var i = 0; i < 2360; i++) bigPayload += 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[i % 64];
  cases.push({ text: bigPayload, ecc: 'L' });

  for (var c = 0; c < cases.length; c++) {
    var qr = QrEncoder.encode(cases[c].text, { eccLevel: cases[c].ecc });
    assert.equal(qr.ok, true);
    var decodedBytes = decodeQrMatrixForTest(qr);
    var expectedBytes = QrEncoder.utf8ToBytes(cases[c].text);
    assert.equal(decodedBytes.length, expectedBytes.length);
    for (var b = 0; b < expectedBytes.length; b++) {
      assert.equal(decodedBytes[b], expectedBytes[b]);
    }
  }

  // Exceeding 2,953 bytes returns structured error
  var tooBig = '';
  for (var j = 0; j < 3000; j++) tooBig += 'X';
  assert.equal(QrEncoder.encode(tooBig, { eccLevel: 'L' }).ok, false);
});

test('QrShare: Base64url round-trips UTF-8 Japanese + emoji + #tags cleanly', function () {
  var sample = '【お知らせ】#今日[M/D(W)]\n##推し活 🎉\n#単価*#数量=#消費税[桁] 円';
  var encoded = QrShare.encodePayloadSync(sample);
  assert.equal(encoded.mode, 'u');
  var bytes = QrShare.base64UrlToBytes(encoded.payload.slice(2));
  var origBytes = QrEncoder.utf8ToBytes(sample);
  assert.equal(bytes.length, origBytes.length);
  for (var i = 0; i < origBytes.length; i++) {
    assert.equal(bytes[i], origBytes[i]);
  }
  assert.ok(QrShare.SHARE_BASE_URL.indexOf('https://') === 0);
  assert.ok(/\/share\.html$/.test(QrShare.SHARE_BASE_URL));
});

test('QrShare: resolves share.html URL dynamically across GitHub Pages subpath, custom domain root, and native fallbacks', function () {
  assert.equal(
    QrShare.resolveShareBaseUrl('https://sennindori.github.io/rewrite/'),
    'https://sennindori.github.io/rewrite/share.html'
  );
  assert.equal(
    QrShare.resolveShareBaseUrl('https://sennindori.github.io/rewrite/index.html#compose'),
    'https://sennindori.github.io/rewrite/share.html'
  );
  assert.equal(
    QrShare.resolveShareBaseUrl('https://rewrite-app.jp/'),
    'https://rewrite-app.jp/share.html'
  );
  assert.equal(
    QrShare.resolveShareBaseUrl('https://rewrite-app.jp/index.html?v=1#top'),
    'https://rewrite-app.jp/share.html'
  );
  assert.equal(
    QrShare.resolveShareBaseUrl('capacitor://localhost/index.html'),
    QrShare.SHARE_BASE_URL
  );
  assert.equal(
    QrShare.resolveShareBaseUrl('https://localhost/index.html'),
    QrShare.SHARE_BASE_URL
  );
  assert.equal(
    QrShare.resolveShareBaseUrl('https://123-atari-embeds.googleusercontent.com/embeds/123'),
    QrShare.SHARE_BASE_URL
  );

  assert.equal(QrShare.extractSharePayloadFromHash('#share=u.abc123'), 'u.abc123');
  assert.equal(QrShare.extractSharePayloadFromHash('#share=z.XYZ-_9'), 'z.XYZ-_9');
  assert.equal(QrShare.extractSharePayloadFromHash('#compose'), '');
  assert.equal(QrShare.extractSharePayloadFromHash(''), '');
});
