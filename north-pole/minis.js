/* Operation North Pole — mini-games. Each returns a Promise that resolves when the game is won. */
'use strict';

const miniEl = $('#mini');
function openMini(html, step) { miniEl.innerHTML = html; miniEl.classList.add('show'); S.mini = { step }; S.block++; S.hintKey = ''; progress(); }
function closeMini() { miniEl.classList.remove('show'); miniEl.innerHTML = ''; S.mini = null; S.block = Math.max(0, S.block - 1); progress(); }
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function shake(el) { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); }

/* ===== 1. Match against the clock (mail room) ===== */
function miniMatch() {
  return new Promise(resolve => {
    const NAMES = ['Emma', 'Lucas', 'Léa', 'Noah', 'Chloé', 'Hugo'];
    const ADDR = { Emma: '12 Snow Lane, Lyon', Lucas: '3 Pine Road, Oslo', 'Léa': '8 Rue des Lilas, Nantes', Noah: '21 Elm Street, Leeds', 'Chloé': '5 Via Roma, Turin', Hugo: '40 Calle Sol, Seville' };
    const SEQ = ['Emma', 'Lucas', 'Léa', 'Noah', 'Emma', 'Chloé', 'Hugo', 'Léa', 'Noah', 'Hugo', 'Lucas'];
    const seen = new Set(); let i = 0, doubles = 0, time = 60, done = false, auto = false;
    const letters = SEQ.map(n => { const d = seen.has(n); seen.add(n); return { n, d }; });
    openMini(`<div class="mg">
      <div class="hud"><span class="goal">Match each letter to its name. Doubles light up!</span><span>Letter <b id="mN">1</b>/${SEQ.length}</span><span class="clock" id="mT">1:00</span></div>
      <div class="body"><div class="letter" id="mL"></div><div class="names" id="mNames">${NAMES.map(n => `<button type="button" data-n="${n}"><span>${n}</span><span class="t"></span></button>`).join('')}</div></div>
      <div class="pile" id="mP">Doubles: <span id="mD">none yet</span></div></div>`,
      () => ({ key: 'mini1', h: ['Read the name on the letter.', 'The list on the right has the same names. A ticked name was already sent once.', 'Click the name that matches the letter. If it already has a tick, it\'s a double!'] }));
    const ticked = new Set(), L = $('#mL');
    function show() {
      const l = letters[i]; if (!l) return;
      $('#mN').textContent = i + 1;
      L.className = 'letter';
      L.innerHTML = `<span class="stamp"></span><span class="from">Dear Santa, from:</span><span class="name">${l.n}</span><span class="addr${l.d ? ' tree' : ''}">${l.d ? 'The Hollow Tree, the forest' : ADDR[l.n]}</span>`;
    }
    function settle(n, btn) {
      const l = letters[i];
      if (ticked.has(n)) { doubles++; btn.classList.remove('flash'); void btn.offsetWidth; btn.classList.add('flash'); L.classList.add('dbl'); $('#mD').innerHTML = Array.from({ length: doubles }, () => '<span class="env">Hollow Tree</span>').join(' '); if (!auto) say('Double! Same child, second letter.', null, 1600); }
      else { ticked.add(n); btn.classList.add('ticked'); btn.querySelector('.t').textContent = '✓'; }
      progress();
      L.classList.add('fly');
      i++;
      if (i >= letters.length) finish(); else setTimeout(show, auto ? 120 : 300);
    }
    $('#mNames').addEventListener('click', e => {
      const btn = e.target.closest('button'); if (!btn || done || auto) return;
      const l = letters[i]; if (!l) return;
      if (btn.dataset.n !== l.n) { shake(btn); say('Not this name. Read the letter again.', null, 1800); return; }
      settle(l.n, btn);
    });
    const clock = setInterval(() => {
      if (done) return; time -= 0.25;
      const s = Math.max(0, Math.ceil(time)); $('#mT').textContent = `0:${String(s).padStart(2, '0')}`; $('#mT').classList.toggle('low', s <= 10);
      if (time <= 0 && !auto) { auto = true; say('Time! The squirrels sort the rest.', 'Squirrels', 2500); const go = () => { if (done) return; const l = letters[i]; settle(l.n, document.querySelector(`#mNames button[data-n="${l.n}"]`)); if (!done) setTimeout(go, 260); }; setTimeout(go, 500); }
    }, 250);
    async function finish() {
      done = true; clearInterval(clock);
      await sleep(700);
      closeMini(); resolve(doubles);
    }
    show();
  });
}

