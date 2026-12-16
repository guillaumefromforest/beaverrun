/* Operation North Pole — core engine: state, sprites, rendering, verbs, parser, dialogue, hints.
   Rooms and story in story.js, mini-games in minis.js, the map (flight and walk) in flight.js. */
'use strict';

const CFG = {
  storybookUrl: 'https://www.forest.app/',   // TODO: storybook URL once the landing page is live
  landingUrl: 'https://www.forest.app/',     // TODO: Very Forest Holidays landing page URL
  hintGlowMs: 45000,
  P: 6                                       // canvas pixels per sprite pixel, the same for every character
};
const W = 1920, H = 1080;
const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = a => a[Math.floor(Math.random() * a.length)];
const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
const isCoarse = matchMedia('(pointer: coarse)').matches;
const FONT_T = '"Press Start 2P", monospace', FONT_X = '"VT323", monospace';

/* ---------- Assets ---------- */
const SPR = {}, ICON = {}, IMG = {};
const ICONS = ['magnifier', 'register', 'cocoa', 'ladder', 'map', 'notebook', 'goggles', 'present', 'hammer'];
let CUTS = null;
const CUTS_FALLBACK = {"intro":{"lines":["Who checks the lists?","Who's been naughty or nice?","The beaver does, with his team."]},"levels":[{"title":"The Lists","advent_day":18,"clue":"300 letters come from one address: a hollow tree.","lines":["300 letters came from one address.","It's a hollow tree in the forest.","Find the doubles!"]},{"title":"Naughty or Nice","advent_day":19,"clue":"A brand-new name tops the nice list. Its address is the hollow tree.","lines":["A new name tops the nice list.","Nobody has ever seen it.","Check every name!"]},{"title":"The Wishes","advent_day":21,"clue":"All fifty tiny wishes were sent from the hollow tree.","lines":["Fifty tiny wishes make one big train.","Spot the pattern!","Open the case."]},{"title":"Know Your Chimney","advent_day":22,"clue":"A cottage has 23 chimneys, and every pipe runs to the hollow tree.","lines":["This house has 23 chimneys.","It's not a castle.","Check every address!"]}],"boss":{"title":"Christmas Eve","advent_day":24,"lines":["It is Christmas Eve.","Every clue leads to the hollow tree.","Follow the paw prints!"]},"ending":{"lines":["Raccoon, I know you're there.","You've been busy this year. That's five gaps you found.","Yep. Better than last year, and new ones too!","Why don't you come work for us instead? You'll get honestly earned chocolate, and you can keep the hat."],"closing":["Christmas is a critical operation.","At the North Pole, it runs on Forest."]}};
function loadImg(src) { return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
async function loadAll() {
  const meta = await fetch('sprites2/meta.json').then(r => r.json());
  const jobs = [VFHScenes.load('./'), document.fonts ? Promise.all([document.fonts.load('16px "Press Start 2P"'), document.fonts.load('40px "VT323"')]).catch(() => {}) : null];
  for (const [n, m] of Object.entries(meta)) if (n !== 'icons') jobs.push(loadImg('sprites2/' + n + '.png').then(i => { SPR[n] = Object.assign({ img: i }, m); }));
  for (const n of ICONS) jobs.push(loadImg('sprites2/icon-' + n + '.png').then(i => { ICON[n] = i; }));
  jobs.push(loadImg('sprites2/ladder-seg.png').then(i => { SPR['ladder-seg'] = { img: i, w: 28, h: 20, n: 1 }; }));
  jobs.push(loadImg('scenes/mailroom-desk.png').then(i => { IMG.mailDesk = i; }));
  jobs.push(loadImg('scenes/warehouse-table.png').then(i => { IMG.wareTable = i; }));
  jobs.push(loadImg('scenes/map-walk.png').then(i => { IMG.walk = i; }));
  jobs.push(loadImg('scenes/opsroom-desk.png').then(i => { IMG.desk = i; }));
  jobs.push(loadImg('scenes/map.png').then(i => { IMG.map = i; }));
  jobs.push(fetch('cutscenes.json').then(r => r.json()).then(j => { CUTS = j; }).catch(() => { CUTS = CUTS_FALLBACK; }));
  await Promise.all(jobs);
  if (!CUTS) CUTS = CUTS_FALLBACK;
}

/* ---------- Sprites ---------- */
function sprSize(name, p) { const s = SPR[name]; p = p || CFG.P; return s ? [s.w * p, s.h * p] : [0, 0]; }
function sprRect(name, cx, foot, p) { const [w, h] = sprSize(name, p); return [cx - w / 2, foot - h, w, h]; }
function drawSpr(c, name, frame, cx, foot, flip, p, dy) {
  const s = SPR[name]; if (!s || !s.img) return; p = p || CFG.P;
  const f = ((frame % s.n) + s.n) % s.n, w = s.w * p, h = s.h * p, x = Math.round(cx - w / 2), y = Math.round(foot - h + (dy || 0));
  c.save(); c.imageSmoothingEnabled = false;
  if (flip) { c.translate(x + w, 0); c.scale(-1, 1); c.drawImage(s.img, f * s.w, 0, s.w, s.h, 0, y, w, h); }
  else c.drawImage(s.img, f * s.w, 0, s.w, s.h, x, y, w, h);
  c.restore();
}
function animFrame(seq, fps, t, phase) { return seq[Math.floor(t * fps + (phase || 0)) % seq.length]; }
function drawIcon(c, id, x, y, scale) { const i = ICON[id]; if (!i) return; c.imageSmoothingEnabled = false; c.drawImage(i, Math.round(x), Math.round(y), i.width * scale, i.height * scale); }
function iconRect(id, x, y, scale) { const i = ICON[id]; return i ? [x, y, i.width * scale, i.height * scale] : [x, y, 60, 60]; }

/* ---------- Ladder: drawn from the same pixels as the climbing beaver, so rails and rungs line up ---------- */
const LADDER = { pitch: 120, rail: 96, w: 168 };
function drawLadder(c, cx, base, top) {
  const seg = SPR['ladder-seg'] && SPR['ladder-seg'].img; if (!seg) return;
  const P = CFG.P, phase = base - 52 * P + 3 * P; let y = phase; while (y > top) y -= LADDER.pitch;
  c.save(); c.beginPath(); c.rect(cx - LADDER.rail - 4, top, LADDER.w + 8, base - top); c.clip(); c.imageSmoothingEnabled = false;
  for (; y < base; y += LADDER.pitch) c.drawImage(seg, Math.round(cx - LADDER.rail), Math.round(y), 28 * P, 20 * P);
  c.restore();
}
async function climb(cx, steps, dir) {
  const b = S.beaver; b.pose = 'climb'; b.x = cx; b.walking = false;
  for (let i = 0; i < steps; i++) { await sleep(260); b.cf = (b.cf + 1) % 2; b.foot += dir * LADDER.pitch; }
  await sleep(220);
}

/* ---------- State ---------- */
let S;
function freshState() {
  return {
    room: 'rooftops', day: 18, chapter: 'title', flags: {}, inv: [], clues: [],
    verb: null, item: null, hover: null, busy: false, block: 0,
    beaver: { x: 300, foot: 1040, facing: 1, walking: false, visible: false, pose: null, path: [], cf: 0 },
    start: 0, lastProgress: performance.now(), hintKey: '', hintLvl: 0, wrong: 0,
    mode: 'room', mini: null, paws: null, teach: null, sceneOverride: null, overlayDraw: null
  };
}
S = freshState();
const has = id => S.inv.includes(id);
function flag(k, v) { if (v === undefined) return !!S.flags[k]; S.flags[k] = v; }
function progress() { S.lastProgress = performance.now(); S.wrong = 0; $('#hintBtn').classList.remove('glow'); }

/* ---------- Items ---------- */
const ITEMS = {
  notebook: { name: 'notebook', read: 1, syn: ['notebook', 'note book', 'notes', 'carnet', 'notepad', 'calepin', 'cahier', 'clues'], look: () => openBook() },
  cocoa: { name: 'cocoa mug', syn: ['cocoa mug', 'cocoa', 'mug', 'cup', 'hot chocolate', 'chocolate', 'chocolat', 'tasse', 'cacao'], look: 'Hot cocoa. Still warm. Someone sleepy would love it.', use: 'You could drink it. But someone will need it more.' },
  magnifier: { name: 'magnifier', syn: ['magnifier', 'magnifying glass', 'glass', 'lens', 'loupe'], look: 'The magnifier: the round glass that makes things bigger.' },
  register: { name: 'register', syn: ['register', 'registre', 'book', 'binder', 'livre', 'classeur'], look: 'The register: a big book with the name of every real child.' },
  ladder: { name: 'ladder', syn: ['ladder', 'echelle', 'escabeau'], look: 'A wooden ladder. Good for high places.' },
  map: { name: 'map', syn: ['map', 'wall map', 'carte', 'plan'], look: 'The North Pole map, off the wall. The seagulls fly by it.' },
  hammer: { name: 'hammer', syn: ['hammer', 'marteau', 'mallet'], look: 'A hammer. Good for nails, in and out.', use: 'You tap the air. Tap, tap. Use it on something with nails.' },
  goggles: { name: 'goggles', syn: ['goggles', 'infrared goggles', 'glasses', 'lunettes', 'lunettes infrarouges', 'infrared'], look: 'Infrared goggles. With them, you see warm things under the snow.', use: 'You put them on. Everything turns red. Nothing warm here. You take them off.' }
};
function giveItem(id) { if (!has(id)) S.inv.push(id); renderInv(); pulseSlot(id); }
function pulseSlot(id, ms) { const s = document.querySelector(`.slot[data-id="${id}"]`); if (s) { s.classList.add('teach'); setTimeout(() => s.classList.remove('teach'), ms || 2200); } }
function dropItem(id) { S.inv = S.inv.filter(i => i !== id); if (S.item === id) S.item = null; renderInv(); }

/* ---------- Canvas & layout ---------- */
const view = $('#view'), ctx = view.getContext('2d');
const stage = $('#stage');
function fitStage() {
  const wrap = $('#stageWrap'), cs = getComputedStyle(wrap);
  const aw = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  let ah = wrap.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 16;
  if (matchMedia('(orientation: portrait) and (max-width: 700px)').matches) ah = aw * 9 / 16;
  let w = aw - 24, h = w * 9 / 16; if (h > ah) { h = ah; w = h * 16 / 9; }
  w = Math.max(200, Math.floor(w)); h = Math.floor(w * 9 / 16);
  stage.style.width = w + 'px'; stage.style.height = h + 'px';
  stage.style.setProperty('--u', (w / 100) + 'px');
}
addEventListener('resize', fitStage); new ResizeObserver(fitStage).observe($('#stageWrap'));

function plaque(text, r, arrow) {
  const [x, y, w, h] = r;
  ctx.fillStyle = '#2a1608'; ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#c3844c'); g.addColorStop(1, '#8a5229');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#e0a76d'; ctx.fillRect(x, y, w, 4); ctx.fillStyle = '#5b3318'; ctx.fillRect(x, y + h - 5, w, 5);
  ctx.fillStyle = '#3b1f0c'; [[x + 8, y + 10], [x + w - 14, y + 10]].forEach(([a, b]) => ctx.fillRect(a, b, 6, 6));
  ctx.font = `22px ${FONT_T}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  const label = arrow === 'L' ? '◀ ' + text : arrow === 'R' ? text + ' ▶' : text;
  ctx.fillStyle = '#3b1f0c'; ctx.fillText(label, x + w / 2, y + h / 2 + 4);
  ctx.fillStyle = '#fff3dc'; ctx.fillText(label, x + w / 2, y + h / 2 + 1);
}
function label(text, cx, y) {
  ctx.font = `44px ${FONT_X}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 32, x = clamp(cx - w / 2, 8, W - w - 8), yy = clamp(y - 60, 8, H - 60);
  ctx.fillStyle = '#7a1218'; ctx.fillRect(x - 4, yy - 4, w + 8, 56); ctx.fillStyle = '#0f3d22'; ctx.fillRect(x, yy, w, 48);
  ctx.fillStyle = '#f2c240'; ctx.fillRect(x, yy + 44, w, 4);
  ctx.fillStyle = '#f6ecd2'; ctx.fillText(text, x + w / 2, yy + 23);
}
function brackets(r, t) {
  if (Math.sin(t * 6) < -0.2) return;
  const [x, y, w, h] = r, L = Math.min(44, w / 3, h / 3), k = 8;
  ctx.fillStyle = '#f2c240';
  [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([px, py, sx, sy]) => {
    ctx.fillRect(sx > 0 ? px - k : px - L, sy > 0 ? py - k : py, L + k, k);
    ctx.fillRect(sx > 0 ? px - k : px, sy > 0 ? py - k : py - L, k, L + k);
  });
}

/* ---------- Rooms ---------- */
const ROOMS = {};
function room() { return ROOMS[S.room]; }
function actors() { const r = room(); return r && r.actors ? r.actors().filter(Boolean) : []; }
function hotspots() {
  const r = room(); if (!r) return [];
  const list = (r.hotspots ? r.hotspots() : []).filter(Boolean);
  for (const a of actors()) if (a.hs) list.push(Object.assign({ r: sprRect(a.spr, a.x, a.foot, a.p) }, a.hs));
  return list;
}

/* ---------- Render loop ---------- */
let T0 = performance.now(), lastT = 0;
function frame(now) {
  const t = (now - T0) / 1000, dt = Math.min(0.05, t - lastT); lastT = t;
  try { tick(t, dt); } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}
function tick(t, dt) {
  updateBeaver(dt);
  if (S.mode === 'flight' && S.mini && S.mini.render) { S.mini.render(ctx, t, dt); return; }
  const r = room();
  const sceneName = S.sceneOverride || (r ? r.scene : 'rooftops');
  VFHScenes.render(sceneName, ctx, t, r && !S.sceneOverride && r.sceneOpts ? r.sceneOpts() : {});
  if (S.sceneOverride || !r) { if (S.overlayDraw) S.overlayDraw(ctx, t); return; }
  if (r.under) r.under(ctx, t);
  const items = [];
  for (const a of actors()) items.push({ foot: a.foot, draw: () => { drawSpr(ctx, a.spr, a.seq ? animFrame(a.seq, a.fps || 4, t, a.x * 0.01) : (a.frame || 0), a.x, a.foot, a.flip, a.p); if (a.after) a.after(ctx, t); } });
  if (S.beaver.visible) items.push({ foot: S.beaver.foot + 0.5, draw: () => drawBeaver(t) });
  for (const L of (r.layers ? r.layers() : [])) items.push({ foot: L.z, draw: () => L.draw(ctx, t) });
  items.sort((a, b) => a.foot - b.foot).forEach(i => i.draw());
  if (r.over) r.over(ctx, t);
  if (S.paws) drawPaws(t);
  if (S.teach && S.teach.target) { const h = hotspots().find(x => x.id === S.teach.target); if (h) brackets(h.r, t); }
  if (S.hover && !S.busy && S.mode === 'room' && !menuOpen()) { const h = S.hover; label(S.item ? `Use ${ITEMS[S.item].name} on ${h.name}` : h.name, h.r[0] + h.r[2] / 2, h.r[1]); }
  if (S.overlayDraw) S.overlayDraw(ctx, t);
}
function drawBeaver(t) {
  const b = S.beaver;
  if (b.pose === 'climb') return drawSpr(ctx, 'beaver-climb', b.cf, b.x, b.foot);
  if (b.pose) return drawSpr(ctx, 'beaver-' + b.pose, 0, b.x, b.foot, b.facing < 0);
  drawSpr(ctx, 'beaver-walk', b.walking ? Math.floor(t * 9) % 4 : 3, b.x, b.foot, b.facing < 0);
}
function updateBeaver(dt) {
  const b = S.beaver; if (!b.walking) return;
  const dx = b.tx - b.x, dy = b.tfoot - b.foot, d = Math.hypot(dx, dy), sp = (b.speed || 760) * dt;
  if (Math.abs(dx) > 2) b.facing = dx > 0 ? 1 : -1;
  if (d <= sp) {
    b.x = b.tx; b.foot = b.tfoot;
    if (b.path.length) { const [nx, ny] = b.path.shift(); b.tx = nx; b.tfoot = ny; return; }
    b.walking = false; const cb = b.cb; b.cb = null; if (cb) cb();
  } else { b.x += dx / d * sp; b.foot += dy / d * sp; }
}
/* Walk to (x, foot). Rooms may give a floor (one line) or zones with a route() for going around things. */
function walkTo(x, foot) {
  const r = room(), b = S.beaver;
  if (r && !r.route) x = clamp(x, r.xmin ?? 120, r.xmax ?? 1800);
  if (foot === undefined) foot = r && r.floorAt && !r.route ? r.floorAt(x, 2000) : r && r.floor !== undefined && !r.route ? r.floor : b.foot;
  let pts = [[x, foot]];
  if (r && r.route) pts = r.route(b.x, b.foot, x, foot);
  else if (r && r.floorAt) { pts = []; const n = Math.ceil(Math.abs(x - b.x) / 60); for (let i = 1; i < n; i++) { const xi = b.x + (x - b.x) * i / n; pts.push([xi, r.floorAt(xi, 2000)]); } pts.push([x, foot]); }
  return new Promise(res => {
    if (b.walking && b.cb) { const c = b.cb; b.cb = null; c(); }
    const [fx, fy] = pts.shift(); b.path = pts; b.tx = fx; b.tfoot = fy; b.cb = res;
    b.walking = Math.hypot(fx - b.x, fy - b.foot) > 3 || pts.length > 0;
    if (!b.walking) { b.cb = null; res(); }
  });
}
function face(x) { S.beaver.facing = x >= S.beaver.x ? 1 : -1; }

/* ---------- Dialogue band (between the scene and the bar), one colour per character ---------- */
const sayEl = $('#say');
const WHO = { 'Beaver': '#b3202a', 'Squirrel': '#c8611d', 'Squirrels': '#c8611d', 'Junior Beaver 1': '#2e8a4a', 'Junior Beaver 2': '#8a5a2c', 'Junior Beaver 3': '#2a6f8f',
  'Owl': '#6b62b5', 'Seagull': '#2f7fc4', 'Red-hat Seagull': '#2f7fc4', 'Elf-hat Seagull': '#1f9a8a', 'Mrs Claus': '#8e1f4f', 'Santa': '#c7901a', 'Raccoon': '#5d5f6e',
  'Notebook': '#7a5a22', 'Pockets': '#7a5a22', 'Hint': '#7a5a22' };
function whoColor(who) { if (!who) return null; if (WHO[who]) return WHO[who]; if (/^Hint/.test(who)) return WHO.Hint; return '#5b3318'; }
let toastTimer = 0, dlgResolve = null, swallow = false;
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function paint(text, who, more) {
  const col = whoColor(who);
  sayEl.style.borderLeftColor = col || 'transparent';
  sayEl.innerHTML = (who ? `<span class="who" style="background:${col}">${esc(who)}</span><br>` : '') + esc(text) + (more ? '<span class="more">▼</span>' : '');
}
function say(text, who, ms) {
  if (dlgResolve) return;
  sayEl.className = 'toast'; paint(text, who, false);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, ms || clamp(text.length * 80, 3600, 8000));
}
function hideToast() { if (!dlgResolve) { sayEl.className = ''; sayEl.innerHTML = ''; sayEl.style.borderLeftColor = 'transparent'; } }
async function talk(lines) {
  clearTimeout(toastTimer); S.block++; closeMenu(); closeAC();
  for (const l of lines) {
    const [who, text] = Array.isArray(l) ? l : [null, l];
    sayEl.className = 'talking'; paint(text, who, true);
    await new Promise(r => { dlgResolve = r; });
  }
  sayEl.className = ''; sayEl.innerHTML = ''; sayEl.style.borderLeftColor = 'transparent'; S.block--;
}
function advance() { if (dlgResolve) { const r = dlgResolve; dlgResolve = null; r(); return true; } if (cutResolve) { cutResolve(); return true; } if (dayResolve) { dayResolve(); return true; } return false; }
$('#dlg').addEventListener('pointerdown', e => { if (advance()) e.preventDefault(); });
let cutResolve = null;
async function cutscene(sceneName, tag, lines) {
  S.block++; const card = $('#cut');
  if (sceneName) S.sceneOverride = sceneName;
  const hadBeaver = S.beaver.visible; S.beaver.visible = false;
  $('#cutTag').textContent = tag; card.classList.add('show'); await reveal();
  for (const line of lines) {
    const el = $('#cutLine'); el.textContent = '';
    let skip = false; const p = new Promise(r => { cutResolve = () => { if (!skip) { skip = true; el.textContent = line; } else { cutResolve = null; r(); } }; });
    for (let i = 1; i <= line.length && !skip; i++) { el.textContent = line.slice(0, i); await sleep(28); }
    skip = true; el.textContent = line;
    await p;
  }
  cutResolve = null; await blackOut(); card.classList.remove('show'); S.sceneOverride = null; S.beaver.visible = hadBeaver; S.block--;
}
let dayResolve = null;
/* Day card: the screen goes black, the card shows, and the screen stays black afterwards.
   The next goRoom() or reveal() brings the picture back, so no old scene flashes in between. */
