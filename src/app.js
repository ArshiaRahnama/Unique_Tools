const { ipcRenderer, webUtils, clipboard, nativeImage, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { parseDDS, writeDDS, boxHalf } = require('./src/dds.js');
const gta = require('./src/gta.js');
const bc = require('./src/bc.js');
const { T } = require('./src/i18n.js');

const $ = s => document.querySelector(s);
const IMG_EXT = ['.png', '.jpg', '.jpeg', '.bmp', '.webp'];
const GTA_EXT = ['.ytd', '.ydd', '.ydr', '.yft', '.ypt'];
const ALL_EXT = ['.dds', ...IMG_EXT, ...GTA_EXT];
const VERSION = '1.0.0';

/* ---------- state ---------- */
const items = [];
let cur = -1, mip = 0, zoom = 1, pan = { x: 0, y: 0 }, view = null;
let sortKey = null, sortDir = 1, filterText = '';
const ch = { r: true, g: true, b: true, a: true };
let S = { bg: 'checker', props: true, tile: false, fmt: 'png', scale: 1, q: 90, mips: true };
try { S = Object.assign(S, JSON.parse(localStorage.getItem('uniqueTools') || '{}')); } catch (e) { /* defaults */ }
const URLS = { site: 'https://arshiahub.ir/Tools', github: 'https://github.com/ArshiaRahnama' };
let lang = S.lang || ((navigator.language || '').toLowerCase().startsWith('fa') ? 'fa' : 'en');
const t = (k, ...a) => { let v = (T[lang] && T[lang][k]) || T.en[k] || k; a.forEach((x, i) => { v = v.split('{' + i + '}').join(x); }); return v; };
const save = () => { try { localStorage.setItem('uniqueTools', JSON.stringify(S)); } catch (e) { /* ignore */ } };

const cv = $('#cv'), ctx = cv.getContext('2d'), stage = $('#stage');
const oc = document.createElement('canvas'), octx = oc.getContext('2d');

/* ---------- helpers ---------- */
function toast(t) {
  const el = $('#toast'); el.textContent = t; el.classList.remove('hidden');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.add('hidden'), 2800);
}
const fmtSize = n => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB');
const stem = n => n.replace(/\.[^.]+$/, '');
const isPow2 = n => n > 0 && (n & (n - 1)) === 0;
const newOps = () => ({ fh: 0, fv: 0, rot: 0, inv: 0, fg: 0 });
const hasOps = o => o.fh || o.fv || o.rot || o.inv || o.fg;
const modalOpen = () => !$('#modal').classList.contains('hidden');

/* ---------- loading ---------- */
async function loadImageRGBA(buf) {
  const bmp = await createImageBitmap(new Blob([buf]));
  const c = new OffscreenCanvas(bmp.width, bmp.height), cx = c.getContext('2d');
  cx.drawImage(bmp, 0, 0);
  return { w: bmp.width, h: bmp.height, data: cx.getImageData(0, 0, bmp.width, bmp.height).data };
}

function makeGtaItem(c, t) {
  const raw = gta.buildDDS(t, gta.textureData(c, t));
  return { name: t.name, path: c.path, bytes: t.dataLen, width: t.width, height: t.height, levels: t.levels, format: gta.formatName(t.format), gta: { c, t }, raw, dds: parseDDS(raw), cache: {}, ops: newOps(), tc: {}, dirty: false };
}

function refreshGtaItem(it) {
  const { c, t } = it.gta;
  it.raw = gta.buildDDS(t, gta.textureData(c, t)); it.dds = parseDDS(it.raw); it.cache = {}; it.tc = {};
}

async function addFiles(paths) {
  let first = -1, failed = 0, lastErr = '';
  for (const p of paths) {
    const ext = path.extname(p).toLowerCase();
    const known = items.findIndex(i => i.path === p);
    if (known >= 0) { if (first < 0) first = known; continue; }
    try {
      const buf = fs.readFileSync(p);
      if (GTA_EXT.includes(ext)) {
        const c = gta.load(buf, ext.slice(1)); c.path = p;
        if (!c.textures.length) throw new Error('No textures found in ' + path.basename(p));
        if (first < 0) first = items.length;
        c.textures.forEach(tx => items.push(makeGtaItem(c, tx)));
        pushRecent(p);
        if (!S.ackGta) showGtaWarning();
        continue;
      }
      let it;
      if (ext === '.dds') {
        const d = parseDDS(buf);
        it = { name: path.basename(p), path: p, bytes: buf.length, width: d.width, height: d.height, levels: d.levels, format: d.format, dds: d, raw: buf, cache: {} };
      } else if (IMG_EXT.includes(ext)) {
        const r = await loadImageRGBA(buf);
        it = { name: path.basename(p), path: p, bytes: buf.length, width: r.w, height: r.h, levels: 1, format: ext.slice(1).toUpperCase().replace('JPEG', 'JPG'), cache: { 0: r } };
      } else { failed++; continue; }
      it.ops = newOps(); it.tc = {};
      items.push(it); pushRecent(p);
      if (first < 0) first = items.length - 1;
    } catch (e) { failed++; lastErr = e.message || String(e); }
  }
  renderList();
  if (first >= 0) select(first);
  if (failed) toast(failed === 1 && lastErr ? lastErr : t('toast.failedN', failed) + (lastErr ? ': ' + lastErr : ''));
}

