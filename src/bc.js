// Unique Tools - texture encoders (BC1-BC5 and the uncompressed formats GTA V uses)
const { alphaTable } = require('./dds.js');

const q5 = v => Math.round(v * 31 / 255), q6 = v => Math.round(v * 63 / 255);
const pack565 = (r, g, b) => (q5(r) << 11) | (q6(g) << 5) | q5(b);
function unpack565(c) {
  return [Math.round(((c >> 11) & 31) * 255 / 31), Math.round(((c >> 5) & 63) * 255 / 63), Math.round((c & 31) * 255 / 31)];
}
const clamp = v => (v < 0 ? 0 : v > 255 ? 255 : v);

// fetch a 4x4 block (edge pixels are repeated) into a 64 byte array
const blk = new Uint8Array(64);
function fetch(rgba, w, h, bx, by) {
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const sx = Math.min(w - 1, bx * 4 + x), sy = Math.min(h - 1, by * 4 + y);
    const s = (sy * w + sx) * 4, d = (y * 4 + x) * 4;
    blk[d] = rgba[s]; blk[d + 1] = rgba[s + 1]; blk[d + 2] = rgba[s + 2]; blk[d + 3] = rgba[s + 3];
  }
}

// 8 byte colour block
function colorBlock(out, o, allowAlpha) {
  let transparent = false;
  if (allowAlpha) for (let i = 0; i < 16; i++) if (blk[i * 4 + 3] < 128) transparent = true;
  const idx = [];
  for (let i = 0; i < 16; i++) if (!(transparent && blk[i * 4 + 3] < 128)) idx.push(i);
  if (!idx.length) { out.writeUInt16LE(0, o); out.writeUInt16LE(0, o + 2); out.writeUInt32LE(0xFFFFFFFF, o + 4); return; }
  let mr = 0, mg = 0, mb = 0;
  for (const i of idx) { mr += blk[i * 4]; mg += blk[i * 4 + 1]; mb += blk[i * 4 + 2]; }
  mr /= idx.length; mg /= idx.length; mb /= idx.length;
  let cxx = 0, cxy = 0, cxz = 0, cyy = 0, cyz = 0, czz = 0;
  for (const i of idx) {
    const r = blk[i * 4] - mr, g = blk[i * 4 + 1] - mg, b = blk[i * 4 + 2] - mb;
    cxx += r * r; cxy += r * g; cxz += r * b; cyy += g * g; cyz += g * b; czz += b * b;
  }
  let vx = 1, vy = 1, vz = 1;
  for (let k = 0; k < 8; k++) {
    const nx = cxx * vx + cxy * vy + cxz * vz, ny = cxy * vx + cyy * vy + cyz * vz, nz = cxz * vx + cyz * vy + czz * vz;
    const l = Math.hypot(nx, ny, nz); if (l < 1e-6) break;
    vx = nx / l; vy = ny / l; vz = nz / l;
  }
  let tmin = Infinity, tmax = -Infinity;
  for (const i of idx) {
    const t = (blk[i * 4] - mr) * vx + (blk[i * 4 + 1] - mg) * vy + (blk[i * 4 + 2] - mb) * vz;
    if (t < tmin) tmin = t; if (t > tmax) tmax = t;
  }
  let q0 = pack565(clamp(mr + vx * tmax), clamp(mg + vy * tmax), clamp(mb + vz * tmax));
  let q1 = pack565(clamp(mr + vx * tmin), clamp(mg + vy * tmin), clamp(mb + vz * tmin));
  if (!transparent) { if (q0 < q1) { const t = q0; q0 = q1; q1 = t; } } else if (q0 > q1) { const t = q0; q0 = q1; q1 = t; }
  const p0 = unpack565(q0), p1 = unpack565(q1);
  let pal;
  if (!transparent && q0 > q1) pal = [p0, p1, p0.map((v, i) => Math.round((2 * v + p1[i]) / 3)), p0.map((v, i) => Math.round((v + 2 * p1[i]) / 3))];
  else pal = [p0, p1, p0.map((v, i) => Math.round((v + p1[i]) / 2))];
  let bits = 0;
  if (q0 !== q1 || transparent) {
    for (let i = 0; i < 16; i++) {
      let best = 0;
      if (transparent && blk[i * 4 + 3] < 128) best = 3;
      else {
        let bd = Infinity;
        for (let k = 0; k < pal.length; k++) {
          const d = (blk[i * 4] - pal[k][0]) ** 2 + (blk[i * 4 + 1] - pal[k][1]) ** 2 + (blk[i * 4 + 2] - pal[k][2]) ** 2;
          if (d < bd) { bd = d; best = k; }
        }
      }
      bits |= best << (2 * i);
    }
  }
  out.writeUInt16LE(q0, o); out.writeUInt16LE(q1, o + 2); out.writeUInt32LE(bits >>> 0, o + 4);
}