async function dayCard(day, title) {
  S.block++; S.day = day; closeMenu(); closeAC();
  await blackOut();
  $('#dayNum').textContent = 'Day ' + day; $('#dayTitle').textContent = title || '';
  $('#dayCal').innerHTML = Array.from({ length: 24 }, (_, i) => `<span class="${i + 1 < day ? 'done' : i + 1 === day ? 'now' : ''}">${i + 1}</span>`).join('');
  $('#day').classList.add('show');
  await reveal();
  await Promise.race([sleep(2400), new Promise(r => { dayResolve = r; })]);
  dayResolve = null; await blackOut(); $('#day').classList.remove('show'); S.block--;
}
let isBlack = false;
function fade(on) { isBlack = on; $('#fade').classList.toggle('on', on); return sleep(460); }
async function blackOut() { if (!isBlack) await fade(true); }
async function reveal() { if (isBlack) await fade(false); }
async function goRoom(id, x, opts) {
  opts = opts || {};
  S.busy = true; closeMenu(); closeAC(); await blackOut();
  S.room = id; S.hover = null; S.verb = null; S.item = null; S.paws = null; updateVerbUI();
  const r = room(); const b = S.beaver;
  b.foot = opts.foot ?? (r.floorAt ? r.floorAt(x ?? r.enterX ?? 300, 2000) : r.floor ?? 1040); b.x = x ?? (r.enterX ?? 300); b.walking = false; b.path = []; b.pose = null; b.visible = !r.noBeaver;
  if (opts.facing) b.facing = opts.facing;
  if (opts.before) await opts.before();
  await sleep(60); await reveal(); S.busy = false;
  if (r.onEnter) await run(r.onEnter);
}
async function run(fn) { const was = S.busy; S.busy = true; try { await fn(); } catch (e) { console.error(e); } finally { S.busy = was; updateVerbUI(); } }