/* ===== 2. Spot the weird name (ops room) ===== */
function miniWeird() {
  return new Promise(resolve => {
    const REG = ['Adam', 'Arthur', 'Chloé', 'Emma', 'Gabriel', 'Hugo', 'Inès', 'Jade', 'Jules', 'Léa', 'Lina', 'Louis', 'Lucas', 'Mila', 'Nina', 'Noah', 'Rose', 'Sacha', 'Tom', 'Zoé'];
    const LIST = ['Emma', 'R. Coon', 'Hugo', 'Jade', 'Rick O\'Onn', 'Louis', 'Mr Racc', 'Zoé', 'Rocco On', 'Nina'];
    let i = 0, found = 0, done = false; const NEED = LIST.filter(n => !REG.includes(n)).length;
    openMini(`<div class="mg rg">
      <div class="hud"><span class="goal">Is each name on the nice list in the register?</span><span class="catches" id="wC">${'<i></i>'.repeat(LIST.length)}</span></div>
      <div class="body">
        <div class="reg"><div class="regh">The register · every real child</div><ol>${REG.map(n => `<li>${n}</li>`).join('')}</ol></div>
        <div class="chk"><div class="regh">Nice list · name ${'<b id="wN">1</b>'} of ${LIST.length}</div>
          <div class="ncard big" id="wName"></div>
          <div class="btns"><button type="button" class="plank big" id="wYes">✓ In the register</button><button type="button" class="plank big red" id="wNo">✗ Not in the register</button></div>
          <div class="pile" id="wOut"></div></div>
      </div></div>`,
      () => ({ key: 'mini2', h: ['Read the name, then look for it in the register on the left.', 'The register is in alphabetical order. Real names are in it; made-up names are not.', `"${LIST[i] || ''}" is ${REG.includes(LIST[i]) ? '' : 'not '}in the register.`] }));
    const show = () => { $('#wName').textContent = LIST[i]; $('#wN').textContent = i + 1; };
    show();
    const answer = yes => {
      if (done) return;
      const name = LIST[i], real = REG.includes(name);
      if (yes !== real) { say(real ? `Look again: ${name} is in the register.` : `Look again: no "${name}" in the register.`, null, 2200); wrong && wrong(''); return; }
      document.querySelectorAll('#wC i')[i].classList.add('on');
      if (!real) { found++; $('#wOut').insertAdjacentHTML('beforeend', `<span class="env">${name} · Hollow Tree</span>`); say(pick(['Not in the register! And the address… the hollow tree.', 'Another one. Same address: the hollow tree.']), null, 2000); }
      else say(`${name} is real. Checked.`, null, 1100);
      progress(); i++;
      if (i >= LIST.length) { done = true; setTimeout(() => { closeMini(); resolve(found); }, 1400); } else show();
    };
    $('#wYes').onclick = () => answer(true); $('#wNo').onclick = () => answer(false);
    S.mini.onCommand = (p, raw) => { const n = norm(raw); if (p && p.special === 'hint') return hint(); if (/^(yes|oui|in|real|ok)/.test(n)) answer(true); else if (/^(no|non|not|fake)/.test(n)) answer(false); };
  });
}

