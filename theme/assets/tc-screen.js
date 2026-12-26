/* tc-screen.js: small browser jobs for the big screen of a residence and for families.
     TC.screen(onLeave) -> {close, full()}   full screen + no sleeping; leaving full screen or Esc calls onLeave once
     TC.clockText(), TC.nowParts()           the clock in the page's language, and {day: 0 = Monday, hm, date} for the timetable
     TC.roomSession(kind, arg, stepsJSON)    a family session with the host's steps in this home's language
     TC.serverClock()                        works out how far this device's clock is from the server's (best of many asks)
     TC.share(text, url)                     the phone's share sheet, else the clipboard -> 'shared' | 'copied' | '' */
(function () {
  'use strict';
  var TC = window.TC;
  TC.screen = function (onLeave) {
    var dead = false, lock = null, was = false, el = document.documentElement;
    function awake() { if (!dead && navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').then(function (l) { if (dead) l.release(); else lock = l; }).catch(function () {}); }
    function full() {
      TC.unlockAudio();
      if (document.fullscreenElement || !el.requestFullscreen) return;
      try { var p = el.requestFullscreen({ navigationUI: 'hide' }); if (p) p.then(function () { was = true; }, function () {}); } catch (e) {}
    }
    function leave() { if (!dead) { api.close(); onLeave(); } }
    function key(e) { if (e.key === 'Escape') { e.preventDefault(); leave(); } else if (!was) full(); }
    function change() { if (document.fullscreenElement) was = true; else if (was) leave(); }
    var api = {
      full: full,
      isFull: function () { return !!document.fullscreenElement; },
      close: function () {
        if (dead) return;
        dead = true;
        document.removeEventListener('keydown', key, true); document.removeEventListener('fullscreenchange', change); document.removeEventListener('visibilitychange', awake);
        document.body.classList.remove('nd-tc-bigon');
        if (lock) { try { lock.release(); } catch (e) {} }
        if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      }
    };
    document.addEventListener('keydown', key, true); document.addEventListener('fullscreenchange', change); document.addEventListener('visibilitychange', awake);
    document.body.classList.add('nd-tc-bigon');
    full(); awake();
    return api;
  };
  function two(n) { return ('0' + n).slice(-2); }
  TC.nowParts = function () {
    var d = TC.testNow ? TC.testNow() : new Date();
    return JSON.stringify({ day: (d.getDay() + 6) % 7, hm: two(d.getHours()) + ':' + two(d.getMinutes()), date: TC.today(d), mins: d.getHours() * 60 + d.getMinutes(), secs: d.getSeconds() });
  };
  TC.hmText = function (hm) { return TC.lang === 'fr' ? hm.replace(':', ' h ').replace(/^0/, '') : new Date('2026-01-05T' + hm + ':00').toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
  TC.dayName = function (i) { return new Date(2026, 0, 5 + i, 12).toLocaleDateString(TC.lang === 'fr' ? 'fr-CA' : [], { weekday: 'long' }); };
  TC.roomSession = function (kind, arg, json) {
    var steps = JSON.parse(json), S = TC.compose(kind, arg, {}, {});
    steps.forEach(function (s) {
      var m = /^(\d+)\. /.exec(s.label || ''), f = m && TC.FORM24[m[1] - 1];
      if (f) s.label = f[0] + '. ' + (TC.lang === 'fr' ? TC.FR.moves[f[3]].name + (TC.FR.form24[f[0]] || '') : f[1]);
    });
    S.steps = steps; S.secs = steps.reduce(function (t, s) { return t + s.secs; }, 0); S.chair = steps.every(function (s) { return s.seated; });
    return JSON.stringify(S);
  };
  TC.serverClock = function () {
    var best = 1e9, shift = 0, trips = [];
    return TC.clock = {
      begin: function () { return Date.now(); },
      end: function (sent, server) {
        var trip = Date.now() - sent;  // two asks can be on their way at once, so each brings its own start
        if (trip < 0) return shift;
        trips.push(Math.round(trip));
        best += 4;  // an old answer slowly counts for less, so a clock that drifts is followed
        if (trip <= best) { best = trip; shift = server - (sent + trip / 2); }
        return shift;
      },
      shift: function () { return shift; }, trip: function () { return best; }, trips: trips
    };
  };
  TC.share = function (text, url) {
    function copy() { return TC.copyText(url).then(function (ok) { return ok ? 'copied' : ''; }); }
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ text: text, url: url }).then(function () { return 'shared'; }, function (e) { return e && e.name === 'AbortError' ? 'shared' : copy(); });
    return copy();
  };
})();