/* ---------- Teaching banner ---------- */
function teach(html, verb, target) {
  S.teach = html ? { verb, target } : null;
  const el = $('#teach'); el.innerHTML = html || ''; el.classList.toggle('show', !!html);
}

/* ---------- Notebook ---------- */
function openBook() {
  const lv = CUTS.levels;
  $('#bookList').innerHTML = lv.map((l, i) => {
    const c = S.clues[i];
    return `<li class="${c ? '' : 'empty'}"><span class="d">Day ${l.advent_day}</span><span>${c ? esc(c) : '…'}</span></li>`;
  }).join('');
  $('#book').classList.add('show');
}
function addClue(i) { S.clues[i] = CUTS.levels[i].clue; pulseSlot('notebook', 3000); }

/* ---------- Pockets ---------- */
function renderInv() {
  const box = $('#inv'); box.querySelectorAll('.slot, .empty').forEach(s => s.remove());
  if (!S.inv.length) { const e = document.createElement('span'); e.className = 'empty'; e.textContent = 'Empty for now.'; box.appendChild(e); }
  for (const id of S.inv) {
    const it = ITEMS[id], b = document.createElement('button');
    b.type = 'button'; b.className = 'slot' + (S.item === id ? ' on' : ''); b.dataset.id = id; b.setAttribute('aria-label', it.name);
    b.innerHTML = `<img alt="" src="sprites2/icon-${id}.png"><span class="tip">${esc(it.name)}</span>`;
    b.onclick = () => clickItem(id, b);
    box.appendChild(b);
  }
}
function updateVerbUI() {
  document.querySelectorAll('.slot').forEach(b => b.classList.toggle('on', b.dataset.id === S.item));
  showSentence();
}
const VERB_LABEL = { go: 'Go to', look: 'Look at', take: 'Take', use: 'Use', talk: 'Talk to' };
function defaultVerb(h) { return h && h.door ? 'go' : 'look'; }
function sentence(h) {
  if (S.item) return `Use ${ITEMS[S.item].name} on ${h ? h.name : '…'}`;
  if (S.verb) return `${VERB_LABEL[S.verb]} ${h ? h.name : '…'}`;
  return h ? (h.door ? 'Go to ' + h.name : h.name) : '';
}
function showSentence() {
  if (AC.open) return;
  const tk = $('#tokens');
  if (S.item) { tk.innerHTML = `<span>Use ${esc(ITEMS[S.item].name)} on</span>`; $('#cmd').placeholder = S.hover ? S.hover.name : 'click a thing… (Esc to cancel)'; }
  else { tk.innerHTML = ''; $('#cmd').placeholder = isCoarse ? 'Command…' : 'Click here to build a command, or type one'; }
}