/* ===== 3. Wish-card puzzle (warehouse) ===== */
function trainPicture() {
  const c = document.createElement('canvas'); c.width = 960; c.height = 540; const x = c.getContext('2d');
  x.fillStyle = '#f3ead2'; x.fillRect(0, 0, 960, 540);
  x.fillStyle = '#c0262d'; x.fillRect(0, 0, 960, 14); x.fillRect(0, 526, 960, 14); x.fillRect(0, 0, 14, 540); x.fillRect(946, 0, 14, 540);
  for (let i = 0; i < 30; i++) { x.fillStyle = i % 2 ? '#3F5B1E' : '#f2c240'; x.fillRect(30 + (i * 157) % 900, 30 + (i * 71) % 120, 8, 8); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#262D1E';
  x.font = '44px "Press Start 2P", monospace'; x.fillText('50 TINY WISHES =', 480, 100);
  x.fillStyle = '#5d6577'; x.fillRect(0, 334, 960, 8);
  for (let k = 0; k < 40; k++) { x.fillStyle = '#8a5a3a'; x.fillRect(k * 24 + 4, 342, 14, 10); }
  const R = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  const wheel = (cx, cy, r) => { x.fillStyle = '#1b1d2e'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.fillStyle = '#a9b1c2'; x.beginPath(); x.arc(cx, cy, r * 0.4, 0, 7); x.fill(); };
  x.fillStyle = 'rgba(255,255,255,0.9)'; [[100, 200, 16], [132, 178, 20], [175, 162, 24]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); });
  R(60, 250, 200, 70, '#c0262d'); R(190, 212, 76, 108, '#861a20'); R(180, 202, 96, 14, '#1b1d2e'); R(205, 228, 44, 34, '#cfeaff');
  R(38, 262, 28, 56, '#1b1d2e'); R(80, 214, 26, 40, '#1b1d2e'); R(40, 276, 14, 14, '#f2c240'); R(60, 316, 210, 8, '#1b1d2e');
  wheel(95, 330, 22); wheel(155, 330, 22); wheel(232, 330, 22);
  ['#3F5B1E', '#6aa9e0', '#f2c240', '#c0262d'].forEach((col, i) => {
    const a = 300 + i * 162; R(a - 18, 298, 18, 6, '#1b1d2e'); R(a, 245, 145, 75, col); R(a - 4, 237, 153, 10, '#1b1d2e');
    for (let k = 0; k < 3; k++) R(a + 14 + k * 44, 258, 28, 24, '#cfeaff');
    wheel(a + 30, 330, 18); wheel(a + 115, 330, 18);
  });
  x.fillStyle = '#262D1E'; x.font = '26px "Press Start 2P", monospace'; x.fillText('RETURN ADDRESS:', 480, 404);
  x.fillStyle = '#f2c240'; x.fillRect(120, 440, 720, 76);
  x.fillStyle = '#7a1218'; x.font = '38px "Press Start 2P", monospace'; x.fillText('THE HOLLOW TREE', 480, 482);
  return c.toDataURL();
}
function miniPuzzle() {
  return new Promise(resolve => {
    const url = trainPicture();
    let order; do { order = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(() => Math.random() - 0.5); } while (order.filter((v, i) => v === i).length > 2);
    let sel = -1, done = false;
    openMini(`<div class="mg">
      <div class="hud"><span class="goal">The wish cards are puzzle pieces. Tap two cards to swap them.</span><span id="pOk">0/9 in place</span></div>
      <div class="puz"><div class="grid3" id="pG"></div></div>
      <div class="pile" id="pCap">Each card is one tiny wish. Together they make…</div></div>`,
      () => ({ key: 'mini3', h: ['The fifty wish cards make one picture.', 'Read the words: they go across the cards. The train goes in the middle row.', 'Tap a card, then tap the place where it belongs. Top row: "50 TINY WISHES". Bottom row: "THE HOLLOW TREE".'] }));
    const G = $('#pG');
    function draw() {
      G.innerHTML = order.map((p, i) => `<button type="button" class="tile${sel === i ? ' sel' : ''}${p === i ? ' ok' : ''}" data-i="${i}" aria-label="Wish card ${i + 1}" style="background-image:url(${url});background-position:${(p % 3) * 50}% ${Math.floor(p / 3) * 50}%"></button>`).join('');
      $('#pOk').textContent = order.filter((v, i) => v === i).length + '/9 in place';
    }
    G.addEventListener('click', async e => {
      const b = e.target.closest('.tile'); if (!b || done) return;
      const i = +b.dataset.i;
      if (sel < 0) { sel = i; draw(); return; }
      if (sel === i) { sel = -1; draw(); return; }
      const before = order.filter((v, k) => v === k).length;
      [order[sel], order[i]] = [order[i], order[sel]]; sel = -1; draw();
      if (order.filter((v, k) => v === k).length > before) progress();
      if (order.every((v, k) => v === k)) {
        done = true; G.querySelectorAll('.tile').forEach(t => t.classList.add('win')); G.style.gap = '0';
        $('#pCap').innerHTML = '<span class="env">One giant train set. 400 metres of track.</span>';
        await sleep(2200); closeMini(); resolve();
      }
    });
    draw();
  });
}

