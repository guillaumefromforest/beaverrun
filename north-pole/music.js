/* Operation North Pole — 8-bit theme player (Web Audio). Plays the 2-bar intro once,
   then loops bars 3 to 18 (the two passes of the melody) without the ending. */
'use strict';
const Music = (() => {
  let ac = null, master = null, song = null, events = null, step = 0, nextT = 0, timer = null, playing = false;
  let on = true; try { on = localStorage.getItem('np-music') !== 'off'; } catch (e) {}
  const waves = {};
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function pulseWave(duty) {
    if (waves[duty]) return waves[duty];
    const n = 48, re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) re[k] = 2 * Math.sin(Math.PI * k * duty) / (Math.PI * k);
    return (waves[duty] = ac.createPeriodicWave(re, im));
  }
  let noise = null;
  function noiseBuf() { if (noise) return noise; const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (noise = b); }
  function env(g, t, dur, peak, a, sus, r) {
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.linearRampToValueAtTime(peak * sus, t + a + 0.06); g.gain.setValueAtTime(peak * sus, t + Math.max(a + 0.06, dur - r));
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
  }
  function tone(t, m, dur, kind, vol) {
    const g = ac.createGain(); g.connect(master);
    const oscs = [];
    const mk = (type, f, detune) => { const o = ac.createOscillator(); if (type.duty) o.setPeriodicWave(pulseWave(type.duty)); else o.type = type; o.frequency.value = f; if (detune) o.detune.value = detune; oscs.push(o); return o; };
    if (kind === 'lead' || kind === 'harm') {
      const o = mk({ duty: kind === 'lead' ? 0.5 : 0.25 }, hz(m));
      if (dur > 0.3) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + 0.18); lg.gain.linearRampToValueAtTime(hz(m) * 0.01, t + 0.3); l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur); }
      o.connect(g); env(g, t, dur, vol, 0.004, 0.75, 0.03);
    } else if (kind === 'acc') {
      const a = mk({ duty: 0.25 }, hz(m)), b = mk({ duty: 0.5 }, hz(m), 12), trem = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
      l.frequency.value = 6.5; lg.gain.value = 0.18; l.connect(lg); lg.connect(trem.gain); trem.gain.value = 1;
      const ga = ac.createGain(); ga.gain.value = 0.6; const gb = ac.createGain(); gb.gain.value = 0.4;
      a.connect(ga); b.connect(gb); ga.connect(trem); gb.connect(trem); trem.connect(g); l.start(t); l.stop(t + dur);
      env(g, t, dur, vol, 0.006, 0.6, 0.02);
    } else if (kind === 'horn') {
      const a = mk({ duty: 0.5 }, hz(m)), b = mk({ duty: 0.5 }, hz(m - 12)), f = ac.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 1400; const gb = ac.createGain(); gb.gain.value = 0.5;
      a.connect(f); b.connect(gb); gb.connect(f); f.connect(g); env(g, t, dur, vol, 0.09, 0.8, 0.08);
    } else if (kind === 'bass') {
      const o = mk('triangle', hz(m)); o.connect(g); env(g, t, dur, vol, 0.003, 0.9, 0.02);
    }
    oscs.forEach(o => { o.start(t); o.stop(t + dur + 0.02); });
  }
  function drum(t, kind, vol) {
    const g = ac.createGain(); g.connect(master);
    if (kind === 'kick') {
      const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22); o.connect(g); o.start(t); o.stop(t + 0.25);
    } else {
      const s = ac.createBufferSource(); s.buffer = noiseBuf(); const f = ac.createBiquadFilter();
      f.type = kind === 'snare' ? 'bandpass' : 'highpass'; f.frequency.value = kind === 'snare' ? 1800 : 6000;
      const len = kind === 'crash' ? 0.9 : 0.16; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      s.connect(f); f.connect(g); s.start(t); s.stop(t + len + 0.02);
    }
  }
  const VOL = { lead: 0.16, harm: 0.08, arp: 0.035, horn: 0.04, bass: 0.22, drums: 0.22 };
  function build() {
    events = {};
    for (const [tr, list] of Object.entries(song.tracks)) for (const e of list) (events[e[0]] = events[e[0]] || []).push([tr, ...e]);
  }
  function schedule() {
    const spb = song.steps_per_bar, sd = 60 / song.bpm / 4, from = song.loop.from_bar * spb, to = song.loop.to_bar * spb;
    while (nextT < ac.currentTime + 0.25) {
      for (const [tr, , a, len, v] of (events[step] || [])) {
        const dur = len * sd * (tr === 'arp' ? 0.85 : 0.92);
        if (tr === 'drums') { if (a !== 'crash') drum(nextT, a, VOL.drums * v); }
        else tone(nextT, a, dur, tr === 'arp' ? 'acc' : tr, VOL[tr] * v);
      }
      nextT += sd; step++;
      if (step >= to) step = from;
    }
  }
  async function start() {
    if (playing || !on) return;
    try {
      if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination); }
      if (!song) { song = await fetch('music/song.json').then(r => r.json()); build(); }
      await ac.resume();
      playing = true; step = 0; nextT = ac.currentTime + 0.1; schedule();
      timer = setInterval(schedule, 60);
    } catch (e) { console.warn('music off', e); }
  }
  function stop() { playing = false; clearInterval(timer); if (ac) { master.gain.setTargetAtTime(0, ac.currentTime, 0.05); setTimeout(() => { if (!playing && master) master.gain.value = 0.6; }, 400); } }
  function toggle() { on = !on; try { localStorage.setItem('np-music', on ? 'on' : 'off'); } catch (e) {} if (on) start(); else stop(); return on; }
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else if (playing) ac.resume(); });
  return { start, stop, toggle, get on() { return on; } };
})();
