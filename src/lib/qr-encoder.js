(function (root) {
  'use strict';

  // Pure-JS ISO/IEC 18004 QR Code Encoder (Versions 1..40, ECC Level L & M, Byte Mode)
  // Zero external dependencies for Google Sites single-HTML embedding.

  // ECC Level L: [ecCodewordsPerBlock, group1Blocks, group1DataCw, group2Blocks, group2DataCw]
  var ECC_L_TABLE = [
    null,
    [7, 1, 19, 0, 0],     // V1
    [10, 1, 34, 0, 0],    // V2
    [15, 1, 55, 0, 0],    // V3
    [20, 1, 80, 0, 0],    // V4
    [26, 1, 108, 0, 0],   // V5
    [18, 2, 68, 0, 0],    // V6
    [20, 2, 78, 0, 0],    // V7
    [24, 2, 97, 0, 0],    // V8
    [30, 2, 116, 0, 0],   // V9
    [18, 2, 68, 2, 69],   // V10
    [20, 4, 81, 0, 0],    // V11
    [24, 2, 92, 2, 93],   // V12
    [26, 4, 107, 0, 0],   // V13
    [30, 3, 115, 1, 116], // V14
    [22, 5, 87, 1, 88],   // V15
    [24, 5, 98, 1, 99],   // V16
    [28, 1, 107, 5, 108], // V17
    [30, 5, 120, 1, 121], // V18
    [28, 3, 113, 4, 114], // V19
    [28, 3, 107, 5, 108], // V20
    [28, 4, 116, 4, 117], // V21
    [28, 2, 111, 7, 112], // V22
    [30, 4, 121, 5, 122], // V23
    [30, 6, 117, 4, 118], // V24
    [26, 8, 106, 4, 107], // V25
    [28, 10, 114, 2, 115],// V26
    [30, 8, 122, 4, 123], // V27
    [30, 3, 117, 10, 118],// V28
    [30, 7, 116, 7, 117], // V29
    [30, 5, 115, 10, 116],// V30
    [30, 13, 115, 3, 116],// V31
    [30, 17, 115, 0, 0],  // V32
    [30, 17, 115, 1, 116],// V33
    [30, 13, 115, 6, 116],// V34
    [30, 12, 121, 7, 122],// V35
    [30, 6, 121, 14, 122],// V36
    [30, 17, 122, 4, 123],// V37
    [30, 4, 122, 18, 123],// V38
    [30, 20, 117, 4, 118],// V39
    [30, 19, 118, 6, 119] // V40
  ];

  // ECC Level M: [ecCodewordsPerBlock, group1Blocks, group1DataCw, group2Blocks, group2DataCw]
  var ECC_M_TABLE = [
    null,
    [10, 1, 16, 0, 0],    // V1
    [16, 1, 28, 0, 0],    // V2
    [26, 1, 44, 0, 0],    // V3
    [18, 2, 32, 0, 0],    // V4
    [24, 2, 43, 0, 0],    // V5
    [16, 4, 27, 0, 0],    // V6
    [18, 4, 31, 0, 0],    // V7
    [22, 2, 38, 2, 39],   // V8
    [22, 3, 36, 2, 37],   // V9
    [26, 4, 43, 1, 44],   // V10
    [30, 1, 50, 4, 51],   // V11
    [22, 6, 36, 2, 37],   // V12
    [22, 8, 37, 1, 38],   // V13
    [24, 4, 40, 5, 41],   // V14
    [24, 5, 41, 5, 42],   // V15
    [28, 7, 45, 3, 46],   // V16
    [28, 10, 46, 1, 47],  // V17
    [26, 9, 43, 4, 44],   // V18
    [26, 3, 44, 11, 45],  // V19
    [26, 3, 41, 13, 42],  // V20
    [26, 17, 42, 0, 0],   // V21
    [28, 17, 46, 0, 0],   // V22
    [28, 4, 47, 14, 48],  // V23
    [28, 6, 45, 14, 46],  // V24
    [28, 8, 47, 13, 48],  // V25
    [28, 19, 46, 4, 47],  // V26
    [28, 22, 45, 3, 46],  // V27
    [28, 3, 45, 23, 46],  // V28
    [28, 21, 45, 7, 46],  // V29
    [28, 19, 47, 10, 48], // V30
    [28, 2, 46, 29, 47],  // V31
    [28, 10, 46, 23, 47], // V32
    [28, 14, 46, 21, 47], // V33
    [28, 14, 46, 23, 47], // V34
    [28, 12, 47, 26, 48], // V35
    [28, 6, 47, 34, 48],  // V36
    [28, 29, 46, 14, 47], // V37
    [28, 13, 46, 32, 47], // V38
    [28, 40, 47, 7, 48],  // V39
    [28, 18, 47, 31, 48]  // V40
  ];

  // GF(256) lookup tables with primitive polynomial 0x11D
  var GF_EXP = new Array(512);
  var GF_LOG = new Array(256);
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

  var RS_GEN_CACHE = Object.create(null);
  function getRsGenerator(degree) {
    if (RS_GEN_CACHE[degree]) return RS_GEN_CACHE[degree];
    var poly = [1];
    for (var i = 0; i < degree; i++) {
      var next = new Array(poly.length + 1);
      for (var z = 0; z < next.length; z++) next[z] = 0;
      var rootVal = GF_EXP[i];
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], rootVal);
      }
      poly = next;
    }
    RS_GEN_CACHE[degree] = poly;
    return poly;
  }

  function rsComputeRemainder(data, ecLen) {
    var gen = getRsGenerator(ecLen);
    var rem = new Array(ecLen);
    for (var z = 0; z < ecLen; z++) rem[z] = 0;
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ rem[0];
      rem.shift();
      rem.push(0);
      if (factor !== 0) {
        for (var j = 0; j < ecLen; j++) {
          rem[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return rem;
  }

  function utf8ToBytes(str) {
    var s = String(str || '');
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
        var c2 = s.charCodeAt(i + 1);
        if (c2 >= 0xdc00 && c2 <= 0xdfff) {
          var cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
          out.push(0xf0 | (cp >> 18));
          out.push(0x80 | ((cp >> 12) & 0x3f));
          out.push(0x80 | ((cp >> 6) & 0x3f));
          out.push(0x80 | (cp & 0x3f));
          i += 1;
          continue;
        }
      }
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xc0 | (c >> 6));
        out.push(0x80 | (c & 0x3f));
      } else {
        out.push(0xe0 | (c >> 12));
        out.push(0x80 | ((c >> 6) & 0x3f));
        out.push(0x80 | (c & 0x3f));
      }
    }
    return out;
  }

  function getAlignmentCoords(version) {
    if (version <= 1) return [];
    var numAlign = Math.floor(version / 7) + 2;
    var size = version * 4 + 17;
    var step = version === 32 ? 26 : Math.ceil((size - 13) / (numAlign * 2 - 2)) * 2;
    var coords = [6];
    for (var pos = size - 7; coords.length < numAlign; pos -= step) {
      coords.splice(1, 0, pos);
    }
    return coords;
  }

  function getTotalDataBytes(version, eccLevel) {
    var table = eccLevel === 'M' ? ECC_M_TABLE : ECC_L_TABLE;
    var info = table[version];
    return info[1] * info[2] + info[3] * info[4];
  }

  function getMaxBytePayload(version, eccLevel) {
    var dataBytes = getTotalDataBytes(version, eccLevel);
    var headerBits = 4 + (version <= 9 ? 8 : 16);
    return Math.floor((dataBytes * 8 - headerBits) / 8);
  }

  function selectVersion(byteLen, eccLevel) {
    for (var v = 1; v <= 40; v++) {
      if (byteLen <= getMaxBytePayload(v, eccLevel)) {
        return v;
      }
    }
    return -1;
  }

  function buildDataCodewords(bytes, version, eccLevel) {
    var dataCap = getTotalDataBytes(version, eccLevel);
    var bits = [];
    function pushBits(val, count) {
      for (var b = count - 1; b >= 0; b--) {
        bits.push((val >>> b) & 1);
      }
    }

    // Mode indicator: Byte = 0100
    pushBits(0x4, 4);
    // Character count indicator
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) {
      pushBits(bytes[i], 8);
    }

    var totalBits = dataCap * 8;
    var termLen = Math.min(4, totalBits - bits.length);
    for (var t = 0; t < termLen; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    var codewords = [];
    for (var k = 0; k < bits.length; k += 8) {
      var cw = 0;
      for (var bi = 0; bi < 8; bi++) {
        cw = (cw << 1) | bits[k + bi];
      }
      codewords.push(cw);
    }

    var padIdx = 0;
    while (codewords.length < dataCap) {
      codewords.push(padIdx % 2 === 0 ? 0xec : 0x11);
      padIdx += 1;
    }
    return codewords;
  }

  function interleaveBlocks(dataCodewords, version, eccLevel) {
    var table = eccLevel === 'M' ? ECC_M_TABLE : ECC_L_TABLE;
    var info = table[version];
    var ecPerBlock = info[0];
    var g1Count = info[1];
    var g1DataLen = info[2];
    var g2Count = info[3];
    var g2DataLen = info[4];

    var dataBlocks = [];
    var ecBlocks = [];
    var offset = 0;

    for (var i = 0; i < g1Count; i++) {
      var blk1 = dataCodewords.slice(offset, offset + g1DataLen);
      offset += g1DataLen;
      dataBlocks.push(blk1);
      ecBlocks.push(rsComputeRemainder(blk1, ecPerBlock));
    }
    for (var j = 0; j < g2Count; j++) {
      var blk2 = dataCodewords.slice(offset, offset + g2DataLen);
      offset += g2DataLen;
      dataBlocks.push(blk2);
      ecBlocks.push(rsComputeRemainder(blk2, ecPerBlock));
    }

    var maxDataLen = Math.max(g1DataLen, g2DataLen);
    var interleaved = [];
    for (var d = 0; d < maxDataLen; d++) {
      for (var b = 0; b < dataBlocks.length; b++) {
        if (d < dataBlocks[b].length) {
          interleaved.push(dataBlocks[b][d]);
        }
      }
    }
    for (var e = 0; e < ecPerBlock; e++) {
      for (var b2 = 0; b2 < ecBlocks.length; b2++) {
        interleaved.push(ecBlocks[b2][e]);
      }
    }
    return interleaved;
  }

  function createMatrix(size) {
    var m = new Array(size);
    for (var y = 0; y < size; y++) {
      m[y] = new Array(size);
      for (var x = 0; x < size; x++) m[y][x] = 0;
    }
    return m;
  }

  function computeFormatBits(eccLevel, maskPattern) {
    // ECC L = 01, M = 00
    var eclBits = eccLevel === 'M' ? 0 : 1;
    var data = (eclBits << 3) | maskPattern;
    var rem = data << 10;
    for (var bit = 14; bit >= 10; bit--) {
      if ((rem >>> bit) & 1) {
        rem ^= 0x537 << (bit - 10);
      }
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function computeVersionBits(version) {
    var rem = version << 12;
    for (var bit = 17; bit >= 12; bit--) {
      if ((rem >>> bit) & 1) {
        rem ^= 0x1f25 << (bit - 12);
      }
    }
    return (version << 12) | rem;
  }

  function drawFunctionPatterns(modules, isFunc, version) {
    var size = modules.length;

    function setFunc(x, y, dark) {
      if (x < 0 || y < 0 || x >= size || y >= size) return;
      modules[y][x] = dark ? 1 : 0;
      isFunc[y][x] = 1;
    }

    // Timing patterns
    for (var i = 0; i < size; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Finder patterns + separators
    function drawFinder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) {
        for (var dx = -4; dx <= 4; dx++) {
          var dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFunc(cx + dx, cy + dy, dist !== 2 && dist !== 4);
        }
      }
    }
    drawFinder(3, 3);
    drawFinder(size - 4, 3);
    drawFinder(3, size - 4);

    // Alignment patterns
    var align = getAlignmentCoords(version);
    for (var ai = 0; ai < align.length; ai++) {
      for (var aj = 0; aj < align.length; aj++) {
        if (
          (ai === 0 && aj === 0) ||
          (ai === 0 && aj === align.length - 1) ||
          (ai === align.length - 1 && aj === 0)
        ) {
          continue;
        }
        var acx = align[ai];
        var acy = align[aj];
        for (var ady = -2; ady <= 2; ady++) {
          for (var adx = -2; adx <= 2; adx++) {
            setFunc(acx + adx, acy + ady, Math.max(Math.abs(adx), Math.abs(ady)) !== 1);
          }
        }
      }
    }

    // Reserve format info & dark module
    drawFormatBits(modules, isFunc, 'L', 0);

    // Version info for V >= 7
    if (version >= 7) {
      var vBits = computeVersionBits(version);
      for (var vi = 0; vi < 18; vi++) {
        var bit = ((vBits >>> vi) & 1) !== 0;
        var a = size - 11 + (vi % 3);
        var b = Math.floor(vi / 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }
  }

  function drawFormatBits(modules, isFunc, eccLevel, maskPattern) {
    var size = modules.length;
    var bits = computeFormatBits(eccLevel, maskPattern);

    function setF(x, y, dark) {
      modules[y][x] = dark ? 1 : 0;
      isFunc[y][x] = 1;
    }

    for (var i = 0; i <= 5; i++) setF(8, i, ((bits >>> i) & 1) !== 0);
    setF(8, 7, ((bits >>> 6) & 1) !== 0);
    setF(8, 8, ((bits >>> 7) & 1) !== 0);
    setF(7, 8, ((bits >>> 8) & 1) !== 0);
    for (var j = 9; j < 15; j++) setF(14 - j, 8, ((bits >>> j) & 1) !== 0);

    for (var k = 0; k < 8; k++) setF(size - 1 - k, 8, ((bits >>> k) & 1) !== 0);
    for (var m = 8; m < 15; m++) setF(8, size - 15 + m, ((bits >>> m) & 1) !== 0);
    setF(8, size - 8, true); // Dark module
  }

  function placeDataBits(modules, isFunc, allCodewords) {
    var size = modules.length;
    var bitIdx = 0;
    var totalBits = allCodewords.length * 8;

    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          var x = right - j;
          var upward = ((right + 1) & 2) === 0;
          var y = upward ? size - 1 - vert : vert;
          if (!isFunc[y][x]) {
            var bit = 0;
            if (bitIdx < totalBits) {
              bit = (allCodewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
              bitIdx += 1;
            }
            modules[y][x] = bit;
          }
        }
      }
    }
  }

  function maskBit(mask, x, y) {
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

  function applyMask(modules, isFunc, mask) {
    var size = modules.length;
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        if (!isFunc[y][x] && maskBit(mask, x, y)) {
          modules[y][x] ^= 1;
        }
      }
    }
  }

  function computePenalty(modules) {
    var size = modules.length;
    var penalty = 0;

    // N1: Adjacent modules in row/col of same color
    for (var y = 0; y < size; y++) {
      var runColor = modules[y][0];
      var runLen = 1;
      for (var x = 1; x < size; x++) {
        if (modules[y][x] === runColor) {
          runLen += 1;
          if (runLen === 5) penalty += 3;
          else if (runLen > 5) penalty += 1;
        } else {
          runColor = modules[y][x];
          runLen = 1;
        }
      }
    }
    for (var cx = 0; cx < size; cx++) {
      var cColor = modules[0][cx];
      var cLen = 1;
      for (var cy = 1; cy < size; cy++) {
        if (modules[cy][cx] === cColor) {
          cLen += 1;
          if (cLen === 5) penalty += 3;
          else if (cLen > 5) penalty += 1;
        } else {
          cColor = modules[cy][cx];
          cLen = 1;
        }
      }
    }

    // N2: 2x2 blocks of same color
    for (var by = 0; by < size - 1; by++) {
      for (var bx = 0; bx < size - 1; bx++) {
        var v = modules[by][bx];
        if (v === modules[by][bx + 1] && v === modules[by + 1][bx] && v === modules[by + 1][bx + 1]) {
          penalty += 3;
        }
      }
    }

    // N4: Dark module ratio balance
    var dark = 0;
    for (var dy = 0; dy < size; dy++) {
      for (var dx = 0; dx < size; dx++) {
        if (modules[dy][dx]) dark += 1;
      }
    }
    var k = Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size));
    penalty += k * 10;

    return penalty;
  }

  function encode(text, options) {
    var opts = options || {};
    var eccLevel = opts.eccLevel === 'M' ? 'M' : 'L';
    var bytes = utf8ToBytes(text);
    var version = selectVersion(bytes.length, eccLevel);
    if (version === -1 && eccLevel === 'M') {
      eccLevel = 'L';
      version = selectVersion(bytes.length, eccLevel);
    }
    if (version === -1) {
      return {
        ok: false,
        byteLength: bytes.length,
        maxBytes: getMaxBytePayload(40, 'L'),
        error: 'データ量（' + bytes.length + 'バイト）がQRコード上限（2,953バイト）を超えています'
      };
    }

    var dataCw = buildDataCodewords(bytes, version, eccLevel);
    var allCw = interleaveBlocks(dataCw, version, eccLevel);
    var size = version * 4 + 17;
    var modules = createMatrix(size);
    var isFunc = createMatrix(size);

    drawFunctionPatterns(modules, isFunc, version);
    placeDataBits(modules, isFunc, allCw);

    // Choose best mask pattern (0..7)
    var bestMask = 0;
    var bestPenalty = Infinity;
    for (var m = 0; m < 8; m++) {
      applyMask(modules, isFunc, m);
      drawFormatBits(modules, isFunc, eccLevel, m);
      var pen = computePenalty(modules);
      if (pen < bestPenalty) {
        bestPenalty = pen;
        bestMask = m;
      }
      applyMask(modules, isFunc, m);
    }
    applyMask(modules, isFunc, bestMask);
    drawFormatBits(modules, isFunc, eccLevel, bestMask);

    return {
      ok: true,
      version: version,
      eccLevel: eccLevel,
      size: size,
      byteLength: bytes.length,
      mask: bestMask,
      modules: modules
    };
  }

  root.QrEncoder = {
    ECC_L_TABLE: ECC_L_TABLE,
    ECC_M_TABLE: ECC_M_TABLE,
    computeFormatBits: computeFormatBits,
    computeVersionBits: computeVersionBits,
    utf8ToBytes: utf8ToBytes,
    getTotalDataBytes: getTotalDataBytes,
    getMaxBytePayload: getMaxBytePayload,
    encode: encode
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
