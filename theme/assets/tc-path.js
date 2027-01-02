/* tc-path.js: what there is to do, without drawing anything (2027-01-02). The path, today's flow, the garden and the letters.
     TC.PLACES            six places (the six stages of the form, TC.STAGES), five stops each: [{key, name, line, stops: [{id, moves, name, line, cross}]}]
     TC.stop(id)          one stop ('gate-1'), with .place, .n (1..30), .next
     TC.flow(what, seated)  what the play page runs: {id, title, place, steps: [{id, secs, seated}], secs}; what = a stop id or 'daily'
     TC.daily(day)        {moves, place, name}: the same for everyone on that date, another one tomorrow
     TC.lanterns(result)  {cam, together, calm} -> 1..3. Without a camera: one more on each different day (TC.pathAfter)
     TC.pathAfter(path, id, result, day) -> {path, got, more, opened}   path = {stop: {l: lanterns, d: last day, b: best % together}}
     TC.garden(days, today)  one plant for every practised day: [{day, k, name, bud}] (bud = planted today, opens tomorrow)
     TC.LETTERS, TC.letter(n, lang)   21 letters from Wen, one for each practised day
   Kind on purpose: nothing is ever lost, no day is ever "missed", and what waits for tomorrow is a pleasure, not a threat. */
(function () {
  'use strict';
  var TC = window.TC;

  TC.PLACES = [
    { key: 'gate', name: 'The moon gate', zh: '门', line: 'Dawn. Learn to stand, to open, to part.', breath: 'heavens', cross: 'Through the gate' },
    { key: 'pond', name: 'The lotus pond', zh: '莲', line: 'Morning. The first steps forward and back.', breath: 'separate', cross: 'Around the pond' },
    { key: 'bridge', name: 'The red bridge', zh: '桥', line: 'Autumn. Four energies, the whip, the clouds.', breath: 'archer', cross: 'Over the bridge' },
    { key: 'tea', name: 'The tea house', zh: '茶', line: 'Dusk. The high pat and the slow kicks.', breath: 'holdtree', cross: 'By lantern light' },
    { key: 'ridge', name: 'The pine ridge', zh: '山', line: 'Thin air. Low and high, near and far.', breath: '', cross: 'Along the ridge' },
    { key: 'moon', name: 'The moon terrace', zh: '月', line: 'Night. Completing the circle.', breath: '', cross: 'The seventh lantern' }
  ];
  var ALL = [], BY = {};
  TC.PLACES.forEach(function (p, i) {
    var mv = TC.STAGES[i].moves.slice(); if (p.breath) mv.splice(i % 2 ? 1 : 2, 0, p.breath);
    p.stops = mv.map(function (m) { return { moves: [m] }; }).concat([{ moves: TC.STAGES[i].moves.slice(), cross: true }]);
    p.stops.forEach(function (s, n) {
      s.id = p.key + '-' + (n + 1); s.place = p.key; s.n = ALL.length + 1; s.cross = !!s.cross;
      s.name = s.cross ? p.cross : TC.MOVE[s.moves[0]].name; s.line = s.cross ? 'The moves of this place, flowing into each other' : ''; ALL.push(s); BY[s.id] = s;
    });
  });
  ALL.forEach(function (s, i) { s.next = ALL[i + 1] ? ALL[i + 1].id : ''; });
  TC.STOPS = ALL;
  TC.STOP_MOVES = ALL.reduce(function (o, s) { s.moves.forEach(function (m) { if (o.indexOf(m) < 0 && m !== 'closing') o.push(m); }); return o; }, []);
  TC.stop = function (id) { return BY[id] || null; };
  TC.pathOpen = function (path, id) { var i = ALL.indexOf(BY[id]); return i === 0 || !!(i > 0 && path && path[ALL[i - 1].id]) || !!(path && path[id]); };
  TC.pathNow = function (path) { for (var i = 0; i < ALL.length; i++) if (!path || !path[ALL[i].id]) return ALL[i].id; return ''; };   // '' = the whole path is walked
  TC.pathLights = function (path) { var n = 0; for (var k in path || {}) if (BY[k]) n += path[k].l || 0; return n; };

  /* ---------------------------------------------------------------- today's flow */
  function hash(s) { var h = 2166136261, i; for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; return (h ^ h >>> 13) >>> 0; }
  function dayN(day) { return Math.round(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) / 864e5); }
  function dayAdd(day, n) { return new Date((dayN(day) + n) * 864e5).toISOString().slice(0, 10); }
  TC.dayAdd = dayAdd; TC.dayN = dayN;
  var OPENERS = ['heavens', 'separate', 'archer'], HEART = ['commence', 'clouds', 'horse-mane', 'crane', 'brush-knee', 'monkey', 'single-whip', 'bird-tail', 'fan-back', 'shuttles', 'cross-hands', 'lute'];
  TC.daily = function (day) {
    var n = dayN(day), m = HEART[(n * 5) % HEART.length], o = OPENERS[(n * 2) % OPENERS.length];   // 5 and 12 share no factor: every move comes round once in twelve days
    return { day: day, moves: [o, m, 'holdtree'], heart: m, place: TC.PLACES[(n * 5 + Math.floor(n / 6)) % 6].key, name: TC.MOVE[m].name };
  };

  /* ---------------------------------------------------------------- what the play page runs */
  TC.flow = function (what, seated, day) {
    var s = BY[what], d = s ? null : TC.daily(day || TC.today()), moves = s ? s.moves : d.moves, lone = s && !s.cross;
    var steps = moves.map(function (m, i) {
      var id = seated ? TC.chairMove(m) : m, L = TC.lengthFor(id, seated), want = lone ? 80 : s ? 42 : [45, 80, 35][i], secs = Math.max(L < 20 ? want * .8 : L, Math.round(want / L) * L);
      return { id: id, secs: Math.round(Math.min(secs, lone ? 130 : 90)), seated: !!seated, instead: id !== m ? m : '' };
    });
    return { id: s ? s.id : 'daily', title: s ? s.name : 'Today’s flow', place: s ? s.place : d.place, steps: steps, secs: steps.reduce(function (t, x) { return t + x.secs; }, 0) };
  };
  TC.lanterns = function (r) { return !r.cam || r.seen < .4 ? 1 : r.together >= .7 && r.calm >= .55 ? 3 : r.together >= .48 ? 2 : 1; };
  TC.pathAfter = function (path, id, r, day) {
    var p = {}, k; for (k in path || {}) p[k] = path[k];
    var was = p[id] || { l: 0 }, got = TC.lanterns(r), l = was.l;
    if (was.d !== day && was.l) l = Math.min(3, was.l + 1);          // coming back on another day lights one more, camera or not
    l = Math.max(l, got);
    p[id] = { l: l, d: day, b: Math.max(was.b || 0, r.cam && r.seen >= .4 ? Math.round(r.together * 100) : 0) };
    return { path: p, got: l, more: l - was.l, opened: !was.l && BY[id].next ? BY[id].next : '' };
  };

  /* ---------------------------------------------------------------- the garden: one plant a day, a rare one every seventh */
  /* [key, English, French, petals, petal length, petal width, outer colour, inner colour, heart colour, layers] */
  var P = TC.PLANTS = [
    ['plum', 'Plum blossom', 'Fleur de prunier', 5, .8, .74, '#f3a6b8', '#fde3e8', '#e0b33c', 1], ['orchid', 'Spring orchid', 'Orchidée de printemps', 5, 1, .36, '#b9cf7a', '#e9f1c4', '#b04a6a', 1],
    ['iris', 'Blue iris', 'Iris bleu', 6, 1, .56, '#5f78cf', '#aebcf2', '#f0c040', 1], ['daylily', 'Daylily', 'Hémérocalle', 6, 1.05, .42, '#ee8a33', '#ffd08a', '#8a4a1c', 1],
    ['camellia', 'Camellia', 'Camélia', 8, .8, .74, '#cf3347', '#ee7f88', '#f3c94c', 3], ['narcissus', 'Narcissus', 'Narcisse', 6, .9, .5, '#fbf7e6', '#ffffff', '#f0a92b', 1],
    ['chrys', 'Chrysanthemum', 'Chrysanthème', 18, 1, .2, '#e9b430', '#ffe07a', '#b9771c', 3], ['magnolia', 'Magnolia', 'Magnolia', 7, 1.02, .58, '#e9c7dc', '#fff6fb', '#9c7a3c', 2],
    ['bellflower', 'Bellflower', 'Campanule', 5, .9, .7, '#7a5fc4', '#b9a5ee', '#f5f0ff', 1], ['azalea', 'Azalea', 'Azalée', 5, .9, .6, '#e0508f', '#f9a7c8', '#7a1f48', 1], ['hibiscus', 'Hibiscus', 'Hibiscus', 5, 1.05, .8, '#f0654a', '#ffc0a0', '#fff0b0', 1],
    ['lotus', 'Lotus', 'Lotus', 10, 1.02, .42, '#ef93b6', '#ffe3ee', '#e5c04a', 2]];
  var RARE = TC.RARE = [
    ['peony', 'White peony', 'Pivoine blanche', 11, .98, .66, '#f7f1ea', '#ffffff', '#f0c34e', 4], ['bluepoppy', 'Blue poppy', 'Pavot bleu', 5, 1.08, .84, '#3f93dc', '#a8d6fb', '#f3c63f', 2],
    ['moonflower', 'Moonflower', 'Fleur de lune', 5, 1.15, .92, '#dfe6ff', '#ffffff', '#c9cf6a', 1], ['goldpeony', 'Golden peony', 'Pivoine dorée', 12, .98, .64, '#e8a92c', '#ffe694', '#c8501f', 4],
    ['nightlotus', 'Night lotus', 'Lotus de nuit', 13, 1.1, .36, '#4a50b4', '#b8bdf8', '#ffe28a', 3], ['dragonchrys', 'Dragon chrysanthemum', 'Chrysanthème dragon', 24, 1.15, .15, '#c12f3c', '#f58a6a', '#f6cf55', 4]];
  TC.garden = function (days, today) {
    return days.slice().sort().map(function (d, i) { var rare = (i + 1) % 7 === 0, s = rare ? RARE[((i + 1) / 7 - 1) % RARE.length] : P[(i - Math.floor((i + 1) / 7)) * 5 % P.length]; return { day: d, k: s[0], name: s[1], rare: rare, spec: s, bud: d === today }; });
  };
  TC.toRare = function (n) { var left = 7 - n % 7; return { left: left, name: RARE[Math.floor(n / 7) % RARE.length][1] }; };
  function flower(s, r, turn) {
    var out = '', L, k;
    for (L = 0; L < s[9]; L++) { var q = 1 - L * (s[9] > 3 ? .2 : .26), R = r * s[4] * q, w = R * s[5] * .62; for (k = 0; k < s[3]; k++) { var c = L ? s[7] : s[6]; out += '<path d="M0 0C' + (-w) + ' ' + (-R * .42) + ' ' + (-w * .8) + ' ' + (-R * .96) + ' 0 ' + (-R) + 'C' + (w * .8) + ' ' + (-R * .96) + ' ' + w + ' ' + (-R * .42) + ' 0 0Z" fill="' + c + '" stroke="' + (L ? s[6] : '#0002') + '" stroke-width=".35" transform="rotate(' + (turn + k * 360 / s[3] + L * 180 / s[3]) + ')"/>'; } if (!L && s[3] < 12) for (k = 0; k < s[3]; k++) out += '<path d="M0 0L0 ' + (-R * .62) + '" stroke="' + s[7] + '" stroke-width="' + (w * .28) + '" stroke-linecap="round" opacity=".7" transform="rotate(' + (turn + k * 360 / s[3]) + ')"/>'; }
    for (k = 0; k < 7; k++) out += '<circle cx="' + (Math.cos(k * .9) * r * .12).toFixed(2) + '" cy="' + (Math.sin(k * .9) * r * .12).toFixed(2) + '" r="' + r * .055 + '" fill="' + s[8] + '"/>';
    return out + '<circle r="' + r * .1 + '" fill="' + s[8] + '"/>';
  }
  TC.flowerSVG = function (k, size) { var s = P.concat(RARE).filter(function (x) { return x[0] === k; })[0]; return '<svg viewBox="-13 -13 26 26" width="' + size + '" height="' + size + '" aria-hidden="true">' + flower(s, 11, 0) + '</svg>'; };
  /* The bed: the newest plants in front, never more than 42 drawn (older ones are counted in the text). Returns SVG text. */
  TC.gardenSVG = function (plants, W) {
    var H = W < 520 ? 250 : 270, show = plants.slice(-(W < 520 ? 20 : 42)), n = show.length, out = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Your garden">', i;
    for (i = 0; i < 3; i++) { var y = H * (.5 + i * .17); out += '<path d="M0 ' + y + 'Q' + W * .25 + ' ' + (y - 16 + i * 9) + ' ' + W * .5 + ' ' + y + 'T' + W + ' ' + (y - 5) + 'V' + H + 'H0Z" fill="var(--g' + i + ')"/>'; }
    var rows = 3, items = show.map(function (p, j) { var back = n - 1 - j, row = back % rows, per = Math.ceil(n / rows), c = Math.floor(back / rows), h = hash(p.day), x = W / 2 + ((c % 2 ? 1 : -1) * Math.ceil(c / 2) + (row % 2 ? .5 : 0)) * Math.min(W / (per + .6), 74) + (h % 11 - 5); return { p: p, x: Math.max(18, Math.min(W - 18, x)), y: H * (.95 - row * .16), z: 2 - row, h: h, s: 1 - row * .16 }; });
    items.sort(function (a, b) { return a.z - b.z; }).forEach(function (q) {
      var tall = (46 + q.h % 34 + (q.p.rare ? 16 : 0)) * q.s, lean = (q.h >> 5) % 15 - 7, r = (q.p.rare ? 19 : 13.5) * q.s, tx = lean, ty = -tall;
      out += '<g transform="translate(' + q.x.toFixed(1) + ' ' + q.y.toFixed(1) + ')"><title>' + q.p.name + '</title><path d="M0 0Q' + lean * .2 + ' ' + ty * .5 + ' ' + tx + ' ' + ty + '" fill="none" stroke="var(--gs)" stroke-width="' + 2.3 * q.s + '" stroke-linecap="round"/><path d="M0 -5C' + 15 * q.s + ' ' + ty * .3 + ' ' + 17 * q.s + ' ' + ty * .45 + ' ' + 19 * q.s + ' ' + ty * .55 + 'C' + 8 * q.s + ' ' + ty * .42 + ' 2 ' + ty * .2 + ' 0 -5M0 -3C' + -13 * q.s + ' ' + ty * .22 + ' ' + -16 * q.s + ' ' + ty * .34 + ' ' + -19 * q.s + ' ' + ty * .4 + 'C' + -8 * q.s + ' ' + ty * .32 + ' -2 ' + ty * .15 + ' 0 -3" fill="var(--gs)"/>';
      out += '<g transform="translate(' + tx + ' ' + ty + ')" class="tg-' + (q.p.bud ? 'bud' : 'fl') + '">' + (q.p.bud ? '<path d="M0 3C-7 0 -6 -9 0 -14C6 -9 7 0 0 3Z" fill="' + q.p.spec[6] + '"/><path d="M0 4C-8 2 -7 -5 -4 -8C-3 -3 -1 -1 0 -1C1 -1 3 -3 4 -8C7 -5 8 2 0 4Z" fill="var(--gs)"/>' : flower(q.p.spec, r, q.h % 60)) + '</g></g>';
    });
    return out + '</svg>';
  };

  /* ---------------------------------------------------------------- the letters */
  TC.LETTERS = [
    ['The gate', "You came. I am Wen, and I keep this garden. Nobody has pushed that gate open for eleven years, so forgive the noise it made. Next time I will show you what I found under the step.",
      'La porte', "Vous voilà. Je m'appelle Wen et je veille sur ce jardin. Personne n'avait poussé cette porte depuis onze ans, alors pardonnez-lui son grincement. La prochaine fois, je vous montrerai ce que j'ai trouvé sous la marche."],
    ['The key', "Under the step lay a small key and a slip of paper: “For the one who comes back.” That is you, then, since you did. I have tried every door here. It fits none of them.",
      'La clé', "Sous la marche, il y avait une petite clé et un bout de papier : « Pour qui reviendra. » C'est donc vous, puisque vous êtes là. J'ai essayé toutes les portes du jardin. Elle n'en ouvre aucune."],
    ['Lan', "The handwriting is Lan's. We planted this garden together. Lan did tai chi like water finding its way downhill. I did it like someone moving a wardrobe. I got better. It took mornings, not talent.",
      'Lan', "C'est l'écriture de Lan. Nous avons planté ce jardin ensemble. Lan faisait du tai-chi comme l'eau qui trouve sa pente. Moi, comme quelqu'un qui déménage une armoire. Je me suis amélioré avec les matins, pas avec le talent."],
    ['Six lanterns', "Lan hung a lantern in each of the six places and lit them every evening. The night Lan left, all six were out, and I never could light them. After you practised, I touched the one by the gate. It was warm.",
      'Six lanternes', "Lan avait accroché une lanterne dans chacun des six lieux et les allumait chaque soir. La nuit de son départ, les six étaient éteintes, et je n'ai jamais pu les rallumer. Après votre pratique, j'ai touché celle de la porte. Elle était tiède."],
    ['The carp', "There is a carp in the pond older than both of us. It comes up only for someone who moves slowly. I waved at it for years. Then, one morning, I stopped waving.",
      'La carpe', "Dans l'étang vit une carpe plus vieille que nous deux. Elle ne monte que pour qui bouge lentement. Je lui ai fait de grands signes pendant des années. Puis, un matin, j'ai arrêté."],
    ['A small morning', "I slept late today and did two minutes in my slippers. The garden counted it. Lan used to say: a small morning is still a morning.",
      'Un petit matin', "Aujourd'hui je me suis levé tard, et j'ai fait deux minutes en pantoufles. Le jardin les a comptées. Lan disait : un petit matin reste un matin."],
    ['The seventh flower', "The white peony opens only on a seventh morning. I have never found out how it counts. Look at its root when you pass: something is tied there with a red thread.",
      'La septième fleur', "La pivoine blanche ne s'ouvre qu'au septième matin. Je n'ai jamais compris comment elle compte. Regardez sa racine en passant : quelque chose y est attaché avec un fil rouge."],
    ['Half a map', "The red thread held half a map. It is this garden seen from above, with a seventh place on it. I have swept these paths for thirty years. There is no seventh place.",
      'La moitié d\'un plan', "Le fil rouge tenait la moitié d'un plan. C'est ce jardin vu d'en haut, avec un septième lieu. Je balaie ces allées depuis trente ans. Il n'y a pas de septième lieu."],
    ['The ferryman', "I asked the ferryman about it. He laughed. “You always walk across the bridge,” he said. “Has nobody ever asked you to stop in the middle?”",
      'Le passeur', "J'ai posé la question au passeur. Il a ri. « Vous traversez toujours le pont, a-t-il dit. Personne ne vous a jamais demandé de vous arrêter au milieu? »"],
    ['The middle of the bridge', "So I stopped in the middle. From there you can see all six lanterns in the water. I counted twice. In the water there are seven.",
      'Le milieu du pont', "Alors je me suis arrêté au milieu. De là, on voit les six lanternes dans l'eau. J'ai compté deux fois. Dans l'eau, il y en a sept."],
    ['Wet', "I leaned out to count a third time and fell in. Please keep your weight over your feet. I tell you this as someone who is now very wet.",
      'Trempé', "Je me suis penché pour compter une troisième fois et je suis tombé à l'eau. Gardez votre poids au-dessus de vos pieds, je vous en prie. C'est une personne très mouillée qui vous le dit."],
    ['Two cups', "While my coat dried I made tea, with two cups, out of habit. The second cup had a crack, mended with gold. I never mended it. Somebody has been here.",
      'Deux tasses', "Pendant que mon manteau séchait, j'ai fait du thé, avec deux tasses, par habitude. La deuxième avait une fêlure réparée à l'or. Je ne l'ai jamais réparée. Quelqu'un est venu ici."],
    ['The night watch', "I sat up all night to catch the visitor. I saw a heron, two hedgehogs and, very early, you. You move more quietly than you did on your first day.",
      'La veillée', "J'ai veillé toute la nuit pour surprendre la visite. J'ai vu un héron, deux hérissons et, très tôt, vous. Vous bougez plus doucement qu'au premier jour."],
    ['The other half', "Another seventh morning, another red thread: the other half of the map. Under the seventh place Lan wrote: “Where you stand when you see all the others.”",
      'L\'autre moitié', "Encore un septième matin, encore un fil rouge : l'autre moitié du plan. Sous le septième lieu, Lan a écrit : « Là où l'on se tient quand on voit tous les autres. »"],
    ['The bench', "From the ridge I can see five places. From the moon terrace, five others. My knees are not what they were, so I sat down and did the clouds on a bench. They drift just as well.",
      'Le banc', "De la crête, je vois cinq lieux. De la terrasse de la lune, cinq autres. Mes genoux ne sont plus ce qu'ils étaient, alors j'ai fait les nuages assis sur un banc. Ils flottent tout aussi bien."],
    ['The warm key', "The key is warm today, and warmer near the bamboo. It is a strange thing to be led around your own garden by a key.",
      'La clé tiède', "La clé est tiède aujourd'hui, et plus chaude près des bambous. C'est étrange de se laisser guider par une clé dans son propre jardin."],
    ['Standing still', "I worked it out while standing still, which is where I work out most things now. The place from which you see all six is not a place. It is a moment: dawn, when the lanterns still burn and the sun is already up.",
      'Immobile', "J'ai compris en restant immobile; c'est ainsi que je comprends presque tout, maintenant. L'endroit d'où l'on voit les six n'est pas un endroit. C'est un moment : l'aube, quand les lanternes brûlent encore et que le soleil est déjà levé."],
    ['One stone', "At dawn the light of all six lanterns met on one stone. It is the round one you practise on. I have swept it every day. In the middle, under the dust, there is a keyhole.",
      'Une pierre', "À l'aube, la lumière des six lanternes s'est posée sur une seule pierre. C'est la ronde, celle où vous pratiquez. Je la balaie tous les jours. Au milieu, sous la poussière, il y a une serrure."],
    ['Waiting', "I have not opened it. I wanted to wait for you. Also, I was afraid. Both can be true of one person.",
      'Attendre', "Je ne l'ai pas ouverte. Je voulais vous attendre. Et puis, j'avais peur. Les deux peuvent être vrais chez une même personne."],
    ['The evening before', "Next time we open it. Tonight I swept the path twice. Breathe out slowly, and let the shoulders go. I am saying that to myself.",
      'La veille', "La prochaine fois, nous l'ouvrons. Ce soir j'ai balayé l'allée deux fois. Expirez lentement, laissez tomber les épaules. C'est à moi que je le dis."],
    ['The seventh lantern', "Inside: a lantern and a note. “Wen, this one is for whoever comes in the morning. I teach across the river now. Come when you have found someone to keep the garden.” I have packed. The key is under the step. It is yours.",
      'La septième lanterne', "À l'intérieur : une lanterne et un mot. « Wen, celle-ci est pour qui vient le matin. J'enseigne de l'autre côté de la rivière, maintenant. Viens quand tu auras trouvé quelqu'un pour veiller sur le jardin. » Ma valise est prête. La clé est sous la marche. Elle est à vous."]
  ];
  TC.letter = function (n, lang) { var l = TC.LETTERS[n - 1], f = (lang || TC.lang) === 'fr' ? 2 : 0; return l ? { n: n, title: l[f], text: l[f + 1] } : null; };
  TC.letterOf = function (days) { return Math.min(days, TC.LETTERS.length); };
  /* For Python: everything a page needs about the path, as JSON text. */
  TC.pathJSON = function () { return JSON.stringify(TC.PLACES.map(function (p) { return { key: p.key, name: p.name, zh: p.zh, line: p.line, stops: p.stops.map(function (s) { return { id: s.id, n: s.n, name: s.name, cross: s.cross, move: s.moves[0], secs: TC.flow(s.id).secs }; }) }; })); };
})();