/* ---------- Pointer input ---------- */
function toCanvas(e) { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
function hitTest(x, y) {
  const list = hotspots(); const s = view.getBoundingClientRect().width / W, min = 44 / s;
  let best = null, bestA = Infinity;
  for (const h of list) { const [rx, ry, rw, rh] = h.r; if (x >= rx && x <= rx + rw && y >= ry && y <= ry + rh) { const a = rw * rh / (h.z || 1); if (a < bestA) { best = h; bestA = a; } } }
  if (best) return best;
  let near = null, nd = Infinity;
  for (const h of list) {
    const [rx, ry, rw, rh] = h.r, cx = rx + rw / 2, cy = ry + rh / 2, ew = Math.max(rw, min), eh = Math.max(rh, min);
    if (Math.abs(x - cx) <= ew / 2 && Math.abs(y - cy) <= eh / 2) { const d = Math.hypot(x - cx, y - cy); if (d < nd) { near = h; nd = d; } }
  }
  return near;
}
view.addEventListener('pointermove', e => {
  if (S.mode !== 'room' || isCoarse) return;
  const [x, y] = toCanvas(e); const h = S.busy || S.block || S.paws ? null : hitTest(x, y);
  S.hover = h; view.classList.toggle('pointing', !!h || !!S.paws); showSentence();
});
view.addEventListener('pointerleave', () => { S.hover = null; showSentence(); });
stage.addEventListener('pointerdown', e => { if (advance()) { swallow = true; e.preventDefault(); } }, true);
view.addEventListener('click', e => {
  if (swallow) { swallow = false; return; }
  if (menuOpen()) { closeMenu(); return; }
  if (AC.open) { closeAC(); return; }
  if (S.mode !== 'room' || S.busy || S.block) return;
  hideToast();
  const [x, y] = toCanvas(e);
  if (S.paws) { clickPaw(x, y); return; }
  const h = hitTest(x, y);
  if (!h) {
    if (S.item) { S.item = null; updateVerbUI(); return; }
    const r = room(); if (r && !r.noWalk && S.beaver.visible) walkTo(x, r.floorAt ? r.floorAt(x, y) : undefined);
    return;
  }
  if (S.item) { const a = { kind: 'inv', o: invObj(S.item) }; S.item = null; updateVerbUI(); act('use', a, { kind: 'hs', o: h }); return; }
  openMenu({ kind: 'hs', o: h }, e.clientX, e.clientY);
});
view.addEventListener('contextmenu', e => { if (S.item) { e.preventDefault(); S.item = null; updateVerbUI(); } });
function clickItem(id, el) {
  if (S.mini && S.mini.onItem) { S.mini.onItem(id); return; }
  if (S.busy || S.block || S.mode !== 'room') return;
  hideToast();
  if (S.item && S.item !== id) { const a = { kind: 'inv', o: invObj(S.item) }, b = { kind: 'inv', o: invObj(id) }; S.item = null; updateVerbUI(); act('use', a, b); return; }
  if (S.item === id) { S.item = null; updateVerbUI(); return; }
  const r = el.getBoundingClientRect();
  openMenu({ kind: 'inv', o: invObj(id) }, r.left + r.width / 2, r.top);
}
function invObj(id) { return Object.assign({ id, inv: true }, ITEMS[id]); }

/* ---------- Context menu: click a thing, pick what to do ---------- */
const menuEl = $('#menu');
const MENU_LABEL = { go: 'Go', look: 'Look', take: 'Take', use: 'Use', talk: 'Talk', read: 'Read' };
function menuOpen() { return menuEl.classList.contains('show'); }
function closeMenu() { menuEl.classList.remove('show'); menuEl.innerHTML = ''; }
function menuVerbs(t) {
  const o = t.o;
  if (t.kind === 'inv') return o.read ? ['read', 'use'] : ['look', 'use'];
  if (o.door) return ['go', 'look'];
  if (o.who) return ['talk', 'look', 'take'];
  return ['look', 'take', 'use'];
}
function openMenu(t, cx, cy) {
  closeAC();
  const verbs = menuVerbs(t), o = t.o;
  const others = t.kind === 'hs' ? S.inv : S.inv.filter(i => i !== o.id);
  menuEl.innerHTML = `<div class="ttl">${esc(o.name)}</div>` +
    verbs.map(v => `<button type="button" class="plank${S.teach && S.teach.verb === v && S.teach.target === o.id ? ' teach' : ''}" data-v="${v}" role="menuitem">${MENU_LABEL[v]}</button>`).join('') +
    (t.kind === 'hs' && others.length ? `<div class="with"><span>Use with:</span>${others.map(i => `<button type="button" data-i="${i}" aria-label="Use ${esc(ITEMS[i].name)} on ${esc(o.name)}" title="${esc(ITEMS[i].name)}"><img alt="" src="sprites2/icon-${i}.png"></button>`).join('')}</div>` : '');
  menuEl.classList.add('show');
  const mw = menuEl.offsetWidth, mh = menuEl.offsetHeight;
  menuEl.style.left = clamp(cx - mw / 2, 6, innerWidth - mw - 6) + 'px';
  menuEl.style.top = clamp(t.kind === 'inv' ? cy - mh - 10 : cy + 14, 6, innerHeight - mh - 6) + 'px';
  menuEl.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; closeMenu();
    if (b.dataset.i) { act('use', { kind: 'inv', o: invObj(b.dataset.i) }, t); return; }
    let v = b.dataset.v;
    if (v === 'read') v = 'look';
    if (t.kind === 'inv' && v === 'use') {
      if (o.use) { act('use', t, null); return; }
      S.item = o.id; updateVerbUI(); say(`Use the ${o.name} on what? Click a thing.`, null, 4000); return;
    }
    act(v, t, null);
  };
  const f = menuEl.querySelector('button'); if (f && !isCoarse) f.focus({ preventScroll: true });
}
document.addEventListener('pointerdown', e => { if (menuOpen() && !menuEl.contains(e.target) && !e.target.closest('.slot')) closeMenu(); if (AC.open && !$('#cmdrow').contains(e.target)) closeAC(); }, true);

