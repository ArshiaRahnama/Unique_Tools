// Uniqora - DDS reader/writer (BC1-BC5, common uncompressed formats)
const fcc = s => (s.charCodeAt(0) | (s.charCodeAt(1) << 8) | (s.charCodeAt(2) << 16) | (s.charCodeAt(3) << 24)) >>> 0;

const tmp = new Uint8Array(64);

function c565(c) {
  return [Math.round(((c >> 11) & 31) * 255 / 31), Math.round(((c >> 5) & 63) * 255 / 63), Math.round((c & 31) * 255 / 31)];
}

// writes 16 RGBA pixels into tmp
function bc1Block(d, o, forceFour) {
  const c0 = d.readUInt16LE(o), c1 = d.readUInt16LE(o + 2);
  const p0 = c565(c0), p1 = c565(c1);
  const pal = [[...p0, 255], [...p1, 255]];
  if (c0 > c1 || forceFour) {
    pal.push([0, 1, 2].map(i => Math.round((2 * p0[i] + p1[i]) / 3)).concat(255));
    pal.push([0, 1, 2].map(i => Math.round((p0[i] + 2 * p1[i]) / 3)).concat(255));
  } else {
    pal.push([0, 1, 2].map(i => Math.round((p0[i] + p1[i]) / 2)).concat(255));
    pal.push([0, 0, 0, 0]);
  }
  const bits = d.readUInt32LE(o + 4);
  for (let i = 0; i < 16; i++) {
    const p = pal[(bits >>> (2 * i)) & 3];
    tmp[i * 4] = p[0]; tmp[i * 4 + 1] = p[1]; tmp[i * 4 + 2] = p[2]; tmp[i * 4 + 3] = p[3];
  }
}

function alphaTable(a0, a1) {
  const t = [a0, a1];
  if (a0 > a1) for (let k = 0; k < 6; k++) t.push(Math.round(((6 - k) * a0 + (1 + k) * a1) / 7));
  else { for (let k = 0; k < 4; k++) t.push(Math.round(((4 - k) * a0 + (1 + k) * a1) / 5)); t.push(0, 255); }
  return t;
}

// returns 16 values
function alphaBlock(d, o) {
  const t = alphaTable(d[o], d[o + 1]);
  const lo = d.readUInt32LE(o + 2), hi = d.readUInt16LE(o + 6);
  const out = new Array(16);
  for (let i = 0; i < 16; i++) {
    let idx;
    if (i < 10) idx = (lo >>> (3 * i)) & 7;
    else if (i === 10) idx = ((lo >>> 30) | (hi << 2)) & 7;
    else idx = (hi >>> (3 * i - 32)) & 7;
    out[i] = t[idx];
  }
  return out;
}

const BLOCK = {
  bc1: { size: 8, fn: (d, o) => bc1Block(d, o, false) },
  bc2: {
    size: 16,
    fn: (d, o) => {
      bc1Block(d, o + 8, true);
      for (let i = 0; i < 16; i++) {
        const v = (d[o + (i >> 1)] >> ((i & 1) * 4)) & 15;
        tmp[i * 4 + 3] = v * 17;
      }
    }
  },
  bc3: {
    size: 16,
    fn: (d, o) => {
      bc1Block(d, o + 8, true);
      const a = alphaBlock(d, o);
      for (let i = 0; i < 16; i++) tmp[i * 4 + 3] = a[i];
    }
  },
  bc4: {
    size: 8,
    fn: (d, o) => {
      const r = alphaBlock(d, o);
      for (let i = 0; i < 16; i++) { tmp[i * 4] = tmp[i * 4 + 1] = tmp[i * 4 + 2] = r[i]; tmp[i * 4 + 3] = 255; }
    }
  },
  bc5: {
    size: 16,
    fn: (d, o) => {
      const r = alphaBlock(d, o), g = alphaBlock(d, o + 8);
      for (let i = 0; i < 16; i++) {
        const nx = r[i] / 255 * 2 - 1, ny = g[i] / 255 * 2 - 1;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        tmp[i * 4] = r[i]; tmp[i * 4 + 1] = g[i]; tmp[i * 4 + 2] = Math.round((nz * 0.5 + 0.5) * 255); tmp[i * 4 + 3] = 255;
      }
    }
  }
};

const DXGI = {
  71: ['BC1 (DXT1)', 'bc1'], 72: ['BC1 sRGB', 'bc1'],
  74: ['BC2 (DXT3)', 'bc2'], 75: ['BC2 sRGB', 'bc2'],
  77: ['BC3 (DXT5)', 'bc3'], 78: ['BC3 sRGB', 'bc3'],
  80: ['BC4', 'bc4'], 83: ['BC5', 'bc5'],
  98: ['BC7', null], 99: ['BC7 sRGB', null]
};

function levelSize(fmt, w, h) {
  if (fmt.block) return Math.max(1, (w + 3) >> 2) * Math.max(1, (h + 3) >> 2) * fmt.block.size;
  return w * h * fmt.bpp;
}