function walk(dir, depth, out) {
  if (depth > 4 || out.length >= 500) return;
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, depth + 1, out);
    else if (ALL_EXT.includes(path.extname(e.name).toLowerCase()) && out.length < 500) out.push(p);
  }
}

async function openFolder() {
  const dir = await ipcRenderer.invoke('pick-folder', 'Open a folder of textures');
  if (!dir) return;
  const list = []; walk(dir, 0, list);
  if (!list.length) return toast(t('toast.noFolderTex'));
  toast(t('toast.opening', list.length));
  await addFiles(list);
}

/* ---------- decoding and edits ---------- */
function levelData(it, l) {
  if (it.cache[l] !== undefined) return it.cache[l];
  return (it.cache[l] = it.dds ? it.dds.decode(l) : null);
}

function flip(d, w, h, hz, vt) {
  const o = new Uint8ClampedArray(d.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = hz ? w - 1 - x : x, sy = vt ? h - 1 - y : y;
    const a = (y * w + x) * 4, b = (sy * w + sx) * 4;
    o[a] = d[b]; o[a + 1] = d[b + 1]; o[a + 2] = d[b + 2]; o[a + 3] = d[b + 3];
  }
  return o;
}

function rot90(d, w, h) { // clockwise
  const o = new Uint8ClampedArray(d.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = (x * h + (h - 1 - y)) * 4, b = (y * w + x) * 4;
    o[a] = d[b]; o[a + 1] = d[b + 1]; o[a + 2] = d[b + 2]; o[a + 3] = d[b + 3];
  }
  return [o, h, w];
}

function applyOps(r, o) {
  if (!hasOps(o)) return r;
  let { w, h } = r, d = new Uint8ClampedArray(r.data);
  if (o.inv || o.fg) for (let i = 0; i < d.length; i += 4) {
    if (o.inv) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; }
    if (o.fg) d[i + 1] = 255 - d[i + 1];
  }
  if (o.fh || o.fv) d = flip(d, w, h, o.fh, o.fv);
  for (let k = 0; k < o.rot; k++) [d, w, h] = rot90(d, w, h);
  return { w, h, data: d };
}

function getView(it, l) {
  const raw = levelData(it, l); if (!raw) return null;
  const k = l + '|' + JSON.stringify(it.ops);
  return it.tc[k] || (it.tc[k] = applyOps(raw, it.ops));
}

function edit(fn, refit) {
  const it = items[cur]; if (!it) return toast(t('toast.openFirst'));
  fn(it.ops); it.tc = {};
  buildMips(); draw(); if (refit) fit();
}

/* ---------- list ---------- */
function visible() {
  const q = filterText.trim().toLowerCase();
  return items.map((it, i) => i).filter(i => !q || items[i].name.toLowerCase().includes(q));
}

function renderList() {
  const box = $('#list'); box.innerHTML = '';
  for (const i of visible()) {
    const it = items[i], r = document.createElement('div');
    r.className = 'row' + (i === cur ? ' sel' : '');
    r.title = it.path;
    [it.name + (it.dirty ? '  \u2022' : '') + (hasOps(it.ops) ? '  *' : ''), fmtSize(it.bytes), String(it.levels), it.format].forEach(t => { const s = document.createElement('span'); s.textContent = t; r.appendChild(s); });
    r.onclick = () => select(i);
    box.appendChild(r);
  }
  document.querySelectorAll('#head button').forEach(b => b.classList.toggle('sorted', b.dataset.k === sortKey));
  const anyDirty = dirtyFiles().length > 0;
  ipcRenderer.send('dirty', anyDirty);
  $('#btnSave').classList.toggle('hot', anyDirty);
  $('#listEmpty').classList.toggle('hidden', items.length > 0);
  ['#btnReplace', '#btnExport', '#btnSave'].forEach(q => $(q).classList.toggle('hidden', items.length === 0));
  $('#home').classList.toggle('hidden', items.length > 0);
  $('#main').classList.toggle('hidden', items.length === 0);
}

function buildMips() {
  const it = items[cur], sel = $('#mip'); sel.innerHTML = '';
  if (!it) return;
  const sw = it.ops.rot % 2 === 1;
  for (let l = 0; l < it.levels; l++) {
    const w = Math.max(1, it.width >> l), h = Math.max(1, it.height >> l);
    const o = document.createElement('option');
    o.value = l; o.textContent = `${l}  (${sw ? h : w}\u00d7${sw ? w : h})`;
    sel.appendChild(o);
  }
  sel.value = mip;
}

function select(i) {
  cur = i; mip = 0;
  buildMips(); renderList(); draw(); fit();
}

$('#head').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const k = b.dataset.k, curItem = items[cur];
  sortDir = sortKey === k ? -sortDir : 1; sortKey = k;
  items.sort((a, c) => (typeof a[k] === 'string' ? a[k].localeCompare(c[k]) : a[k] - c[k]) * sortDir);
  cur = curItem ? items.indexOf(curItem) : -1;
  renderList();
});
$('#filter').addEventListener('input', e => { filterText = e.target.value; renderList(); });

