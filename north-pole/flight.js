/* Operation North Pole — the map from above: the seagull flight (level 4) and the walk to the hollow tree (Christmas Eve). */
'use strict';

const MAPZ = 4;   // screen pixels per map pixel: the map is about three screens wide and three screens tall
const MAPC = {
  places: { tree: [190, 95], treeBase: [195, 168], barn: [845, 170], cottage: [1240, 120], village: [705, 610], start: [705, 695],
    bridge: [800, 398], windmill: [540, 410], mail: [600, 575], ops: [810, 545], ware: [870, 630] },
  // Three pipes leave the cottage's chimneys, take three different routes under the snow and all come up under the hollow tree.
  pipes: [
    [[1200, 150], [1200, 40], [620, 40], [620, 180], [215, 180], [215, 150]],
    [[1240, 165], [1240, 252], [880, 252], [880, 226], [195, 226], [195, 150]],
    [[1280, 165], [1280, 430], [1000, 430], [1000, 482], [450, 482], [450, 332], [175, 332], [175, 150]]
  ]
};
function distSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = clamp(t, 0, 1); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
function samplePipe(pts, step) {
  const out = [];
  for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = Math.hypot(bx - ax, by - ay); for (let d = 0; d < l; d += step) out.push([ax + (bx - ax) * d / l, ay + (by - ay) * d / l]); }
  out.push(pts[pts.length - 1]); return out;
}

/* Pipes seen through the goggles: half-transparent, in the same warm red as the goggles' tint, with a pulse running along them */
function drawPipes(c, z, ox, oy, alpha, t, visited) {
  const M = ([x, y]) => [(x - ox) * z, (y - oy) * z];
  c.save(); c.globalAlpha = alpha ?? 1; c.lineCap = 'square'; c.lineJoin = 'miter';
  MAPC.pipes.forEach((pts, k) => {
    const path = () => { c.beginPath(); pts.forEach((p, i) => { const [x, y] = M(p); i ? c.lineTo(x, y) : c.moveTo(x, y); }); };
    path(); c.strokeStyle = 'rgba(255,40,90,0.20)'; c.lineWidth = 30 * z / 4 * 2; c.stroke();
    path(); c.strokeStyle = 'rgba(255,70,110,0.50)'; c.lineWidth = 15 * z / 4 * 2; c.stroke();
    path(); c.strokeStyle = 'rgba(255,200,210,0.55)'; c.lineWidth = 4 * z / 4 * 2; c.setLineDash([10 * z, 14 * z]); c.lineDashOffset = -(t || 0) * 60 * z; c.stroke(); c.setLineDash([]);
    if (visited && visited[k]) { c.fillStyle = 'rgba(255,236,170,0.9)'; visited[k].pts.forEach((p, i) => { if (visited[k].seen[i]) { const [x, y] = M(p); c.fillRect(x - 3 * z / 2, y - 3 * z / 2, 3 * z, 3 * z); } }); }
    const [ex, ey] = M(pts[0]); c.fillStyle = 'rgba(255,90,120,0.6)'; c.fillRect(ex - 9 * z, ey - 9 * z, 18 * z, 18 * z);
  });
  const [tx, ty] = M([195, 150]); c.fillStyle = 'rgba(255,120,140,0.55)'; c.fillRect(tx - 34 * z, ty - 6 * z, 68 * z, 14 * z);
  c.restore();
}
let LENS = null;
function infraredLens(c) {
  if (!LENS) {
    LENS = document.createElement('canvas'); LENS.width = W; LENS.height = H; const l = LENS.getContext('2d');
    l.fillStyle = '#0b0608'; l.fillRect(0, 0, W, H); l.globalCompositeOperation = 'destination-out';
    for (const dx of [-440, 440]) { l.beginPath(); l.ellipse(W / 2 + dx, H / 2 + 10, 520, 470, 0, 0, Math.PI * 2); l.fill(); }
  }
  c.save(); c.fillStyle = 'rgba(150,12,40,0.30)'; c.fillRect(0, 0, W, H); c.restore();
  return LENS;
}

