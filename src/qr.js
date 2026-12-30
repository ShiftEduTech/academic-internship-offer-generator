// Lightweight, zero-dependency ISO/IEC 18004 QR Code generator (Byte mode, EC Level L/M)
// Outputs a crisp PNG data URL or SVG string so html2canvas renders it with zero CORS issues.

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    EXP[i + 255] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

function rsGeneratorPoly(ecLen) {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < ecLen; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEC(data, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return res;
}

// Version specs for EC Level M (versions 1..10):
// [version, size, totalDataBytes, ecBytesPerBlock, numBlocksGroup1, dataBytesGroup1, numBlocksGroup2, dataBytesGroup2, alignCoords]
const VERSION_TABLE_M = [
  null,
  [1, 21, 16, 10, 1, 16, 0, 0, []],
  [2, 25, 28, 16, 1, 28, 0, 0, [6, 18]],
  [3, 29, 44, 26, 1, 44, 0, 0, [6, 22]],
  [4, 33, 64, 18, 2, 32, 0, 0, [6, 26]],
  [5, 37, 86, 24, 2, 43, 0, 0, [6, 30]],
  [6, 41, 108, 16, 4, 27, 0, 0, [6, 34]],
  [7, 45, 124, 18, 4, 31, 0, 0, [6, 22, 38]],
  [8, 49, 154, 22, 2, 38, 2, 39, [6, 24, 42]],
  [9, 53, 182, 22, 3, 36, 2, 37, [6, 26, 46]],
  [10, 57, 216, 26, 4, 43, 1, 44, [6, 28, 50]],
];

function selectVersion(byteLen) {
  for (let v = 1; v < VERSION_TABLE_M.length; v++) {
    const totalData = VERSION_TABLE_M[v][2];
    const headerBits = 4 + (v < 10 ? 8 : 16);
    const maxBytes = Math.floor((totalData * 8 - headerBits) / 8);
    if (byteLen <= maxBytes) return VERSION_TABLE_M[v];
  }
  return null;
}

function encodeDataBits(bytes, spec) {
  const [version, , totalDataBytes] = spec;
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  // Mode indicator: Byte = 0100
  pushBits(0b0100, 4);
  // Character count indicator
  pushBits(bytes.length, version < 10 ? 8 : 16);
  // Data bytes
  for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

  const maxBits = totalDataBytes * 8;
  // Terminator (up to 4 zeros)
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  // Pad to byte boundary
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = new Uint8Array(totalDataBytes);
  for (let i = 0; i < bits.length / 8; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
    codewords[i] = b;
  }

  // Pad codewords 0xEC, 0x11
  let padIdx = 0;
  for (let i = bits.length / 8; i < totalDataBytes; i++) {
    codewords[i] = padIdx % 2 === 0 ? 0xec : 0x11;
    padIdx++;
  }
  return codewords;
}

function interleaveBlocks(codewords, spec) {
  const [, , , ecPerBlock, g1Count, g1Data, g2Count, g2Data] = spec;
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;

  for (let i = 0; i < g1Count; i++) {
    const block = codewords.slice(offset, offset + g1Data);
    offset += g1Data;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEC(block, ecPerBlock));
  }
  for (let i = 0; i < g2Count; i++) {
    const block = codewords.slice(offset, offset + g2Data);
    offset += g2Data;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEC(block, ecPerBlock));
  }

  const out = [];
  const maxDataLen = Math.max(g1Data, g2Data);
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) if (i < blk.length) out.push(blk[i]);
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const blk of ecBlocks) if (i < blk.length) out.push(blk[i]);
  }
  return out;
}

function computeFormatBits(ecLevelBits, maskPattern) {
  // EC Level M = 00
  const data = (ecLevelBits << 3) | maskPattern;
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) rem ^= poly << (i - 10);
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

function computeVersionBits(version) {
  let rem = version << 12;
  const poly = 0b1111100100101;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) rem ^= poly << (i - 12);
  }
  return (version << 12) | rem;
}