/* ---------- Actions ---------- */
const GENERIC = {
  look: ['Nothing special about the {n}.', 'It\'s the {n}. Very North Pole.'],
  take: ['You can\'t take the {n}. It\'s happy where it is.', 'The {n} stays here. Nice try.', 'Your paws are small. The {n} is not.'],
  use: ['You poke the {n}. Nothing happens.', 'Nothing happens. The {n} looks back at you.'],
  talkThing: ['You say hello to the {n}. No answer.', 'The {n} doesn\'t talk. Good listener, though.'],
  talkWho: ['"Busy day, boss!"'],
  combo: ['The {i} and the {t} don\'t go together.', 'Use the {i} on the {t}? Creative. It doesn\'t work.'],
  item: ['It\'s already in your pockets.'],
  needTake: ['Take the {n} first.']
};
async function act(verb, a, b) {
  if (S.busy) return;
  S.busy = true; hideToast();
  try {
    const target = b ? b.o : a.o;
    if ((b ? b.kind : a.kind) === 'hs' && S.beaver.visible && !target.noWalk) {
      const r = target.r, cx = r[0] + r[2] / 2;
      await walkTo(target.wx ?? cx, target.wy); face(cx);
    }
    let res;
    if (verb === 'use' && b) {
      const fn = b.o.on && b.o.on[a.o.id];
      if (fn) res = await call(fn);
      else if (a.kind === 'hs' && a.o.item) res = wrong(fmt(pick(GENERIC.needTake), { n: a.o.name }));
      else res = wrong(fmt(pick(GENERIC.combo), { i: a.o.name, t: b.o.name }));
    } else {
      const o = a.o;
      let h = o[verb];
      if (verb === 'go') h = o.go ?? (o.door ? o.use : (o.inv ? 'It\'s in your pockets. It goes where you go.' : null));
      if (verb === 'use' && o.door && h == null) h = o.go;
      if (h !== undefined && h !== null) res = await call(h);
      else if (verb === 'go') res = null;
      else if (verb === 'take' && o.inv) res = wrong(pick(GENERIC.item));
      else if (verb === 'use' && o.inv) { S.item = o.id; updateVerbUI(); res = `Use the ${o.name} on what? Click a thing.`; }
      else if (verb === 'talk') res = wrong(fmt(pick(o.who ? GENERIC.talkWho : GENERIC.talkThing), { n: o.name }));
      else res = wrong(fmt(pick(GENERIC[verb] || GENERIC.use), { n: o.name }));
    }
    if (typeof res === 'string') say(res);
  } catch (e) { console.error(e); }
  S.busy = false; updateVerbUI();
}
async function call(h) { return typeof h === 'function' ? await h() : h; }
function wrong(text) {
  S.wrong++;
  if (S.wrong >= 3) { S.wrong = 0; const st = currentStep(); if (st) setTimeout(() => say('Psst: ' + st.h[0], 'Hint'), 2600); }
  return text;
}

