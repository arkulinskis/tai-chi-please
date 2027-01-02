/* A made-up learner for the play page, in the bench and the UI tests: reads the teacher's own pose and "stands before the camera" half a second later.
   LEARN('arms' | 'follow' | 'still' | 'gone' | <move id>)  then TC.play(..., {test: true}) gets its points through api.feed. */
(function () {
  var IX = { 0: 'head', 11: 'lsh', 12: 'rsh', 13: 'lel', 14: 'rel', 15: 'lwr', 16: 'rwr', 23: 'lhp', 24: 'rhp', 25: 'lkn', 26: 'rkn', 27: 'lan', 28: 'ran', 29: 'lhe', 30: 'rhe', 31: 'lto', 32: 'rto' }, past = [], mode = 'arms', t0 = performance.now();
  window.LEARN = function (m) { mode = m; t0 = performance.now(); };
  setInterval(function () {
    var P = window.TC && TC.playing, f = P && P.figure(), now = performance.now() / 1000, j, k; if (!f || !f.J) return; var J = {}; for (k in f.J) J[k] = f.J[k].slice ? f.J[k].slice() : f.J[k];
    past.push([now, J]); while (past.length > 2 && past[1][0] < now - .5) past.shift();
    if (mode === 'gone') return P.feed(null);
    if (mode === 'follow') j = past[0][1]; else if (mode === 'still' || mode === 'arms') j = TC.skeleton(TC.startPose('wuji')); else { var ks = TC.keysFor(mode, false); j = TC.skeleton(TC.sample(ks, now - t0 / 1000).pose); }
    if (mode === 'arms') { j = JSON.parse(JSON.stringify(j)); [['l', 1], ['r', -1]].forEach(function (s) { var h = j[s[0] + 'sh']; j[s[0] + 'el'] = [h[0] + s[1] * 27, h[1], h[2]]; j[s[0] + 'wr'] = [h[0] + s[1] * 53, h[1], h[2]]; }); }
    var pts = [], i; for (i = 0; i < 33; i++) pts.push({ x: .5, y: .5, visibility: .9 });
    for (i in IX) { var p = j[IX[i]], g = 1.15 / (270 - p[2]); pts[i] = { x: .5 + p[0] * g * .75, y: .5 - (p[1] - 110) * g, visibility: .95 }; }
    P.feed(pts);
  }, 50);
})();
