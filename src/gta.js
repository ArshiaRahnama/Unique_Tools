// Unique Tools - GTA V (legacy PC) resource files: YTD, YDD, YDR, YFT, YPT
// Layout follows the open-source gta-toolkit by Neodymium (MIT).
const zlib = require('zlib');
const { FMT } = require('./bc.js');

const RSC7 = 0x37435352;
const u32 = (b, o) => b.readUInt32LE(o);
const u16 = (b, o) => b.readUInt16LE(o);

function flagsSize(f) {
  const base = 0x2000 << (f & 0xF);
  return base / 16 * ((f >>> 27) & 1) + base / 8 * ((f >>> 26) & 1) + base / 4 * ((f >>> 25) & 1) + base / 2 * ((f >>> 24) & 1) +
    base * ((f >>> 17) & 0x7F) + base * 2 * ((f >>> 11) & 0x3F) + base * 4 * ((f >>> 7) & 0xF) + base * 8 * ((f >>> 5) & 3) + base * 16 * ((f >>> 4) & 1);
}

// bytes used by all mip levels (mip 0 = stride * height, every next level is a quarter)
function chainLength(stride, height, levels) {
  let len = stride * height, total = 0;
  for (let i = 0; i < levels; i++) { total += len; len = Math.floor(len / 4); }
  return total;
}

function load(buf, kind) {
  if (buf.length < 16) throw new Error('File is too small');
  const magic = u32(buf, 0);
  if (magic === 0x38435352) throw new Error('This is a GTA V Enhanced file (RSC8). Only the legacy PC format is supported.');
  if (magic !== RSC7) throw new Error('Not a GTA V resource file. Export it from the RPF with OpenIV first.');
  const sysFlags = u32(buf, 8), gfxFlags = u32(buf, 12);
  const sysSize = flagsSize(sysFlags), gfxSize = flagsSize(gfxFlags);
  let raw;
  try { raw = zlib.inflateRawSync(buf.subarray(16), { finishFlush: zlib.constants.Z_SYNC_FLUSH }); }
  catch (e) { throw new Error('Could not decompress the file (it may be encrypted)'); }
  const all = Buffer.alloc(sysSize + gfxSize);
  raw.copy(all, 0, 0, Math.min(raw.length, all.length));
  const sys = all.subarray(0, sysSize), gfx = all.subarray(sysSize);

  const sysOff = p => ((p >>> 28) === 5 && (p & 0x0FFFFFFF) < sys.length ? (p & 0x0FFFFFFF) : -1);
  const tdOffsets = [];
  const addTD = p => { const o = sysOff(p); if (o >= 0 && !tdOffsets.includes(o)) tdOffsets.push(o); };
  const fromShaderGroup = p => { const o = sysOff(p); if (o >= 0) addTD(u32(sys, o + 0x08)); };
  const fromDrawable = p => { const o = sysOff(p); if (o >= 0) fromShaderGroup(u32(sys, o + 0x10)); };

  switch (kind) {
    case 'ytd': tdOffsets.push(0); break;
    case 'ydr': fromDrawable(0x50000000); break;
    case 'yft': fromDrawable(u32(sys, 0x30)); break;
    case 'ypt': addTD(u32(sys, 0x20)); break;
    case 'ydd': {
      const arr = sysOff(u32(sys, 0x30)), count = u16(sys, 0x38);
      if (arr >= 0) for (let i = 0; i < count && arr + i * 8 + 4 <= sys.length; i++) fromDrawable(u32(sys, arr + i * 8));
      break;
    }
    default: throw new Error('Unknown file type');
  }

  const textures = [];
  tdOffsets.forEach((td, tdIndex) => {
    const arr = sysOff(u32(sys, td + 0x30)), count = u16(sys, td + 0x38);
    if (arr < 0) return;
    for (let i = 0; i < count && arr + i * 8 + 4 <= sys.length; i++) {
      const t = sysOff(u32(sys, arr + i * 8)); if (t < 0 || t + 0x90 > sys.length) continue;
      const width = u16(sys, t + 0x50), height = u16(sys, t + 0x52), stride = u16(sys, t + 0x56);
      const format = u32(sys, t + 0x58), levels = sys[t + 0x5D], dp = u32(sys, t + 0x70);
      if (!width || !height || !levels || (dp >>> 28) !== 6) continue;
      const dataOff = dp & 0x0FFFFFFF, dataLen = chainLength(stride, height, levels);
      if (dataOff + dataLen > gfx.length) continue;
      let name = '', np = sysOff(u32(sys, t + 0x28));
      if (np >= 0) { while (np < sys.length && sys[np] && name.length < 256) name += String.fromCharCode(sys[np++]); }
      textures.push({ name: name || `texture_${textures.length + 1}`, width, height, stride, format, levels, dataOff, dataLen, tdIndex });
    }
  });
  return { kind, header: Buffer.from(buf.subarray(0, 16)), sys, gfx, textures, dirty: false };
}

