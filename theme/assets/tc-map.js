/* tc-map.js: the pages around the play page, drawn from tc-path.js (Pages/Path, Pages/Home, Pages/Landing call these).
     TC.pathMap(host, {path})               six places as pictures, five stops each as links (#play/gate-1); three lanterns a stop
     TC.flowCard(host, {days, kind})        kind 'daily' (today's flow, or what waits tomorrow once it is done) | 'free'
     TC.gardenView(host, {days, parts})     parts: any of 'bed', 'kinds', 'letters'
   Pictures: theme/assets/place-<key>.webp, taken from the real 3D places (tools/bench/stills.py). Words go through TC.t. */
(function () {
  'use strict';
  var TC = window.TC;
  function t(s) { return TC.t(s); } function esc(s) { return UI.esc(s); }
  function pic(k) { return '<img src="_/theme/place-' + k + '.webp" alt="" loading="lazy" decoding="async" width="1200" height="640">'; }
  function lan(on) { return '<svg viewBox="0 0 20 30" aria-hidden="true"><path d="M10 0V5M10 24V30" stroke="' + (on ? '#ffd25e' : '#e8e4d4') + '" stroke-width="1.4"/><path d="M6 5h8v2H6zM6 22h8v2H6z" fill="' + (on ? '#6b3a1c' : '#e8e4d4') + '"/><ellipse cx="10" cy="14.500" rx="8.200" ry="7.600" fill="' + (on ? '#ff9a3c' : 'rgba(20,32,25,.5)') + '" stroke="' + (on ? '#ffe08a' : '#e8e4d4') + '" stroke-width="1.4"/>' + (on ? '<ellipse cx="10" cy="15" rx="4" ry="4.600" fill="#ffe9a8"/>' : '') + '</svg>'; }
  function placeOf(k) { return TC.PLACES.filter(function (p) { return p.key === k; })[0]; }
  function inPlace(k) { var n = t(placeOf(k).name); return n.replace(/^The /, 'the ').replace(/^L([ae'’])/, 'l$1'); }

  TC.pathMap = function (host, o) {
    var path = o.path || {}, now = TC.pathNow(path);
    host.innerHTML = '<div class="pm">' + TC.PLACES.map(function (p, i) {
      var shut = !TC.pathOpen(path, p.stops[0].id), lit = p.stops.reduce(function (a, s) { return a + (path[s.id] ? path[s.id].l : 0); }, 0);
      return '<section class="pm-place' + (shut ? ' shut' : '') + '" id="place-' + p.key + '">' + pic(p.key) + '<div class="pm-head"><div><h3>' + esc(t(p.name)) + '</h3><p>' + esc(t(shut ? 'Opens after the last stop of' : p.line) + (shut ? ' ' + inPlace(TC.PLACES[i - 1].key) + '.' : '')) + '</p></div>' + (shut ? '' : '<span class="pm-count" aria-label="' + lit + ' / 15 ' + esc(t('lanterns')) + '">' + lit + ' / 15</span>') + '</div><ol class="pm-stops">' + p.stops.map(function (s) {
        var open = TC.pathOpen(path, s.id), l = path[s.id] ? path[s.id].l : 0, is = s.id === now, in3 = '<span class="pm-lan" aria-hidden="true">' + lan(l > 0) + lan(l > 1) + lan(l > 2) + '</span><span>' + esc(t(s.name)) + '</span>';
        return '<li>' + (open ? '<a class="pm-stop' + (is ? ' now' : '') + '" href="#play/' + s.id + '"' + (is ? ' aria-current="step"' : '') + '>' + in3 + (is ? '<span class="go">' + esc(t('Begin')) + '</span>' : '<span class="sr">' + l + ' ' + esc(t('of 3 lanterns')) + '</span>') + '</a>' : '<span class="pm-stop shut">' + (shut ? '' : '<span class="pm-lan" aria-hidden="true">' + lan(0) + lan(0) + lan(0) + '</span>') + '<span>' + esc(t(s.name)) + '</span></span>') + '</li>';
      }).join('') + '</ol></section>';
    }).join('') + '</div>';
    [].forEach.call(host.querySelectorAll('.sr'), function (e) { e.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)'; });
  };

  TC.flowCard = function (host, o) {
    var day = TC.today(), days = o.days || [];
    if (o.kind === 'free') { var k = UI.store.get('play.place', 'pond'); if (!placeOf(k)) k = 'pond'; host.innerHTML = '<section class="dy">' + pic(k) + '<div class="dy-in"><h2>' + esc(t('Free play')) + '</h2><p>' + esc(t('No teacher, no steps. Move slowly, and petals, flowers and lanterns answer your hands.')) + '</p><a class="ui-btn primary" href="#play/free">' + esc(t('Step into the garden')) + '</a></div></section>'; return; }
    var done = !!o.done, d = TC.daily(done ? TC.dayAdd(day, 1) : day), nx = TC.daily(TC.dayAdd(day, 1)), last = days.slice().sort().pop(), gap = last ? TC.dayN(day) - TC.dayN(last) : 0;
    var hello = !done && gap > 3 ? t('Welcome back. Your garden kept growing, and nothing was lost.') : '';
    host.innerHTML = '<section class="dy">' + pic(d.place) + '<div class="dy-in"><h2>' + esc(t(done ? 'Tomorrow’s flow' : 'Today’s flow')) + '</h2><p>' + (hello ? esc(hello) + ' ' : '') + esc(t(d.name) + ', ' + inPlace(d.place) + '. ' + (done ? t('Today’s is done.') : t('About three minutes.'))) + '</p><div class="dy-acts">' +
      (done ? '<a class="ui-btn" href="#play/daily">' + esc(t('Today’s, once more')) + '</a>' : '<a class="ui-btn primary" href="#play/daily">' + UI.icon('play') + esc(t('Begin')) + '</a>') + '</div>' + (done ? '' : '<p class="next small">' + esc(t('Tomorrow:') + ' ' + t(nx.name) + ', ' + inPlace(nx.place) + '.') + '</p>') + '</div></section>';
  };

  TC.gardenView = function (host, o) {
    var days = (o.days || []).slice().sort(), G = TC.garden(days, TC.today()), parts = o.parts || ['bed'], html = '', fr = TC.lang === 'fr';
    if (parts.indexOf('bed') >= 0) {
      var r = TC.toRare(G.length), bud = G.length && G[G.length - 1].bud, n = G.length;
      html += n ? '<div class="gd" data-bed></div><p class="muted">' + esc(fr ? n + (n > 1 ? ' plantes, une par matin.' : ' plante, une par matin.') + (bud ? ' Le bouton d’aujourd’hui s’ouvre demain.' : '') + ' Encore ' + r.left + (r.left > 1 ? ' matins' : ' matin') + ' avant une fleur rare.' : n + (n > 1 ? ' plants, one for each morning.' : ' plant, one for each morning.') + (bud ? ' Today’s bud opens tomorrow.' : '') + ' ' + r.left + (r.left > 1 ? ' mornings' : ' morning') + ' to a rare flower.') + '</p>' : '<div class="gd"><p class="gd-empty">' + esc(t('The bed is ready. Your first practice plants the first flower, and it opens the morning after.')) + '</p></div>';
    }
    if (parts.indexOf('kinds') >= 0) { var have = {}; G.forEach(function (p) { if (!p.bud) have[p.k] = 1; }); html += '<div class="gd gd-kinds">' + TC.PLANTS.concat(TC.RARE).map(function (s) { var on = have[s[0]]; return '<figure class="' + (on ? '' : 'no') + '">' + TC.flowerSVG(s[0], 54) + '<figcaption>' + (on ? esc(fr ? s[2] : s[1]) : esc(t('Not yet'))) + '</figcaption></figure>'; }).join('') + '</div>'; }
    if (parts.indexOf('letters') >= 0) {
      var m = TC.letterOf(days.length), i, L; html += '<div class="gd-letters">'; for (i = m; i >= 1; i--) { L = TC.letter(i); html += '<details class="gd-letter"' + (i === m ? ' open' : '') + '><summary><span>' + i + '</span>' + esc(L.title) + '</summary><p>' + esc(L.text) + '</p></details>'; }
      html += '<p class="gd-wait">' + esc(m >= TC.LETTERS.length ? t('That was the last letter. The garden goes on.') : m ? t('The next letter comes with your next practice day.') : t('Wen looks after this garden and writes to you, one letter for each day you practise. The first comes with your first flow.')) + '</p></div>';
    }
    host.innerHTML = html; var bed = host.querySelector('[data-bed]'); if (bed) { var w = Math.max(300, Math.round(bed.clientWidth || 700)); bed.innerHTML = TC.gardenSVG(G, w); bed.firstChild.setAttribute('aria-label', t('Your garden')); }
  };
})();
