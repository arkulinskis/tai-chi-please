/* Every seated move, sampled all the way through: node tools/testing/test_poses.js   -> ALL OK, or what is wrong and where.
   Hips on the seat, feet on the floor, balance over the chair and the feet, hands and forearms outside the body, elbows never
   folded flat, wrists in line with the forearm, no sudden jumps. Also the words: every step a keyframe points at exists, and
   left and right swap cleanly in both languages. */
const fs = require('fs'), path = require('path');
const P = path.join(__dirname, '..', '..', 'theme', 'assets') + '/';
global.window = global; global.UI = { ICONS: {}, icon: () => '', esc: (s) => s, page() {}, store: { get() {}, set() {} } };
global.document = { createElementNS() { return { setAttribute() {}, appendChild() {}, style: {} }; }, createElement() { return { style: {} }; } };
for (const f of ['tc-figure.js', 'tc-moves.js', 'tc-chair.js', 'tc-fr.js', 'tc-lead.js']) if (fs.existsSync(P + f)) (0, eval)(fs.readFileSync(P + f, 'utf8'));
const TC = global.TC, bad = [], seen = {}, V = process.argv.includes('-v');
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.sqrt(dot(a, a));
const at = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
function toSeg(p, a, b) { const d = sub(b, a), u = Math.max(0, Math.min(1, dot(sub(p, a), d) / (dot(d, d) || 1))); return len(sub(p, at(a, b, u))); }
function angle(a, b, c) { const u = sub(a, b), v = sub(c, b); return Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (len(u) * len(v))))) * 180 / Math.PI; }
function say(id, what, t, n) { const k = id + '|' + what; if (!seen[k] || n > seen[k][1]) seen[k] = [t, n]; }
const ids = TC.MOVES.map((m) => m.id);
const worst = {};
for (const id of ids) {
  const keys = TC.keysFor(id, true), T = TC.loopLength(keys), to = TC.chairMove(id), touch = TC.MOVE[to].cat === 'lymph' || to === 'tapping' || to === 'warm-hands';
  if (!keys.chair) bad.push(id + ': keys are not marked as seated');
  let prev = null;
  for (let t = 0; t < T; t += 1 / 30) {
    const s = TC.sample(keys, t), p = s.pose, J = TC.skeleton(p);
    const n = (what, v, lim) => { if (v > lim) say(id, what, t, v); const w = worst[what] = worst[what] || [0, '']; if (v > w[0]) worst[what] = [v, id]; };
    n('hips off the seat (cm)', Math.max(Math.abs(J.pel[0]), Math.abs(J.pel[2]) - 1, Math.abs(J.pel[1] - TC.SEAT - 8)), 2);
    n('foot off the floor (cm)', Math.max(p.lf[2], p.rf[2]), 8.5);
    n('both feet lifted (cm)', p.lf[2] > 2 && p.rf[2] > 2 && id !== 'bounce' && id !== 's-heels' ? Math.min(p.lf[2], p.rf[2]) : 0, .1);
    n('leg too short for its foot (cm)', Math.max(...['l', 'r'].map((q) => Math.hypot(J[q + 'an'][0] - p[q + 'f'][0], J[q + 'an'][2] - p[q + 'f'][1]))), 1.5);
    n('leaning forward (deg)', p.lean, 16.5); n('leaning back (deg)', -p.lean, 5); n('leaning sideways (deg)', Math.abs(p.side), 8.5);
    // balance: head+trunk 58%, arms 10%, thighs 20%, shins+feet 12%; support = seat front half and the feet
    const m = [[.08, J.head], [.5, at(J.pel, J.chest, .5)], [.025, J.lel], [.025, J.rel], [.025, J.lwr], [.025, J.rwr], [.1, at(J.lhp, J.lkn, .5)], [.1, at(J.rhp, J.rkn, .5)], [.06, at(J.lkn, J.lan, .5)], [.06, at(J.rkn, J.ran, .5)]];
    const c = [0, 2].map((k) => m.reduce((q, e) => q + e[0] * e[1][k], 0));
    n('balance off centre (cm)', Math.abs(c[0]), 9); n('balance behind the seat (cm)', -c[1], 0); n('balance past the shins (cm)', c[1], 32);
    for (const q of ['l', 'r']) {
      const hand = J[q + 'hd'], wr = J[q + 'wr'], el = J[q + 'el'];
      n('wrist bent (deg)', 180 - angle(el, wr, hand), .5);
      n('elbow folded (deg)', 180 - angle(J[q + 'sh'], el, wr), 156);
      for (const [a, b] of [['lhp', 'lkn'], ['rhp', 'rkn']]) n('hand inside a thigh (cm)', 8.6 - toSeg(wr, J[a], J[b]), 1.2);
      n('hand inside the head (cm)', (touch ? 9 : 10.5) - len(sub(wr, J.head)), touch ? 3 : 1);
      const u = Math.max(0, Math.min(1, dot(sub(wr, J.pel), sub(J.chest, J.pel)) / dot(sub(J.chest, J.pel), sub(J.chest, J.pel)))), ax = at(J.pel, J.chest, u);
      if (wr[1] < J.chest[1] && wr[1] > J.pel[1]) n('hand inside the chest (cm)', 9.2 - len(sub(wr, ax)), 1);
      for (let k = .3; k < 1; k += .23) { const f = at(el, wr, k); if (f[1] < J.chest[1] - 4 && f[1] > J.pel[1] + 6) n('forearm inside the chest (cm)', 9 - toSeg(f, J.pel, J.chest), 1.5); n('forearm inside the head (cm)', 9 - len(sub(f, J.head)), 1); }
      n('forearm inside a thigh (cm)', 9 - Math.min(toSeg(at(el, wr, .5), J.lhp, J.lkn), toSeg(at(el, wr, .5), J.rhp, J.rkn)), 2);
      if (prev) n('sudden jump (cm a frame)', len(sub(hand, prev[q + 'hd'])), 5);
    }
    prev = J;
  }
  for (const seated of [false, true]) for (const lang of ['en', 'fr']) {
    if (lang === 'fr' && !TC.FR) continue;
    const st = { id: seated ? to : id, seated }, mv = TC.moveFor(st, lang), kk = TC.keysFor(st.id, seated);
    kk.forEach((k) => { if (k.s >= mv.steps.length) bad.push(id + ' ' + lang + ': keyframe points at step ' + k.s + ' of ' + mv.steps.length); });
    if (mv.steps.length !== TC.MOVE[st.id].steps.length) bad.push(id + ' ' + lang + ': another number of steps');
    mv.steps.concat([mv.tip]).forEach((x) => { if (!x || /undefined/.test(x)) bad.push(id + ' ' + lang + ': an empty line'); else if (TC.sideText(TC.sideText(x, lang), lang) !== x) bad.push(id + ' ' + lang + ': left/right do not swap back: ' + x); });
  }
}
for (const k in seen) bad.push(k.replace('|', ': ') + ' ' + seen[k][1].toFixed(1) + ' at ' + seen[k][0].toFixed(1) + ' s');
if (V) for (const k in worst) console.log('  most ' + k + ': ' + worst[k][0].toFixed(1) + (worst[k][1] ? ' (' + worst[k][1] + ')' : ''));
console.log(bad.length ? 'FAILED\n  ' + bad.join('\n  ') : 'ALL OK: ' + ids.length + ' moves on the chair');
process.exit(bad.length ? 1 : 0);