/* ---------- drawing ---------- */
function draw() {
  const it = items[cur];
  if (!it) { cv.style.display = 'none'; view = null; updateProps(); return; }
  const msg = $('#msg');
  view = getView(it, mip);
  if (!view) {
    cv.style.display = 'none';
    msg.textContent = it.dds && it.dds.unsupported
      ? t('msg.unsupported', it.format)
      : t('msg.nodecode');
    msg.classList.remove('hidden');
    $('#sInfo').textContent = `${it.name}  \u2022  ${it.width}\u00d7${it.height}  \u2022  ${it.format}`;
    updateProps(); return;
  }
  msg.classList.add('hidden'); cv.style.display = 'block';
  const { w, h, data } = view;
  const out = new ImageData(w, h), o = out.data;
  const soloA = ch.a && !ch.r && !ch.g && !ch.b;
  for (let i = 0; i < data.length; i += 4) {
    if (soloA) { o[i] = o[i + 1] = o[i + 2] = data[i + 3]; o[i + 3] = 255; continue; }
    o[i] = ch.r ? data[i] : 0; o[i + 1] = ch.g ? data[i + 1] : 0; o[i + 2] = ch.b ? data[i + 2] : 0;
    o[i + 3] = ch.a ? data[i + 3] : 255;
  }
  oc.width = w; oc.height = h; octx.putImageData(out, 0, 0);
  const t = S.tile ? 3 : 1;
  cv.width = w * t; cv.height = h * t;
  if (S.tile) { for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) ctx.drawImage(oc, x * w, y * h); }
  else ctx.drawImage(oc, 0, 0);
  $('#sInfo').textContent = `${it.name}  \u2022  ${w}\u00d7${h}  \u2022  ${it.format}  \u2022  mip ${mip}/${it.levels - 1}`;
  applyT(); updateProps();
}

function applyT() {
  cv.style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`;
  $('#sZoom').textContent = Math.round(zoom * 100) + '%';
}

function fit() {
  if (!view) return;
  const sw = stage.clientWidth, sh = stage.clientHeight;
  zoom = Math.min(Math.min((sw * 0.9) / cv.width, (sh * 0.9) / cv.height), 16);
  pan.x = (sw - cv.width * zoom) / 2; pan.y = (sh - cv.height * zoom) / 2;
  applyT();
}
function actual() { if (!view) return; zoom = 1; pan.x = (stage.clientWidth - cv.width) / 2; pan.y = (stage.clientHeight - cv.height) / 2; applyT(); }
function zoomAt(f, cx, cy) {
  if (!view) return;
  const nz = Math.max(0.02, Math.min(64, zoom * f));
  pan.x = cx - ((cx - pan.x) / zoom) * nz; pan.y = cy - ((cy - pan.y) / zoom) * nz; zoom = nz; applyT();
}
const zoomCenter = f => zoomAt(f, stage.clientWidth / 2, stage.clientHeight / 2);

/* ---------- properties + histogram ---------- */
function updateProps() {
  const it = items[cur], dl = $('#pl'); dl.innerHTML = '';
  const hc = $('#hist'), hx = hc.getContext('2d'); hx.clearRect(0, 0, hc.width, hc.height);
  if (!it) return;
  let alpha = '-', mem = '-';
  if (view) {
    const d = view.data; let a = false;
    const bins = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
    for (let i = 0; i < d.length; i += 4) { bins[0][d[i]]++; bins[1][d[i + 1]]++; bins[2][d[i + 2]]++; if (d[i + 3] < 255) a = true; }
    alpha = a ? t('yes') : t('no');
    mem = fmtSize(view.w * view.h * 4);
    const mx = Math.max(1, ...bins.map(b => Math.max(...b.slice(1, 255))));
    hx.globalCompositeOperation = 'lighter';
    ['#ff5a4a', '#4cd964', '#3d8bff'].forEach((c, k) => {
      hx.fillStyle = c + '66'; hx.strokeStyle = c; hx.beginPath(); hx.moveTo(0, hc.height);
      for (let x = 0; x < 256; x++) hx.lineTo(x * hc.width / 255, hc.height - Math.min(1, bins[k][x] / mx) * (hc.height - 4));
      hx.lineTo(hc.width, hc.height); hx.fill(); hx.stroke();
    });
  }
  const w = view ? view.w : it.width, h = view ? view.h : it.height;
  const rows = [
    [t('p.file'), it.name], [t('p.disk'), fmtSize(it.bytes)], [t('p.format'), it.format], [t('p.dim'), `${w} \u00d7 ${h}`],
    [t('p.mips'), String(it.levels)], [t('p.pow2'), isPow2(w) && isPow2(h) ? t('yes') : t('no')],
    [t('p.alpha'), alpha], [t('p.mem'), mem], [t('p.edits'), hasOps(it.ops) ? t('yes') : t('none')]
  ];
  if (it.gta) rows.push([t('p.container'), path.basename(it.path)], [t('p.type'), it.gta.c.kind.toUpperCase()], [t('p.unsaved'), it.dirty ? t('yes') : t('no')]);
  for (const [k, v] of rows) {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = k; dd.textContent = v; dd.title = v; dl.append(dt, dd);
  }
}

/* ---------- pan, zoom, pixel readout ---------- */
stage.addEventListener('wheel', e => {
  e.preventDefault();
  const r = stage.getBoundingClientRect();
  zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top);
}, { passive: false });

let drag = null;
stage.addEventListener('mousedown', e => { drag = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; stage.classList.add('panning'); });
window.addEventListener('mouseup', () => { drag = null; stage.classList.remove('panning'); });
window.addEventListener('mousemove', e => {
  if (drag) { pan.x = drag.px + e.clientX - drag.x; pan.y = drag.py + e.clientY - drag.y; applyT(); }
  if (view && (e.target === stage || e.target === cv)) {
    const r = stage.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left - pan.x) / zoom), y = Math.floor((e.clientY - r.top - pan.y) / zoom);
    if (x >= 0 && y >= 0 && x < cv.width && y < cv.height) {
      const i = ((y % view.h) * view.w + (x % view.w)) * 4, d = view.data;
      $('#sPix').textContent = `x ${x % view.w}  y ${y % view.h}   R ${d[i]}  G ${d[i + 1]}  B ${d[i + 2]}  A ${d[i + 3]}`;
    } else $('#sPix').textContent = '';
  }
});
window.addEventListener('resize', fit);

/* ---------- toolbar ---------- */
function setChannel(k, on) { ch[k] = on; document.querySelector(`#chans [data-ch="${k}"]`).classList.toggle('on', on); draw(); }
$('#chans').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setChannel(b.dataset.ch, !ch[b.dataset.ch]); });

