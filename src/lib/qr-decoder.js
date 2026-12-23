(function (root) {
  'use strict';

  // GF(256) with primitive polynomial 0x11d (ISO/IEC 18004)
  var GF_EXP = new Uint8Array(512);
  var GF_LOG = new Uint8Array(256);
  (function initGf() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) {
      GF_EXP[j] = GF_EXP[j - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function gfInv(a) {
    return GF_EXP[255 - GF_LOG[a]];
  }

  function polyEval(poly, x) {
    var y = poly[0];
    for (var i = 1; i < poly.length; i++) {
      y = gfMul(y, x) ^ poly[i];
    }
    return y;
  }

  function rsCorrectBlock(cw, ecLen) {
    var n = cw.length;
    var syn = new Array(ecLen);
    var hasErr = false;
    for (var i = 0; i < ecLen; i++) {
      var s = polyEval(cw, GF_EXP[i]);
      syn[i] = s;
      if (s !== 0) hasErr = true;
    }
    if (!hasErr) return { ok: true, data: cw.slice(0, n - ecLen) };

    // Berlekamp-Massey for error locator polynomial
    var C = [1];
    var B = [1];
    var L = 0;
    var m = 1;
    var b = 1;
    for (var r = 0; r < ecLen; r++) {
      var d = syn[r];
      for (var j = 1; j <= L; j++) {
        d ^= gfMul(C[j], syn[r - j]);
      }
      if (d === 0) {
        m += 1;
      } else {
        var T = C.slice();
        var coef = gfMul(d, gfInv(b));
        while (C.length < B.length + m) C.push(0);
        for (var k = 0; k < B.length; k++) {
          C[k + m] ^= gfMul(coef, B[k]);
        }
        if (2 * L <= r) {
          L = r + 1 - L;
          B = T;
          b = d;
          m = 1;
        } else {
          m += 1;
        }
      }
    }

    if (L > Math.floor(ecLen / 2)) {
      return { ok: false, error: 'too_many_errors' };
    }

    // Chien search to find error positions
    var errPos = [];
    for (var pos = 0; pos < n; pos++) {
      var xInv = GF_EXP[(255 - pos) % 255];
      var evalC = 0;
      var xPow = 1;
      for (var ci = 0; ci < C.length; ci++) {
        evalC ^= gfMul(C[ci], xPow);
        xPow = gfMul(xPow, xInv);
      }
      if (evalC === 0) {
        errPos.push(n - 1 - pos);
      }
    }
    if (errPos.length !== L) {
      return { ok: false, error: 'chien_mismatch' };
    }

    // Error evaluator polynomial Omega(x) = (S(x) * C(x)) mod x^ecLen
    var omega = new Array(ecLen);
    for (var oi = 0; oi < ecLen; oi++) {
      var val = 0;
      for (var oj = 0; oj < C.length && oj <= oi; oj++) {
        val ^= gfMul(C[oj], syn[oi - oj]);
      }
      omega[oi] = val;
    }

    // Forney algorithm
    var fixed = cw.slice();
    for (var ei = 0; ei < errPos.length; ei++) {
      var idx = errPos[ei];
      var degPos = n - 1 - idx;
      var xiInv = GF_EXP[(255 - degPos) % 255];
      var num = 0;
      var p1 = 1;
      for (var w = 0; w < ecLen; w++) {
        num ^= gfMul(omega[w], p1);
        p1 = gfMul(p1, xiInv);
      }
      var den = 0;
      var p2 = 1;
      for (var cd = 1; cd < C.length; cd += 2) {
        den ^= gfMul(C[cd], p2);
        p2 = gfMul(p2, gfMul(xiInv, xiInv));
      }
      if (den === 0) return { ok: false, error: 'forney_zero_den' };
      fixed[idx] ^= gfMul(GF_EXP[degPos], gfMul(num, gfInv(den)));
    }

    // Re-verify syndromes
    for (var vi = 0; vi < ecLen; vi++) {
      if (polyEval(fixed, GF_EXP[vi]) !== 0) {
        return { ok: false, error: 'syndrome_verify_failed' };
      }
    }
    return { ok: true, data: fixed.slice(0, n - ecLen) };
  }

  // Format BCH table (ECC bits: L=1, M=0, Q=3, H=2; mask 0..7)
  var FORMAT_TABLE = (function buildFormatTable() {
    var list = [];
    var eccMap = [
      { level: 'M', bits: 0 },
      { level: 'L', bits: 1 },
      { level: 'H', bits: 2 },
      { level: 'Q', bits: 3 }
    ];
    for (var e = 0; e < eccMap.length; e++) {
      for (var mask = 0; mask < 8; mask++) {
        var data = (eccMap[e].bits << 3) | mask;
        var rem = data << 10;
        for (var i = 14; i >= 10; i--) {
          if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10);
        }
        var code = ((data << 10) | rem) ^ 0x5412;
        list.push({ code: code, eccLevel: eccMap[e].level, maskId: mask });
      }
    }
    return list;
  })();

  function popcount15(n) {
    var c = 0;
    var v = n & 0x7fff;
    while (v) {
      v &= v - 1;
      c += 1;
    }
    return c;
  }

  function decodeFormatBits(raw15) {
    var best = null;
    var bestDist = 99;
    for (var i = 0; i < FORMAT_TABLE.length; i++) {
      var dist = popcount15(raw15 ^ FORMAT_TABLE[i].code);
      if (dist < bestDist) {
        bestDist = dist;
        best = FORMAT_TABLE[i];
      }
    }
    if (!best || bestDist > 3) return null;
    return { eccLevel: best.eccLevel, maskId: best.maskId, dist: bestDist };
  }

  function maskBit(maskId, r, c) {
    switch (maskId) {
      case 0: return ((r + c) & 1) === 0;
      case 1: return (r & 1) === 0;
      case 2: return (c % 3) === 0;
      case 3: return ((r + c) % 3) === 0;
      case 4: return (((r >> 1) + Math.floor(c / 3)) & 1) === 0;
      case 5: return (((r * c) & 1) + ((r * c) % 3)) === 0;
      case 6: return ((((r * c) & 1) + ((r * c) % 3)) & 1) === 0;
      case 7: return ((((r + c) & 1) + ((r * c) % 3)) & 1) === 0;
      default: return false;
    }
  }

  function getAlignmentPositions(version) {
    if (version <= 1) return [];
    var numAlign = Math.floor(version / 7) + 2;
    var size = version * 4 + 17;
    var step = version === 32 ? 26 : Math.ceil((size - 13) / (2 * numAlign - 2)) * 2;
    var pos = [6];
    for (var p = size - 7; pos.length < numAlign; p -= step) {
      pos.splice(1, 0, p);
    }
    return pos;
  }

  // Build function-module mask for a given version (matching ISO/IEC 18004)
  function buildFunctionMask(version) {
    var size = version * 4 + 17;
    var isFunc = new Array(size);
    for (var r = 0; r < size; r++) isFunc[r] = new Uint8Array(size);

    function markRect(r0, c0, h, w) {
      for (var dr = 0; dr < h; dr++) {
        var rr = r0 + dr;
        if (rr < 0 || rr >= size) continue;
        for (var dc = 0; dc < w; dc++) {
          var cc = c0 + dc;
          if (cc < 0 || cc >= size) continue;
          isFunc[rr][cc] = 1;
        }
      }
    }

    // 3 Finder patterns + separators + format info areas
    markRect(0, 0, 9, 9);
    markRect(0, size - 8, 9, 8);
    markRect(size - 8, 0, 8, 9);

    // Timing patterns
    for (var i = 0; i < size; i++) {
      isFunc[6][i] = 1;
      isFunc[i][6] = 1;
    }

    // Alignment patterns
    var alignPos = getAlignmentPositions(version);
    if (alignPos && alignPos.length > 0) {
      for (var a = 0; a < alignPos.length; a++) {
        for (var b = 0; b < alignPos.length; b++) {
          var ar = alignPos[a];
          var ac = alignPos[b];
          if ((ar <= 8 && ac <= 8) || (ar <= 8 && ac >= size - 9) || (ar >= size - 9 && ac <= 8)) {
            continue;
          }
          markRect(ar - 2, ac - 2, 5, 5);
        }
      }
    }

    // Version info blocks (v >= 7)
    if (version >= 7) {
      markRect(0, size - 11, 6, 3);
      markRect(size - 11, 0, 3, 6);
    }

    return isFunc;
  }

  function decodeUtf8Bytes(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      try {
        return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
      } catch (_e) {}
    }
    var out = '';
    var i = 0;
    while (i < bytes.length) {
      var b0 = bytes[i++];
      if (b0 < 0x80) {
        out += String.fromCharCode(b0);
      } else if ((b0 & 0xe0) === 0xc0 && i < bytes.length) {
        var b1 = bytes[i++] & 0x3f;
        out += String.fromCharCode(((b0 & 0x1f) << 6) | b1);
      } else if ((b0 & 0xf0) === 0xe0 && i + 1 < bytes.length) {
        var b1e = bytes[i++] & 0x3f;
        var b2e = bytes[i++] & 0x3f;
        out += String.fromCharCode(((b0 & 0x0f) << 12) | (b1e << 6) | b2e);
      } else if (i + 2 < bytes.length) {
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

  var ALNUM_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

  function decodeDataStream(dataBytes, version) {
    var bits = [];
    for (var i = 0; i < dataBytes.length; i++) {
      for (var s = 7; s >= 0; s--) {
        bits.push((dataBytes[i] >>> s) & 1);
      }
    }
    var pos = 0;
    function readBits(len) {
      if (pos + len > bits.length) return -1;
      var v = 0;
      for (var k = 0; k < len; k++) v = (v << 1) | bits[pos++];
      return v;
    }

    var textParts = [];
    while (pos + 4 <= bits.length) {
      var mode = readBits(4);
      if (mode === 0) break; // Terminator
      if (mode === 7) {
        // ECI assignment number
        var b0 = readBits(8);
        if (b0 < 0) break;
        if ((b0 & 0x80) !== 0) {
          if ((b0 & 0xc0) === 0x80) readBits(8);
          else if ((b0 & 0xe0) === 0xc0) readBits(16);
        }
        continue;
      }
      if (mode === 4) {
        // Byte mode
        var lenBits = version <= 9 ? 8 : 16;
        var count = readBits(lenBits);
        if (count < 0 || pos + count * 8 > bits.length) {
          return { ok: false, error: 'byte_mode_overflow' };
        }
        var raw = [];
        for (var bi = 0; bi < count; bi++) {
          raw.push(readBits(8));
        }
        textParts.push(decodeUtf8Bytes(raw));
      } else if (mode === 2) {
        // Alphanumeric mode
        var alenBits = version <= 9 ? 9 : (version <= 26 ? 11 : 13);
        var acount = readBits(alenBits);
        if (acount < 0) return { ok: false, error: 'alnum_overflow' };
        var aOut = '';
        while (acount >= 2) {
          var pair = readBits(11);
          if (pair < 0) return { ok: false, error: 'alnum_bits' };
          aOut += ALNUM_CHARS[Math.floor(pair / 45)] + ALNUM_CHARS[pair % 45];
          acount -= 2;
        }
        if (acount === 1) {
          var single = readBits(6);
          if (single < 0) return { ok: false, error: 'alnum_single' };
          aOut += ALNUM_CHARS[single];
        }
        textParts.push(aOut);
      } else if (mode === 1) {
        // Numeric mode
        var nlenBits = version <= 9 ? 10 : (version <= 26 ? 12 : 14);
        var ncount = readBits(nlenBits);
        if (ncount < 0) return { ok: false, error: 'num_overflow' };
        var nOut = '';
        while (ncount >= 3) {
          var d3 = readBits(10);
          if (d3 < 0) return { ok: false, error: 'num_bits' };
          nOut += ('000' + d3).slice(-3);
          ncount -= 3;
        }
        if (ncount === 2) {
          var d2 = readBits(7);
          if (d2 < 0) return { ok: false, error: 'num_bits' };
          nOut += ('00' + d2).slice(-2);
        } else if (ncount === 1) {
          var d1 = readBits(4);
          if (d1 < 0) return { ok: false, error: 'num_bits' };
          nOut += String(d1);
        }
        textParts.push(nOut);
      } else {
        return { ok: false, error: 'unsupported_mode_' + mode };
      }
    }

    var joined = textParts.join('');
    if (!joined) return { ok: false, error: 'empty_payload' };
    return { ok: true, text: joined };
  }

  function decodeMatrix(matrix) {
    if (!Array.isArray(matrix) || matrix.length < 21 || ((matrix.length - 17) % 4) !== 0) {
      return { ok: false, error: 'invalid_matrix_size' };
    }
    var size = matrix.length;
    var version = (size - 17) / 4;
    if (version < 1 || version > 40) {
      return { ok: false, error: 'invalid_version' };
    }

    // Read Format Info Copy 1 (around top-left)
    var f1 = 0;
    var coords1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (var i = 0; i < 15; i++) {
      f1 = (f1 << 1) | (matrix[coords1[i][0]][coords1[i][1]] ? 1 : 0);
    }

    // Read Format Info Copy 2 (top-right + bottom-left)
    var f2 = 0;
    for (var r2 = size - 1; r2 >= size - 7; r2--) {
      f2 = (f2 << 1) | (matrix[r2][8] ? 1 : 0);
    }
    for (var c2 = size - 8; c2 < size; c2++) {
      f2 = (f2 << 1) | (matrix[8][c2] ? 1 : 0);
    }

    var fmt1 = decodeFormatBits(f1);
    var fmt2 = decodeFormatBits(f2);
    var fmt = null;
    if (fmt1 && fmt2) fmt = fmt1.dist <= fmt2.dist ? fmt1 : fmt2;
    else fmt = fmt1 || fmt2;
    if (!fmt) {
      return { ok: false, error: 'format_decode_failed' };
    }

    var table = null;
    if (root.QrEncoder) {
      if (fmt.eccLevel === 'L') table = root.QrEncoder.ECC_L_TABLE;
      else if (fmt.eccLevel === 'M') table = root.QrEncoder.ECC_M_TABLE;
    }
    if (!table || !table[version]) {
      return { ok: false, error: 'unsupported_ecc_' + fmt.eccLevel };
    }

    var spec = table[version]; // [ecLen, g1Blocks, g1Data, g2Blocks, g2Data]
    var ecLen = spec[0];
    var g1Count = spec[1];
    var g1Data = spec[2];
    var g2Count = spec[3];
    var g2Data = spec[4];
    var totalCodewords = g1Count * (g1Data + ecLen) + g2Count * (g2Data + ecLen);

    var isFunc = buildFunctionMask(version);
    var rawBits = [];
    var col = size - 1;
    var goingUp = true;
    while (col > 0) {
      if (col === 6) col -= 1;
      for (var step = 0; step < size; step++) {
        var row = goingUp ? (size - 1 - step) : step;
        for (var dx = 0; dx < 2; dx++) {
          var cc = col - dx;
          if (!isFunc[row][cc]) {
            var bit = matrix[row][cc] ? 1 : 0;
            if (maskBit(fmt.maskId, row, cc)) bit ^= 1;
            rawBits.push(bit);
          }
        }
      }
      col -= 2;
      goingUp = !goingUp;
    }

    if (rawBits.length < totalCodewords * 8) {
      return { ok: false, error: 'insufficient_bits' };
    }

    var allCw = new Array(totalCodewords);
    for (var ci = 0; ci < totalCodewords; ci++) {
      var val = 0;
      for (var b = 0; b < 8; b++) {
        val = (val << 1) | rawBits[ci * 8 + b];
      }
      allCw[ci] = val;
    }

    var numBlocks = g1Count + g2Count;
    var blocks = new Array(numBlocks);
    var maxData = Math.max(g1Data, g2Data);
    for (var bl = 0; bl < numBlocks; bl++) blocks[bl] = [];

    var idx = 0;
    for (var dIdx = 0; dIdx < maxData; dIdx++) {
      for (var bl2 = 0; bl2 < numBlocks; bl2++) {
        var blockDataLen = bl2 < g1Count ? g1Data : g2Data;
        if (dIdx < blockDataLen) {
          blocks[bl2].push(allCw[idx++]);
        }
      }
    }
    for (var eIdx = 0; eIdx < ecLen; eIdx++) {
      for (var bl3 = 0; bl3 < numBlocks; bl3++) {
        blocks[bl3].push(allCw[idx++]);
      }
    }

    var dataStream = [];
    for (var bl4 = 0; bl4 < numBlocks; bl4++) {
      var fixed = rsCorrectBlock(blocks[bl4], ecLen);
      if (!fixed.ok) {
        return { ok: false, error: 'rs_error_' + fixed.error };
      }
      for (var fi = 0; fi < fixed.data.length; fi++) {
        dataStream.push(fixed.data[fi]);
      }
    }

    var decoded = decodeDataStream(dataStream, version);
    if (!decoded.ok) return decoded;
    return {
      ok: true,
      text: decoded.text,
      version: version,
      eccLevel: fmt.eccLevel,
      maskId: fmt.maskId
    };
  }

  // ==================== IMAGE BITMAP -> FINDER PATTERNS -> MATRIX ====================
  function computeOtsuThreshold(gray) {
    var hist = new Int32Array(256);
    var total = gray.length;
    for (var i = 0; i < total; i++) hist[gray[i]] += 1;
    var sum = 0;
    for (var t = 0; t < 256; t++) sum += t * hist[t];
    var sumB = 0;
    var wB = 0;
    var maxVar = -1;
    var threshold = 128;
    for (var k = 0; k < 256; k++) {
      wB += hist[k];
      if (wB === 0) continue;
      var wF = total - wB;
      if (wF === 0) break;
      sumB += k * hist[k];
      var mB = sumB / wB;
      var mF = (sum - sumB) / wF;
      var v = wB * wF * (mB - mF) * (mB - mF);
      if (v > maxVar) {
        maxVar = v;
        threshold = k;
      }
    }
    return threshold;
  }

  function rgbaToBinary(rgba, width, height) {
    var len = width * height;
    var gray = new Uint8Array(len);
    for (var i = 0, p = 0; i < len; i++, p += 4) {
      // Composite transparent pixels over white
      var a = rgba[p + 3];
      var lum = (rgba[p] * 77 + rgba[p + 1] * 150 + rgba[p + 2] * 29) >> 8;
      if (a < 255) {
        lum = ((lum * a) + 255 * (255 - a)) >> 8;
      }
      gray[i] = lum;
    }
    var th = computeOtsuThreshold(gray);
    var bin = new Uint8Array(len);
    for (var j = 0; j < len; j++) {
      bin[j] = gray[j] < th ? 1 : 0; // 1 = dark, 0 = light
    }
    return bin;
  }

  function matchesFinderRatio(counts) {
    var total = counts[0] + counts[1] + counts[2] + counts[3] + counts[4];
    if (total < 7) return false;
    var unit = total / 7;
    var maxVar = unit * 0.65;
    return (
      Math.abs(unit - counts[0]) < maxVar &&
      Math.abs(unit - counts[1]) < maxVar &&
      Math.abs(3 * unit - counts[2]) < 3 * maxVar &&
      Math.abs(unit - counts[3]) < maxVar &&
      Math.abs(unit - counts[4]) < maxVar
    );
  }

  function crossCheckAxis(bin, width, height, startY, startX, isVert, maxCnt, origTotal) {
    var fixed = Math.round(isVert ? startX : startY);
    var limit = isVert ? height : width;
    if (fixed < 0 || fixed >= (isVert ? width : height)) return null;
    var at = function (pos) { return isVert ? bin[pos * width + fixed] : bin[fixed * width + pos]; };
    var c = [0, 0, 0, 0, 0];
    var p = isVert ? startY : startX;
    while (p >= 0 && at(p) === 1) { c[2]++; p--; }
    if (p < 0) return null;
    while (p >= 0 && at(p) === 0 && c[1] <= maxCnt) { c[1]++; p--; }
    if (p < 0 || c[1] > maxCnt) return null;
    while (p >= 0 && at(p) === 1 && c[0] <= maxCnt) { c[0]++; p--; }
    if (c[0] > maxCnt) return null;
    p = (isVert ? startY : startX) + 1;
    while (p < limit && at(p) === 1) { c[2]++; p++; }
    if (p >= limit) return null;
    while (p < limit && at(p) === 0 && c[3] < maxCnt) { c[3]++; p++; }
    if (p >= limit || c[3] >= maxCnt) return null;
    while (p < limit && at(p) === 1 && c[4] < maxCnt) { c[4]++; p++; }
    if (c[4] >= maxCnt) return null;
    var total = c[0] + c[1] + c[2] + c[3] + c[4];
    if (5 * Math.abs(total - origTotal) >= 2 * origTotal || !matchesFinderRatio(c)) return null;
    return { center: (p - c[4] - c[3]) - c[2] / 2, size: total / 7 };
  }

  function crossCheckVertical(bin, width, height, startY, centerX, maxCenterCount, origTotal) {
    var r = crossCheckAxis(bin, width, height, startY, centerX, true, maxCenterCount, origTotal);
    return r ? { y: r.center, size: r.size } : null;
  }

  function crossCheckHorizontal(bin, width, height, centerY, startX, maxCenterCount, origTotal) {
    var r = crossCheckAxis(bin, width, height, centerY, startX, false, maxCenterCount, origTotal);
    return r ? { x: r.center, size: r.size } : null;
  }

  function findFinderPatterns(bin, width, height) {
    var candidates = [];
    var rowStep = Math.max(1, Math.floor(height / 360));

    function addCandidate(cx, cy, modSize) {
      for (var i = 0; i < candidates.length; i++) {
        var c = candidates[i];
        var maxDist = Math.max(modSize * 2.5, c.modSize * 2.5);
        if (Math.abs(cx - c.x) <= maxDist && Math.abs(cy - c.y) <= maxDist && Math.abs(modSize - c.modSize) <= Math.max(1.5, c.modSize)) {
          var n = c.count + 1;
          c.x = (c.x * c.count + cx) / n;
          c.y = (c.y * c.count + cy) / n;
          c.modSize = (c.modSize * c.count + modSize) / n;
          c.count = n;
          return;
        }
      }
      candidates.push({ x: cx, y: cy, modSize: modSize, count: 1 });
    }

    for (var y = 0; y < height; y += rowStep) {
      var counts = [0, 0, 0, 0, 0];
      var state = 0;
      var rowOff = y * width;
      for (var x = 0; x < width; x++) {
        if (bin[rowOff + x] === 1) {
          if ((state & 1) === 1) state += 1;
          counts[state] += 1;
        } else {
          if ((state & 1) === 0) {
            if (state === 4) {
              if (matchesFinderRatio(counts)) {
                var total = counts[0] + counts[1] + counts[2] + counts[3] + counts[4];
                var estCx = (x - counts[4] - counts[3]) - counts[2] / 2;
                var vCheck = crossCheckVertical(bin, width, height, y, estCx, counts[2], total);
                if (vCheck) {
                  var hCheck = crossCheckHorizontal(bin, width, height, vCheck.y, Math.round(estCx), counts[2], total);
                  if (hCheck) {
                    addCandidate(hCheck.x, vCheck.y, (vCheck.size + hCheck.size) / 2);
                  }
                }
                counts = [0, 0, 0, 0, 0];
                state = 0;
              } else {
                counts[0] = counts[2];
                counts[1] = counts[3];
                counts[2] = counts[4];
                counts[3] = 1;
                counts[4] = 0;
                state = 3;
              }
            } else {
              state += 1;
              counts[state] += 1;
            }
          } else {
            counts[state] += 1;
          }
        }
      }
      if (state === 4 && matchesFinderRatio(counts)) {
        var totalEnd = counts[0] + counts[1] + counts[2] + counts[3] + counts[4];
        var estCxEnd = (width - counts[4] - counts[3]) - counts[2] / 2;
        var vCheckEnd = crossCheckVertical(bin, width, height, y, estCxEnd, counts[2], totalEnd);
        if (vCheckEnd) {
          var hCheckEnd = crossCheckHorizontal(bin, width, height, vCheckEnd.y, Math.round(estCxEnd), counts[2], totalEnd);
          if (hCheckEnd) {
            addCandidate(hCheckEnd.x, vCheckEnd.y, (vCheckEnd.size + hCheckEnd.size) / 2);
          }
        }
      }
    }

    candidates.sort(function (a, b) { return b.count - a.count; });
    return candidates;
  }

  function orderThreeFinders(p0, p1, p2) {
    function dist2(a, b) {
      var dx = a.x - b.x;
      var dy = a.y - b.y;
      return dx * dx + dy * dy;
    }
    var d01 = dist2(p0, p1);
    var d12 = dist2(p1, p2);
    var d02 = dist2(p0, p2);
    var tl, a, b;
    if (d12 >= d01 && d12 >= d02) {
      tl = p0; a = p1; b = p2;
    } else if (d02 >= d01 && d02 >= d12) {
      tl = p1; a = p0; b = p2;
    } else {
      tl = p2; a = p0; b = p1;
    }
    // Cross product (a - tl) x (b - tl): in screen coords (y down), TR->BL has positive cross product
    var cross = (a.x - tl.x) * (b.y - tl.y) - (a.y - tl.y) * (b.x - tl.x);
    if (cross < 0) {
      return { tl: tl, tr: b, bl: a };
    }
    return { tl: tl, tr: a, bl: b };
  }

  function sampleMatrixFromFinders(bin, width, height, tl, tr, bl, version) {
    var size = version * 4 + 17;
    var span = size - 7;
    var ux = (tr.x - tl.x) / span;
    var uy = (tr.y - tl.y) / span;
    var vx = (bl.x - tl.x) / span;
    var vy = (bl.y - tl.y) / span;
    var modPx = Math.hypot ? Math.hypot(ux, uy) : Math.sqrt(ux * ux + uy * uy);
    var use3x3 = modPx >= 4.5;

    var matrix = new Array(size);
    for (var r = 0; r < size; r++) {
      var row = new Uint8Array(size);
      var dr = r - 3;
      for (var c = 0; c < size; c++) {
        var dc = c - 3;
        var sx = Math.round(tl.x + dc * ux + dr * vx);
        var sy = Math.round(tl.y + dc * uy + dr * vy);
        if (sx < 0 || sx >= width || sy < 0 || sy >= height) {
          row[c] = 0;
        } else if (use3x3 && sx > 0 && sx < width - 1 && sy > 0 && sy < height - 1) {
          var dark =
            bin[(sy - 1) * width + (sx - 1)] + bin[(sy - 1) * width + sx] + bin[(sy - 1) * width + (sx + 1)] +
            bin[sy * width + (sx - 1)] + bin[sy * width + sx] + bin[sy * width + (sx + 1)] +
            bin[(sy + 1) * width + (sx - 1)] + bin[(sy + 1) * width + sx] + bin[(sy + 1) * width + (sx + 1)];
          row[c] = dark >= 5 ? 1 : 0;
        } else {
          row[c] = bin[sy * width + sx];
        }
      }
      matrix[r] = row;
    }
    return matrix;
  }

  function decodeImageData(rgba, width, height) {
    if (!rgba || !width || !height || rgba.length < width * height * 4) {
      return { ok: false, error: '画像データが不正です' };
    }
    var bin = rgbaToBinary(rgba, width, height);
    var finders = findFinderPatterns(bin, width, height);
    if (finders.length < 3) {
      return { ok: false, error: '画像からQRコードを検出できませんでした' };
    }

    var maxCand = Math.min(finders.length, 6);
    var triedVersions = {};
    for (var i = 0; i < maxCand; i++) {
      for (var j = i + 1; j < maxCand; j++) {
        for (var k = j + 1; k < maxCand; k++) {
          var ord = orderThreeFinders(finders[i], finders[j], finders[k]);
          var avgMod = (ord.tl.modSize + ord.tr.modSize + ord.bl.modSize) / 3;
          if (avgMod < 1) continue;
          var distTop = Math.sqrt(Math.pow(ord.tr.x - ord.tl.x, 2) + Math.pow(ord.tr.y - ord.tl.y, 2));
          var distLeft = Math.sqrt(Math.pow(ord.bl.x - ord.tl.x, 2) + Math.pow(ord.bl.y - ord.tl.y, 2));
          if (Math.abs(distTop - distLeft) > Math.max(distTop, distLeft) * 0.25) continue;

          var estDim = Math.round(((distTop + distLeft) / 2) / avgMod) + 7;
          var estVer = Math.max(1, Math.min(40, Math.round((estDim - 17) / 4)));
          var verCandidates = [estVer, estVer - 1, estVer + 1, estVer - 2, estVer + 2];

          for (var vi = 0; vi < verCandidates.length; vi++) {
            var ver = verCandidates[vi];
            if (ver < 1 || ver > 40) continue;
            var key = i + ':' + j + ':' + k + ':' + ver;
            if (triedVersions[key]) continue;
            triedVersions[key] = true;

            var mat = sampleMatrixFromFinders(bin, width, height, ord.tl, ord.tr, ord.bl, ver);
            var dec = decodeMatrix(mat);
            if (dec.ok) {
              return dec;
            }
          }
        }
      }
    }

    return { ok: false, error: 'QRコードの読み取りに失敗しました（画像が鮮明かご確認ください）' };
  }

  function extractZabunFromDecodedTextAsync(decodedText) {
    var raw = String(decodedText || '').trim();
    if (!raw) {
      return Promise.resolve({ ok: false, error: 'QRコードの内容が空でした' });
    }
    var hashIdx = raw.indexOf('#');
    if (hashIdx !== -1 && root.QrShare && typeof root.QrShare.decodePayloadAsync === 'function') {
      var frag = raw.slice(hashIdx + 1).trim();
      if (frag.indexOf('share=') === 0) frag = frag.slice(6).trim();
      if (frag.indexOf('u.') === 0 || frag.indexOf('z.') === 0) {
        return root.QrShare.decodePayloadAsync(frag).then(function (res) {
          if (res && res.ok && res.text) {
            return { ok: true, text: res.text, source: 'rewrite_qr' };
          }
          return { ok: false, error: (res && res.error) || 'QR共有データの復元に失敗しました' };
        });
      }
    }
    if ((raw.indexOf('u.') === 0 || raw.indexOf('z.') === 0) && root.QrShare && typeof root.QrShare.decodePayloadAsync === 'function') {
      return root.QrShare.decodePayloadAsync(raw).then(function (res) {
        if (res && res.ok && res.text) {
          return { ok: true, text: res.text, source: 'rewrite_qr' };
        }
        return { ok: true, text: raw, source: 'plain_text' };
      });
    }
    return Promise.resolve({ ok: true, text: raw, source: 'plain_text' });
  }

  root.QrDecoder = {
    rsCorrectBlock: rsCorrectBlock,
    decodeFormatBits: decodeFormatBits,
    decodeMatrix: decodeMatrix,
    decodeImageData: decodeImageData,
    extractZabunFromDecodedTextAsync: extractZabunFromDecodedTextAsync
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