function maskInfo(m) {
  if (!m) return { shift: 0, max: 0 };
  let shift = 0; while (!((m >>> shift) & 1)) shift++;
  return { shift, max: m >>> shift };
}

function parseDDS(buf) {
  if (buf.length < 128 || buf.readUInt32LE(0) !== 0x20534444) throw new Error('Not a DDS file');
  const height = buf.readUInt32LE(12), width = buf.readUInt32LE(16);
  const levels = Math.max(1, buf.readUInt32LE(28));
  const pfFlags = buf.readUInt32LE(80), four = buf.readUInt32LE(84), bits = buf.readUInt32LE(88);
  const masks = [buf.readUInt32LE(92), buf.readUInt32LE(96), buf.readUInt32LE(100), buf.readUInt32LE(104)];
  let dataOffset = 128;
  let fmt = null;

  if (pfFlags & 4) { // FourCC
    const map = {
      [fcc('DXT1')]: ['BC1 (DXT1)', 'bc1'], [fcc('DXT2')]: ['BC2 (DXT2)', 'bc2'], [fcc('DXT3')]: ['BC2 (DXT3)', 'bc2'],
      [fcc('DXT4')]: ['BC3 (DXT4)', 'bc3'], [fcc('DXT5')]: ['BC3 (DXT5)', 'bc3'],
      [fcc('ATI1')]: ['BC4', 'bc4'], [fcc('BC4U')]: ['BC4', 'bc4'],
      [fcc('ATI2')]: ['BC5', 'bc5'], [fcc('BC5U')]: ['BC5', 'bc5']
    };
    if (four === fcc('DX10')) {
      const dxgi = buf.readUInt32LE(128); dataOffset = 148;
      if (DXGI[dxgi]) fmt = { name: DXGI[dxgi][0], block: DXGI[dxgi][1] ? BLOCK[DXGI[dxgi][1]] : null, unsupported: !DXGI[dxgi][1] };
      else if (dxgi === 28 || dxgi === 29) fmt = { name: 'RGBA8', bpp: 4, masks: [0xFF, 0xFF00, 0xFF0000, 0xFF000000] };
      else if (dxgi === 87 || dxgi === 91) fmt = { name: 'BGRA8', bpp: 4, masks: [0xFF0000, 0xFF00, 0xFF, 0xFF000000] };
      else if (dxgi === 88) fmt = { name: 'BGRX8', bpp: 4, masks: [0xFF0000, 0xFF00, 0xFF, 0] };
      else if (dxgi === 61) fmt = { name: 'R8', bpp: 1, masks: [0xFF, 0, 0, 0], lum: true };
      else fmt = { name: 'DXGI ' + dxgi, unsupported: true, bpp: 4 };
    } else if (map[four]) fmt = { name: map[four][0], block: BLOCK[map[four][1]] };
    else fmt = { name: 'FourCC ' + Buffer.from(buf.slice(84, 88)).toString('latin1'), unsupported: true, bpp: 4 };
  } else if (bits === 8 || bits === 16 || bits === 24 || bits === 32) {
    const lum = !!(pfFlags & 0x20000);
    const hasA = !!(pfFlags & 1);
    const name = lum ? `L${bits}` : `${masks[3] || hasA ? 'RGBA' : 'RGB'}${bits}`;
    fmt = { name, bpp: bits / 8, masks, lum };
  } else fmt = { name: 'Unknown', unsupported: true, bpp: 4 };

  const offsets = []; let o = dataOffset;
  for (let l = 0; l < levels; l++) {
    const w = Math.max(1, width >> l), h = Math.max(1, height >> l);
    offsets.push(o); o += levelSize(fmt, w, h);
  }
  offsets.push(o);

  function decode(level) {
    if (fmt.unsupported) return null;
    const w = Math.max(1, width >> level), h = Math.max(1, height >> level);
    const out = new Uint8ClampedArray(w * h * 4);
    const base = offsets[level];
    if (base + levelSize(fmt, w, h) > buf.length) return null;
    if (fmt.block) {
      const bw = Math.max(1, (w + 3) >> 2), bh = Math.max(1, (h + 3) >> 2);
      let p = base;
      for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
        fmt.block.fn(buf, p); p += fmt.block.size;
        for (let py = 0; py < 4; py++) {
          const y = by * 4 + py; if (y >= h) break;
          for (let px = 0; px < 4; px++) {
            const x = bx * 4 + px; if (x >= w) break;
            const s = (py * 4 + px) * 4, t = (y * w + x) * 4;
            out[t] = tmp[s]; out[t + 1] = tmp[s + 1]; out[t + 2] = tmp[s + 2]; out[t + 3] = tmp[s + 3];
          }
        }
      }
    } else {
      const [mr, mg, mb, ma] = fmt.masks.map(maskInfo);
      const M = fmt.masks;
      const ch = (v, m, i) => (M[i] ? Math.round(((v & M[i]) >>> m.shift) * 255 / m.max) : 0);
      for (let i = 0; i < w * h; i++) {
        const q = base + i * fmt.bpp;
        let v = 0;
        for (let k = fmt.bpp - 1; k >= 0; k--) v = (v * 256 + buf[q + k]) >>> 0;
        const t = i * 4;
        if (fmt.lum) { const l = ch(v, mr, 0); out[t] = out[t + 1] = out[t + 2] = l; out[t + 3] = M[3] ? ch(v, ma, 3) : 255; }
        else { out[t] = ch(v, mr, 0); out[t + 1] = ch(v, mg, 1); out[t + 2] = ch(v, mb, 2); out[t + 3] = M[3] ? ch(v, ma, 3) : 255; }
      }
    }
    return { w, h, data: out };
  }

  // matching GTA V texture format code (null when there is none)
  let code = null;
  const FC = { DXT1: 0x31545844, DXT3: 0x33545844, DXT5: 0x35545844, ATI1: 0x31495441, ATI2: 0x32495441, BC7: 0x20374342 };
  if (pfFlags & 4) {
    const t = { [fcc('DXT1')]: FC.DXT1, [fcc('DXT2')]: FC.DXT3, [fcc('DXT3')]: FC.DXT3, [fcc('DXT4')]: FC.DXT5, [fcc('DXT5')]: FC.DXT5, [fcc('ATI1')]: FC.ATI1, [fcc('BC4U')]: FC.ATI1, [fcc('ATI2')]: FC.ATI2, [fcc('BC5U')]: FC.ATI2 };
    if (four === fcc('DX10')) {
      const g = buf.readUInt32LE(128);
      code = { 71: FC.DXT1, 72: FC.DXT1, 74: FC.DXT3, 75: FC.DXT3, 77: FC.DXT5, 78: FC.DXT5, 80: FC.ATI1, 83: FC.ATI2, 98: FC.BC7, 99: FC.BC7, 28: 32, 87: 21, 91: 21, 61: 50 }[g] || null;
    } else code = t[four] || null;
  } else if (bits === 32 && masks[0] === 0xFF0000 && masks[1] === 0xFF00 && masks[2] === 0xFF && masks[3] === 0xFF000000) code = 21;
  else if (bits === 32 && masks[0] === 0xFF && masks[1] === 0xFF00 && masks[2] === 0xFF0000 && masks[3] === 0xFF000000) code = 32;
  else if (bits === 16 && masks[0] === 0x7C00 && masks[1] === 0x3E0 && masks[2] === 0x1F && masks[3] === 0x8000) code = 25;
  else if (bits === 8 && (pfFlags & 2)) code = 28;
  else if (bits === 8 && (pfFlags & 0x20000)) code = 50;

  return { width, height, levels, format: fmt.name, unsupported: !!fmt.unsupported, decode, code, offsets, dataOffset };
}

