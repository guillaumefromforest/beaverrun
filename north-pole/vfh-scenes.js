/* Very Forest Holidays: scene renderer for the game.
   Usage:
     await VFHScenes.load('./');              // folder that contains scenes/
     VFHScenes.render('opsroom', ctx, t, { day: 18 });  // ctx is a 1920x1080 canvas context, t in seconds
   Scenes: opsroom, mailroom, rooftops, wishes, warehouse, alps, hollowtree. */
const VFHScenes = (() => {
  const W = 1920, H = 1080;
  const SCENES = {
    opsroom:    { file: 'opsroom.jpg',    title: 'Ops room',                use: 'Hub and level 2, Naughty or Nice (team beavers). The advent calendar marks the day.' },
    mailroom:   { file: 'mailroom.jpg',   title: 'Mail room',               use: 'Level 1, The Lists (the squirrel)' },
    rooftops:   { file: 'rooftops.jpg',   title: 'Rooftops / village',      use: 'Title screen, and the Christmas Eve chimney where the raccoon is caught.', snow: 90 },
    wishes:     { file: 'wishes.jpg',     title: 'Aerial view',             use: 'Level 4, Know Your Chimney (the seagulls)', snow: 60 },
    warehouse:  { file: 'warehouse.jpg',  title: 'Warehouse',               use: 'Level 3, The Wishes (the owl)' },
    alps:       { file: 'alps-loop.jpg',  title: 'Flight over the Alps',    use: 'Christmas Eve: the sleigh takes off. Scrolls in a seamless loop.', snow: 70, scroll: 60 },
    hollowtree: { file: 'hollowtree.jpg', title: 'The hollow tree',         use: 'Christmas Eve: nobody home, paw prints lead to a chimney.', snow: 80 },
    street:     { file: 'street.jpg',     title: 'Street to the office',    use: 'Intro: the walk to the office.', snow: 70 },
    gullpost:   { file: 'gullpost.jpg',   title: 'Seagull lookout',         use: 'Level 4, Know Your Chimney: the seagulls\' post outside the office.', snow: 60 },
    cottage:    { file: 'cottage.jpg',    title: 'The cottage',             use: 'Christmas Eve: the paw prints lead to this house; the raccoon is in the big chimney.', snow: 70 }
  };
  // Advent calendar cells in the ops room image (centre x, centre y), in 1920x1080 coordinates.
  const COLS = [695, 753, 811, 869, 927], ROWS = [335, 392, 448, 505, 562];
  const CELL = d => d <= 19 ? [COLS[(d - 1) % 5], ROWS[Math.floor((d - 1) / 5)]] : d === 20 ? [COLS[4], ROWS[3]] : [COLS[d - 20], ROWS[4]];
  const imgs = {}, flakes = {};

  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function load(basePath) {
    basePath = basePath || '';
    return Promise.all(Object.entries(SCENES).map(([k, s]) => new Promise(res => {
      const im = new Image(); im.onload = () => { imgs[k] = im; res(); }; im.onerror = () => res(); im.src = basePath + 'scenes/' + s.file;
      if (s.snow) { const r = rng(k.length * 97 + s.snow); flakes[k] = Array.from({ length: s.snow }, () => ({ x: r() * W, y: r() * H, v: 30 + r() * 60, d: r() * 6.28, z: r() < 0.3 ? 6 : 4 })); }
    })));
  }
  function snow(ctx, list, t) { ctx.fillStyle = 'rgba(255,255,255,0.92)'; for (const f of list) { const y = (f.y + t * f.v) % H, x = (f.x + Math.sin(t * 0.8 + f.d) * 14 + W) % W; ctx.fillRect(Math.round(x / 4) * 4, Math.round(y / 4) * 4, f.z, f.z); } }
  function advent(ctx, t, day, glow) {
    for (let d = 1; d <= 24; d++) {
      const [cx, cy] = CELL(d), x = cx - 24, y = cy - 22, w = 48, h = 44;
      if (d < day) { ctx.fillStyle = 'rgba(20,10,10,0.45)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#f2c240'; ctx.fillRect(x + 30, y + 30, 8, 4); ctx.fillRect(x + 26, y + 26, 4, 4); ctx.fillRect(x + 38, y + 22, 4, 8); }
      else if (d === day && glow) { const on = Math.sin(t * 4) > 0; ctx.fillStyle = on ? '#ffe88a' : '#f2c240'; ctx.fillRect(x - 6, y - 6, w + 12, 6); ctx.fillRect(x - 6, y + h, w + 12, 6); ctx.fillRect(x - 6, y, 6, h); ctx.fillRect(x + w, y, 6, h); ctx.fillStyle = on ? 'rgba(255,232,138,0.25)' : 'rgba(255,232,138,0.1)'; ctx.fillRect(x, y, w, h); }
    }
  }
  function fire(ctx, t) {
    const a = 0.10 + 0.08 * Math.abs(Math.sin(t * 7)) + 0.05 * Math.sin(t * 13);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,140,40,${a.toFixed(3)})`; ctx.fillRect(1712, 640, 108, 140);
    ctx.fillStyle = `rgba(255,120,30,${(a * 0.4).toFixed(3)})`; ctx.fillRect(1640, 780, 260, 120);
    ctx.restore();
  }
  function render(name, ctx, t, opts) {
    opts = opts || {}; t = t || 0; const s = SCENES[name], im = imgs[name]; if (!s || !im) return;
    ctx.imageSmoothingEnabled = false;
    if (s.scroll) { const off = Math.floor(t * s.scroll) % im.width; for (let x = -off; x < W; x += im.width) ctx.drawImage(im, x, 0, im.width, H); }
    else ctx.drawImage(im, 0, 0, W, H);
    if (name === 'opsroom') { advent(ctx, t, opts.day || 18, opts.glow !== false); fire(ctx, t); }
    if (flakes[name]) snow(ctx, flakes[name], t);
  }
  return { W, H, SCENES, load, render, image: n => imgs[n] };
})();
if (typeof module !== 'undefined') module.exports = VFHScenes;