// 8 byte single channel block (BC3 alpha, BC4, BC5)
function alphaBlock(out, o, vals) {
  let lo = 255, hi = 0;
  for (let i = 0; i < 16; i++) { if (vals[i] < lo) lo = vals[i]; if (vals[i] > hi) hi = vals[i]; }
  const a0 = hi, a1 = lo;
  out[o] = a0; out[o + 1] = a1;
  for (let i = 2; i < 8; i++) out[o + i] = 0;
  const t = alphaTable(a0, a1);
  if (a0 === a1) return;
  for (let i = 0; i < 16; i++) {
    let best = 0, bd = Infinity;
    for (let k = 0; k < 8; k++) { const d = Math.abs(vals[i] - t[k]); if (d < bd) { bd = d; best = k; } }
    for (let b = 0; b < 3; b++) { const pos = 3 * i + b; out[o + 2 + (pos >> 3)] |= ((best >> b) & 1) << (pos & 7); }
  }
}

const chan = c => { const v = new Array(16); for (let i = 0; i < 16; i++) v[i] = blk[i * 4 + c]; return v; };

const BLOCK = {
  bc1: { size: 8, fn: (out, o) => colorBlock(out, o, true) },
  bc2: {
    size: 16,
    fn: (out, o) => {
      for (let i = 0; i < 16; i += 2) out[o + (i >> 1)] = Math.round(blk[i * 4 + 3] / 17) | (Math.round(blk[(i + 1) * 4 + 3] / 17) << 4);
      colorBlock(out, o + 8, false);
    }
  },
  bc3: { size: 16, fn: (out, o) => { alphaBlock(out, o, chan(3)); colorBlock(out, o + 8, false); } },
  bc4: { size: 8, fn: (out, o) => alphaBlock(out, o, chan(0)) },
  bc5: { size: 16, fn: (out, o) => { alphaBlock(out, o, chan(0)); alphaBlock(out, o + 8, chan(1)); } }
};

// GTA V texture formats: code -> description
const FMT = {
  0x31545844: { name: 'DXT1', block: 'bc1', enc: true },
  0x33545844: { name: 'DXT3', block: 'bc2', enc: true },
  0x35545844: { name: 'DXT5', block: 'bc3', enc: true },
  0x31495441: { name: 'ATI1 (BC4)', block: 'bc4', enc: true },
  0x32495441: { name: 'ATI2 (BC5)', block: 'bc5', enc: true },
  0x20374342: { name: 'BC7', block: 'bc7', enc: false },
  21: { name: 'A8R8G8B8', bpp: 4, enc: true },
  32: { name: 'A8B8G8R8', bpp: 4, enc: true },
  25: { name: 'A1R5G5B5', bpp: 2, enc: true },
  28: { name: 'A8', bpp: 1, enc: true },
  50: { name: 'L8', bpp: 1, enc: true }
};

function encode(fmt, rgba, w, h) {
  const f = typeof fmt === 'number' ? FMT[fmt] : fmt;
  if (!f || !f.enc) throw new Error('This texture format cannot be encoded');
  if (f.block) {
    const B = BLOCK[f.block], bw = Math.max(1, (w + 3) >> 2), bh = Math.max(1, (h + 3) >> 2);
    const out = Buffer.alloc(bw * bh * B.size);
    let o = 0;
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) { fetch(rgba, w, h, bx, by); B.fn(out, o); o += B.size; }
    return out;
  }
  const out = Buffer.alloc(w * h * f.bpp);
  for (let i = 0; i < w * h; i++) {
    const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2], a = rgba[i * 4 + 3], o = i * f.bpp;
    if (f.name === 'A8R8G8B8') { out[o] = b; out[o + 1] = g; out[o + 2] = r; out[o + 3] = a; }
    else if (f.name === 'A8B8G8R8') { out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = a; }
    else if (f.name === 'A1R5G5B5') out.writeUInt16LE(((a >= 128 ? 1 : 0) << 15) | (q5(r) << 10) | (q5(g) << 5) | q5(b), o);
    else if (f.name === 'A8') out[o] = a;
    else out[o] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return out;
}

module.exports = { FMT, encode };