/* ---------- Parser ---------- */
const VERBS = [
  ['look', ['look at', 'look in', 'look', 'l', 'examine', 'x', 'read', 'inspect', 'check', 'see', 'watch', 'regarder', 'regarde', 'lire', 'lis', 'voir', 'examiner']],
  ['take', ['pick up', 'take', 'get', 'grab', 'pick', 'collect', 'prendre', 'prends', 'ramasser', 'attraper']],
  ['use', ['put on', 'use', 'open', 'put', 'give', 'apply', 'climb', 'push', 'pull', 'wear', 'click', 'utiliser', 'utilise', 'ouvrir', 'ouvre', 'mettre', 'mets', 'donner', 'donne', 'offrir', 'porter']],
  ['talk', ['talk to', 'talk with', 'speak to', 'speak with', 'talk', 'speak', 'ask', 'chat', 'say', 'hello', 'hi', 'wake', 'wake up', 'report to', 'parler', 'parle', 'demander', 'bonjour']],
  ['go', ['go to', 'walk to', 'go', 'walk', 'enter', 'exit', 'leave', 'move', 'run', 'aller', 'va', 'vas', 'sortir', 'entrer', 'marcher']]
];
const STOP = new Set(['the', 'a', 'an', 'my', 'your', 'some', 'this', 'that', 'these', 'those', 'please', 'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'au', 'aux', 'mon', 'ma', 'mes', 'ce', 'cette', 'sil', 'plait', 'vous', 'up', 'at', 'to', 'into', 'in', 'on', 'with', 'sur', 'avec', 'dans', 'a', 'vers']);
const SEPS = ['on', 'with', 'to', 'into', 'in', 'at', 'sur', 'avec', 'dans', 'a'];
function norm(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'")
    .replace(/\b([ldj])'/g, '').replace(/'/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
const SPECIAL = { hint: ['hint', 'help', 'aide', 'indice', 'h'], inv: ['inventory', 'inv', 'i', 'pockets', 'inventaire', 'poches'], around: ['look around', 'look', 'l', 'regarder', 'look room'], book: ['notebook', 'notes', 'carnet', 'open notebook', 'read notebook', 'ouvrir carnet', 'lire carnet'] };
function candidates() {
  const list = hotspots().map(h => ({ kind: 'hs', o: h }));
  for (const id of S.inv) list.push({ kind: 'inv', o: invObj(id) });
  return list;
}
function matchNoun(words, prefer) {
  if (!words.length) return null;
  const variants = [words.join(' '), words.map(w => w.replace(/(es|s)$/, '')).join(' ')];
  let best = null, bs = 0;
  for (const c of candidates()) {
    const syns = [c.o.name, ...(c.o.syn || [])].map(norm);
    for (const s of syns) for (const v of variants) {
      let sc = 0;
      if (v === s) sc = 10;
      else if (s.split(' ').every(w => v.split(' ').includes(w))) sc = 5 + s.split(' ').length;
      else if (v.split(' ').every(w => s.split(' ').includes(w))) sc = 3 + v.split(' ').length;
      if (sc && c.kind === prefer) sc += 0.5;
      if (sc > bs) { bs = sc; best = c; }
    }
  }
  return best;
}
function parse(raw) {
  const n = norm(raw); if (!n) return null;
  for (const [k, list] of Object.entries(SPECIAL)) if (list.includes(n)) return { special: k };
  let verb = null, rest = n;
  outer: for (const [v, syns] of VERBS) for (const s of syns) if (n === s || n.startsWith(s + ' ')) { verb = v; rest = n.slice(s.length).trim(); break outer; }
  let words = rest.split(' ').filter(Boolean);
  while (words.length && STOP.has(words[0])) words.shift();
  if (!verb && !words.length) return { error: 'empty' };
  if (verb && !words.length) return verb === 'look' ? { special: 'around' } : { error: 'what', verb };
  let w1 = words, w2 = [];
  if (verb === 'use' || verb === 'take' || verb === null) {
    const i = words.findIndex((w, j) => j > 0 && SEPS.includes(w));
    if (i > 0) { w1 = words.slice(0, i); w2 = words.slice(i + 1); }
  }
  const clean = ws => ws.filter(w => !STOP.has(w));
  w1 = clean(w1); w2 = clean(w2);
  if (!verb) { const a = matchNoun(w1, 'hs'); if (a) return { verb: defaultVerb(a.o), a }; return { error: 'verb', word: words[0] }; }
  const a = matchNoun(w1, verb === 'use' && w2.length ? 'inv' : 'hs');
  if (!a) return { error: 'noun', word: w1.join(' ') || words.join(' ') };
  if (w2.length) { const b = matchNoun(w2, 'hs'); if (!b) return { error: 'noun', word: w2.join(' ') }; return { verb: 'use', a, b }; }
  return { verb, a };
}
function runCommand(raw) {
  const nraw = norm(raw);
  if (nraw === 'guillaume') { openSecret(); return; }
  if (S.mini && S.mini.onCommand) { const p = parse(raw); S.mini.onCommand(p, raw); return; }
  if (S.mini) { const p = parse(raw); if (p && p.special === 'hint') hint(); return; }
  if (S.busy || S.block || S.mode !== 'room') return;
  const p = parse(raw); S.item = null; updateVerbUI();
  if (!p) return;
  if (p.special === 'hint') { hint(); return; }
  if (p.special === 'book') { if (has('notebook')) openBook(); else say('Your notebook isn\'t in your pockets yet.'); return; }
  if (p.special === 'inv') { say(S.inv.length ? 'In your pockets: ' + S.inv.map(i => ITEMS[i].name).join(', ') + '.' : 'Your pockets are empty.'); return; }
  if (p.special === 'around') { const r = room(); say(r && r.look ? r.look() : 'A busy corner of the North Pole.'); return; }
  if (p.error === 'what') { say(p.verb === 'go' ? 'Go where? Try "go to door".' : `${VERB_LABEL[p.verb] || 'Use'} what?`); return; }
  if (p.error === 'verb') { say(wrong('Hmm. Start with a verb: go, look, take, use or talk. Or type "hint".')); return; }
  if (p.error === 'noun') { say(wrong(pick([`There's no "${p.word}" here.`, `"${p.word}"? Not in this room.`]))); return; }
  if (p.verb === 'go' && p.a.kind === 'hs' && !p.a.o.door && !p.a.o.go) { const r = p.a.o.r; walkTo(p.a.o.wx ?? r[0] + r[2] / 2, p.a.o.wy); return; }
  act(p.verb, p.a, p.b || null);
}

/* ---------- Command line with suggestions: verb, then a thing, then (for Use) a second thing ---------- */
const cmd = $('#cmd'), acEl = $('#ac');
const AC = { open: false, verb: null, a: null };
const AC_VERBS = ['go', 'look', 'take', 'use', 'talk'];
function closeAC() { AC.open = false; AC.verb = null; AC.a = null; acEl.classList.remove('show'); acEl.innerHTML = ''; cmd.value = ''; $('#tokens').innerHTML = ''; showSentence(); }
function acTokens() { $('#tokens').innerHTML = (AC.verb ? `<span>${VERB_LABEL[AC.verb]}</span>` : '') + (AC.a ? `<span>${esc(AC.a.o.name)}</span><span>on</span>` : ''); }
function acMatch(c, f) {
  if (!f) return true;
  const words = norm(f).split(' ').filter(w => w && !STOP.has(w)), syns = [c.o.name, ...(c.o.syn || [])].map(norm).join(' | ');
  return words.every(w => syns.split(/[ |]+/).some(s => s.startsWith(w)));
}
function acList(f) {
  if (f === undefined) f = cmd.value;
  if (!AC.verb) return AC_VERBS.filter(v => !f || VERBS.find(([k]) => k === v)[1].some(s => norm(s).startsWith(norm(f)) || norm(f).startsWith(s + ' '))).map(v => ({ verb: v }));
  let list = candidates();
  if (AC.verb === 'go') list = list.filter(c => c.kind === 'hs' && c.o.door);
  if (AC.verb === 'take' || AC.verb === 'talk') list = list.filter(c => c.kind === 'hs');
  if (AC.verb === 'talk') list.sort((p, q) => (q.o.who ? 1 : 0) - (p.o.who ? 1 : 0));
  if (AC.a) list = list.filter(c => !(c.kind === AC.a.kind && c.o.id === AC.a.o.id));
  const seen = new Set();
  list = list.filter(c => { const k = c.kind + (c.o.id || c.o.name); if (seen.has(k)) return false; seen.add(k); return true; });
  return list.filter(c => acMatch(c, f));
}
function renderAC() {
  AC.open = true; acTokens();
  const items = acList();
  const head = !AC.verb ? 'What do you want to do?' : AC.a ? `Use the ${AC.a.o.name} on…` : `${VERB_LABEL[AC.verb]}…`;
  cmd.placeholder = !AC.verb ? 'verb…' : AC.a ? 'on what?' : 'what?';
  let html = `<span class="lbl">${esc(head)}</span>`;
  if (AC.a) html += `<button type="button" data-k="self" class="${cmd.value ? '' : 'first'}">Just use it</button>`;
  html += items.map((c, i) => c.verb ? `<button type="button" class="verbchip${i === 0 && cmd.value ? ' first' : ''}" data-k="v" data-v="${c.verb}">${VERB_LABEL[c.verb]}</button>`
    :  `<button type="button" class="${i === 0 && cmd.value ? 'first' : ''}" data-k="o" data-n="${i}">${c.kind === 'inv' ? `<img alt="" src="sprites2/icon-${c.o.id}.png">` : ''}${esc(c.o.name)}</button>`).join('');
  if (AC.verb && !items.length) html += `<span class="lbl" style="color:#d9b98c">Nothing like that here.</span>`;
  acEl.innerHTML = html; acEl.classList.add('show'); acEl._items = items;
}
function acPick(c) {
  if (c.verb) { AC.verb = c.verb; cmd.value = ''; if (!isCoarse) cmd.focus(); renderAC(); return; }
  if (AC.verb === 'use' && !AC.a) { AC.a = c; cmd.value = ''; if (!isCoarse) cmd.focus(); renderAC(); return; }
  const verb = AC.verb, a = AC.a || c, b = AC.a ? c : null;
  closeAC(); cmd.blur();
  if (S.busy || S.block || S.mode !== 'room') return;
  if (verb === 'go' && a.kind === 'hs' && !a.o.door && !a.o.go) { const r = a.o.r; walkTo(a.o.wx ?? r[0] + r[2] / 2, a.o.wy); return; }
  act(verb, a, b);
}
acEl.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.k === 'self') { const a = AC.a; closeAC(); act('use', a, null); return; }
  if (b.dataset.k === 'v') return acPick({ verb: b.dataset.v });
  acPick(acEl._items[+b.dataset.n]);
});
function openAC() {
  if (S.block && !S.mini) return;
  if (S.mini) return;
  closeMenu(); S.item = null; updateVerbUI();
  if (!AC.open) { AC.verb = null; AC.a = null; }
  renderAC();
}
cmd.addEventListener('pointerdown', () => { if (!AC.open) setTimeout(openAC, 0); });
cmd.addEventListener('focus', () => { if (!AC.open && !isCoarse) openAC(); });
cmd.addEventListener('input', () => {
  const v = cmd.value;
  if (norm(v) === 'guillaume') { closeAC(); openSecret(); return; }
  if (!AC.verb) { for (const [k, syns] of VERBS) for (const sy of syns.slice().sort((p, q) => q.length - p.length)) if (norm(v).startsWith(sy + ' ') && AC_VERBS.includes(k)) { AC.verb = k; cmd.value = norm(v).slice(sy.length + 1).replace(/^(the|a|an|le|la|les) /, ''); renderAC(); return; } }
  if (AC.verb === 'use' && !AC.a) { const m = norm(v).match(/^(.*?) (on|with|sur|avec|to|a) (.*)$/); if (m) { const all = acList(''), it = all.find(c => c.kind === 'inv' && acMatch(c, m[1])) || all.find(c => acMatch(c, m[1])); if (it) { AC.a = it; cmd.value = m[3]; renderAC(); return; } } }
  if (AC.open) renderAC();
});
cmd.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault(); if (advance()) return;
    const v = cmd.value;
    if (norm(v) === 'guillaume') { closeAC(); openSecret(); return; }
    if (S.mini) { closeAC(); runCommand(v); return; }
    if (!AC.verb && v.trim()) { const raw = v; closeAC(); runCommand(raw); return; }
    const items = acEl._items || [];
    if (AC.a && !v.trim()) { const a = AC.a; closeAC(); act('use', a, null); return; }
    if (items.length && (v.trim() || !AC.verb)) { acPick(items[0]); return; }
    if (AC.verb && v.trim()) { const raw = `${AC.verb} ${AC.a ? AC.a.o.name + ' on ' : ''}${v}`; closeAC(); runCommand(raw); }
  }
  if (e.key === 'Backspace' && !cmd.value) { if (AC.a) { AC.a = null; renderAC(); } else if (AC.verb) { AC.verb = null; renderAC(); } }
  if (e.key === 'Escape') { closeAC(); cmd.blur(); }
});
$('#cmdgo').onclick = () => { if (advance()) return; if (cmd.value.trim()) cmd.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); else openAC(); };
if (isCoarse) cmd.readOnly = true;
document.addEventListener('keydown', e => {
  if (e.target === cmd) return;
  if (e.key === 'Escape') { if (menuOpen()) { closeMenu(); return; } if (S.item) { S.item = null; updateVerbUI(); return; } }
  if ($('#book').classList.contains('show') && (e.key === 'Escape' || e.key === 'Enter')) { $('#book').classList.remove('show'); return; }
  if ($('#secret').classList.contains('show') && e.key === 'Escape') { $('#secret').classList.remove('show'); return; }
  if (menuOpen()) return;
  if (e.key === 'Enter' || e.key === ' ') { if (advance()) { e.preventDefault(); return; } }
  if (S.mode === 'room' && !S.block && !isCoarse && e.key.length === 1 && /[a-z?]/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('.card.show')) { cmd.focus(); }
});

