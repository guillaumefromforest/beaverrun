/* Operation North Pole — rooms, puzzles, hints and the story flow (V3). */
'use strict';

const tap = isCoarse ? 'Tap' : 'Click';
function clueAdded(i, next) {
  addClue(i); progress();
  say('Clue added to your notebook. ' + (next || ''), 'Notebook', 4600);
}
const SEQ = { blink: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 1, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3, 0, 0, 0], tail: [0, 0, 0, 1, 1, 2, 2, 2, 3, 3], breathe: [0, 0, 1], squawk: [0, 0, 0, 0, 0, 0, 1, 0, 0, 1], idle2: [0, 0, 0, 1] };
const lerp = (a, b, k) => a + (b - a) * clamp(k, 0, 1);

/* ================= STREET (intro: the walk to the office) ================= */
ROOMS.street = {
  scene: 'street', floor: 880, xmin: 140, xmax: 1760, enterX: 330,
  look: () => 'The street to the office. Snow, lights, and the smell of cocoa.',
  over: c => {
    c.font = `26px ${FONT_T}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#3b1f0c'; c.fillText('NORTH POLE OPS', 1467, 517); c.fillStyle = '#ffe7a1'; c.fillText('NORTH POLE OPS', 1467, 514);
    if (!flag('nbTaken')) drawIcon(c, 'notebook', 760, 800, 2);
  },
  hotspots: () => [
    !flag('nbTaken') && { id: 'notebook', name: 'notebook', syn: ITEMS.notebook.syn, r: iconRect('notebook', 760, 800, 2), wx: 660, z: 3,
      look: 'Your notebook, in the snow! It must have fallen out of your pocket.', use: 'Take it first.',
      take: async () => {
        flag('nbTaken', true); giveItem('notebook'); flag('s1', true); progress(); updateTeach();
        await talk([['Beaver', 'My notebook! That\'s where the clues go.'], ['Pockets', 'Things you take go into your pockets, in the bar below. Click one to read it or to use it on something.']]);
      } },
    { id: 'lodge', name: 'lodge', syn: ['lodge', 'home', 'house', 'cabin', 'maison', 'cabane'], r: [230, 580, 190, 220], wx: 330, look: 'Your lodge. Cosy, and very well built. Beaver work.', use: 'You just left home. The office is the other way!', take: 'You can\'t take a house. Even a small one.' },
    { id: 'lamp', name: 'lamp post', syn: ['lamp', 'lamp post', 'light', 'lampadaire'], r: [600, 560, 90, 480], z: 0.5, look: 'An old lamp post. It stays on all winter.' },
    { id: 'officedoor', name: 'office door', door: 1, syn: ['office door', 'office', 'ops', 'door', 'porte', 'bureau', 'north pole ops', 'building'], r: [1390, 555, 165, 245], wx: 1470,
      look: 'The North Pole operations office. Your team is already inside.',
      go: () => {
        if (!flag('nbTaken')) return 'Wait. Your notebook fell in the snow. Better take it first.';
        flag('s2', true); progress();
        return goRoom('opsroom', 300, { facing: 1, foot: 1040 }).then(() => updateTeach());
      } }
  ].filter(Boolean)
};

/* ================= OPS ROOM (hub, tutorial, level 2, Christmas Eve) ================= */
const OPS_DOORS = { mail: [20, 600, 250, 64], front: [20, 690, 250, 64], ware: [1650, 600, 250, 64] };
const BACK = 858; // floor line behind the big desk
function opsZone(x) { return x < 745 ? 'L' : x > 1600 ? 'R' : 'B'; }
const JB_SYN = ['junior beaver', 'junior', 'beaver', 'beavers', 'team', 'castor', 'castors', 'equipe'];
function teamLine(n) {
  const c = S.chapter, who = 'Junior Beaver ' + n;
  if (c === 'intro') { if (n !== 1) return talk([[who, 'Morning, boss! Junior Beaver 1 was looking for you.']]); flag('t4', true); progress(); updateTeach(); return talk([[who, 'Boss, the squirrels need you in the mail room. It\'s urgent!']]); }
  if (c === 'l1') return talk([[who, 'The squirrels are waiting for you, boss. Mail room.']]);
  if (c === 'l2' && !flag('l2done')) return talk([[who, has('register') ? 'You have the register. Now the nice list, boss.' : 'The nice list looks strange this morning, boss.']]);
  if (c === 'l3') return talk([[who, 'The owl is in the warehouse, boss. Door on the right.']]);
  if (c === 'l4') return talk([[who, flag('gullTalk') ? (has('map') ? 'The seagulls are waiting for you outside, boss.' : has('hammer') ? 'The wall map? Pull the nails with that hammer, boss.' : 'The wall map is nailed on, boss. There\'s a hammer on the boxes, by the front door.') : 'The seagulls are squawking about a chimney. They\'re outside, boss.']]);
  if (c === 'finale') return talk([[who, flag('reported') ? 'Go get them, boss. Front door.' : 'Mrs Claus and Santa want your report, boss.']]);
  return talk([[who, 'Busy day, boss!']]);
}
ROOMS.opsroom = {
  scene: 'opsroom', enterX: 300,
  sceneOpts: () => ({ day: S.day, glow: S.day !== 18 || flag('cal18') }),
  look: () => 'The ops room. The advent calendar, your big desk and a warm fire.',
  route: (bx, bf, x, f) => {
    const z1 = opsZone(bx), z2 = opsZone(x), tf = z2 === 'B' ? BACK : clamp(f, 870, 1050), tx = clamp(x, 150, 1790);
    const PL = [735, BACK + 12], PR = [1612, BACK + 12], path = [];
    if (z1 !== z2) {
      if (z1 === 'L') path.push(PL); if (z1 === 'R') path.push(PR);
      if (z1 === 'L' && z2 === 'R') path.push(PR); if (z1 === 'R' && z2 === 'L') path.push(PL);
      if (z1 === 'B' && z2 === 'L') path.push(PL); if (z1 === 'B' && z2 === 'R') path.push(PR);
    }
    path.push([tx, tf]); return path;
  },
  floorAt: (x, y) => opsZone(x) === 'B' ? BACK : clamp(y, 870, 1050),
  layers: () => [{ z: 870, draw: c => { if (IMG.desk) { c.imageSmoothingEnabled = false; c.drawImage(IMG.desk, 740, 690); } mugPatch(c); } }],
  under: c => { mugPatch(c); wallPatch(c); if (!flag('hammerTaken')) drawIcon(c, 'hammer', 22, 812, 4); },
  over: () => { plaque('MAIL ROOM', OPS_DOORS.mail, 'L'); plaque('FRONT DOOR', OPS_DOORS.front, 'L'); plaque('WAREHOUSE', OPS_DOORS.ware, 'R'); },
  actors: () => {
    const a = [], rep = flag('reporting');
    if (!rep) a.push({ spr: 'team-clipboard', x: 430, foot: 1045, seq: SEQ.breathe, fps: 1.6, hs: { id: 'teambeaver1', name: 'Junior Beaver 1', who: 1, syn: JB_SYN.concat(['junior beaver 1', 'beaver 1', 'jb1', 'clipboard', 'green hat']), wx: 600, wy: 1045, look: 'Junior Beaver 1. Green hat, clipboard, very serious.', take: 'You can\'t take Junior Beaver 1. He has work to do.', talk: () => teamLine(1) } });
    a.push({ spr: 'team-mug', x: 1700, foot: 1050, flip: 1, seq: SEQ.breathe, fps: 1.4, hs: { id: 'teambeaver2', name: 'Junior Beaver 2', who: 1, syn: JB_SYN.concat(['junior beaver 2', 'beaver 2', 'jb2', 'earmuffs']), wx: 1520, wy: 1000, look: 'Junior Beaver 2, with earmuffs and a cocoa. Cosy.', take: 'You can\'t take Junior Beaver 2. He\'s on his break.', talk: () => teamLine(2) } });
    if (S.chapter !== 'intro' && S.chapter !== 'l1') a.push({ spr: 'team-stamp', x: 820, foot: BACK, seq: SEQ.breathe, fps: 1.8, hs: { id: 'teambeaver3', name: 'Junior Beaver 3', who: 1, syn: JB_SYN.concat(['junior beaver 3', 'beaver 3', 'jb3', 'stamp']), wx: 950, wy: BACK, look: 'Junior Beaver 3, with a rubber stamp. Stamp, stamp.', take: 'You can\'t take Junior Beaver 3. He\'s stamping.', talk: () => teamLine(3) } });
    if (rep) {
      a.push({ spr: 'mrs-claus', x: 280, foot: 1045, seq: SEQ.idle2, fps: 1.5, hs: { id: 'mrsclaus', name: 'Mrs Claus', who: 1, syn: ['mrs claus', 'claus', 'mrs', 'mere noel', 'madame noel'], look: 'Mrs Claus. She runs the North Pole and gives the sleigh the go.', talk: '"Good luck tonight, beaver."', take: 'Nobody takes Mrs Claus anywhere. She takes you.' } });
      a.push({ spr: 'santa', x: 515, foot: 1045, seq: SEQ.idle2, fps: 1.2, hs: { id: 'santa', name: 'Santa', who: 1, syn: ['santa', 'santa claus', 'pere noel', 'father christmas'], look: 'Santa. Shorts in December. He says it\'s for the flight.', talk: '"Ho ho ho! Good work, beaver."', take: 'Santa is not a present.' } });
    }
    return a;
  },
  hotspots: () => {
    const fin = S.chapter === 'finale';
    return [
      { id: 'calendar', name: 'advent calendar', syn: ['advent calendar', 'calendar', 'advent', 'calendrier', 'calendrier de lavent', 'day', 'jour'], r: [650, 265, 335, 340], wx: 815, wy: BACK,
        look: () => { if (S.chapter === 'intro') { flag('t1', true); progress(); updateTeach(); } return S.day === 24 ? 'Day 24. It\'s Christmas Eve!' : `Day ${S.day}. ${['', 'One day', 'Two days', 'Three days', 'Four days', 'Five days', 'Six days', 'Seven days'][25 - S.day] || (25 - S.day) + ' days'} to go.`; },
        use: () => { if (!flag('cal18')) { flag('cal18', true); flag('t2', true); progress(); updateTeach(); return 'Window 18 opens. Good morning, North Pole!'; } return 'Today\'s window is already open. No peeking at tomorrow.'; },
        take: 'The advent calendar stays on the wall. All 24 windows of it.' },
      !flag('mugGone') && { id: 'mug', name: 'cocoa mug', syn: ITEMS.cocoa.syn, r: [1276, 800, 80, 112], wx: 1310, wy: BACK, z: 2,
        look: 'A cocoa mug, on your desk. Still warm.', use: 'Take it first. It\'s still hot.', talk: 'You whisper to the cocoa. It whispers back: "drink me".',
        take: () => { flag('mugGone', true); giveItem('cocoa'); if (S.chapter === 'intro') { flag('t3', true); progress(); updateTeach(); } return 'First cocoa of the day. It goes into your pockets: you can use it on people and things.'; } },
      !flag('hammerTaken') && { id: 'hammer', name: 'hammer', syn: ITEMS.hammer.syn.concat(['tool', 'outil']), r: iconRect('hammer', 22, 812, 4), wx: 220, wy: 1040, z: 3,
        look: 'A hammer, on top of the boxes. Someone forgot to put it away.', use: 'Take it first.',
        take: () => { flag('hammerTaken', true); giveItem('hammer'); progress(); return 'You take the hammer. Could be handy.'; } },
      { id: 'register', name: 'register', syn: ITEMS.register.syn.concat(['shelf', 'etagere', 'binders']), r: [1030, 548, 168, 98], wx: 1110, wy: BACK,
        look: 'The register: a big book with the name of every real child.',
        take: () => { if (has('register')) return 'You already have it.'; if (S.chapter === 'intro' || S.chapter === 'l1') return 'Not today. Names get checked tomorrow.'; if (flag('l2done')) return 'The nice list is checked. The register can rest.'; giveItem('register'); progress(); return 'You take the register. Heavy. Full of real names.'; } },
      { id: 'nicelist', name: 'nice list', syn: ['nice list', 'list', 'liste', 'papers', 'paper', 'nice', 'gentils', 'liste des gentils', 'sages'], r: [805, 895, 185, 72], wx: 900, wy: BACK, z: 2,
        look: () => S.chapter === 'l2' && !flag('l2done') ? 'A name nobody knows sits at the very top. Hmm.' : 'The nice list. Long this year. Good.',
        take: 'The nice list stays on the desk. Rules are rules.',
        on: { register: async () => {
          if (S.chapter !== 'l2' || flag('l2done')) return 'The nice list is already checked.';
          await talk([['Beaver', 'Let\'s check every name against the register.']]);
          const n = await miniWeird(); dropItem('register');
          await talk([['Junior Beaver 1', `${n} names that aren't in the register. And every one lives at the same address: the hollow tree.`], ['Beaver', 'That\'s twice. I\'m writing it down.']]);
          flag('l2done', true); clueAdded(1); await sleep(1800);
          S.chapter = 'l3'; await dayCard(21, 'The Wishes'); await reveal();
          await talk([['Junior Beaver 3', 'Boss, the owl found something odd. She\'s in the warehouse.']]);
          progress();
        } } },
      mapOff() ? { id: 'wallspot', name: 'empty spot', syn: ['wall map', 'map', 'wall', 'mur', 'spot', 'carte'], r: [150, 210, 300, 345], wx: 330, wy: 1000,
        look: 'A clean square on the wall, where the map hangs. It\'s in your pockets now.', take: 'Nothing left to take. Just four nail holes.' }
      : { id: 'wallmap', name: 'wall map', syn: ['wall map', 'map', 'carte', 'carte murale', 'plan', 'nails', 'clous'], r: [150, 210, 300, 345], wx: 330, wy: 1000,
        look: () => fin ? 'The map of the North Pole. A good place to lay out your clues.' : 'The North Pole map. Every route, every stop. Nailed to the wall.',
        take: () => S.chapter === 'l4' && flag('gullTalk') ? (has('hammer') ? 'It\'s nailed on. Use the hammer to pull the nails out.' : 'It\'s nailed to the wall. You need something to pull the nails out.') : 'The wall map is nailed to the wall. Very firmly.',
        use: () => fin ? useNotebook() : 'You trace a route with your paw. Nice route.',
        on: { notebook: () => useNotebook(), hammer: () => {
          if (S.chapter !== 'l4' || !flag('gullTalk')) return 'The map is fine where it is. No need for it today.';
          flag('mapTaken', true); giveItem('map'); progress(); return 'Four nails out. You roll up the map. Now, back to the seagulls.';
        } } },
      { id: 'computer', name: 'computer', syn: ['computer', 'screen', 'ordinateur', 'ecran', 'pc'], r: [1040, 700, 225, 175], wx: 1150, wy: BACK, look: 'The screen says: "All checks done." For now.', use: 'You type "hello". The computer types "hello" back.', take: 'Too heavy. And the cable is too short.' },
      { id: 'desk', name: 'desk', syn: ['desk', 'bureau', 'table'], r: [750, 900, 840, 180], z: 0.4, noWalk: 1, look: 'Your desk. Big enough for a beaver and all his cases.', take: 'It took you a whole week to build. It stays.' },
      { id: 'fireplace', name: 'fireplace', syn: ['fireplace', 'fire', 'cheminee', 'feu', 'foyer'], r: [1610, 560, 220, 250], wx: 1700, wy: 960, look: 'A warm fire. The stockings are drying.', take: 'You can\'t take the fireplace. It\'s quite warm, though.', use: 'You warm your paws. Lovely. Back to work.', talk: 'The fire crackles. That\'s a yes.' },
      { id: 'xtree', name: 'Christmas tree', syn: ['christmas tree', 'tree', 'sapin', 'arbre'], r: [510, 440, 190, 340], wx: 640, wy: 900, look: 'A small Christmas tree. Someone used too much tinsel.', take: 'The tree stays. The presents under it too.' },
      { id: 'window', name: 'window', syn: ['window', 'fenetre', 'snow', 'neige'], r: [1030, 260, 450, 280], z: 0.5, wx: 1250, wy: BACK, look: 'Snow, snow and more snow. Normal for the North Pole.', use: 'Too cold to open. Brr.' },
      { id: 'door_mail', name: 'mail room door', door: 1, syn: ['mail room door', 'mail room', 'mailroom', 'mail', 'door', 'porte', 'courrier', 'salle du courrier'], r: OPS_DOORS.mail, wx: 200, wy: 1000, look: 'The door to the mail room. The squirrels sort letters in there.', go: () => opsDoor('mail'), take: 'Doors stay where they are.' },
      { id: 'door_front', name: 'front door', door: 1, syn: ['front door', 'outside', 'out', 'exit', 'door', 'porte', 'dehors', 'sortie', 'porte dentree'], r: OPS_DOORS.front, wx: 200, wy: 1040, look: 'The front door. Outside, it\'s snowing.', go: () => opsDoor('front'), take: 'Doors stay where they are.' },
      { id: 'door_ware', name: 'warehouse door', door: 1, syn: ['warehouse door', 'warehouse', 'parcel room', 'door', 'porte', 'entrepot', 'colis'], r: OPS_DOORS.ware, wx: 1720, wy: 1000, look: 'The door to the warehouse. The owl reads the wishes in there.', go: () => opsDoor('ware'), take: 'Doors stay where they are.' }
    ].filter(h => h);
  },
  onEnter: async () => {
    if (S.chapter === 'l2' && !flag('l2in')) { flag('l2in', true); await talk([['Junior Beaver 1', 'Boss! The nice list looks strange this morning.'], ['Junior Beaver 1', 'Can you have a look?']]); progress(); }
    else if (S.chapter === 'l4' && !flag('l4in')) { flag('l4in', true); await talk([['Junior Beaver 2', 'Boss! The seagulls are squawking about a chimney. Lots of chimneys, actually.'], ['Junior Beaver 2', 'They\'re outside, at their lookout. Front door.']]); progress(); }
    else if (S.chapter === 'finale' && !flag('finIn')) { flag('finIn', true); await talk([['Junior Beaver 1', 'Boss, it\'s Christmas Eve. Mrs Claus and Santa want your report.'], ['Beaver', 'Four strange cases this week. Before I report, let me look at them together.']]); progress(); }
  }
};
function mapOff() { return S.chapter === 'l4' && flag('mapTaken') && !flag('mapBack'); }
function wallPatch(c) {
  if (!mapOff()) return;
  c.fillStyle = '#a8642f'; c.fillRect(145, 205, 312, 356); c.fillStyle = '#b8743c'; c.fillRect(153, 213, 296, 340);
  c.fillStyle = '#2a1608'; for (const [x, y] of [[160, 220], [436, 220], [160, 540], [436, 540]]) c.fillRect(x, y, 8, 8);
}
function mugPatch(c) { if (flag('mugGone')) { c.fillStyle = '#b87443'; c.fillRect(1281, 831, 70, 82); c.fillStyle = '#a05430'; c.fillRect(1283, 795, 46, 37); } }
async function opsDoor(which) {
  const c = S.chapter;
  if (which === 'mail') {
    if (c === 'intro') {
      const miss = ['t1', 't2', 't3', 't4'].find(k => !flag(k));
      if (miss === 't4') return 'Junior Beaver 1 is waving at you. Talk to him first.';
      if (miss) return 'Not so fast! Finish the steps at the top first.';
      teach(null); $('#skip').classList.remove('show'); flag('t5', true); S.chapter = 'l1'; progress();
      return goRoom('mailroom', 1680, { facing: -1 });
    }
    return 'The squirrels are busy sorting. They\'re fine without you.';
  }
  if (which === 'ware') {
    if (c === 'l3' && !flag('l3done')) return goRoom('warehouse', 330, { facing: 1 });
    return 'The warehouse is quiet. The owl sleeps by day.';
  }
  if (c === 'l4' && !flag('l4done')) return goRoom('gullpost', 300, { facing: 1 });
  if (c === 'finale' && flag('reported')) {
    await blackOut(); S.beaver.visible = false; const p = miniMapWalk(); await reveal(); await p;
    return goRoom('hollowtree', 1650, { facing: -1 });
  }
  if (c === 'finale') return 'Not yet. Mrs Claus and Santa want your report first.';
  return 'Brr. It\'s cold outside, and nothing to check out there today.';
}
function useNotebook() {
  if (S.chapter !== 'finale' || S.room !== 'opsroom') { openBook(); return; }
  if (flag('mapDone')) return 'The clues all point to the same place: the hollow tree.';
  return (async () => {
    await miniNotebookMap(); flag('mapDone', true); progress();
    await report();
  })();
}
ITEMS.notebook.use = () => useNotebook();