function setBg(v) {
  S.bg = v; save();
  document.querySelectorAll('#bgs button').forEach(x => x.classList.toggle('on', x.dataset.bg === v));
  stage.className = 'stage bg-' + v;
}
$('#bgs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setBg(b.dataset.bg); });
const cycleBg = () => setBg({ checker: 'dark', dark: 'light', light: 'checker' }[S.bg]);

function setTile(v) { S.tile = v; save(); $('#tTile').classList.toggle('on', v); draw(); fit(); }
function setProps(v) { S.props = v; save(); $('#main').classList.toggle('no-props', !v); fit(); }

$('#mip').onchange = e => { mip = +e.target.value; draw(); fit(); };
$('#zIn').onclick = () => zoomCenter(1.25);
$('#zOut').onclick = () => zoomCenter(1 / 1.25);
$('#zFit').onclick = fit;
$('#z100').onclick = actual;
$('#tTile').onclick = () => setTile(!S.tile);

/* ---------- drag & drop ---------- */
let dragDepth = 0;
window.addEventListener('dragenter', e => { e.preventDefault(); dragDepth++; document.body.classList.add('dragging'); });
window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('dragging'); } });
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => {
  e.preventDefault(); dragDepth = 0; document.body.classList.remove('dragging');
  addFiles([...e.dataTransfer.files].map(f => f.path || webUtils.getPathForFile(f)));
});

/* ---------- modals ---------- */
function showModal(title, body, buttons) {
  const m = $('#modal'); m.innerHTML = '';
  const card = document.createElement('div'); card.className = 'card';
  const h = document.createElement('h3'); h.textContent = title; card.appendChild(h);
  card.appendChild(body);
  const bt = document.createElement('div'); bt.className = 'btns';
  buttons.forEach(b => { const x = document.createElement('button'); x.textContent = b.label; if (b.primary) x.className = 'primary'; x.onclick = b.fn; bt.appendChild(x); });
  card.appendChild(bt); m.appendChild(card); m.classList.remove('hidden');
  const f = bt.querySelector('.primary') || bt.firstChild; if (f) f.focus();
}
const closeModal = () => $('#modal').classList.add('hidden');
$('#modal').addEventListener('mousedown', e => { if (e.target.id === 'modal') closeModal(); });

function table(rows) {
  const t = document.createElement('table');
  rows.forEach(([a, b]) => { const tr = document.createElement('tr'); [a, b].forEach(x => { const td = document.createElement('td'); td.textContent = x; tr.appendChild(td); }); t.appendChild(tr); });
  return t;
}

function showShortcuts() {
  showModal(t('sc.title'), table([
    [t('sc.open'), 'Ctrl+O'], [t('sc.openFolder'), 'Ctrl+Shift+O'], [t('sc.save'), 'Ctrl+S'], [t('sc.saveAs'), 'Ctrl+Shift+S'],
    [t('sc.replace'), 'Ctrl+R'], [t('sc.export'), 'Ctrl+E'], [t('sc.convertAll'), 'Ctrl+Shift+E'], [t('sc.copy'), 'Ctrl+C'],
    [t('sc.flip'), 'H / V'], [t('sc.rotate'), 'R'], [t('sc.invert'), 'I'], [t('sc.flipG'), 'G'], [t('sc.reset'), 'Ctrl+Z'],
    [t('sc.channels'), '1 2 3 4'], [t('sc.fit'), 'F / 0'], [t('sc.tile'), 'T'], [t('sc.props'), 'P'], [t('sc.bg'), 'B'],
    [t('sc.nav'), 'Down / Up'], [t('sc.remove'), 'Delete'], [t('sc.lang'), 'Ctrl+Shift+L']
  ]), [{ label: t('dlg.close'), primary: true, fn: closeModal }]);
}

function showAbout() {
  const b = document.createElement('div');
  const p1 = document.createElement('p'); p1.textContent = t('about.version', VERSION);
  const p2 = document.createElement('p'); p2.textContent = t('about.text');
  b.append(p1, p2, table([[t('about.by'), 'Arshia Rahnama'], [t('about.site'), 'arshiahub.ir/Tools'], [t('about.github'), 'github.com/ArshiaRahnama']]));
  showModal('Unique Tools', b, [
    { label: 'arshiahub.ir/Tools', fn: () => shell.openExternal(URLS.site) },
    { label: 'GitHub', fn: () => shell.openExternal(URLS.github) },
    { label: t('dlg.close'), primary: true, fn: closeModal }
  ]);
}