function save(c) {
  return Buffer.concat([c.header, zlib.deflateRawSync(Buffer.concat([c.sys, c.gfx]), { level: 9 })]);
}

const textureData = (c, t) => Buffer.from(c.gfx.subarray(t.dataOff, t.dataOff + t.dataLen));

function setTextureData(c, t, data) {
  if (data.length !== t.dataLen) throw new Error(`Texture data must be exactly ${t.dataLen} bytes (got ${data.length})`);
  data.copy(c.gfx, t.dataOff);
}

const formatName = code => (FMT[code] ? FMT[code].name : '0x' + code.toString(16).toUpperCase());

// a normal .dds file for a texture (what the original tool exports)
function buildDDS(t, data) {
  const f = FMT[t.format] || {};
  const dx10 = f.block === 'bc7';
  const hdr = Buffer.alloc(dx10 ? 148 : 128);
  const compressed = !!f.block;
  const level0 = compressed ? Math.max(1, (t.width + 3) >> 2) * Math.max(1, (t.height + 3) >> 2) * (f.block === 'bc1' || f.block === 'bc4' ? 8 : 16) : t.stride;
  hdr.writeUInt32LE(0x20534444, 0); hdr.writeUInt32LE(124, 4);
  hdr.writeUInt32LE(0x1007 | (t.levels > 1 ? 0x20000 : 0) | (compressed ? 0x80000 : 0x8), 8);
  hdr.writeUInt32LE(t.height, 12); hdr.writeUInt32LE(t.width, 16); hdr.writeUInt32LE(level0, 20);
  hdr.writeUInt32LE(t.levels, 28);
  hdr.writeUInt32LE(32, 76);
  const fourcc = s => s.charCodeAt(0) | (s.charCodeAt(1) << 8) | (s.charCodeAt(2) << 16) | (s.charCodeAt(3) << 24);
  if (dx10) { hdr.writeUInt32LE(4, 80); hdr.writeUInt32LE(fourcc('DX10') >>> 0, 84); hdr.writeUInt32LE(98, 128); hdr.writeUInt32LE(3, 132); hdr.writeUInt32LE(1, 140); }
  else if (compressed) { hdr.writeUInt32LE(4, 80); hdr.writeUInt32LE(t.format >>> 0, 84); }
  else {
    const spec = {
      21: [0x41, 32, 0xFF0000, 0xFF00, 0xFF, 0xFF000000], 32: [0x41, 32, 0xFF, 0xFF00, 0xFF0000, 0xFF000000],
      25: [0x41, 16, 0x7C00, 0x3E0, 0x1F, 0x8000], 28: [0x2, 8, 0, 0, 0, 0xFF], 50: [0x20000, 8, 0xFF, 0, 0, 0]
    }[t.format] || [0x41, 32, 0xFF0000, 0xFF00, 0xFF, 0xFF000000];
    hdr.writeUInt32LE(spec[0], 80); hdr.writeUInt32LE(spec[1], 88);
    for (let i = 0; i < 4; i++) hdr.writeUInt32LE(spec[2 + i] >>> 0, 92 + i * 4);
  }
  hdr.writeUInt32LE(0x1000 | (t.levels > 1 ? 0x400008 : 0), 108);
  return Buffer.concat([hdr, data]);
}

module.exports = { load, save, textureData, setTextureData, buildDDS, formatName, chainLength, flagsSize, FMT };