function boxHalf(d, w, h) {
  const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), o = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    const x0 = Math.min(w - 1, x * 2), x1 = Math.min(w - 1, x * 2 + 1), y0 = Math.min(h - 1, y * 2), y1 = Math.min(h - 1, y * 2 + 1);
    for (let c = 0; c < 4; c++) {
      o[(y * nw + x) * 4 + c] = Math.round((d[(y0 * w + x0) * 4 + c] + d[(y0 * w + x1) * 4 + c] + d[(y1 * w + x0) * 4 + c] + d[(y1 * w + x1) * 4 + c]) / 4);
    }
  }
  return { w: nw, h: nh, data: o };
}

// Uncompressed BGRA8 DDS, optional full mip chain
function writeDDS(rgba, w, h, mips) {
  const chain = [{ w, h, data: rgba }];
  if (mips) while (chain[chain.length - 1].w > 1 || chain[chain.length - 1].h > 1) { const l = chain[chain.length - 1]; chain.push(boxHalf(l.data, l.w, l.h)); }
  const total = chain.reduce((a, l) => a + l.w * l.h * 4, 0);
  const b = Buffer.alloc(128 + total);
  b.writeUInt32LE(0x20534444, 0); b.writeUInt32LE(124, 4); b.writeUInt32LE(0x100F | (mips ? 0x20000 : 0), 8);
  b.writeUInt32LE(h, 12); b.writeUInt32LE(w, 16); b.writeUInt32LE(w * 4, 20); b.writeUInt32LE(chain.length, 28);
  b.writeUInt32LE(32, 76); b.writeUInt32LE(0x41, 80); b.writeUInt32LE(32, 88);
  b.writeUInt32LE(0xFF0000, 92); b.writeUInt32LE(0xFF00, 96); b.writeUInt32LE(0xFF, 100); b.writeUInt32LE(0xFF000000, 104);
  b.writeUInt32LE(mips ? 0x401008 : 0x1000, 108);
  let o = 128;
  for (const l of chain) {
    for (let i = 0; i < l.w * l.h; i++, o += 4) { b[o] = l.data[i * 4 + 2]; b[o + 1] = l.data[i * 4 + 1]; b[o + 2] = l.data[i * 4]; b[o + 3] = l.data[i * 4 + 3]; }
  }
  return b;
}

module.exports = { parseDDS, writeDDS, boxHalf, alphaTable };