/* ================= MAIL ROOM (level 1) ================= */
ROOMS.mailroom = {
  scene: 'mailroom', xmin: 160, xmax: 1720, enterX: 1680,
  floorAt: x => x < 700 ? 905 : x < 830 ? lerp(905, 848, (x - 700) / 130) : 848,
  look: () => 'The mail room. Letters in, letters sorted, letters out.',
  layers: () => [{ z: 1000, draw: c => { if (IMG.mailDesk) { c.imageSmoothingEnabled = false; c.drawImage(IMG.mailDesk, 755, 790); } } }],
  over: c => {
    plaque('OPS ROOM', [1680, 236, 220, 56], 'R');
    c.fillStyle = '#2a1608'; c.fillRect(66, 702, 100, 42); c.fillStyle = '#f3ead2'; c.fillRect(70, 706, 92, 34); c.fillStyle = '#2a1608'; c.font = `18px ${FONT_T}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('OWL', 116, 724);
    if (!flag('magTaken')) drawIcon(c, 'magnifier', 300, 596, 2);
  },
  actors: () => {
    const hs = { id: 'squirrels', name: 'squirrels', who: 1, syn: ['squirrels', 'squirrel', 'ecureuil', 'ecureuils', 'team'],
      look: 'The squirrels. They count every letter, every year.', take: 'The squirrels are a team. You can\'t take a team.',
      talk: () => talk([['Squirrel', flag('l1done') ? 'All the doubles are out. Thanks, boss!' : has('magnifier') ? 'You have the owl\'s magnifier? Good thinking.' : flag('sawList') ? 'The print on the list is tiny, boss. Even for us.' : 'The list is on the wall, next to the map. The count is way off.']]) };
    return [
      { spr: 'squirrel', x: 600, foot: 648, seq: SEQ.tail, fps: 7, hs: Object.assign({ wx: 600 }, hs) },
      { spr: 'squirrel', x: 1180, foot: 645, flip: 1, seq: SEQ.tail, fps: 6, hs: Object.assign({ wx: 1180 }, hs) },
      { spr: 'squirrel', x: 560, foot: 905, seq: SEQ.tail, fps: 8, hs: Object.assign({ wx: 700 }, hs) }
    ];
  },
  hotspots: () => [
    { id: 'list', name: 'list', syn: ['list', 'lists', 'liste', 'listes', 'clipboard', 'paper', 'names', 'noms'], r: [1300, 312, 104, 142], wx: 1350,
      look: () => { if (flag('l1done')) return 'The list. Every child once, and only once.'; flag('sawList', true); progress(); return 'The list is too small to read.'; },
      take: 'The list stays on the wall, where the squirrels can see it.', use: 'You squint at the list. Still too small.',
      on: { magnifier: async () => {
        if (flag('l1done')) return 'Already checked. Every child appears once.';
        await talk([['Beaver', 'Much better. Let\'s match every letter to its name.']]);
        const d = await miniMatch();
        await talk([['Squirrel', `${d} doubles! And look: they all come from one address.`], ['Beaver', 'A hollow tree in the forest. That goes in my notebook.'], ['Beaver', 'I\'ll keep the magnifier. The owl won\'t mind.']]);
        flag('l1done', true); clueAdded(0, 'Now, back to the ops room.');
      } } },
    !flag('magTaken') && { id: 'magnifier', name: 'magnifier', syn: ITEMS.magnifier.syn, r: iconRect('magnifier', 300, 596, 2), wx: 360, z: 3,
      look: 'A magnifier: the round glass that makes things bigger.', use: 'Take it first.',
      take: () => { flag('magTaken', true); giveItem('magnifier'); progress(); return 'You take the magnifier. The owl won\'t mind. She\'s asleep.'; } },
    { id: 'owldesk', name: 'owl\'s desk', syn: ['owls desk', 'owl desk', 'desk', 'bureau', 'table', 'bureau du hibou'], r: [30, 630, 470, 180], wx: 300, z: 0.6,
      look: () => flag('magTaken') ? 'The owl\'s desk. She only works at night.' : 'The owl\'s desk. She only works at night. Her magnifier is on it.', take: 'A whole desk? Ambitious.' },
    { id: 'letters', name: 'letters', syn: ['letters', 'letter', 'lettre', 'lettres', 'mail', 'pigeonholes', 'courrier', 'casiers'], r: [650, 292, 620, 300], z: 0.7, look: 'Hundreds of letters to Santa. Sorted by country, then by name.', take: 'Those letters belong to the squirrels.' },
    { id: 'sacks', name: 'sacks', syn: ['sacks', 'sack', 'bags', 'sacs', 'sac'], r: [1440, 440, 260, 330], z: 0.7, look: 'Sacks of letters. More arrive every hour.', take: 'Too heavy. Each sack has a thousand wishes in it.' },
    { id: 'door_ops', name: 'ops room door', door: 1, syn: ['ops room door', 'ops room', 'door', 'porte', 'back', 'office', 'bureau', 'exit', 'sortie'], r: [1680, 236, 220, 560], wx: 1720,
      look: 'The door back to the ops room.', take: 'Doors stay where they are.',
      go: async () => {
        if (!flag('l1done')) return 'The squirrels still need you. Check the list first!';
        if (S.chapter === 'l1') { S.chapter = 'l2'; await dayCard(19, 'Naughty or Nice'); }
        return goRoom('opsroom', 220, { facing: 1, foot: 1040 });
      } }
  ].filter(Boolean),
  onEnter: async () => {
    if (S.chapter === 'l1' && !flag('l1start')) {
      flag('l1start', true);
      await talk([['Squirrel', 'Boss! The letter count is way off today.'], ['Squirrel', 'Can you check the list?']]);
      progress();
    }
  }
};

/* ================= WAREHOUSE (level 3) ================= */
const LAD_W = { x: 1445, base: 905, steps: 3 }; LAD_W.top = LAD_W.base - LAD_W.steps * 120 - 52 * 6 - 12;   // reaches above the climbing beaver's head
ROOMS.warehouse = {
  scene: 'warehouse', xmin: 300, xmax: 1700, enterX: 330,
  floorAt: x => x < 500 ? 905 : x < 600 ? lerp(905, 845, (x - 500) / 100) : x < 1330 ? 845 : x < 1430 ? lerp(845, 905, (x - 1330) / 100) : 905,
  look: () => 'The warehouse. Wrapping paper everywhere, and a sleepy owl.',
  under: c => {
    if (!flag('boxTaken')) { c.fillStyle = '#2a1608'; c.fillRect(1384, 256, 122, 80); c.fillStyle = '#9a5a2c'; c.fillRect(1390, 262, 110, 68); c.fillStyle = '#f6f6f2'; for (let k = 0; k < 5; k++) c.fillRect(1398 + k * 20, 246 + (k % 2) * 6, 14, 22); c.fillStyle = '#f2c240'; c.fillRect(1400, 290, 90, 26); c.fillStyle = '#7a1218'; c.font = `12px ${FONT_T}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('WISHES', 1445, 304); }
    if (flag('ladderUp') && !flag('l3done')) drawLadder(c, LAD_W.x, LAD_W.base, LAD_W.top);
    else if (!flag('ladderTaken')) drawIcon(c, 'ladder', 1560, 548, 6);
  },
  layers: () => [{ z: 1000, draw: c => { if (IMG.wareTable) { c.imageSmoothingEnabled = false; c.drawImage(IMG.wareTable, 528, 798); } } }],
  over: (c, t) => {
    plaque('OPS ROOM', [50, 262, 230, 56], 'L');
    if (!flag('owlAwake')) { c.font = `30px ${FONT_T}`; c.fillStyle = '#f6ecd2'; c.textAlign = 'left'; const k = (t * 0.8) % 1; c.globalAlpha = 1 - k; c.fillText('z', 1200 + k * 40, 500 - k * 60); c.fillText('Z', 1235 + k * 50, 470 - k * 70); c.globalAlpha = 1; }
  },
  actors: () => [{ spr: 'owl', x: 1110, foot: 704, seq: flag('owlAwake') ? SEQ.blink : [2], fps: 6,
    hs: { id: 'owl', name: 'owl', who: 1, syn: ['owl', 'hibou', 'chouette', 'bird'], wx: 1000,
      look: () => flag('owlAwake') ? 'The owl, wide awake now. Thanks to the cocoa.' : 'The owl is fast asleep. She reads wishes all night.',
      take: 'You can\'t take the owl. She has a contract.',
      talk: () => !flag('owlAwake') ? wrong('"Zzz… hoo… zzz." She\'s fast asleep.') : talk([['Owl', flag('l3done') ? 'Fifty little wishes, one giant train. Very fishy.' : 'Hoo. The wish box is on the high shelf. Fifty tiny wishes.']]),
      on: { cocoa: async () => {
        dropItem('cocoa'); flag('owlAwake', true); progress();
        await talk([['Owl', 'Hoo! Cocoa! Thank you, boss.'], ['Owl', 'Fifty tiny wishes came in this week. They\'re in the wish box, on the high shelf.']]);
      } } } }],
  hotspots: () => [
    !flag('ladderTaken') && { id: 'ladder', name: 'ladder', syn: ITEMS.ladder.syn, r: iconRect('ladder', 1560, 548, 6), wx: 1500, z: 2,
      look: 'A wooden ladder. Good for high places.', use: 'Take it first, then use it somewhere high.',
      take: () => { flag('ladderTaken', true); giveItem('ladder'); progress(); return 'You take the ladder. It\'s taller than you.'; } },
    { id: 'shelf', name: 'high shelf', syn: ['high shelf', 'shelf', 'top shelf', 'etagere', 'haut', 'wish box', 'box', 'boite', 'wishes', 'voeux'], r: [1190, 240, 350, 210], wx: LAD_W.x,
      look: () => flag('boxTaken') ? 'The high shelf. The wish box is down now.' : 'The high shelf. The wish box sits at the very top.',
      use: 'Too high. Beavers are good at many things. Not at jumping.', take: 'Too high. You need something to climb.',
      on: { ladder: async () => {
        if (!flag('owlAwake')) return 'The owl knows which box to open. Wake her up first.';
        if (flag('l3done')) return 'The wish box is already open.';
        dropItem('ladder'); flag('ladderUp', true); progress();
        await walkTo(LAD_W.x, LAD_W.base); await climb(LAD_W.x, LAD_W.steps, -1); flag('boxTaken', true); await sleep(300); await climb(LAD_W.x, LAD_W.steps, 1); S.beaver.pose = null;
        await talk([['Owl', 'That\'s the one. Open it, boss!']]);
        await miniPuzzle();
        await talk([['Owl', 'This starts to look very fishy.'], ['Owl', 'Every one of the fifty was sent from the hollow tree.'], ['Beaver', 'I\'ll keep the ladder. It might come in handy.']]);
        giveItem('ladder'); flag('l3done', true); clueAdded(2, 'Back to the ops room.');
      } } },
    { id: 'sleigh', name: 'sleigh', syn: ['sleigh', 'traineau', 'sled'], r: [20, 640, 470, 270], wx: 420, look: 'Santa\'s sleigh, parked for now. Not yours to drive.', use: 'You sit in the sleigh. Vroom. It doesn\'t move.', take: 'It\'s a bit big for your pockets.' },
    { id: 'sacks2', name: 'sacks', syn: ['sacks', 'sack', 'sac', 'sacs'], r: [1330, 580, 330, 260], z: 0.7, look: 'Sacks of letters. The owl reads them all, at night.', take: 'Too heavy.' },
    { id: 'door_ops', name: 'ops room door', door: 1, syn: ['ops room door', 'ops room', 'door', 'porte', 'back', 'exit', 'sortie'], r: [50, 262, 230, 390], wx: 330,
      look: 'The door back to the ops room.', take: 'Doors stay where they are.',
      go: async () => {
        if (!flag('l3done')) return 'The owl needs you here first.';
        if (S.chapter === 'l3') { S.chapter = 'l4'; await dayCard(22, 'Know Your Chimney'); }
        return goRoom('opsroom', 1700, { facing: -1, foot: 1040 });
      } }
  ].filter(Boolean),
  onEnter: async () => {
    if (!flag('l3start')) { flag('l3start', true); await talk([['Beaver', 'The owl is asleep. Of course. She reads all night.']]); progress(); }
  }
};