/* ===== Level 4: flight over the map ===== */
function miniFlight() {
  return new Promise(resolve => {
    const MAP = IMG.map, MW = MAP.width, MH = MAP.height, Z = MAPZ, VW = W / Z, VH = H / Z, P = MAPC.places;
    const B = { x: P.start[0], y: P.start[1], a: -Math.PI / 2, v: 50 };
    const goals = { bridge: false, barn: false, cottage: false, circle: false, goggles: false };
    const recon = MAPC.pipes.map(p => { const pts = samplePipe(p, 60); return { pts, seen: pts.map(() => false), done: false }; });
    let lesson = 0, turnL = 0, turnR = 0, held = null, keys = {}, sect = Array(8).fill(false), ir = false, irT = 0, done = false;
    openMini(`<div class="fl">
      <div class="fl-top"><span class="fl-note" id="fN"></span></div>
      <div class="fl-goals" id="fG"></div>
      <div class="fl-pad" id="fP"></div>
      <button class="plank big red fl-act" type="button" id="fA">Put on the goggles</button></div>`, () => step());
    S.mode = 'flight'; S.mini.dbg = { B, goals, sect, recon, wear: () => wear() };
    const note = html => { $('#fN').innerHTML = html; };
    const pct = r => Math.round(r.seen.filter(Boolean).length / r.seen.length * 100);
    function step() {
      if (lesson < 2) return { key: 'fl0', h: ['Flight lesson first: turn left, then turn right.', isCoarse ? 'Hold your finger on the left side of the seagull to turn left.' : 'Press the left arrow (or A) to turn left, the right arrow (or D) to turn right.', isCoarse ? 'Hold left of the seagull, then right of it.' : 'Hold ←, then hold →. Or hold the mouse where you want to fly.'] };
      if (!goals.bridge) return { key: 'f1', h: ['The map says: cross the frozen river at the bridge.', 'The bridge is the little wooden bridge, north of the village.', 'Fly up (north) from the village to the bridge.'] };
      if (!goals.barn) return { key: 'f2', h: ['"Past the red barn." Where is it?', 'The red barn is north of the bridge, inside a fence.', 'From the bridge, keep flying north.'] };
      if (!goals.cottage) return { key: 'f3', h: ['The cottage is past the barn.', 'Look for a brown roof covered with chimneys, in the top right corner.', 'From the barn, fly right (east).'] };
      if (!goals.circle) return { key: 'f4', h: ['Seagulls see more when they circle.', 'Fly all around the cottage, inside the big ring. Each part lights up.', 'Follow the ring around the cottage until all eight parts are lit.'] };
      if (!goals.goggles) return { key: 'f5', h: ['The seagull gave you something for this.', 'The goggles are in your pockets.', 'Click "Put on the goggles", or click the goggles in your pockets.'] };
      const k = recon.findIndex(r => !r.done);
      return { key: 'f6' + k, h: ['Every pipe must be checked, from the cottage to its end.', `Pipe ${k + 1} is not checked yet. Each part you fly over turns gold.`, 'Fly right along each red pipe, the whole way. The goals on the left show how far you are.'] };
    }
    function goalsUI() {
      if (lesson < 2) { $('#fG').innerHTML = ''; return; }
      const g = [['bridge', 'The bridge'], ['barn', 'Red barn'], ['cottage', 'The cottage'], ['circle', 'Circle it'], ['goggles', 'Goggles on']];
      let html = g.map(([k, n]) => `<span class="${goals[k] ? 'on' : ''}">${goals[k] ? '✓ ' : ''}${n}</span>`).join('');
      if (goals.goggles) html += recon.map((r, i) => `<span class="${r.done ? 'on' : ''}">${r.done ? '✓ ' : ''}Pipe ${i + 1}${r.done ? '' : ' · ' + pct(r) + '%'}</span>`).join('');
      $('#fG').innerHTML = html;
    }
    function lessonUI() {
      if (lesson === 0) note(isCoarse ? 'Flight lesson 1/2 · Hold your finger <b>left</b> of the seagull to turn left.' : 'Flight lesson 1/2 · Hold <b>←</b> (or A) to turn left. Or hold the mouse left of the seagull.');
      else if (lesson === 1) note(isCoarse ? 'Flight lesson 2/2 · Now hold <b>right</b> of the seagull.' : 'Flight lesson 2/2 · Now hold <b>→</b> (or D) to turn right.');
      else note('The map says: "Cross the river at the bridge. Past the red barn, the cottage with all the chimneys."');
      goalsUI();
    }
    lessonUI();
    const pad = $('#fP'), cam = () => [clamp(B.x - VW / 2, 0, MW - VW), clamp(B.y - VH / 2, 0, MH - VH)];
    const toMap = e => { const r = view.getBoundingClientRect(); const [cx, cy] = cam(); return [cx + (e.clientX - r.left) / r.width * VW, cy + (e.clientY - r.top) / r.height * VH]; };
    pad.addEventListener('pointerdown', e => { held = e; pad.setPointerCapture(e.pointerId); });
    pad.addEventListener('pointermove', e => { if (held) held = e; });
    const up = () => { held = null; }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    const kd = e => { if (e.target === cmd) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'd', 'w', 's', 'q', 'z'].includes(k)) { keys[k] = true; e.preventDefault(); } if (k === 'g' && has('goggles')) wear(); };
    const ku = e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; keys[k] = false; };
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    function wear() {
      if (ir || !has('goggles')) return;
      if (!goals.circle) { say('Not yet! Find the cottage first, then circle it.', 'Seagull', 2600); return; }
      ir = true; goals.goggles = true; irT = 0; $('#fA').classList.remove('show'); goalsUI(); progress();
      note('Infrared on. Fly along every red pipe, all the way.');
      say('Whoa. Three warm pipes under the snow! Let\'s check where each one goes.', 'Beaver', 4200);
    }
    $('#fA').onclick = wear;
    S.mini.onItem = id => { if (id === 'goggles') wear(); else say(id === 'map' ? ITEMS.map.look : 'Not now. Keep flying!', null, 2200); };
    S.mini.onCommand = (p, raw) => { if (p && p.special === 'hint') return hint(); if (/goggle|lunette|infra/.test(norm(raw))) return wear(); say('Keep flying! Steer with the arrows.', null, 1800); };
    function tickFlight(dt) {
      let turn = 0, speed = 58;
      if (keys.ArrowLeft || keys.a || keys.q) turn -= 1; if (keys.ArrowRight || keys.d) turn += 1;
      if (keys.ArrowUp || keys.w || keys.z) speed = 95; if (keys.ArrowDown || keys.s) speed = 32;
      if (held) {
        const [tx, ty] = toMap(held), want = Math.atan2(ty - B.y, tx - B.x); let d = want - B.a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        turn = clamp(d * 3, -1.2, 1.2); speed = Math.hypot(tx - B.x, ty - B.y) < 20 ? 32 : 80;
      }
      const dA = turn * 2.2 * dt;
      if (lesson === 0 && dA < 0) { turnL -= dA; if (turnL > 0.6) { lesson = 1; progress(); lessonUI(); say('Nice turn!', 'Seagull', 1400); } }
      if (lesson === 1 && dA > 0) { turnR += dA; if (turnR > 0.6) { lesson = 2; progress(); lessonUI(); say('You\'re a natural. Now, the bridge over the frozen river!', 'Seagull', 3000); } }
      B.a += dA; B.v += (speed - B.v) * Math.min(1, dt * 3);
      B.x += Math.cos(B.a) * B.v * dt; B.y += Math.sin(B.a) * B.v * dt;
      if (B.x < 25 || B.x > MW - 25 || B.y < 25 || B.y > MH - 25) { B.x = clamp(B.x, 25, MW - 25); B.y = clamp(B.y, 25, MH - 25); B.a += Math.PI * dt * 2; }
      if (lesson < 2) return;
      if (!goals.bridge && Math.hypot(B.x - P.bridge[0], B.y - P.bridge[1]) < 60) { goals.bridge = true; goalsUI(); progress(); say('The bridge! Now, past the red barn.', 'Seagull', 2600); }
      if (!goals.barn && Math.hypot(B.x - P.barn[0], B.y - P.barn[1]) < 75) { goals.barn = goals.bridge = true; goalsUI(); progress(); say('The red barn! The cottage must be close. East!', 'Seagull', 2600); }
      const dc = Math.hypot(B.x - P.cottage[0], B.y - P.cottage[1]);
      if (!goals.cottage && dc < 100) { goals.cottage = goals.barn = goals.bridge = true; goalsUI(); progress(); say('Twenty-three chimneys! Circle it, so we see what\'s going on.', 'Seagull', 3400); }
      if (goals.cottage && !goals.circle && dc < 170 && dc > 20) {
        const an = Math.atan2(B.y - P.cottage[1], B.x - P.cottage[0]), k = Math.floor((an + Math.PI) / (Math.PI * 2) * 8) % 8;
        if (!sect[k]) { sect[k] = true; progress(); if (sect.every(Boolean)) { goals.circle = true; goalsUI(); $('#fA').classList.add('show'); note('Now put on the goggles!'); say('Smoke goes in. Nothing comes out. Put on the goggles, boss!', 'Seagull', 4500); } }
      }
      if (ir) {
        recon.forEach((r, i) => {
          if (r.done) return; let hit = false;
          r.pts.forEach((p, j) => { if (!r.seen[j] && Math.hypot(B.x - p[0], B.y - p[1]) < 55) { r.seen[j] = true; hit = true; } });
          if (hit) { goalsUI(); if (pct(r) >= 90) { r.done = true; r.seen.fill(true); progress(); goalsUI(); const n = recon.filter(q => q.done).length;
            say(n < 3 ? `Pipe ${i + 1} ends right under the hollow tree. ${n === 1 ? 'Two' : 'One'} to go!` : 'All three end under the hollow tree! Back to the lookout.', 'Seagull', 3400); if (n === 3) end(); } }
        });
      }
    }
    function drawRider(c, sx, sy, t) {
      c.save(); c.translate(sx, sy); c.rotate(B.a + Math.PI / 2);
      c.globalAlpha = 0.25; drawSpr(c, 'rider', Math.floor(t * 8), 26, SPR.rider.h * 2 + 44, false, 4); c.globalAlpha = 1;
      drawSpr(c, 'rider', Math.floor(t * 8), 0, SPR.rider.h * 2, false, 4); c.restore();
    }
    S.mini.render = (c, t) => {
      const dt = Math.min(0.05, t - (S.mini._t ?? t)); S.mini._t = t;
      if (!done) tickFlight(dt);
      c.imageSmoothingEnabled = false;
      const [cx, cy] = cam();
      c.drawImage(MAP, cx, cy, VW, VH, 0, 0, W, H);
      if (goals.cottage && !goals.circle) { const [hx, hy] = P.cottage; c.lineWidth = 12; for (let k = 0; k < 8; k++) { c.strokeStyle = sect[k] ? '#f2c240' : 'rgba(255,255,255,0.6)'; c.beginPath(); c.arc((hx - cx) * Z, (hy - cy) * Z, 120 * Z, -Math.PI + k * Math.PI / 4 + 0.07, -Math.PI + (k + 1) * Math.PI / 4 - 0.07); c.stroke(); } }
      if (ir) { irT = Math.min(1, irT + dt / 1.5); const lens = infraredLens(c); drawPipes(c, Z, cx, cy, irT, t, recon); c.drawImage(lens, 0, 0); }
      drawRider(c, (B.x - cx) * Z, (B.y - cy) * Z, t);
    };
    async function end() {
      done = true; note('All three pipes checked. Back to the lookout!'); await sleep(2600);
      removeEventListener('keydown', kd); removeEventListener('keyup', ku);
      await blackOut(); S.mode = 'room'; closeMini(); resolve();
    }
  });
}

