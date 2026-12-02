/**
 * Lightweight ISO 18004 QR Code Generator (Byte Mode, ECC Level M, Versions 1-6)
 * Pure JavaScript + Canvas — zero external dependencies, strict-CSP safe.
 */
(function () {
  'use strict';

  // GF(256) with primitive polynomial 0x11d (285)
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(data.length + ecLen);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Version configs for ECC Level M: [totalDataBytes, ecPerBlock, numBlocks, alignmentCenters]
  const VERSIONS_M = {
    1: { data: 16, ec: 10, blocks: 1, align: [] },
    2: { data: 28, ec: 16, blocks: 1, align: [6, 18] },
    3: { data: 44, ec: 26, blocks: 1, align: [6, 22] },
    4: { data: 64, ec: 18, blocks: 2, align: [6, 26] },
    5: { data: 86, ec: 24, blocks: 2, align: [6, 30] },
    6: { data: 108, ec: 16, blocks: 4, align: [6, 34] },
  };

  function encodeData(bytes) {
    let ver = 0;
    for (let v = 1; v <= 6; v++) {
      if (bytes.length + 2 <= VERSIONS_M[v].data) {
        ver = v;
        break;
      }
    }
    if (!ver) return null;

    const cfg = VERSIONS_M[ver];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    // Byte mode indicator (0100) + 8-bit length (for V1-9)
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    const maxBits = cfg.data * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    pushBits(0, termLen);
    while (bits.length % 8 !== 0) bits.push(0);

    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (bits.length < maxBits) {
      pushBits(padBytes[padIdx % 2], 8);
      padIdx++;
    }

    const dataBytes = new Uint8Array(cfg.data);
    for (let i = 0; i < cfg.data; i++) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
      dataBytes[i] = b;
    }

    // Split into blocks & interleave (all V1-V6 Level M have equal block sizes)
    const blockSize = cfg.data / cfg.blocks;
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < cfg.blocks; b++) {
      const slice = dataBytes.slice(b * blockSize, (b + 1) * blockSize);
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, cfg.ec));
    }

    const finalBytes = [];
    for (let i = 0; i < blockSize; i++) {
      for (let b = 0; b < cfg.blocks; b++) finalBytes.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < cfg.ec; i++) {
      for (let b = 0; b < cfg.blocks; b++) finalBytes.push(ecBlocks[b][i]);
    }

    return { ver, codewords: finalBytes };
  }

  function buildMatrix(ver, codewords) {
    const size = ver * 4 + 17;
    const mat = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setFunc(r, c, val) {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        mat[r][c] = val;
        isFunc[r][c] = 1;
      }
    }

    function drawFinder(r, c) {
      for (let dy = -1; dy <= 7; dy++) {
        for (let dx = -1; dx <= 7; dx++) {
          const rr = r + dy;
          const cc = c + dx;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const inOuter = dy >= 0 && dy <= 6 && dx >= 0 && dx <= 6;
          const dark =
            inOuter &&
            (dy === 0 || dy === 6 || dx === 0 || dx === 6 || (dy >= 2 && dy <= 4 && dx >= 2 && dx <= 4));
          setFunc(rr, cc, dark ? 1 : 0);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0 ? 1 : 0);
      setFunc(i, 6, i % 2 === 0 ? 1 : 0);
    }

    // Alignment patterns
    const align = VERSIONS_M[ver].align;
    for (let i = 0; i < align.length; i++) {
      for (let j = 0; j < align.length; j++) {
        const cr = align[i];
        const cc = align[j];
        if (isFunc[cr][cc]) continue;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const dark = Math.abs(dy) === 2 || Math.abs(dx) === 2 || (dy === 0 && dx === 0);
            setFunc(cr + dy, cc + dx, dark ? 1 : 0);
          }
        }
      }
    }

    // Reserve format info & dark module
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) setFunc(8, i, 0);
      if (!isFunc[i][8]) setFunc(i, 8, 0);
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, 0);
      setFunc(size - 1 - i, 8, 0);
    }
    setFunc(size - 8, 8, 1);

    // Place data bits in zig-zag
    const bitStream = [];
    for (let i = 0; i < codewords.length; i++) {
      for (let b = 7; b >= 0; b--) bitStream.push((codewords[i] >> b) & 1);
    }

    let bitIdx = 0;
    let up = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const r = up ? size - 1 - step : step;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (!isFunc[r][c]) {
            mat[r][c] = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
          }
        }
      }
      up = !up;
    }

    // Evaluate all 8 masks
    let bestMask = 0;
    let bestScore = Infinity;

    const maskFn = [
      (r, c) => (r + c) % 2 === 0,
      (r) => r % 2 === 0,
      (r, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
    ];

    function applyFormat(grid, mask) {
      // ECC Level M = 00; format = (00 << 3) | mask
      let data = mask;
      let rem = data << 10;
      const poly = 0b10100110111;
      for (let i = 14; i >= 10; i--) {
        if ((rem >> i) & 1) rem ^= poly << (i - 10);
      }
      const fmt = ((data << 10) | rem) ^ 0b101010000010010;
      for (let i = 0; i <= 5; i++) grid[8][i] = (fmt >> (14 - i)) & 1;
      grid[8][7] = (fmt >> 8) & 1;
      grid[8][8] = (fmt >> 7) & 1;
      grid[7][8] = (fmt >> 6) & 1;
      for (let i = 9; i < 15; i++) grid[14 - i][8] = (fmt >> (14 - i)) & 1;
      for (let i = 0; i < 8; i++) grid[8][size - 1 - i] = (fmt >> i) & 1;
      for (let i = 0; i < 7; i++) grid[size - 1 - i][8] = (fmt >> (14 - i)) & 1;
    }

    function penalty(grid) {
      let score = 0;
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 1; c < size; c++) {
          if (grid[r][c] === grid[r][c - 1]) {
            run++;
            if (run === 5) score += 3;
            else if (run > 5) score += 1;
          } else run = 1;
        }
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
          if (grid[r][c] === grid[r - 1][c]) {
            run++;
            if (run === 5) score += 3;
            else if (run > 5) score += 1;
          } else run = 1;
        }
      }
      for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
          const v = grid[r][c];
          if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) score += 3;
        }
      }
      return score;
    }

    let bestGrid = null;
    for (let m = 0; m < 8; m++) {
      const g = mat.map((row) => Int8Array.from(row));
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && maskFn[m](r, c)) g[r][c] ^= 1;
        }
      }
      applyFormat(g, m);
      const sc = penalty(g);
      if (sc < bestScore) {
        bestScore = sc;
        bestMask = m;
        bestGrid = g;
      }
    }

    return { size, grid: bestGrid };
  }

  function renderToCanvas(canvas, text, pxSize) {
    const bytes = new TextEncoder().encode(text);
    const enc = encodeData(bytes);
    if (!enc) return false;

    const { size, grid } = buildMatrix(enc.ver, enc.codewords);
    const quiet = 4;
    const total = size + quiet * 2;
    const scale = Math.max(3, Math.floor((pxSize || 220) / total));
    const dim = total * scale;

    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = '#0f172a';

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] === 1) {
          ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }
    return true;
  }

  window.FormReadyQr = { renderToCanvas };
})();