/* ================= SEAGULL LOOKOUT (level 4) ================= */
ROOMS.gullpost = {
  scene: 'gullpost', floor: 990, xmin: 160, xmax: 1640, enterX: 300,
  look: () => 'The seagulls\' lookout, at the edge of the village. They watch every chimney from here.',
  over: (c, t) => {
    plaque('OPS ROOM', [10, 470, 240, 56], 'L');
    const x = ((t * 150) % 2400) - 300; drawSpr(c, 'gull-fly', animFrame([0, 1, 2, 1], 8, t), x, 330 + Math.sin(t * 2) * 30, false);
  },
  actors: () => {
    const hs = { id: 'seagulls', name: 'seagulls', who: 1, syn: ['seagulls', 'seagull', 'gull', 'gulls', 'bird', 'birds', 'mouette', 'mouettes', 'goeland', 'goelands'],
      look: 'The seagulls. They check every address and every chimney on Earth.', take: 'Seagulls don\'t fit in pockets. Trust us.',
      talk: () => gullTalk(), on: { map: () => gullTalk(), goggles: () => 'The seagulls nod. "Put them on when we say so, boss."' } };
    return [
      { spr: 'gull-red', x: 1130, foot: 990, flip: 1, seq: SEQ.squawk, fps: 3, hs: Object.assign({ wx: 900 }, hs) },
      { spr: 'gull-elf', x: 1360, foot: 990, flip: 1, seq: SEQ.idle2, fps: 1.5, hs: Object.assign({ wx: 900 }, hs) }
    ];
  },
  hotspots: () => [
    { id: 'telescope', name: 'telescope', syn: ['telescope', 'lunette', 'spyglass'], r: [1080, 460, 180, 190], wx: 1080, look: 'A brass telescope. The seagulls check chimneys with it.', use: 'You look through it. Snow. Lots of snow. And chimneys.', take: 'It\'s bolted to the deck.' },
    { id: 'tower', name: 'lookout tower', syn: ['tower', 'lookout', 'tour', 'watchtower', 'lantern'], r: [1290, 60, 320, 540], z: 0.6, wx: 1450, look: 'The seagulls\' lookout tower. The lantern stays on all night.', use: 'Seagulls only. There\'s a sign. Well, a feather.' },
    { id: 'board', name: 'chimney board', syn: ['board', 'map board', 'world map', 'pins', 'tableau'], r: [1670, 400, 230, 200], wx: 1600, look: 'A map of every chimney on Earth. One pin is red and very busy.', take: 'The board stays. The seagulls need it.' },
    { id: 'village', name: 'village', syn: ['village', 'houses', 'rooftops', 'maisons', 'toits', 'chimneys'], r: [300, 420, 700, 420], z: 0.4, wx: 600, look: 'The village. Smoke from every chimney. Nothing odd from here.' },
    { id: 'door_ops', name: 'ops room door', door: 1, syn: ['ops room door', 'ops room', 'office', 'door', 'porte', 'back', 'inside', 'home'], r: [0, 470, 250, 500], wx: 260,
      look: 'The office door. Back to the ops room.',
      go: async () => {
        if (S.chapter === 'l4' && flag('l4done')) { dropItem('map'); dropItem('hammer'); flag('mapBack', true); S.chapter = 'finale'; await dayCard(24, 'Christmas Eve'); return goRoom('opsroom', 300, { facing: 1, foot: 1040 }); }
        return goRoom('opsroom', 300, { facing: 1, foot: 1040 });
      } }
  ],
  onEnter: async () => {
    if (!flag('l4start')) { flag('l4start', true); await talk([['Beaver', 'The seagulls\' lookout. They look worried. Well, for seagulls.']]); progress(); }
  }
};
async function gullTalk() {
  if (flag('l4done')) return talk([['Red-hat Seagull', 'Squawk! Nice flying, boss.']]);
  if (!flag('gullTalk')) {
    flag('gullTalk', true); progress();
    return talk([['Red-hat Seagull', 'Squawk! Boss! One cottage on our round has twenty-three chimneys.'], ['Elf-hat Seagull', 'Twenty-three! For one little house. Something smells fishy, and we know fish.'], ['Red-hat Seagull', 'Fly with us and see for yourself. But bring a map: we fly by the map.'], ['Beaver', 'The big map in the ops room. It\'s nailed to the wall, but I\'ll get it. Back in a minute.']]);
  }
  if (!has('map')) return talk([['Red-hat Seagull', 'The map, boss. The big one on your ops room wall. We fly by the map.']]);
  if (!has('goggles')) {
    await talk([['Elf-hat Seagull', 'Got the map? Good. Take these goggles too.'], ['Elf-hat Seagull', 'Infrared. They show warm things under the snow. Put them on when we say so.']]);
    giveItem('goggles'); progress();
  }
  await talk([['Red-hat Seagull', 'Hop on my back. Hold on to your hat!'], ['Red-hat Seagull', 'Flight lesson first. It\'s easy.']]);
  return startFlight();
}
async function startFlight() {
  await blackOut(); S.beaver.visible = false; const p = miniFlight(); await reveal(); await p;
  S.beaver.visible = true; S.beaver.x = 860; S.beaver.foot = 990; S.beaver.facing = 1; await reveal();
  await talk([['Red-hat Seagull', 'Twenty-three chimneys. Three pipes. Three routes. One end: the hollow tree.'], ['Elf-hat Seagull', 'That cottage is not a home. It\'s a front. And pipes don\'t lie, boss.'], ['Beaver', 'Fourth clue. Back to the ops room. The map goes back on its wall.']]);
  flag('l4done', true); clueAdded(3, 'Back to the ops room.');
}

