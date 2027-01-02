/* The camera's judgement, without a camera:  node tools/testing/test_match.js   (about 15 s)
   Made-up learners (other bodies, a real camera's perspective, trembling points, late, reaching less) follow the teacher, stand
   still, do another move, or swap sides. Followers must score clearly higher, and free play must know the moves. */
const fs = require('fs'), path = require('path'), A = path.resolve(__dirname, '../../theme/assets') + '/';
global.window = global; global.UI = { ICONS: {}, icon: () => '', esc: (s) => s, page() {}, store: { get: (k, d) => d, set() {} } };
global.document = { createElementNS: () => ({ setAttribute() {}, appendChild() {}, style: {} }), createElement: () => ({ style: {} }), documentElement: {}, addEventListener() {} };
for (const f of ['tc-figure', 'tc-moves', 'tc-chair', 'tc-fr', 'tc-match']) (0, eval)(fs.readFileSync(A + f + '.js', 'utf8'));
const TC = global.TC, bad = [], verbose = process.argv.includes('-v');
let seed = 42; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());
const IX = { 0: 'head', 11: 'lsh', 12: 'rsh', 13: 'lel', 14: 'rel', 15: 'lwr', 16: 'rwr', 23: 'lhp', 24: 'rhp', 25: 'lkn', 26: 'rkn', 27: 'lan', 28: 'ran', 29: 'lhe', 30: 'rhe', 31: 'lto', 32: 'rto' };
function J(id, t, seated) { const k = TC.keysFor(id, seated), p = TC.sample(k, t).pose; return TC.skeleton(seated && !k.chair ? TC.seatPose(p) : p); }
function person() { return { arm: .86 + rnd() * .24, reach: .78 + rnd() * .22, lag: .2 + rnd() * 1.2, dist: 210 + rnd() * 130, noise: .004 + rnd() * .005, tempo: .9 + rnd() * .2, high: 95 + rnd() * 40 }; }
function picture(j, who) {  // 33 points as the pose reader would give them, ratio 4:3
  const pts = Array.from({ length: 33 }, () => ({ x: .5, y: .5, visibility: .9 })), q = {};
  for (const k in j) q[k] = j[k].slice();
  for (const s of ['l', 'r']) for (const k of ['el', 'wr']) { const sh = j[s + 'sh'], hang = [sh[0] + (s === 'l' ? 3 : -3), sh[1] - (k === 'el' ? 28 : 54), sh[2] + 3]; q[s + k] = [0, 1, 2].map((i) => sh[i] + ((j[s + k][i] - sh[i]) * who.reach + (hang[i] - sh[i]) * (1 - who.reach)) * who.arm); }
  for (const i in IX) { const p = q[IX[i]], z = who.dist - p[2], f = 1.15 / z; pts[i] = { x: .5 + p[0] * f * .75 + gauss() * who.noise * .75, y: .5 - (p[1] - who.high) * f + gauss() * who.noise, visibility: .95 }; }
  return pts;
}
function follow(id, secs, seated, how) {
  const who = person(), M = TC.Match({ seated }), L = TC.Learner(), cues = {}; let r;
  for (let i = 0; i < secs * 30; i++) {
    const t = i / 30; M.teacher(t, J(id, t, seated));
    if (i % 2) continue;
    let j = how === 'still' ? J('wuji', 1, seated) : how === 'other' ? J(id === 'clouds' ? 'heavens' : 'clouds', t, seated) : J(id, Math.max(0, t - who.lag), seated);
    if (how === 'swap') { const o = {}; for (const k in j) { const m = k[0] === 'l' ? 'r' + k.slice(1) : k[0] === 'r' ? 'l' + k.slice(1) : k; o[m] = [-j[k][0], j[k][1], j[k][2]]; } j = o; }
    if (how === 'rush') j = J(id, t * 4, seated);
    r = M.learner(t, L.read(picture(j, who), 4 / 3, seated, t)); if (r.cue) cues[r.cue] = 1;
  }
  return Object.assign(M.result(), { cues: Object.keys(cues) });
}
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length, f2 = (x) => x.toFixed(2);
const all = { ok: [], still: [], other: [], swap: [], rush: [] };
const moves = (TC.STOP_MOVES || TC.KNOWN.concat(['lute', 'high-pat', 'needle', 'close-up', 'parry-punch', 'holdtree', 'snake-rooster']));
for (const id of moves) for (const seated of [false, true]) {
  if (seated && TC.chairMove(id) !== id) continue;
  const ok = [0, 1, 2].map(() => follow(id, 24, seated, 'ok').together), st = follow(id, 24, seated, 'still').together, ot = follow(id, 24, seated, 'other').together;
  all.ok.push(...ok); all.still.push(st); all.other.push(ot);
  if (verbose) console.log(id.padEnd(14), seated ? 'chair' : 'stand', 'follows', ok.map(f2).join(' '), ' still', f2(st), ' other', f2(ot));
  if (Math.min(...ok) < .55) bad.push(id + (seated ? ' seated' : '') + ': a follower only gets ' + f2(Math.min(...ok)));
  if (id !== 'holdtree' && Math.max(st, ot) > mean(ok) - .12) bad.push(id + (seated ? ' seated' : '') + ': not following scores ' + f2(Math.max(st, ot)) + ' against ' + f2(mean(ok)));
}
for (const id of ['brush-knee', 'archer', 'single-whip']) { const r = follow(id, 30, false, 'swap'); all.swap.push(r.together); if (!r.cues.includes('side')) bad.push(id + ': the wrong side is never mentioned'); }
{ const r = follow('clouds', 20, false, 'rush'); all.rush.push(r.calm); if (r.calm > .6) bad.push('rushing counts as calm: ' + f2(r.calm)); const c = follow('clouds', 20, false, 'ok').calm; if (c < .8) bad.push('a calm learner counts as rushed: ' + f2(c)); }
for (const k in all) console.log(k.padEnd(6), 'mean', f2(mean(all[k])), 'min', f2(Math.min(...all[k])), 'max', f2(Math.max(...all[k])));
// free play: which move is this?
let right = 0, wrong = 0, none = 0; const mix = {};
for (const id of TC.KNOWN) for (let n = 0; n < 3; n++) for (const seated of [false, true]) {
  if (seated && TC.chairMove(id) !== id) continue;
  const who = person(), K = TC.Known(null, seated), L = TC.Learner(), from = rnd() * 9; let got = null;
  for (let i = 0; i < 26 * 15 && !got; i++) { const t = i / 15; got = K.add(t, L.read(picture(J(id, from + t * who.tempo, seated), who), 4 / 3, seated, t)); }
  if (!got) none++; else if (got.id === id) right++; else { wrong++; mix[id + ' taken for ' + got.id] = (mix[id + ' taken for ' + got.id] || 0) + 1; }
}
const total = right + wrong + none; console.log('moves known: right', right, 'wrong', wrong, 'not sure', none, 'of', total, verbose ? mix : '');
if (right / total < .8) bad.push('free play knows only ' + right + ' of ' + total); if (wrong / total > .08) bad.push('free play names the wrong move ' + wrong + ' times: ' + JSON.stringify(mix));
// waving about must not be taken for a move
let named = 0; for (let n = 0; n < 12; n++) { const who = person(), K = TC.Known(), L = TC.Learner(), a = [rnd() * 6, rnd() * 6, rnd() * 6], w = [1 + rnd(), 1.3 + rnd(), .8 + rnd()]; let hit = false;
  for (let i = 0; i < 300; i++) { const t = i / 15, j = J('wuji', 1); for (const s of ['l', 'r']) { const d = s === 'l' ? 1 : -1, sh = j[s + 'sh']; j[s + 'wr'] = [sh[0] + d * (20 + 25 * Math.sin(t * w[0] + a[0] + d)), sh[1] + 30 * Math.sin(t * w[1] + a[1] + d), 25]; j[s + 'el'] = sh.map((q, k) => (q + j[s + 'wr'][k]) / 2 - (k === 1 ? 9 : 0)); } if (K.add(t, L.read(picture(j, who), 4 / 3, false, t))) hit = true; } if (hit) named++; }
console.log('waving about taken for a move:', named, 'of 12'); if (named > 4) bad.push('waving about is named a move ' + named + ' times of 12');
console.log(bad.length ? 'FAILED\n  ' + bad.join('\n  ') : 'ALL OK'); process.exit(bad.length ? 1 : 0);
