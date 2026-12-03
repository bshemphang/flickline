// Zero-dependency ISO/IEC 18004 QR Code encoder (Byte mode, ECC Level L, Versions 1-6).
// Pure matrix generation (encodeQrMatrix) is tested in Node; drawQrToCanvas renders
// a scannable QR with quiet zone onto any HTMLCanvasElement completely offline.

const QR_VERSIONS = [
  null,
  { ver: 1, size: 21, dataBytes: 19, ecPerBlock: 7, blocks: 1, align: [] },
  { ver: 2, size: 25, dataBytes: 34, ecPerBlock: 10, blocks: 1, align: [6, 18] },
  { ver: 3, size: 29, dataBytes: 55, ecPerBlock: 15, blocks: 1, align: [6, 22] },
  { ver: 4, size: 33, dataBytes: 80, ecPerBlock: 20, blocks: 1, align: [6, 26] },
  { ver: 5, size: 37, dataBytes: 108, ecPerBlock: 26, blocks: 1, align: [6, 30] },
  { ver: 6, size: 41, dataBytes: 136, ecPerBlock: 18, blocks: 2, align: [6, 34] },
];

// GF(256) with primitive polynomial 0x11D.
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecCount - 1; j += 1) {
      rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
    }
    rem[ecCount - 1] = gfMul(gen[ecCount], factor);
  }
  return rem;
}

function utf8Bytes(str) {
  const out = [];
  for (let i = 0; i < str.length; i += 1) {
    const c = str.charCodeAt(i);
    if (c < 0x80) {
      out.push(c);
    } else if (c < 0x800) {
      out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    } else {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
  }
  return out;
}

function buildCodewords(bytes, spec) {
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >>> i) & 1);
  };
  // Byte mode indicator (0100) + 8-bit length.
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = spec.dataBytes * 8;
  // Terminator (up to 4 zeros).
  for (let i = 0; i < 4 && bits.length < maxBits; i += 1) bits.push(0);
  // Pad to byte boundary.
  while (bits.length % 8 !== 0) bits.push(0);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) byte = (byte << 1) | bits[i + j];
    data.push(byte);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (data.length < spec.dataBytes) {
    data.push(padBytes[padIdx % 2]);
    padIdx += 1;
  }

  const blockSize = Math.floor(spec.dataBytes / spec.blocks);
  const dataBlocks = [];
  const ecBlocks = [];
  for (let b = 0; b < spec.blocks; b += 1) {
    const slice = data.slice(b * blockSize, (b + 1) * blockSize);
    dataBlocks.push(slice);
    ecBlocks.push(rsComputeEc(slice, spec.ecPerBlock));
  }

  const interleaved = [];
  for (let i = 0; i < blockSize; i += 1) {
    for (let b = 0; b < spec.blocks; b += 1) interleaved.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    for (let b = 0; b < spec.blocks; b += 1) interleaved.push(ecBlocks[b][i]);
  }
  return interleaved;
}

function makeGrid(size, fill = 0) {
  return Array.from({ length: size }, () => new Uint8Array(size).fill(fill));
}

function placeFinder(modules, isFunc, r0, c0) {
  const size = modules.length;
  for (let dr = -1; dr <= 7; dr += 1) {
    for (let dc = -1; dc <= 7; dc += 1) {
      const r = r0 + dr;
      const c = c0 + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      const dark = inBox && (
        dr === 0 || dr === 6 || dc === 0 || dc === 6
        || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
      );
      modules[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    }
  }
}

function placeAlignment(modules, isFunc, cr, cc) {
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
      modules[cr + dr][cc + dc] = dark ? 1 : 0;
      isFunc[cr + dr][cc + dc] = 1;
    }
  }
}

function formatBitsForMask(mask) {
  // ECC Level L = 01 (2 bits), mask = 3 bits.
  const data = (0b01 << 3) | (mask & 7);
  let rem = data << 10;
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function drawFormatBits(modules, isFunc, mask) {
  const size = modules.length;
  const bits = formatBitsForMask(mask);
  const bitAt = (i) => (bits >>> i) & 1;

  for (let i = 0; i <= 5; i += 1) {
    modules[8][i] = bitAt(14 - i);
    isFunc[8][i] = 1;
  }
  modules[8][7] = bitAt(8); isFunc[8][7] = 1;
  modules[8][8] = bitAt(7); isFunc[8][8] = 1;
  modules[7][8] = bitAt(6); isFunc[7][8] = 1;
  for (let i = 0; i <= 5; i += 1) {
    modules[5 - i][8] = bitAt(5 - i);
    isFunc[5 - i][8] = 1;
  }

  for (let i = 0; i <= 7; i += 1) {
    modules[8][size - 1 - i] = bitAt(i);
    isFunc[8][size - 1 - i] = 1;
  }
  for (let i = 0; i <= 6; i += 1) {
    modules[size - 7 + i][8] = bitAt(14 - i);
    isFunc[size - 7 + i][8] = 1;
  }
  // Dark module.
  modules[size - 8][8] = 1;
  isFunc[size - 8][8] = 1;
}

function maskCondition(mask, r, c) {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
    case 6: return (((r * c) % 2 + (r * c) % 3) % 2) === 0;
    default: return (((r + c) % 2 + (r * c) % 3) % 2) === 0;
  }
}