/* ---------- Secret level select (type "guillaume" in the command line) ---------- */
let SECRET = [];
function openSecret() {
  closeMenu(); closeAC(); cmd.blur();
  $('#secretList').innerHTML = SECRET.map((l, i) => `<button type="button" class="plank" data-i="${i}">${esc(l[0])}</button>`).join('');
  $('#secret').classList.add('show');
}
$('#secret').addEventListener('click', e => {
  if (e.target.id === 'secret' || e.target.hasAttribute('data-close')) { $('#secret').classList.remove('show'); return; }
  const b = e.target.closest('button[data-i]'); if (!b) return;
  $('#secret').classList.remove('show'); SECRET[+b.dataset.i][1]();
});

/* ---------- Hints ---------- */
let STEP_FN = () => null;
function currentStep() { if (S.mini && S.mini.step) return S.mini.step(); return STEP_FN(); }
function hint() {
  const st = currentStep(); if (!st) { say('Nothing to solve right now. Enjoy the cocoa.', 'Hint'); return; }
  if (st.key !== S.hintKey) { S.hintKey = st.key; S.hintLvl = 0; }
  const lvl = Math.min(S.hintLvl, 2); S.hintLvl++;
  $('#hintBtn').classList.remove('glow'); S.lastProgress = performance.now();
  say(st.h[lvl], `Hint ${lvl + 1}/3`, 8000);
}
$('#hintBtn').onclick = () => { if (S.block && !S.mini) return; hint(); };
const SPEAKER = on => `<svg viewBox="0 0 18 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="#fff3dc" d="M1 5h4v6H1zM5 4h2v8H5zM7 3h2v10H7zM9 2h1v12H9z"/>${on ? '<path fill="#fff3dc" d="M12 6h1v4h-1zM14 4h1v8h-1zM16 2h1v12h-1z"/>' : '<path fill="#f2c240" d="M12 5h1v1h-1zM13 6h1v1h-1zM14 7h1v2h-1zM15 9h1v1h-1zM16 10h1v1h-1zM16 5h1v1h-1zM15 6h1v1h-1zM13 9h1v1h-1zM12 10h1v1h-1z"/>'}</svg>`;
function musicUI(on) { const b = $('#musicBtn'); b.innerHTML = SPEAKER(on); b.classList.toggle('off', !on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); }
$('#musicBtn').onclick = () => musicUI(Music.toggle());
musicUI(true);
$('#book').addEventListener('click', e => { if (e.target.id === 'book' || e.target.hasAttribute('data-close')) $('#book').classList.remove('show'); });
setInterval(() => {
  if (S.chapter === 'title' || S.chapter === 'end') return;
  if (performance.now() - S.lastProgress > CFG.hintGlowMs && !S.block) $('#hintBtn').classList.add('glow');
}, 1000);

