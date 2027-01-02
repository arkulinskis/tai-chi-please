/* tc-match.js: is the learner moving with the teacher? Pure arithmetic on joints, no camera and no drawing in here
   (the camera is tc-eye.js, the page is tc-play.js). Tested by tools/testing/test_match.js with made-up learners.
     TC.feat(J)                      the teacher's joints (TC.skeleton) -> arm features
     TC.Learner()                    .read(points33, ratio, seated) -> features of the person in the picture, or null; remembers
                                     how long their arms are, so tall, small, near and far people compare the same way
     TC.Match({seated})              .teacher(t, J) every frame, .learner(t, f) every camera frame -> {sim, together, calm, cue, lag}
                                     .result() -> {together, calm, seen} over the whole stop
     TC.Known(ids, seated)           the move recogniser for free play: .add(t, f) -> {id, cost} when a move is recognised, else null
   Features: for each arm the elbow and the wrist, seen from its own shoulder, in arm lengths, as the camera sees them (x = the
   person's left, y = up). Being late is normal in tai chi: every moment is compared with the teacher's last two seconds.
   Sides: left is always the learner's own left (the teacher on screen is a mirror picture). */
(function () {
  'use strict';
  var TC = window.TC;
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ss(a, b, x) { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }

  var UP = 29, ARM = 57;
  TC.feat = function (J) {
    var f = { v: [1, 1], lift: (J.lan[1] - J.ran[1]) / ARM };
    f.a = [(J.lel[0] - J.lsh[0]) / UP, (J.lel[1] - J.lsh[1]) / UP, (J.lwr[0] - J.lsh[0]) / ARM, (J.lwr[1] - J.lsh[1]) / ARM,
      (J.rel[0] - J.rsh[0]) / UP, (J.rel[1] - J.rsh[1]) / UP, (J.rwr[0] - J.rsh[0]) / ARM, (J.rwr[1] - J.rsh[1]) / ARM];
    return f;
  };

  TC.Learner = function () {
    var arm = 1.12, smooth = null, lastT = null;  // arm length in trunk lengths; grows to what we see, never shrinks below the average
    function vis(p) { return p.visibility == null ? 1 : p.visibility; }
    return {
      arm: function (v) { if (v) arm = cl(v, .85, 1.45); return arm; },
      read: function (p, ratio, seated, t) {
        if (!p || p.length < 33) return null;
        function P(i) { return [p[i].x * ratio, -p[i].y]; }
        if (Math.min(vis(p[11]), vis(p[12])) < .5) return null;
        var ls = P(11), rs = P(12), lh = P(23), rh = P(24), wide = Math.hypot(ls[0] - rs[0], ls[1] - rs[1]);
        var hips = Math.min(vis(p[23]), vis(p[24])) > .45;
        // the trunk is the ruler; without hips in the picture (sitting at a desk) the shoulders stand in for it
        var T = hips ? Math.hypot((ls[0] + rs[0] - lh[0] - rh[0]) / 2, (ls[1] + rs[1] - lh[1] - rh[1]) / 2) : wide * 1.38;
        if (T < .06) return null;
        T = Math.max(T, wide * 1.05);
        var f = { a: [], v: [], T: T, hips: hips, sh: [(ls[0] + rs[0]) / 2, (ls[1] + rs[1]) / 2], lift: 0 };
        [[11, 13, 15], [12, 14, 16]].forEach(function (k, n) {
          var s = P(k[0]), e = P(k[1]), w = P(k[2]), reach = Math.hypot(w[0] - s[0], w[1] - s[1]) / T, ok = vis(p[k[2]]) > .4 && vis(p[k[1]]) > .35;
          if (ok && reach > arm && reach < 1.5) arm += (reach - arm) * .1;
          var A = arm * T, U = A * .52;
          f.a.push((e[0] - s[0]) / U, (e[1] - s[1]) / U, (w[0] - s[0]) / A, (w[1] - s[1]) / A);
          f.v.push(ok ? 1 : 0);
        });
        if (!seated && vis(p[27]) > .5 && vis(p[28]) > .5) f.lift = (P(27)[1] - P(28)[1]) / (arm * T);
        // a light filter: the pose reader trembles a little from picture to picture
        if (smooth && t != null && lastT != null && t - lastT < .5) { var k = 1 - Math.exp(-(t - lastT) * 11); f.a = f.a.map(function (x, i) { return f.v[i >> 2] ? smooth[i] + (x - smooth[i]) * k : x; }); }
        smooth = f.a.slice(); lastT = t;
        return f;
      }
    };
  };

  function off(a, b, n) {  // how far arm n is from arm n of the other, 0 = the same
    var i = n * 4; return .4 * Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1]) + .9 * Math.hypot(a[i + 2] - b[i + 2], a[i + 3] - b[i + 3]);
  }
  function armSim(d) { return 1 - ss(.16, .8, d); }
  function sim(a, v, b) {
    var l = v[0] ? armSim(off(a, b, 0)) : null, r = v[1] ? armSim(off(a, b, 1)) : null;
    if (l == null && r == null) return null;
    if (l == null) return r; if (r == null) return l;
    return .3 * Math.min(l, r) + .7 * (l + r) / 2;
  }
  TC.sameness = function (a, b) { return sim(a.a, [1, 1], b.a); };
  function other(a) { return [-a[4], a[5], -a[6], a[7], -a[0], a[1], -a[2], a[3]]; }  // the same pose on the other side

  TC.Match = function (opts) {
    opts = opts || {};
    var past = [], LAG = 2.2, tog = .35, calm = 1, prev = null, bad = 0, swap = 0, cue = '', cueT = -9, sum = 0, sumC = 0, n = 0, seenT = 0, allT = 0, t0 = null, best = null, lastT = null, spd = 0, way = [], led = [];
    function room(list) {  // how much space the busier hand has used
      var most = 0; [2, 6].forEach(function (k) { var x0 = 9, x1 = -9, y0 = 9, y1 = -9; list.forEach(function (q) { x0 = Math.min(x0, q.a[k]); x1 = Math.max(x1, q.a[k]); y0 = Math.min(y0, q.a[k + 1]); y1 = Math.max(y1, q.a[k + 1]); }); most = Math.max(most, Math.hypot(x1 - x0, y1 - y0)); });
      return most;
    }
    function pace() {  // the teacher's own quickest moment lately: some moves sweep, and following them is not hurrying
      var v = 0, i; for (i = 1; i < led.length; i++) [2, 6].forEach(function (k) { v = Math.max(v, Math.hypot(led[i].a[k] - led[i - 1].a[k], led[i].a[k + 1] - led[i - 1].a[k + 1]) / (led[i].t - led[i - 1].t)); }); return Math.min(v, 2.5);
    }
    return {
      teacher: function (t, J) {
        var f = TC.feat(J); past.push({ t: t, a: f.a, lift: f.lift });
        if (!led.length || t - led[led.length - 1].t > .12) led.push({ t: t, a: f.a }); while (led[0].t < t - 6) led.shift();
        while (past.length && past[0].t < t - LAG) past.shift();
      },
      learner: function (t, f) {
        if (t0 == null) t0 = t;
        var dt = lastT == null ? 0 : cl(t - lastT, 0, .5); lastT = t; allT += dt;
        if (!f || !past.length || !(f.v[0] || f.v[1])) { prev = null; tog += (.0 - tog) * (1 - Math.exp(-dt / 4)); return { seen: false, sim: 0, together: tog, calm: calm, cue: '' }; }
        seenT += dt; best = null;
        var s = 0, o = 0, i, lag = 0;
        for (i = 0; i < past.length; i += 2) {
          var L = t - past[i].t, x = sim(f.a, f.v, past[i].a) - Math.max(0, L - .9) * .05, y;
          if (x > s || !best) { s = Math.max(0, x); best = past[i]; lag = L; }
          y = sim(other(f.a), [f.v[1], f.v[0]], past[i].a); if (y > o) o = y;
        }
        // standing still is not following: when the teacher's hands travel, some of that way has to be seen here too
        way.push({ t: t, a: f.a }); while (way[0].t < t - 5) way.shift();
        if (t - way[0].t > 2.5) { var far1 = room(led), own = room(way); if (far1 > .35) s *= .3 + .7 * ss(.12, .45, (own - .06) / far1); }
        // slow and even: the speed of the hands in arm lengths a second, and only when it stays quick
        if (prev && dt > 0) { var v = 0; [0, 1].forEach(function (k) { if (f.v[k]) v = Math.max(v, Math.hypot(f.a[k * 4 + 2] - prev[k * 4 + 2], f.a[k * 4 + 3] - prev[k * 4 + 3]) / dt); }); spd += (v - spd) * (1 - Math.exp(-dt / .5)); var slowest = Math.max(.75, pace() * 1.2); calm += ((1 - ss(slowest, slowest * 2.1, spd)) - calm) * (1 - Math.exp(-dt / .8)); }
        prev = f.a.slice();
        tog += (s - tog) * (1 - Math.exp(-dt / 1.1));
        if (t - t0 > 5) { sum += s * dt; sumC += calm * dt; n += dt; }
        // one kind word at a time, only after it has been off for a while
        bad = s < .5 ? bad + dt : Math.max(0, bad - dt * 2); swap = o > s + .3 && o > .6 ? swap + dt : Math.max(0, swap - dt);
        if (calm < .35) { cue = 'slow'; cueT = t; }
        else if (swap > 3) { cue = 'side'; cueT = t; swap = 0; }
        else if (bad > 2.6) { cue = word(f, best.a); cueT = t; bad = .6; }
        else if (t - cueT > 3.2 || (s > .72 && t - cueT > .8)) cue = '';
        return { seen: true, sim: s, together: tog, calm: calm, cue: cue, lag: lag, arms: [f.v[0] ? armSim(off(f.a, best.a, 0)) : null, f.v[1] ? armSim(off(f.a, best.a, 1)) : null] };
      },
      result: function () { return { together: n > 3 ? sum / n : 0, calm: n > 3 ? sumC / n : 0, seen: allT ? seenT / allT : 0 }; }
    };
    /* which hand, and which way: 'L+' left hand higher, 'L-' lower, 'L>' further out, 'L<' closer in (R the same) */
    function word(f, b) {
      var k = !f.v[1] || (f.v[0] && off(f.a, b, 0) > off(f.a, b, 1)) ? 0 : 1, dx = (b[k * 4 + 2] - f.a[k * 4 + 2]) * (k ? -1 : 1), dy = b[k * 4 + 3] - f.a[k * 4 + 3];
      return 'LR'.charAt(k) + (Math.abs(dy) >= Math.abs(dx) ? (dy > 0 ? '+' : '-') : dx > 0 ? '>' : '<');
    }
  };

  /* ---------------------------------------------------------------- which move is this? */
  /* Each move is a loop of arm shapes, one every 0.4 s. The learner's last seven seconds are laid along every loop, stretched or
     squeezed to fit (dynamic time warping, half to double speed, starting anywhere). The best fit wins when it is good, clearly better than
     the next one, and still the winner a moment later. Standing still is never a move. */
  var DT = .4, WIN = 18;
  TC.KNOWN = ['commence', 'horse-mane', 'crane', 'brush-knee', 'monkey', 'bird-tail', 'single-whip', 'clouds', 'heel-kick', 'fan-back', 'cross-hands', 'heavens', 'archer', 'separate', 'shuttles', 'ears-fists'];
  var made = {};
  function template(id, seated) {
    var key = id + (seated ? '+' : ''); if (made[key]) return made[key];
    var keys = TC.keysFor(id, seated), T = TC.loopLength(keys), out = [], t;
    for (t = 0; t < T; t += DT) { var p = TC.sample(keys, t).pose; out.push(TC.feat(TC.skeleton(seated && !keys.chair ? TC.seatPose(p) : p)).a); }
    return (made[key] = out);
  }
  function far(a, b) { var s = 0, i; for (i = 0; i < 8; i++) { var d = a[i] - b[i]; s += d * d * ((i & 3) > 1 ? 1.5 : .5); } return Math.sqrt(s / 2); }
  function fit(q, tpl) {
    var n = q.length, m = tpl.length, W = m * 2, a = new Float64Array(W), b, c = null, i, j;
    for (i = 0; i < n; i++) {
      b = new Float64Array(W);
      for (j = 0; j < W; j++) {
        var d = far(q[i], tpl[j % m]), w;
        if (i === 0) w = 0;
        else { w = a[j] + .1; if (j > 0) w = Math.min(w, a[j - 1]); if (j > 1) w = Math.min(w, a[j - 2] + .06); }
        b[j] = d + w;
      }
      a = b;
    }
    c = Infinity; for (j = 0; j < W; j++) if (a[j] < c) c = a[j];
    return c / n;
  }
  TC.Known = function (ids, seated) {
    var q = [], last = -1, cand = '', times = 0;
    ids = (ids || TC.KNOWN).filter(function (id) { return !seated || TC.chairMove(id) === id; });
    return {
      rank: function () { return ids.map(function (id) { return { id: id, cost: fit(q, template(id, seated)) }; }).sort(function (a, b) { return a.cost - b.cost; }); },
      reset: function () { q = []; cand = ''; times = 0; },
      add: function (t, f) {
        if (!f || !f.v[0] || !f.v[1]) return null;
        if (last >= 0 && t - last < DT) return null;
        if (last >= 0 && t - last > 2) q = [];
        last = t; q.push(f.a.slice()); if (q.length > WIN) q.shift();
        if (q.length < WIN || (times = times + 1) % 2) return null;
        var mv = 0, i; for (i = 1; i < q.length; i++) mv += Math.max(Math.hypot(q[i][2] - q[i - 1][2], q[i][3] - q[i - 1][3]), Math.hypot(q[i][6] - q[i - 1][6], q[i][7] - q[i - 1][7]));
        if (mv < 1.1) { cand = ''; return null; }
        var r = this.rank(), top = r[0];
        if (top.cost > .34 || r[1].cost - top.cost < .025) { cand = ''; return null; }
        if (cand !== top.id) { cand = top.id; return null; }
        return { id: top.id, cost: top.cost };
      }
    };
  };
})();