function scoreMask(modules) {
  const size = modules.length;
  let penalty = 0;
  // Rule 1: adjacent modules in row/column of same color.
  for (let r = 0; r < size; r += 1) {
    let run = 1;
    for (let c = 1; c < size; c += 1) {
      if (modules[r][c] === modules[r][c - 1]) {
        run += 1;
        if (run === 5) penalty += 3;
        else if (run > 5) penalty += 1;
      } else {
        run = 1;
      }
    }
  }
  for (let c = 0; c < size; c += 1) {
    let run = 1;
    for (let r = 1; r < size; r += 1) {
      if (modules[r][c] === modules[r - 1][c]) {
        run += 1;
        if (run === 5) penalty += 3;
        else if (run > 5) penalty += 1;
      } else {
        run = 1;
      }
    }
  }
  // Rule 2: 2x2 blocks of same color.
  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }
  return penalty;
}

export function encodeQrMatrix(text) {
  const raw = String(text || '');
  let bytes = utf8Bytes(raw);
  let spec = null;
  for (let v = 1; v < QR_VERSIONS.length; v += 1) {
    if (bytes.length <= QR_VERSIONS[v].dataBytes - 2) {
      spec = QR_VERSIONS[v];
      break;
    }
  }
  if (!spec) {
    spec = QR_VERSIONS[QR_VERSIONS.length - 1];
    bytes = bytes.slice(0, spec.dataBytes - 2);
  }

  const size = spec.size;
  const baseModules = makeGrid(size, 0);
  const isFunc = makeGrid(size, 0);

  placeFinder(baseModules, isFunc, 0, 0);
  placeFinder(baseModules, isFunc, 0, size - 7);
  placeFinder(baseModules, isFunc, size - 7, 0);

  // Timing patterns.
  for (let i = 8; i < size - 8; i += 1) {
    baseModules[6][i] = i % 2 === 0 ? 1 : 0;
    isFunc[6][i] = 1;
    baseModules[i][6] = i % 2 === 0 ? 1 : 0;
    isFunc[i][6] = 1;
  }

  // Alignment patterns.
  for (const r of spec.align) {
    for (const c of spec.align) {
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
      placeAlignment(baseModules, isFunc, r, c);
    }
  }

  // Reserve format info cells before placing data.
  drawFormatBits(baseModules, isFunc, 0);

  // Place data + EC bits in zig-zag order.
  const codewords = buildCodewords(bytes, spec);
  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let step = 0; step < size; step += 1) {
      const r = upward ? (size - 1 - step) : step;
      for (let dc = 0; dc < 2; dc += 1) {
        const c = col - dc;
        if (isFunc[r][c]) continue;
        let bit = 0;
        if (bitIndex < totalBits) {
          bit = (codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1;
          bitIndex += 1;
        }
        baseModules[r][c] = bit;
      }
    }
    upward = !upward;
  }

  // Choose lowest-penalty mask (0..7).
  let bestModules = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = baseModules.map((row) => new Uint8Array(row));
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (!isFunc[r][c] && maskCondition(mask, r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    drawFormatBits(candidate, isFunc, mask);
    const sc = scoreMask(candidate);
    if (sc < bestScore) {
      bestScore = sc;
      bestModules = candidate;
    }
  }

  return { version: spec.ver, size, modules: bestModules };
}

export function drawQrToCanvas(canvas, text, options = {}) {
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const qr = encodeQrMatrix(text);
  const quiet = options.quietZone ?? 3;
  const fg = options.fg || '#071124';
  const bg = options.bg || '#ffffff';
  const totalModules = qr.size + quiet * 2;
  const targetPx = options.size || Math.min(canvas.width || 140, canvas.height || 140);
  if (options.resize !== false) {
    canvas.width = targetPx;
    canvas.height = targetPx;
  }
  const offsetX = options.x || 0;
  const offsetY = options.y || 0;
  const cell = targetPx / totalModules;

  ctx.fillStyle = bg;
  ctx.fillRect(offsetX, offsetY, targetPx, targetPx);
  ctx.fillStyle = fg;
  for (let r = 0; r < qr.size; r += 1) {
    for (let c = 0; c < qr.size; c += 1) {
      if (qr.modules[r][c]) {
        const x = offsetX + Math.floor((c + quiet) * cell);
        const y = offsetY + Math.floor((r + quiet) * cell);
        const w = Math.ceil((c + quiet + 1) * cell) - Math.floor((c + quiet) * cell);
        const h = Math.ceil((r + quiet + 1) * cell) - Math.floor((r + quiet) * cell);
        ctx.fillRect(x, y, w, h);
      }
    }
  }
  return qr;
}