function showGtaWarning() {
  const b = document.createElement('div');
  [t('warn.1'), t('warn.2')].forEach(t => { const p = document.createElement('p'); p.textContent = t; b.appendChild(p); });
  showModal(t('warn.title'), b, [{ label: t('dlg.understand'), primary: true, fn: () => { S.ackGta = true; save(); closeModal(); } }]);
}

function exportDialog(batch) {
  return new Promise(res => {
    const f = document.createElement('div'); f.className = 'f';
    const row = (label, el) => { const l = document.createElement('label'); l.textContent = label; f.append(l, el); };
    const sel = (opts, val) => { const s = document.createElement('select'); opts.forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; s.appendChild(o); }); s.value = val; return s; };
    const fmt = sel([['png', 'PNG'], ['jpg', 'JPG'], ['webp', 'WebP'], ['dds', t('ex.dds')]], S.fmt);
    const scale = sel([['1', '100%'], ['2', '200%'], ['0.5', '50%'], ['0.25', '25%'], ['0.125', '12.5%']], String(S.scale));
    const q = document.createElement('input'); q.type = 'range'; q.min = 40; q.max = 100; q.value = S.q;
    const mips = document.createElement('input'); mips.type = 'checkbox'; mips.checked = S.mips;
    row(t('ex.format'), fmt); row(t('ex.size'), scale); row(t('ex.quality'), q); row(t('ex.mips'), mips);
    const sync = () => { q.disabled = fmt.value === 'png' || fmt.value === 'dds'; mips.disabled = fmt.value !== 'dds'; };
    fmt.onchange = sync; sync();
    showModal(batch ? t('ex.titleAll') : t('ex.title'), f, [
      { label: t('dlg.cancel'), fn: () => { closeModal(); res(null); } },
      { label: t('dlg.continue'), primary: true, fn: () => {
        S.fmt = fmt.value; S.scale = +scale.value; S.q = +q.value; S.mips = mips.checked; save(); closeModal();
        res({ fmt: S.fmt, scale: S.scale, q: S.q, mips: S.mips });
      } }
    ]);
  });
}

/* ---------- export ---------- */
async function encode(v, o) {
  let { w, h, data } = v;
  const nw = Math.max(1, Math.round(w * o.scale)), nh = Math.max(1, Math.round(h * o.scale));
  if (nw !== w || nh !== h) {
    const s = new OffscreenCanvas(w, h); s.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data), w, h), 0, 0);
    const d = new OffscreenCanvas(nw, nh), dx = d.getContext('2d');
    dx.imageSmoothingEnabled = true; dx.imageSmoothingQuality = 'high'; dx.drawImage(s, 0, 0, nw, nh);
    data = dx.getImageData(0, 0, nw, nh).data;
  }
  if (o.fmt === 'dds') return writeDDS(data, nw, nh, o.mips);
  const src = new OffscreenCanvas(nw, nh); src.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data), nw, nh), 0, 0);
  const c = new OffscreenCanvas(nw, nh), x = c.getContext('2d');
  if (o.fmt === 'jpg') { x.fillStyle = '#ffffff'; x.fillRect(0, 0, nw, nh); }
  x.drawImage(src, 0, 0);
  const type = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[o.fmt];
  const blob = await c.convertToBlob({ type, quality: o.q / 100 });
  return Buffer.from(await blob.arrayBuffer());
}

async function exportCurrent() {
  if (!view) return toast(t('toast.openFirst'));
  const it = items[cur], o = await exportDialog(false); if (!o) return;
  const p = await ipcRenderer.invoke('pick-save', stem(it.name) + (mip ? `_mip${mip}` : '') + '.' + o.fmt, o.fmt);
  if (!p) return;
  fs.writeFileSync(p, await encode(view, o));
  toast(t('toast.saved', path.basename(p)));
}

async function exportView() {
  if (!view) return toast(t('toast.openFirst'));
  const it = items[cur];
  const p = await ipcRenderer.invoke('pick-save', stem(it.name) + '_view.png', 'png'); if (!p) return;
  const blob = await new Promise(r => oc.toBlob(r, 'image/png'));
  fs.writeFileSync(p, Buffer.from(await blob.arrayBuffer()));
  toast(t('toast.saved', path.basename(p)));
}

async function convertAll() {
  if (!items.length) return toast(t('toast.openSome'));
  const o = await exportDialog(true); if (!o) return;
  const dir = await ipcRenderer.invoke('pick-folder', 'Choose the output folder'); if (!dir) return;
  let ok = 0;
  for (let i = 0; i < items.length; i++) {
    const v = getView(items[i], 0); if (!v) continue;
    toast(t('toast.converting', i + 1, items.length));
    await new Promise(r => setTimeout(r, 0));
    fs.writeFileSync(path.join(dir, stem(items[i].name) + '.' + o.fmt), await encode(v, o)); ok++;
  }
  toast(t('toast.converted', ok, items.length));
}

async function copyImage() {
  if (!view) return toast(t('toast.openFirst'));
  const blob = await new Promise(r => oc.toBlob(r, 'image/png'));
  clipboard.writeImage(nativeImage.createFromBuffer(Buffer.from(await blob.arrayBuffer())));
  toast(t('toast.copied'));
}