/* ===== Walkable grid for the map (white = snow you can walk on; houses, trees, fences, river and lakes are blocked) ===== */
let WALK = null;
function walkGrid() {
  if (WALK) return WALK;
  const im = IMG.walk, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
  const x = cv.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, im.width, im.height).data;
  const gw = im.width, gh = im.height, ok = new Uint8Array(gw * gh);
  for (let i = 0; i < gw * gh; i++) ok[i] = d[i * 4] > 127 ? 1 : 0;
  WALK = { gw, gh, ok, C: IMG.map.width / gw };
  return WALK;
}
function walkable(mx, my) { const G = walkGrid(), gx = Math.floor(mx / G.C), gy = Math.floor(my / G.C); return gx >= 0 && gy >= 0 && gx < G.gw && gy < G.gh && G.ok[gy * G.gw + gx] === 1; }
function nearestWalkable(gx, gy) {
  const G = walkGrid();
  for (let r = 0; r < 40; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = gx + dx, y = gy + dy;
    if (x >= 0 && y >= 0 && x < G.gw && y < G.gh && G.ok[y * G.gw + x]) return [x, y];
  }
  return null;
}
function lineClear(a, b) {
  const G = walkGrid(); let [x0, y0] = a; const [x1, y1] = b, n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
  for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); if (!G.ok[y * G.gw + x]) return false; }
  return true;
}
function findPath(sx, sy, tx, ty) {
  const G = walkGrid(), C = G.C;
  const s = nearestWalkable(Math.floor(sx / C), Math.floor(sy / C)); if (!s) return [];
  // aim for the reachable cell closest to where the player clicked (a click on a tree or a house still walks you next to it)
  const seen = new Uint8Array(G.gw * G.gh), q = [s[1] * G.gw + s[0]]; seen[q[0]] = 1;
  const gx = Math.floor(tx / C), gy = Math.floor(ty / C); let best = q[0], bd = Infinity;
  for (let k = 0; k < q.length; k++) {
    const i = q[k], x = i % G.gw, y = Math.floor(i / G.gw), d = Math.hypot(x - gx, y - gy); if (d < bd) { bd = d; best = i; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= G.gw || ny >= G.gh) continue; const ni = ny * G.gw + nx; if (!seen[ni] && G.ok[ni]) { seen[ni] = 1; q.push(ni); } }
  }
  const t = [best % G.gw, Math.floor(best / G.gw)];
  const N = G.gw * G.gh, g = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const id = (x, y) => y * G.gw + x, si = id(...s), ti = id(...t), h = i => Math.hypot(i % G.gw - t[0], Math.floor(i / G.gw) - t[1]);
  const open = [si]; g[si] = 0; const f = new Float32Array(N).fill(Infinity); f[si] = h(si);
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
    const cur = open.splice(bi, 1)[0]; if (cur === ti) break; closed[cur] = 1;
    const cx = cur % G.gw, cy = Math.floor(cur / G.gw);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= G.gw || ny >= G.gh) continue;
      const ni = id(nx, ny); if (!G.ok[ni] || closed[ni]) continue;
      if (dx && dy && (!G.ok[id(cx + dx, cy)] || !G.ok[id(cx, cy + dy)])) continue;
      const ng = g[cur] + (dx && dy ? 1.414 : 1); if (ng < g[ni]) { g[ni] = ng; f[ni] = ng + h(ni); came[ni] = cur; if (!open.includes(ni)) open.push(ni); }
    }
  }
  if (came[ti] < 0 && si !== ti) return [];
  const cells = []; for (let i = ti; i !== -1; i = came[i]) { cells.unshift([i % G.gw, Math.floor(i / G.gw)]); if (i === si) break; }
  const out = []; let anchor = cells[0];
  for (let i = 1; i < cells.length; i++) if (!lineClear(anchor, cells[i])) { anchor = cells[i - 1]; out.push(anchor); }
  out.push(cells[cells.length - 1]);
  return out.map(([x, y]) => [(x + 0.5) * C, (y + 0.5) * C]);
}