/* ---------- Paw prints (Christmas Eve) ---------- */
function drawPaw(x, y, a, glowT, ang) {
  if (glowT !== undefined) {
    const s = 46 + Math.sin(glowT * 6) * 6; ctx.fillStyle = 'rgba(242,194,64,0.35)'; ctx.beginPath(); ctx.arc(x, y - 8, s, 0, 7); ctx.fill();
    ctx.strokeStyle = '#f2c240'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y - 8, s, 0, 7); ctx.stroke();
    const bob = Math.round(Math.abs(Math.sin(glowT * 4)) * 14); ctx.fillStyle = '#b3202a';
    for (let k = 0; k < 4; k++) ctx.fillRect(x - 16 + k * 4, y - 110 - bob + k * 6, 32 - k * 8, 6);
  }
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#26305a';
  ctx.translate(Math.round(x), Math.round(y - 4)); ctx.scale(1, 0.75); ctx.rotate(ang || 0);   // toes point the way the prints go; flattened on the snow
  const p = (dx, dy, w, h) => ctx.fillRect(dx, dy + 4, w, h);
  p(-12, -4, 24, 18); p(-16, -18, 8, 8); p(-6, -24, 8, 8); p(4, -24, 8, 8); p(12, -16, 8, 8);
  ctx.restore();
}
function drawPaws(t) {
  const P = S.paws;
  const ang = i => { const a = P.pts[Math.max(0, i - 1)], b = P.pts[Math.min(P.pts.length - 1, i === 0 ? 1 : i)]; return Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2; };
  P.pts.forEach((pt, i) => { if (i < P.i) drawPaw(pt[0], pt[1], 0.45, undefined, ang(i)); else if (i === P.i) drawPaw(pt[0], pt[1], 0.95, t, ang(i)); });
}
function clickPaw(x, y) {
  const P = S.paws, pt = P.pts[P.i]; if (!pt) return;
  const s = view.getBoundingClientRect().width / W, tol = Math.max(80, 30 / s);
  if (Math.hypot(x - pt[0], y - pt[1]) <= tol) {
    P.i++; progress();
    walkTo(pt[0] - (P.offset || 0), P.followY ? pt[1] + 30 : undefined);
    if (P.i >= P.pts.length) { const done = P.done; S.paws = null; S.busy = true; setTimeout(() => { S.busy = false; done && done(); }, 500); }
  } else say(pick(['Follow the glowing paw print.', 'The next print is the one with the gold ring.']));
}

/* ---------- Boot ---------- */
async function boot() {
  fitStage();
  requestAnimationFrame(frame);
  await loadAll();
  $('#loading').hidden = true; $('#titleBtns').hidden = false;
  $('#start').onclick = () => { Music.start(); startGame(false); };
  $('#startSkip').onclick = () => { Music.start(); startGame(true); };
  $('#storyLink').href = CFG.storybookUrl; $('#landLink').href = CFG.landingUrl;
  musicUI(!!Music.on);
}