/* ===== 5. Notebook on the map (Christmas Eve) ===== */
function miniNotebookMap() {
  return new Promise(resolve => {
    const WORLD = IMG.map, WW = WORLD.width, WH = WORLD.height, PLACES = MAPC.places;
    const ORIG = ['mail', 'ops', 'ware', 'cottage'], TAG = ['Mail room', 'Nice list', 'Wishes', 'Chimneys'];
    const placed = [false, false, false, false]; let sel = -1, done = false, t0 = performance.now();
    openMini(`<div class="mg">
      <div class="hud"><span class="goal">Drag each clue onto the map.</span><span id="nN">0/4</span></div>
      <div class="nm"><div class="clues" id="nC">${CUTS.levels.map((l, i) => `<button type="button" class="clue" data-i="${i}"><b>Day ${l.advent_day} · ${TAG[i]}</b>${esc(S.clues[i] || l.clue)}</button>`).join('')}</div>
      <div class="mapbox" id="nM"><canvas id="nCv"></canvas></div></div></div>`,
      () => ({ key: 'mininb', h: ['Put each clue on the map.', 'The clues are the four cards on the left. The map is on the right.', 'Drag each card onto the map. Or tap a card, then tap the map.'] }));
    const cv = $('#nCv'), box = $('#nM'), cx = cv.getContext('2d');
    function fitC() { cv.width = box.clientWidth * 2; cv.height = box.clientHeight * 2; }
    fitC();
    function geo() { const sc = Math.min(cv.width / WW, cv.height / WH), ox = (cv.width - WW * sc) / 2, oy = (cv.height - WH * sc) / 2; return [sc, ox, oy]; }
    let raf;
    function drawMap() {
      const t = (performance.now() - t0) / 1000, [sc, ox, oy] = geo();
      cx.imageSmoothingEnabled = false; cx.fillStyle = '#e6edf8'; cx.fillRect(0, 0, cv.width, cv.height);
      cx.drawImage(WORLD, ox, oy, WW * sc, WH * sc);
      const [tx, ty] = PLACES.tree;
      placed.forEach((p, i) => {
        if (!p) return; const [px, py] = PLACES[ORIG[i]];
        cx.strokeStyle = '#b3202a'; cx.lineWidth = 7; cx.beginPath(); cx.moveTo(ox + px * sc, oy + py * sc); cx.lineTo(ox + tx * sc, oy + ty * sc); cx.stroke();
        cx.fillStyle = '#c0262d'; cx.beginPath(); cx.arc(ox + px * sc, oy + py * sc, 14, 0, 7); cx.fill();
        cx.font = '34px "VT323", monospace'; cx.fillStyle = '#2a1608'; cx.textAlign = ['right', 'center', 'left', 'center'][i]; cx.fillText(TAG[i], ox + px * sc + [-22, 0, 22, 0][i], oy + py * sc + [8, 44, 8, 40][i]);
      });
      if (placed.every(Boolean)) {
        const s = 60 + Math.sin(t * 6) * 8; cx.strokeStyle = '#f2c240'; cx.lineWidth = 10; cx.strokeRect(ox + tx * sc - s, oy + ty * sc - s, s * 2, s * 2);
        cx.font = '22px "Press Start 2P", monospace'; cx.textAlign = 'center'; const lw = cx.measureText('THE HOLLOW TREE').width + 24;
        cx.fillStyle = '#b3202a'; cx.fillRect(ox + tx * sc - lw / 2, oy + ty * sc + s + 10, lw, 46); cx.fillStyle = '#ffe7a1'; cx.fillText('THE HOLLOW TREE', ox + tx * sc, oy + ty * sc + s + 42);
      }
      raf = requestAnimationFrame(drawMap);
    }
    drawMap();
    async function place(i) {
      if (placed[i] || done) return; placed[i] = true; sel = -1; progress();
      document.querySelectorAll('.clue').forEach(b => { b.classList.toggle('used', placed[+b.dataset.i]); b.classList.remove('sel'); });
      const n = placed.filter(Boolean).length; $('#nN').textContent = n + '/4';
      if (n === 4) { done = true; await sleep(1800); cancelAnimationFrame(raf); closeMini(); resolve(); }
    }
    let drag = null;
    $('#nC').addEventListener('pointerdown', e => {
      const b = e.target.closest('.clue'); if (!b || done) return; e.preventDefault();
      drag = { b, i: +b.dataset.i, x0: e.clientX, y0: e.clientY, ghost: null };
      b.setPointerCapture(e.pointerId);
    });
    $('#nC').addEventListener('pointermove', e => {
      if (!drag) return;
      if (!drag.ghost && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 8) { drag.ghost = drag.b.cloneNode(true); drag.ghost.classList.add('drag'); document.body.appendChild(drag.ghost); }
      if (drag.ghost) { drag.ghost.style.left = e.clientX - 40 + 'px'; drag.ghost.style.top = e.clientY - 20 + 'px'; }
    });
    const endDrag = e => {
      if (!drag) return; const d = drag; drag = null;
      if (d.ghost) { d.ghost.remove(); const r = box.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) place(d.i); else say('Drop the clue on the map.', null, 1500); }
      else { sel = sel === d.i ? -1 : d.i; document.querySelectorAll('.clue').forEach(b => b.classList.toggle('sel', +b.dataset.i === sel)); if (sel >= 0) say('Now tap the map.', null, 1400); }
    };
    $('#nC').addEventListener('pointerup', endDrag); $('#nC').addEventListener('pointercancel', () => { if (drag && drag.ghost) drag.ghost.remove(); drag = null; });
    box.addEventListener('click', () => { if (sel >= 0) place(sel); else say('Pick a clue first.', null, 1400); });
  });
}