function removeCurrent() {
  if (cur < 0) return;
  items.splice(cur, 1); cur = Math.min(cur, items.length - 1); view = null;
  renderList();
  if (cur >= 0) select(cur); else { draw(); $('#mip').innerHTML = ''; $('#msg').classList.add('hidden'); $('#sInfo').textContent = t('st.none'); $('#sPix').textContent = ''; }
}
function clearAll() { items.length = 0; cur = -1; view = null; renderList(); draw(); $('#mip').innerHTML = ''; $('#msg').classList.add('hidden'); $('#sInfo').textContent = t('st.none'); $('#sPix').textContent = ''; }

function step(d) {
  const v = visible(); if (!v.length) return;
  const p = v.indexOf(cur), n = v[Math.max(0, Math.min(v.length - 1, (p < 0 ? 0 : p + d)))];
  if (n !== cur) select(n);
}

const openWith = async mode => addFiles(await ipcRenderer.invoke('pick-files', mode));
const openFiles = () => openWith('all');
const openGta = () => openWith('gta');
const rotate = () => edit(o => { o.rot = (o.rot + 1) % 4; }, true);
const resetEdits = () => edit(o => Object.assign(o, newOps()), true);

/* ---------- GTA V editing ---------- */
const dirtyFiles = () => [...new Set(items.filter(i => i.gta && i.gta.c.dirty).map(i => i.gta.c))];

function confirmBox(title, text, ok) {
  return new Promise(res => {
    const p = document.createElement('p'); p.textContent = text;
    showModal(title, p, [{ label: t('dlg.cancel'), fn: () => { closeModal(); res(false); } }, { label: ok, primary: true, fn: () => { closeModal(); res(true); } }]);
  });
}

function resizeRGBA(r, w, h) {
  const s = new OffscreenCanvas(r.w, r.h); s.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.data), r.w, r.h), 0, 0);
  const d = new OffscreenCanvas(w, h), x = d.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, w, h);
  return { w, h, data: x.getImageData(0, 0, w, h).data };
}

async function loadSource(p) {
  const buf = fs.readFileSync(p), ext = path.extname(p).toLowerCase();
  if (ext === '.dds') { const d = parseDDS(buf); return { d, buf, rgba: d.unsupported ? null : d.decode(0) }; }
  return { rgba: await loadImageRGBA(buf) };
}

// returns the exact bytes the texture needs (same size, format and mip count as before)
function buildTextureData(t, src) {
  const d = src.d;
  if (d && d.code === t.format && d.width === t.width && d.height === t.height && d.levels >= t.levels) {
    const slice = src.buf.subarray(d.offsets[0], d.offsets[t.levels]);
    if (slice.length === t.dataLen) return { data: Buffer.from(slice), mode: 'copied' };
  }
  const f = bc.FMT[t.format];
  if (!f || !f.enc) throw new Error(`${gta.formatName(t.format)} can only be replaced by a DDS with the same format, size and mip count`);
  let base = src.rgba;
  if (!base) throw new Error('The replacement file could not be decoded');
  const resized = base.w !== t.width || base.h !== t.height;
  if (resized) base = resizeRGBA(base, t.width, t.height);
  const parts = []; let cur = base, want = t.stride * t.height;
  for (let i = 0; i < t.levels; i++) {
    let enc = bc.encode(f, cur.data, cur.w, cur.h);
    if (enc.length !== want) { const fit = Buffer.alloc(want); enc.copy(fit, 0, 0, Math.min(want, enc.length)); enc = fit; }
    parts.push(enc); want = Math.floor(want / 4);
    if (i + 1 < t.levels) cur = boxHalf(cur.data, cur.w, cur.h);
  }
  return { data: Buffer.concat(parts), mode: resized ? 'resized' : 'converted' };
}

async function replaceItem(it, p) {
  const src = await loadSource(p);
  const r = buildTextureData(it.gta.t, src);
  gta.setTextureData(it.gta.c, it.gta.t, r.data);
  refreshGtaItem(it); it.dirty = true; it.gta.c.dirty = true;
  return r.mode;
}

async function replaceCurrent() {
  const it = items[cur];
  if (!it || !it.gta) return toast(t('toast.selectGta'));
  const p = await ipcRenderer.invoke('pick-one', 'Replace ' + it.name); if (!p) return;
  try { const mode = await replaceItem(it, p); renderList(); draw(); toast(t('toast.replaced', it.name, t('mode.' + mode))); }
  catch (e) { toast(e.message); }
}

async function importFolder() {
  if (!items.some(i => i.gta)) return toast(t('toast.openGtaFirst'));
  const dir = await ipcRenderer.invoke('pick-folder', 'Folder with replacement textures'); if (!dir) return;
  const files = fs.readdirSync(dir).filter(n => ['.dds', '.png', '.jpg', '.jpeg', '.bmp', '.webp'].includes(path.extname(n).toLowerCase()));
  let ok = 0, bad = 0;
  for (const it of items.filter(i => i.gta)) {
    const f = files.find(n => stem(n).toLowerCase() === it.name.toLowerCase()); if (!f) continue;
    try { await replaceItem(it, path.join(dir, f)); ok++; } catch (e) { bad++; }
  }
  renderList(); draw();
  toast(t('toast.replacedN', ok) + (bad ? t('toast.failedSome', bad) : ''));
}