/* ===== Christmas Eve: walk on the map to the hollow tree, around houses, trees, fences, the river and the lakes ===== */
function miniMapWalk() {
  return new Promise(resolve => {
    const MAP = IMG.map, MW = MAP.width, MH = MAP.height, Z = MAPZ, VW = W / Z, VH = H / Z, P = MAPC.places;
    const B = { x: P.start[0], y: P.start[1], face: -1, moving: false, path: [], goal: null };
    let keys = {}, done = false;
    openMini(`<div class="fl"><div class="fl-top"><span class="fl-note">${isCoarse ? 'Tap' : 'Click'} on the map to walk. The warm pipes lead to the hollow tree.</span></div><div class="fl-pad" id="fP"></div></div>`,
      () => ({ key: 'mw', h: ['Walk to the hollow tree.', 'The hollow tree is in the forest, top left. Houses, trees and fences are in the way: go around them.', `${isCoarse ? 'Tap' : 'Click'} on the snow just under the big bare tree, top left. The beaver finds his way.`] }));
    S.mode = 'flight'; S.mini.dbg = { B, go: (x, y) => setGoal(x, y) };
    const cam = () => [clamp(B.x - VW / 2, 0, MW - VW), clamp(B.y - VH / 2, 0, MH - VH)];
    function setGoal(mx, my) { B.path = findPath(B.x, B.y, mx, my); B.goal = B.path.length ? B.path[B.path.length - 1] : null; if (!B.path.length && Math.hypot(mx - B.x, my - B.y) > 20) say('No way through there.', null, 1400); }
    $('#fP').addEventListener('pointerdown', e => { const r = view.getBoundingClientRect(); const [cx, cy] = cam(); setGoal(clamp(cx + (e.clientX - r.left) / r.width * VW, 4, MW - 4), clamp(cy + (e.clientY - r.top) / r.height * VH, 4, MH - 4)); });
    const kd = e => { if (e.target === cmd) return; keys[e.key] = true; if (e.key.startsWith('Arrow')) e.preventDefault(); }, ku = e => { keys[e.key] = false; };
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    S.mini.onCommand = p => { if (p && p.special === 'hint') return hint(); say('Click on the map to walk.', null, 1600); };
    S.mini.onItem = id => say(id === 'goggles' ? 'The goggles are on. The pipes glow red.' : 'Not now. Find the hollow tree.', null, 2000);
    S.mini.render = (c, t) => {
      const dt = Math.min(0.05, t - (S.mini._t ?? t)); S.mini._t = t;
      const kx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a || keys.q ? 1 : 0), ky = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w || keys.z ? 1 : 0);
      const sp = 90 * dt; B.moving = false;
      if ((kx || ky) && !done) {
        B.path = []; B.goal = null; const l = Math.hypot(kx, ky), nx = B.x + kx / l * sp, ny = B.y + ky / l * sp;
        if (walkable(nx, ny)) { B.x = nx; B.y = ny; B.moving = true; } else if (walkable(nx, B.y)) { B.x = nx; B.moving = true; } else if (walkable(B.x, ny)) { B.y = ny; B.moving = true; }
        if (kx) B.face = kx;
      } else if (B.path.length && !done) {
        const [tx, ty] = B.path[0], dx = tx - B.x, dy = ty - B.y, d = Math.hypot(dx, dy);
        if (d <= sp) { B.x = tx; B.y = ty; B.path.shift(); } else { B.x += dx / d * sp; B.y += dy / d * sp; }
        if (Math.abs(dx) > 1) B.face = dx > 0 ? 1 : -1; B.moving = true;
      }
      if (!done && Math.hypot(B.x - P.treeBase[0], B.y - P.treeBase[1]) < 50) { done = true; progress(); setTimeout(finish, 500); }
      c.imageSmoothingEnabled = false; const [cx, cy] = cam();
      c.drawImage(MAP, cx, cy, VW, VH, 0, 0, W, H);
      drawPipes(c, Z, cx, cy, 0.5, t);
      if (B.goal && B.moving) { c.fillStyle = 'rgba(242,194,64,0.9)'; const s = 10 + Math.sin(t * 8) * 3; c.fillRect((B.goal[0] - cx) * Z - s, (B.goal[1] - cy) * Z - s, s * 2, s * 2); }
      drawSpr(c, 'beaver-walk', B.moving ? Math.floor(t * 9) % 4 : 3, (B.x - cx) * Z, (B.y - cy) * Z, B.face < 0, 3);
    };
    async function finish() { removeEventListener('keydown', kd); removeEventListener('keyup', ku); await blackOut(); S.mode = 'room'; closeMini(); resolve(); }
  });
}