/* ================= CHRISTMAS EVE ================= */
async function report() {
  await blackOut(); flag('reporting', true);
  const b = S.beaver; b.walking = false; b.path = []; b.cb = null; b.pose = null; b.x = 770; b.foot = 1050; b.facing = -1;
  await reveal();
  await talk([
    ['Beaver', 'Mrs Claus, Santa. Here is my report.'],
    ['Beaver', 'Four cases. Four tricks. One address: the hollow tree.'],
    ['Mrs Claus', 'Good work. Do you know who is behind it?'],
    ['Beaver', 'I have a hunch. Someone small and clever. With a stripy tail.'],
    ['Santa', 'Ho ho ho! Then go and say hello. I have a sleigh to fly.'],
    ['Mrs Claus', 'Every list is checked. Every chimney is real. The sleigh can go!']
  ]);
  // The sleigh takes off: a short shot with no words
  await blackOut(); const hadB = S.beaver.visible; S.beaver.visible = false; S.sceneOverride = 'alps'; S.block++;
  const t0 = performance.now();
  S.overlayDraw = c => { const k = (performance.now() - t0) / 1000; drawSpr(c, 'sleigh', Math.floor(k * 6), -500 + k * 520, 700 - k * 70 + Math.sin(k * 3) * 14, false); };
  await reveal(); await sleep(4200); await blackOut();
  S.overlayDraw = null; S.sceneOverride = null; S.block--; flag('reporting', false); flag('reported', true);
  S.beaver.visible = hadB; b.x = 770; b.foot = 1050; b.facing = -1;
  await reveal();
  await talk([['Beaver', 'Now, the hollow tree. Front door.']]);
  progress();
}
const PAWS1 = [[880, 935], [965, 905], [1045, 868], [1110, 822], [1185, 772], [1295, 742], [1445, 736], [1605, 748], [1765, 765]];
const PAWS2 = [[330, 955], [430, 950], [530, 946], [630, 944], [730, 944], [830, 946]];
ROOMS.hollowtree = {
  scene: 'hollowtree', floor: 1010, xmin: 320, xmax: 1800, enterX: 1650,
  look: () => 'The hollow tree, in the middle of the forest. Very quiet.',
  hotspots: () => [
    { id: 'htree', name: 'hollow tree', syn: ['hollow tree', 'tree', 'arbre', 'arbre creux', 'door', 'porte', 'hollow', 'creux', 'home'], r: [590, 560, 240, 330], wx: 900,
      look: 'A hollow tree with a little door. Nobody is home, but the light is on.', use: 'You knock. Nobody answers.', talk: '"Hello?" Only the wind answers.', take: 'You can\'t take a whole tree. Even a hollow one.' },
    { id: 'elfhat', name: 'elf hat', syn: ['elf hat', 'hat', 'green hat', 'bonnet', 'chapeau', 'bonnet vert'], r: [1020, 420, 100, 130], wx: 1060,
      look: 'A green elf hat on a branch. Funny place for a hat.', take: 'It\'s out of reach. And it\'s not yours.' },
    { id: 'snow', name: 'snow', syn: ['snow', 'neige', 'paw prints', 'prints', 'paws', 'tracks', 'traces', 'empreintes', 'ground', 'sol', 'footprints'], r: [700, 640, 1100, 380], z: 0.5, wx: 720,
      look: () => flag('prints') ? 'Paw prints. Follow them!' : wrong('The snow looks odd in front of the tree. Something small is there, too small to see.'),
      take: 'You take a pawful of snow. Cold. You put it back.',
      on: { magnifier: () => magnifySnow() } }
  ],
  onEnter: async () => { await talk([['Beaver', 'The hollow tree. Quiet. Too quiet.']]); progress(); }
};
async function magnifySnow() {
  if (flag('prints')) return 'Paw prints. Follow them!';
  await walkTo(720); S.beaver.facing = 1; S.beaver.pose = 'magnify'; await sleep(1400); S.beaver.pose = null;
  flag('prints', true); progress();
  S.paws = { pts: PAWS1, i: 0, offset: 150, done: () => run(async () => { teach(null); await goRoom('rooftops', 200, { facing: 1 }); }) };
  teach(`${tap} the <b>glowing</b> paw print. Then the next one.`, null, null);
  return talk([['Beaver', 'Paw prints! Fresh ones. Small, with five toes.'], ['Beaver', 'They lead away from the tree. Let\'s follow them.']]);
}
/* The cottage, seen whole: the paw prints cross the snow, go up the wall, and the stripy tail sticks out of the big chimney. */
const LAD_R = { x: 925, base: 985, steps: 2 }; LAD_R.top = LAD_R.base - LAD_R.steps * 120 - 52 * 6 - 12;   // leans on the roof, above the beaver's head
const CHIM = { cx: 1603, top: 182 };
ROOMS.rooftops = {
  scene: 'cottage', floor: 985, xmin: 180, xmax: 1700, enterX: 200,
  look: () => S.beaver.foot < 700 ? 'The roof. Slippery, snowy, and full of chimneys.' : 'A quiet cottage. Lots of chimneys for such a small house.',
  under: c => { if (S.chapter === 'finale' && flag('ladderRoof')) drawLadder(c, LAD_R.x, LAD_R.base, LAD_R.top); },
  over: (c, t) => {
    if (S.chapter !== 'finale') return;
    c.save(); c.beginPath(); c.rect(0, 0, W, CHIM.top); c.clip();
    if (!flag('raccOut')) { const sway = Math.round(Math.sin(t * 3) * 3) * 2; drawSpr(c, 'raccoon-tail', 0, CHIM.cx + sway, CHIM.top + 40, false); }
    else { const p = clamp((performance.now() - S.raccT) / 900, 0, 1); drawSpr(c, 'raccoon-up', 0, CHIM.cx, CHIM.top + 30 + (1 - p) * 240, true); }
    c.restore();
    if (!flag('raccOut')) { c.fillStyle = '#2a1608'; c.fillRect(1456, 404, 56, 48); c.fillStyle = '#b3202a'; c.fillRect(1460, 408, 48, 40); c.fillStyle = '#1f6b3a'; c.fillRect(1480, 408, 8, 40); c.fillRect(1460, 424, 48, 8); }
  },
  hotspots: () => S.chapter !== 'finale' ? [] : [
    !flag('onRoof') && { id: 'roof', name: 'roof', syn: ['roof', 'house', 'wall', 'toit', 'maison', 'mur', 'gutter', 'cottage'], r: [820, 560, 240, 420], wx: 840, wy: 985,
      look: 'The paw prints go up the wall, onto the roof. Too high to climb.', use: 'You jump. The roof stays where it is.',
      on: { ladder: () => climbRoof() } },
    { id: 'raccoon', name: 'big chimney', who: 1, syn: ['raccoon', 'racoon', 'tail', 'stripy tail', 'chimney', 'big chimney', 'raton', 'raton laveur', 'queue', 'cheminee', 'present', 'cadeau'], r: [1500, 50, 210, 420], noWalk: 1,
      look: 'A stripy tail is sticking out of the big chimney. And a present waits next to it.',
      take: 'You could pull the tail. But the beaver never pulls tails.', use: 'You could pull the tail. But the beaver never pulls tails.',
      talk: () => flag('onRoof') ? ending() : 'He\'s up on the roof. You need to get up there first.' },
    { id: 'door', name: 'cottage door', syn: ['door', 'porte', 'wreath'], r: [1250, 630, 140, 260], wx: 1320, look: 'A front door with a wreath. Locked.', use: 'You knock. Nobody comes down.', talk: '"Hello?" Something rustles up on the roof.' }
  ].filter(Boolean),
  onEnter: async () => {
    if (flag('paws2')) return;
    flag('paws2', true);
    S.paws = { pts: PAWS2, i: 0, followY: true, offset: 140, done: () => run(async () => { progress(); await talk([['Beaver', 'The prints go up the wall, onto the roof.'], ['Beaver', 'Too high to climb. I need something tall.']]); }) };
    teach(`${tap} the <b>glowing</b> paw print.`, null, null); setTimeout(() => teach(null), 6000);
  }
};
async function climbRoof() {
  if (!flag('paws2') || S.paws) return 'Follow the paw prints first.';
  dropItem('ladder'); flag('ladderRoof', true); progress();
  const b = S.beaver; await walkTo(LAD_R.x, LAD_R.base); await climb(LAD_R.x, LAD_R.steps, -1);
  await blackOut(); b.pose = null; b.x = 1320; b.foot = 470; b.facing = 1; flag('onRoof', true); await reveal();
  await talk([['Beaver', 'A stripy tail, sticking out of the big chimney. I knew it.']]);
}
async function ending() {
  if (flag('raccOut')) return;
  flag('raccOut', true); S.raccT = performance.now(); progress();
  await sleep(1000);
  const E = CUTS.ending.lines, last = E[3].split('? ');
  await talk([['Beaver', E[0]], ['Beaver', E[1]], ['Raccoon', E[2]], ['Beaver', last.length > 1 ? last[0] + '?' : E[3]], ...(last.length > 1 ? [['Beaver', last.slice(1).join('? ')]] : [])]);
  await closing();
}
const PARTY = [
  // back row, on the path in front of the office
  { spr: 'santa', x: 1150, foot: 800 }, { spr: 'mrs-claus', x: 960, foot: 800 }, { spr: 'owl', x: 1340, foot: 790 },
  { spr: 'team-clipboard', x: 770, foot: 805, flip: 1 }, { spr: 'team-stamp', x: 1520, foot: 805 }, { spr: 'gull-elf', x: 1700, foot: 805 },
  // front row
  { spr: 'squirrel', x: 330, foot: 930 }, { spr: 'gull-red', x: 540, foot: 930, flip: 1 }, { spr: 'team-mug', x: 760, foot: 935 },
  { spr: 'beaver-walk', x: 990, foot: 945, frame: 3 }, { spr: 'raccoon', x: 1210, foot: 945, flip: 1 }, { spr: 'squirrel', x: 1450, foot: 930, flip: 1 }
];
let CONFETTI = null;
function drawParty(c, t) {
  if (!CONFETTI) CONFETTI = Array.from({ length: 90 }, (_, i) => ({ x: (i * 211) % W, y: (i * 97) % H, v: 90 + (i * 37) % 90, col: ['#b3202a', '#f2c240', '#2e8a4a', '#fff3dc', '#2f7fc4'][i % 5], s: 8 + (i % 3) * 4 }));
  c.font = `26px ${FONT_T}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#3b1f0c'; c.fillText('NORTH POLE OPS', 1467, 517); c.fillStyle = '#ffe7a1'; c.fillText('NORTH POLE OPS', 1467, 514);
  const P = 5;
  PARTY.forEach((p, i) => {
    const hop = Math.round(Math.max(0, Math.sin(t * 5 + i * 1.3)) * 4) * 6;
    const n = SPR[p.spr] ? SPR[p.spr].n : 1, f = p.frame ?? Math.floor(t * 3 + i) % n;
    drawSpr(c, p.spr, f, p.x, p.foot - hop, !!p.flip, P);
  });
  CONFETTI.forEach(k => { const y = (k.y + t * k.v) % H, x = k.x + Math.sin(t * 2 + k.y) * 20; c.fillStyle = k.col; c.fillRect(Math.round(x / 6) * 6, Math.round(y / 6) * 6, k.s, k.s); });
}
async function closing() {
  await blackOut();
  S.chapter = 'end'; S.beaver.visible = false; S.room = 'street'; S.sceneOverride = 'street'; S.overlayDraw = drawParty; S.block++;
  await reveal();
  await talk([['Beaver', 'Everyone! Meet the newest member of the team.'], ['Raccoon', 'Hi. I find gaps. Now I find them for you.'], ['Squirrels', 'Welcome to the team!']]);
  S.block++;
  const cl = $('#closing'); cl.classList.add('show');
  $('#close1').textContent = CUTS.ending.closing[0]; $('#close2').textContent = CUTS.ending.closing[1]; $('#close3').innerHTML = (CUTS.ending.closing[2] || '').split(' · ').map(esc).join('<br>');
  await sleep(300); $('#close1').classList.add('in'); await sleep(1700); $('#close2').classList.add('in'); await sleep(2200); $('#close3').classList.add('in'); await sleep(3600);
  const secs = Math.round((performance.now() - S.start) / 1000);
  $('#endTime').textContent = `Cases closed in ${Math.floor(secs / 60)} min ${secs % 60} s`;
  await blackOut();
  cl.classList.remove('show'); ['#close1', '#close2', '#close3'].forEach(k => $(k).classList.remove('in'));
  S.overlayDraw = null; S.sceneOverride = null; S.block = 0;
  $('#end').classList.add('show'); await reveal();
}

/* ================= Tutorial ================= */
const TUT = [
  ['s1', 'Step 1 of 7 · Your notebook fell in the snow.', 'take', 'notebook', 'the notebook', 'TAKE'],
  ['s2', 'Step 2 of 7 · Time to go to work.', 'go', 'officedoor', 'the office door', 'GO'],
  ['t1', 'Step 3 of 7 · What day is it?', 'look', 'calendar', 'the advent calendar', 'LOOK'],
  ['t2', 'Step 4 of 7 · Open today\'s window.', 'use', 'calendar', 'the advent calendar', 'USE'],
  ['t3', 'Step 5 of 7 · A day starts with cocoa.', 'take', 'mug', 'the cocoa mug', 'TAKE'],
  ['t4', 'Step 6 of 7 · Say hello to your team.', 'talk', 'teambeaver1', 'Junior Beaver 1', 'TALK'],
  ['t5', 'Step 7 of 7 · Off to work.', 'go', 'door_mail', 'the mail room sign', 'GO']
];
function updateTeach() {
  if (S.chapter !== 'intro') { teach(null); return; }
  const s = TUT.find(([k]) => !flag(k)); if (!s) { teach(null); return; }
  teach(`${s[1]}<br>${tap} ${s[4]}, then pick <b>${s[5]}</b>.` + (isCoarse || s[0] !== 't1' ? '' : '<small>Or use the command line below: look at calendar</small>'), s[2], s[3]);
}
$('#skip').onclick = () => {
  if (S.busy || S.block) return;
  teach(null); $('#skip').classList.remove('show');
  ['s1', 's2', 't1', 't2', 't3', 't4', 't5', 'cal18', 'mugGone', 'nbTaken'].forEach(k => flag(k, true)); giveItem('notebook'); giveItem('cocoa');
  S.chapter = 'l1'; run(() => goRoom('mailroom', 1680, { facing: -1 }));
};

/* ================= Hints per step ================= */
STEP_FN = () => {
  const c = S.chapter, r = S.room;
  if (c === 'intro') {
    const s = TUT.find(([k]) => !flag(k)); if (!s) return null;
    const H = {
      s1: ['Something of yours is lying in the snow.', 'Your notebook is the little green book on the path.', `${tap} the notebook, then pick TAKE.`],
      s2: ['Your team is waiting at the office.', 'The office door is the big wooden door with a wreath, on the right.', `${tap} the office door, then pick GO.`],
      t1: ['A new day starts. What day is it?', 'The advent calendar is the red board with numbers, on the wall.', `${tap} the advent calendar, then pick LOOK.`],
      t2: ['Each morning, the beaver opens a window.', 'The advent calendar has one window for each day.', `${tap} the advent calendar, then pick USE.`],
      t3: ['A good day starts with cocoa.', 'The cocoa mug is the grey cup on your desk.', `${tap} the cocoa mug, then pick TAKE.`],
      t4: ['Your team is here. Say hello.', 'Junior Beaver 1 has a green hat and a clipboard.', `${tap} Junior Beaver 1, then pick TALK.`],
      t5: ['The squirrels need you in the mail room.', 'The mail room sign is the wooden sign on the left.', `${tap} the "Mail room" sign, then pick GO.`]
    }[s[0]];
    return { key: s[0], h: H };
  }
  if (c === 'l1') {
    if (flag('l1done')) return { key: 'l1b', h: ['The squirrels are done. Time to report back.', 'The ops room door is the doorway on the right.', 'Click the "Ops room" sign, then GO.'] };
    if (has('magnifier')) return { key: 'l1m', h: ['You have the magnifier. Now find the list.', 'The list is the paper on the wall, next to the map.', 'Click the list, then the magnifier under "Use with". Or: use magnifier on list.'] };
    return { key: 'l1a', h: ['Hmm. The list is too small to read.', 'There is a magnifier on the owl\'s desk. It\'s the round glass that makes things bigger.', 'Take the magnifier, then use it on the list.'] };
  }
  if (c === 'l2') {
    if (has('register')) return { key: 'l2b', h: ['You have the register. Now find the nice list.', 'The nice list is the white papers on the front of your desk.', 'Use the register on the nice list.'] };
    return { key: 'l2a', h: ['A new name needs checking. What do the beavers check names against?', 'The register is the row of binders on the shelf, under the window. It lists every real child.', 'Take the register, then use it on the nice list.'] };
  }
  if (c === 'l3') {
    if (r !== 'warehouse') return { key: 'l3d', h: ['The owl found something odd.', 'The warehouse door is the sign on the right of the ops room.', 'Click the "Warehouse" sign, then GO.'] };
    if (flag('l3done')) return { key: 'l3e', h: ['Clue found. Time to report back.', 'The ops room door is the sign on the left.', 'Click the "Ops room" sign, then GO.'] };
    if (!flag('owlAwake')) return { key: 'l3a', h: ['The owl sleeps by day. Wake her up gently.', 'You still have the cocoa mug from this morning. Owls love cocoa.', 'Use the cocoa mug on the owl.'] };
    if (!has('ladder')) return { key: 'l3b', h: ['The wish box is on the high shelf. Too high for a beaver.', 'There is a ladder by the big metal shelf, on the right.', 'Take the ladder, then use it on the high shelf.'] };
    return { key: 'l3c', h: ['Now climb up.', 'The high shelf is the top of the back shelves. The wish box is up there.', 'Use the ladder on the high shelf.'] };
  }
  if (c === 'l4') {
    if (r === 'opsroom' && !flag('gullTalk')) return { key: 'l4o', h: ['The seagulls are waiting outside.', 'The front door is the wooden sign on the left: "Front door".', 'Click the "Front door" sign, then GO.'] };
    if (r === 'opsroom' && !has('map') && !has('hammer')) return { key: 'l4h', h: ['The wall map is nailed on. You need a tool.', 'There is a hammer on top of the boxes, bottom left, by the front door.', 'Take the hammer, then use it on the wall map.'] };
    if (r === 'opsroom' && !has('map')) return { key: 'l4m', h: ['You have the hammer. Now the map.', 'The wall map is the big map on the left wall.', 'Use the hammer on the wall map.'] };
    if (r === 'opsroom') return { key: 'l4r', h: ['You have the map. Back to the seagulls.', 'They wait outside, at their lookout.', 'Click the "Front door" sign, then GO.'] };
    if (flag('l4done')) return { key: 'l4e', h: ['Clue found. Time to report back.', 'The office door is on the left.', 'Click the "Ops room" sign, then GO.'] };
    if (!flag('gullTalk')) return { key: 'l4a', h: ['The seagulls know every chimney.', 'The seagulls are the white birds with hats, on the snow.', 'Talk to the seagulls.'] };
    if (!has('map')) return { key: 'l4b', h: ['The seagulls fly by the map.', 'The big map hangs on the ops room wall. It\'s nailed on.', 'Go back to the ops room, take the hammer from the boxes and use it on the wall map.'] };
    return { key: 'l4c', h: ['Time to fly!', 'You have the map. The seagulls are ready.', 'Talk to the seagulls, or use the map on them.'] };
  }
  if (c === 'finale') {
    if (r === 'opsroom' && !flag('mapDone')) return { key: 'f1', h: ['Four cases. Is there a link?', 'Your notebook holds the four clues. The wall map is on the left wall.', 'Use the notebook on the wall map.'] };
    if (r === 'opsroom') return { key: 'f2', h: ['Time to visit the hollow tree.', 'The front door leads outside.', 'Click the "Front door" sign, then GO.'] };
    if (S.paws) return { key: 'f4' + r, h: ['Follow the prints before the snow covers them.', 'The next paw print has a gold ring and a red arrow.', `${tap} the glowing paw print.`] };
    if (r === 'hollowtree') return { key: 'f3', h: ['Somebody was here. Look closely at the snow.', 'Something small is in the snow. Your magnifier makes small things big.', 'Use the magnifier on the snow.'] };
    if (r === 'rooftops' && !flag('onRoof')) return { key: 'f5', h: ['The prints go up onto the roof. How do you get up there?', 'You kept the ladder from the warehouse. It\'s in your pockets.', 'Use the ladder on the roof.'] };
    if (r === 'rooftops') return { key: 'f6', h: ['Something is sticking out of a chimney.', 'The stripy tail is in the big chimney on the right.', 'Talk to the big chimney.'] };
  }
  return null;
};

/* ================= Secret level select (type "guillaume") ================= */
const ALL_ITEMS = ['notebook', 'cocoa', 'magnifier', 'register', 'ladder', 'hammer', 'map', 'goggles'];
const TUT_FLAGS = ['s1', 's2', 't1', 't2', 't3', 't4', 't5', 'cal18', 'nbTaken', 'mugGone', 'magTaken', 'ladderTaken', 'hammerTaken'];
async function jump(chapter, day, flags, go) {
  if (S.mini) closeMini();
  if (dlgResolve) { dlgResolve = null; } cutResolve = null; dayResolve = null; clearTimeout(toastTimer); hideToast();
  ['#title', '#end', '#closing', '#day', '#cut', '#book'].forEach(s => $(s).classList.remove('show')); document.body.classList.remove('titlemode');
  $('#skip').classList.remove('show'); closeMenu(); closeAC();
  await blackOut();
  S = freshState(); S.start = performance.now(); S.chapter = chapter; S.day = day; S.inv = ALL_ITEMS.slice(); S.clues = CUTS.levels.map(l => l.clue);
  TUT_FLAGS.concat(flags).forEach(k => flag(k, true)); renderInv(); teach(null); progress();
  if (!Music.on) Music.start();
  await go();
}
const L1 = ['l1start', 'l1done'], L2 = ['l2in', 'l2done'], L3 = ['l3start', 'owlAwake', 'boxTaken', 'l3done'], L4 = ['l4in', 'l4start', 'gullTalk', 'mapTaken', 'l4done', 'mapBack'];
SECRET = [
  ['Intro · the street', () => jump('intro', 18, [], async () => { S.inv = []; S.clues = []; Object.keys(S.flags).forEach(k => delete S.flags[k]); renderInv(); await goRoom('street', 330, { facing: 1 }); $('#skip').classList.add('show'); updateTeach(); })],
  ['Day 18 · Mail room', () => jump('l1', 18, [], () => goRoom('mailroom', 1680, { facing: -1 }))],
  ['Day 19 · Nice list', () => jump('l2', 19, L1, () => goRoom('opsroom', 300, { facing: 1, foot: 1040 }))],
  ['Day 21 · Warehouse', () => jump('l3', 21, L1.concat(L2), () => goRoom('warehouse', 330, { facing: 1 }))],
  ['Day 22 · Ops room (seagulls)', () => jump('l4', 22, L1.concat(L2, L3), () => goRoom('opsroom', 1700, { facing: -1, foot: 1040 }))],
  ['Day 22 · Seagull lookout', () => jump('l4', 22, L1.concat(L2, L3, ['l4in']), () => goRoom('gullpost', 300, { facing: 1 }))],
  ['Day 22 · The flight', () => jump('l4', 22, L1.concat(L2, L3, ['l4in', 'l4start', 'gullTalk', 'mapTaken']), async () => { await goRoom('gullpost', 700, { facing: 1 }); run(startFlight); })],
  ['Day 24 · Clues and report', () => jump('finale', 24, L1.concat(L2, L3, L4, ['finIn']), () => goRoom('opsroom', 300, { facing: 1, foot: 1040 }))],
  ['Day 24 · Walk to the tree', () => jump('finale', 24, L1.concat(L2, L3, L4, ['finIn', 'mapDone', 'reported']), async () => { await goRoom('opsroom', 300, { facing: 1, foot: 1040 }); run(() => opsDoor('front')); })],
  ['Day 24 · Hollow tree', () => jump('finale', 24, L1.concat(L2, L3, L4, ['finIn', 'mapDone', 'reported']), () => goRoom('hollowtree', 1650, { facing: -1 }))],
  ['Day 24 · The cottage', () => jump('finale', 24, L1.concat(L2, L3, L4, ['finIn', 'mapDone', 'reported', 'prints']), () => goRoom('rooftops', 200, { facing: 1 }))],
  ['Day 24 · On the roof', () => jump('finale', 24, L1.concat(L2, L3, L4, ['finIn', 'mapDone', 'reported', 'prints', 'paws2', 'ladderRoof', 'onRoof']), () => goRoom('rooftops', 1320, { facing: 1, foot: 470 }))],
  ['The ending', () => jump('finale', 24, L1.concat(L2, L3, L4, ['finIn', 'mapDone', 'reported', 'prints', 'paws2', 'ladderRoof', 'onRoof']), async () => { await goRoom('rooftops', 1320, { facing: 1, foot: 470 }); run(ending); })]
];

/* ================= Start ================= */
async function startGame(skip) {
  await blackOut();
  S = freshState(); S.start = performance.now(); S.inv = []; renderInv(); teach(null);
  ['#title', '#end', '#closing'].forEach(s => $(s).classList.remove('show')); document.body.classList.remove('titlemode');
  S.chapter = skip ? 'l1' : 'intro'; progress();
  if (!skip) {
    S.room = 'street';
    await cutscene('street', 'Very Forest Holidays', CUTS.intro.lines);
    await dayCard(18, 'The beaver gets to work');
    await goRoom('street', 330, { facing: 1 });
    $('#skip').classList.add('show'); updateTeach();
  } else {
    ['s1', 's2', 't1', 't2', 't3', 't4', 't5', 'cal18', 'mugGone', 'nbTaken'].forEach(k => flag(k, true)); S.inv = ['notebook', 'cocoa']; renderInv();
    await dayCard(18, 'The Lists');
    await goRoom('mailroom', 1680, { facing: -1 });
  }
}
$('#again').onclick = () => { $('#end').classList.remove('show'); S = freshState(); renderInv(); $('#title').classList.add('show'); document.body.classList.add('titlemode'); };
boot();