async function saveGta(asNew) {
  const it = items[cur];
  if (!it || !it.gta) return toast(t('toast.selectGta'));
  const c = it.gta.c; let target = c.path;
  if (asNew) { target = await ipcRenderer.invoke('pick-save', path.basename(c.path), c.kind); if (!target) return; }
  else if (!(await confirmBox(t('dlg.saveTitle', path.basename(c.path)), t('dlg.saveText', path.basename(c.path)), t('dlg.save')))) return;
  try {
    const out = gta.save(c);
    if (!asNew) { const bak = c.path + '.bak'; if (!fs.existsSync(bak)) fs.copyFileSync(c.path, bak); }
    fs.writeFileSync(target, out);
    c.path = target; c.dirty = false;
    items.forEach(i => { if (i.gta && i.gta.c === c) { i.dirty = false; i.path = target; } });
    renderList(); updateProps(); toast(t('toast.saved', path.basename(target)));
  } catch (e) { toast(t('toast.saveFail', e.message)); }
}
const saveOrExport = () => (items[cur] && items[cur].gta ? saveGta(false) : exportCurrent());

async function exportRaw() {
  const it = items[cur];
  if (!it || !it.raw) return toast(t('toast.noRaw'));
  const p = await ipcRenderer.invoke('pick-save', stem(it.name) + '.dds', 'dds'); if (!p) return;
  fs.writeFileSync(p, it.raw); toast(t('toast.saved', path.basename(p)));
}

async function exportAllRaw() {
  const list = items.filter(i => i.raw);
  if (!list.length) return toast(t('toast.openGtaOrDds'));
  const dir = await ipcRenderer.invoke('pick-folder', 'Choose the output folder'); if (!dir) return;
  const used = new Set();
  for (const it of list) {
    const n = stem(it.name); let f = n, k = 2;
    while (used.has(f.toLowerCase())) f = n + '_' + k++;
    used.add(f.toLowerCase()); fs.writeFileSync(path.join(dir, f + '.dds'), it.raw);
  }
  toast(t('toast.exported', list.length));
}

/* ---------- menus ---------- */
function menuDefs() {
  return {
    file: [
      [t('mi.open'), 'Ctrl+O', openFiles], [t('mi.openFolder'), 'Ctrl+Shift+O', openFolder], null,
      [t('mi.save'), 'Ctrl+S', () => saveGta(false)], [t('mi.saveAs'), 'Ctrl+Shift+S', () => saveGta(true)], null,
      [t('mi.export'), 'Ctrl+E', exportCurrent], [t('mi.exportRaw'), '', exportRaw], [t('mi.exportAllRaw'), '', exportAllRaw],
      [t('mi.exportView'), '', exportView], [t('mi.convertAll'), 'Ctrl+Shift+E', convertAll], null,
      [t('mi.remove'), 'Del', removeCurrent], [t('mi.clear'), '', clearAll], null, [t('mi.exit'), 'Alt+F4', () => window.close()]
    ],
    edit: [
      [t('mi.replace'), 'Ctrl+R', replaceCurrent], [t('mi.importFolder'), '', importFolder], null,
      [t('mi.copy'), 'Ctrl+C', copyImage], null,
      [t('mi.flipH'), 'H', () => edit(o => { o.fh ^= 1; })], [t('mi.flipV'), 'V', () => edit(o => { o.fv ^= 1; })],
      [t('mi.rotate'), 'R', rotate], [t('mi.invert'), 'I', () => edit(o => { o.inv ^= 1; })],
      [t('mi.flipG'), 'G', () => edit(o => { o.fg ^= 1; })], null, [t('mi.reset'), 'Ctrl+Z', resetEdits]
    ],
    view: [
      [t('mi.fit'), 'F', fit], [t('mi.actual'), '0', actual], [t('mi.zoomIn'), '', () => zoomCenter(1.25)], [t('mi.zoomOut'), '', () => zoomCenter(1 / 1.25)], null,
      [t('mi.tile'), 'T', () => setTile(!S.tile), () => S.tile], [t('mi.props'), 'P', () => setProps(!S.props), () => S.props], [t('mi.bg'), 'B', cycleBg]
    ],
    help: [
      [t('mi.shortcuts'), 'F1', showShortcuts], [t('mi.about'), '', showAbout], null,
      [t('mi.website'), 'arshiahub.ir/Tools', () => shell.openExternal(URLS.site)], [t('mi.github'), 'ArshiaRahnama', () => shell.openExternal(URLS.github)]
    ]
  };
}
let MENUS = menuDefs();

let openMenu = null;
function closeMenus() { document.querySelectorAll('.dd').forEach(d => d.remove()); document.querySelectorAll('.menus button.open').forEach(b => b.classList.remove('open')); openMenu = null; }
function openMenuFor(name, holder) {
  closeMenus(); openMenu = name;
  holder.querySelector('button').classList.add('open');
  const dd = document.createElement('div'); dd.className = 'dd';
  MENUS[name].forEach(m => {
    if (!m) { const sp = document.createElement('div'); sp.className = 'sep'; dd.appendChild(sp); return; }
    const it = document.createElement('div'); it.className = 'it' + (m[3] && m[3]() ? ' chk' : '');
    const a = document.createElement('span'); a.textContent = m[0]; const k = document.createElement('small'); k.textContent = m[1];
    it.append(a, k); it.onclick = () => { closeMenus(); m[2](); }; dd.appendChild(it);
  });
  holder.appendChild(dd);
}
const menus = $('#menus');
function buildMenus() {
  closeMenus(); menus.innerHTML = ''; MENUS = menuDefs();
  Object.keys(MENUS).forEach(name => {
    const h = document.createElement('div'); h.className = 'm';
    const b = document.createElement('button'); b.textContent = t('menu.' + name); h.appendChild(b);
    b.onclick = e => { e.stopPropagation(); openMenu === name ? closeMenus() : openMenuFor(name, h); };
    b.onmouseenter = () => { if (openMenu && openMenu !== name) openMenuFor(name, h); };
    menus.appendChild(h);
  });
}
document.addEventListener('mousedown', e => { if (!e.target.closest('.menus')) closeMenus(); });