function createMatrix(spec) {
  const [version, size, , , , , , , align] = spec;
  const modules = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  const set = (r, c, val, isRes = true) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    modules[r][c] = val;
    if (isRes) reserved[r][c] = 1;
  };

  // Finder patterns + separators
  const placeFinder = (tr, tc) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = tr + r;
        const cc = tc + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        const inOuter = r === -1 || r === 7 || c === -1 || c === 7;
        set(rr, cc, !inOuter && (inBorder || inCenter) ? 1 : 0, true);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment patterns
  for (let i = 0; i < align.length; i++) {
    for (let j = 0; j < align.length; j++) {
      const cr = align[i];
      const cc = align[j];
      // Skip corners overlapping finder patterns
      if (
        (cr <= 8 && cc <= 8) ||
        (cr <= 8 && cc >= size - 9) ||
        (cr >= size - 9 && cc <= 8)
      ) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          set(cr + dr, cc + dc, dist === 2 || dist === 0 ? 1 : 0, true);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    set(6, i, i % 2 === 0 ? 1 : 0, true);
    set(i, 6, i % 2 === 0 ? 1 : 0, true);
  }

  // Dark module
  set(4 * version + 9, 8, 1, true);

  // Reserve format info cells
  for (let i = 0; i <= 8; i++) {
    if (!reserved[8][i]) reserved[8][i] = 1;
    if (!reserved[i][8]) reserved[i][8] = 1;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = 1;
    reserved[size - 1 - i][8] = 1;
  }

  // Version info for v >= 7
  if (version >= 7) {
    const vBits = computeVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = (vBits >>> i) & 1;
      const a = Math.floor(i / 3);
      const b = (i % 3) + size - 11;
      set(a, b, bit, true);
      set(b, a, bit, true);
    }
  }

  return { modules, reserved, size };
}

function applyFormatInfo(modules, size, maskPattern) {
  const fBits = computeFormatBits(0b00, maskPattern); // M = 00
  const bit = (i) => (fBits >>> i) & 1;

  // Around top-left
  for (let i = 0; i <= 5; i++) modules[8][i] = bit(14 - i);
  modules[8][7] = bit(8);
  modules[8][8] = bit(7);
  modules[7][8] = bit(6);
  for (let i = 9; i <= 14; i++) modules[14 - i][8] = bit(14 - i);

  // Top-right & bottom-left
  for (let i = 0; i < 8; i++) modules[8][size - 1 - i] = bit(i);
  for (let i = 0; i < 7; i++) modules[size - 1 - i][8] = bit(14 - i);
}

function placeData(modules, reserved, size, interleavedBytes) {
  const totalBits = interleavedBytes.length * 8;
  let bitIdx = 0;
  let goingUp = true;

  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--; // Skip timing column
    for (let step = 0; step < size; step++) {
      const row = goingUp ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (reserved[row][c]) continue;
        let v = 0;
        if (bitIdx < totalBits) {
          v = (interleavedBytes[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
          bitIdx++;
        }
        modules[row][c] = v;
      }
    }
    goingUp = !goingUp;
  }
}

function maskFn(mask, r, c) {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function penaltyScore(modules, size) {
  let score = 0;
  // Rule 1: runs of 5+
  for (let r = 0; r < size; r++) {
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (modules[r][c] === modules[r][c - 1]) run++;
      else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) score += 3 + (run - 5);
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (modules[r][c] === modules[r - 1][c]) run++;
      else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) score += 3 + (run - 5);
  }
  // Rule 2: 2x2 blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        score += 3;
      }
    }
  }
  // Rule 4: dark ratio
  let dark = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) if (modules[r][c] === 1) dark++;
  }
  const pct = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return score;
}

export function generateQRMatrix(text) {
  const encoder = new TextEncoder();
  let bytes = encoder.encode(text || 'https://www.melmaatech.in/');
  let spec = selectVersion(bytes.length);
  if (!spec) {
    // Truncate safely if payload exceeds version 10 M capacity (~213 bytes)
    bytes = bytes.slice(0, 200);
    spec = selectVersion(bytes.length);
  }
  const codewords = encodeDataBits(bytes, spec);
  const interleaved = interleaveBlocks(codewords, spec);
  const base = createMatrix(spec);
  placeData(base.modules, base.reserved, base.size, interleaved);

  let bestMask = 0;
  let bestScore = Infinity;
  let bestModules = null;

  for (let mask = 0; mask < 8; mask++) {
    const m = base.modules.map((row) => new Int8Array(row));
    for (let r = 0; r < base.size; r++) {
      for (let c = 0; c < base.size; c++) {
        if (!base.reserved[r][c] && maskFn(mask, r, c)) m[r][c] ^= 1;
      }
    }
    applyFormatInfo(m, base.size, mask);
    const s = penaltyScore(m, base.size);
    if (s < bestScore) {
      bestScore = s;
      bestMask = mask;
      bestModules = m;
    }
  }
  return { modules: bestModules, size: base.size };
}

export function generateQRDataURL(text, { color = '#1a365d', bg = '#ffffff', size = 240, quiet = 2 } = {}) {
  const { modules, size: count } = generateQRMatrix(text);
  const total = count + quiet * 2;
  const scale = Math.max(2, Math.floor(size / total));
  const dim = total * scale;

  const canvas = document.createElement('canvas');
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, dim, dim);
  ctx.fillStyle = color;

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (modules[r][c] === 1) {
        ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
  }
  return canvas.toDataURL('image/png');
}