$('#btnOpen').onclick = openFiles;
$('#btnExport').onclick = exportCurrent;
$('#btnReplace').onclick = replaceCurrent;
$('#btnSave').onclick = () => saveGta(false);

/* ---------- keyboard ---------- */
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeMenus(); if (modalOpen()) closeModal(); return; }
  if (modalOpen() || e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (e.ctrlKey) {
    if (k === 'o') { e.preventDefault(); e.shiftKey ? openFolder() : openFiles(); }
    else if (k === 's') { e.preventDefault(); e.shiftKey ? saveGta(true) : saveOrExport(); }
    else if (k === 'e') { e.preventDefault(); e.shiftKey ? convertAll() : exportCurrent(); }
    else if (k === 'r') { e.preventDefault(); replaceCurrent(); }
    else if (k === 'c') { e.preventDefault(); copyImage(); }
    else if (k === 'z') { e.preventDefault(); resetEdits(); }
    else if (k === 'l' && e.shiftKey) { e.preventDefault(); setLang(lang === 'fa' ? 'en' : 'fa'); }
    return;
  }
  if (e.key === 'Delete') removeCurrent();
  else if (e.key === 'ArrowDown') { e.preventDefault(); step(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
  else if (e.key === 'F1') showShortcuts();
  else if ('1234'.includes(k) && k.length === 1) setChannel('rgba'[+k - 1], !ch['rgba'[+k - 1]]);
  else if (k === 'f') fit();
  else if (k === '0') actual();
  else if (k === 't') setTile(!S.tile);
  else if (k === 'p') setProps(!S.props);
  else if (k === 'b') cycleBg();
  else if (k === 'h') edit(o => { o.fh ^= 1; });
  else if (k === 'v') edit(o => { o.fv ^= 1; });
  else if (k === 'r') rotate();
  else if (k === 'i') edit(o => { o.inv ^= 1; });
  else if (k === 'g') edit(o => { o.fg ^= 1; });
});

/* ---------- home + language ---------- */
function pushRecent(p) { S.recent = [p, ...(S.recent || []).filter(x => x !== p)].slice(0, 6); save(); }

function renderHome() {
  const loc = lang === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US';
  $('#dateText').textContent = new Intl.DateTimeFormat(loc, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date());
  const ul = $('#recent'); ul.innerHTML = '';
  const list = (S.recent || []).filter(Boolean);
  $('#recentEmpty').classList.toggle('hidden', list.length > 0);
  $('#recentClear').classList.toggle('hidden', !list.length);
  list.forEach(p => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.className = 'rec'; b.title = p;
    const n = document.createElement('span'); n.className = 'rn'; n.textContent = path.basename(p); n.dir = 'ltr';
    const d = document.createElement('span'); d.className = 'rd'; d.textContent = path.dirname(p);
    b.append(n, d);
    b.onclick = () => {
      if (!fs.existsSync(p)) { S.recent = S.recent.filter(x => x !== p); save(); renderHome(); return toast(t('toast.missing')); }
      addFiles([p]);
    };
    li.appendChild(b); ul.appendChild(li);
  });
}

function applyLang() {
  document.documentElement.lang = lang;
  document.body.classList.toggle('fa', lang === 'fa');
  document.querySelectorAll('[data-i]').forEach(el => { el.textContent = t(el.dataset.i); });
  document.querySelectorAll('[data-ip]').forEach(el => { el.placeholder = t(el.dataset.ip); });
  document.querySelectorAll('[data-it]').forEach(el => { el.title = t(el.dataset.it); el.setAttribute('aria-label', t(el.dataset.it)); });
  $('#langEn').setAttribute('aria-pressed', String(lang === 'en'));
  $('#langFa').setAttribute('aria-pressed', String(lang === 'fa'));
  buildMenus(); renderHome(); renderList(); updateProps();
  if (cur < 0) $('#sInfo').textContent = t('st.none');
  else if (!view) draw();
  else $('#sInfo').textContent = $('#sInfo').textContent;
}

function setLang(l) { lang = l; S.lang = l; save(); applyLang(); }
$('#langEn').onclick = () => setLang('en');
$('#langFa').onclick = () => setLang('fa');

document.querySelectorAll('[data-url]').forEach(b => { b.onclick = () => shell.openExternal(b.dataset.url); });
$('#hOpen').onclick = openFiles;
$('#hGta').onclick = openGta;
$('#hFolder').onclick = openFolder;
$('#recentClear').onclick = () => { S.recent = []; save(); renderHome(); };
setInterval(() => { if (!$('#home').classList.contains('hidden')) renderHome(); }, 60000);

/* ---------- init ---------- */
setBg(S.bg);
$('#main').classList.toggle('no-props', !S.props);
$('#tTile').classList.toggle('on', S.tile);
applyLang();
draw();
