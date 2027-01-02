/* Sessions, voice and French, without a browser:  node tools/testing/test_words.js
   - every kind of session on a chair is seated from the first step to the last, and every swap has a name and a reason
   - every line a session can say has its recorded clip, in English and French, standing and seated
   - every line in the page templates has its French (Admin and the sales page excepted)
   - left/right: a second-side step says the other hand; every move has a leader's note in both languages */
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '../..'), A = path.join(ROOT, 'theme/assets/');
global.window = global; global.UI = { ICONS: {}, icon: () => '', esc: (s) => s, page() {}, store: { get: (k, d) => d, set() {} }, plural: (n, w) => n + ' ' + w };
global.document = { createElementNS: () => ({ setAttribute() {}, appendChild() {}, style: {} }), createElement: () => ({ style: {} }), documentElement: {}, addEventListener() {}, hidden: false };
for (const f of ['tc-figure', 'tc-moves', 'tc-chair', 'tc-fr', 'tc-lead', 'tc-state', 'tc-path', 'tc-words', 'tc-voice']) (0, eval)(fs.readFileSync(A + f + '.js', 'utf8'));
const TC = global.TC, bad = [], W = path.join(ROOT, 'client_code');
const kinds = [['morning', '2'], ['morning', '3'], ['morning', '7'], ['morning', '15'], ['morning', '25'], ['seated', '5'], ['seated', '10'], ['lymph'], ['qigong'], ['brocades'], ['form'], ['full24'], ['custom', TC.MOVES.map((m) => m.id).slice(0, 30).join(',')]]
  .concat(TC.MOVES.map((m) => ['move', m.id]), ...TC.PROGRAMS.map((p) => p.days.map((d, i) => ['program', p.id + '.' + (i + 1)])));
let n = 0; const lines = new Set();
const all = {}; TC.PATH.forEach((id) => { all[id] = 3; });
for (const lang of ['en', 'fr']) {
  TC.lang = lang;
  for (const [k, a] of kinds) for (const prog of [{}, all]) for (const chair of [false, true]) for (const gentle of [false, true]) {
    const S = TC.compose(k, a, prog, { chair, gentle }), id = [lang, k, a, chair].join('/'); n++;
    if (chair && !S.steps.every((s) => s.seated && (TC.MOVE[s.id].cat === 'seated' || !TC.CHAIR[s.id].to))) bad.push(id + ': not every step is seated');
    if (chair && Math.abs(S.secs - TC.compose(k, a, prog, { gentle }).secs) > S.secs * .22 + 25) bad.push(id + ': on the chair ' + S.secs + ' s, standing ' + TC.compose(k, a, prog, { gentle }).secs + ' s');
    if (!S.title || /undefined|null/.test(S.title + S.line)) bad.push(id + ': title ' + S.title + ' | ' + S.line);
    for (const s of S.steps) {
      if (s.instead && !TC.why(s.instead)) bad.push(id + ': no reason for ' + s.instead);
      if (!(s.secs > 3) || !(s.offset >= 0)) bad.push(id + ': strange step ' + JSON.stringify(s));
      const m = TC.moveFor(s); if (!m.steps.length || !m.name) bad.push(id + ': no words for ' + s.id);
      if (lang === 'fr' && /^(\d+\. )?[A-Z][a-z]+ (the|form|hands)/.test(s.label || '')) bad.push(id + ': English label ' + s.label);
    }
    TC.sessionLines(S).forEach((t) => lines.add(TC.voiceFile(t) + '\t' + lang + '\t' + t));
  }
}
for (const l of lines) { const f = l.split('\t')[0].split('/').pop().split('?')[0]; if (!fs.existsSync(A + f)) bad.push('no clip: ' + l); }
for (const m of TC.MOVES) { const l = TC.LEAD[m.id]; if (!l || !l.en[1] || !l.fr[1]) bad.push('no leader note: ' + m.id); }
TC.lang = 'en';
['heel-kick', 's-steps', 'bird-tail', 's-press'].forEach((id) => {  // the way back to the start is read with the side just done
  const k = TC.keysFor(id, false), h = k.length / 2;
  if (!k[0].mir === !TC.wordKey(k[0]).mir || TC.wordKey(k[h]).mir || !TC.wordKey(k[h + 1]).mir) bad.push(id + ': the return step is read with the wrong left and right');
});
const a1 = TC.moveFor({ id: 'heel-kick', side: 1 }), a2 = TC.moveFor({ id: 'heel-kick', side: 2 });
if (a1.steps[0] === a2.steps[0] || !/right leg/.test(a2.steps[0])) bad.push('second side keeps the first side\'s words');
TC.lang = 'fr';
const skip = /Admin|LifetimeSales|UserRow|CountRow|JoinRow|FeedbackRow/, fine = /^(Tai Chi Please|©.*|arkvital\.com|addanapp\.com|taichiplease\..*|YouTube|1:15|4:46|&#8599;|好|选|Admin|Auto|\d.*|1×|Test mode.*|Français|English|FR|EN|Play the .*|Watch the .*|Question.*|Pause|Journal|Note|Sections|\.|3\/4|or|Esc)$/, miss = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name); if (skip.test(p)) continue;
    if (e.isDirectory()) walk(p);
    else if (e.name === 'form_template.html') {
      let s = fs.readFileSync(p, 'utf8').replace(/<style>[\s\S]*?<\/style>/g, '').replace(/^---[\s\S]*?\n---/, '').replace(/<!--[\s\S]*?-->/g, '');
      const t = s.split(/<[^>]+>/).concat([...s.matchAll(/(?:prop:text|prop:placeholder|aria-label|prop:label)="([^"]+)"/g)].map((x) => x[1])).map((x) => x.replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim().replace(/\s+/g, ' ')).filter((x) => /[A-Za-z]/.test(x));
      for (const x of t) if (!fine.test(x) && TC.t(x) === x) miss.push(path.basename(path.dirname(p)) + ': ' + x);
    }
  }
})(W);
// the play page, the path and the garden: every sentence in the engines has its French, every stop and a year of today's flows their clips
for (const f of ['tc-play', 'tc-map']) for (const m of fs.readFileSync(A + f + '.js', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
  const x = m[1] || m[2] || ''; if (/^[A-Z][a-z’']* ?[A-Za-z’' ,.:()\d-]*[a-z.?!:…]$/.test(x) && !/^(Escape|Pause|Encore|Noto|Today’s$|Overconstrained)/.test(x) && TC.t(x) === x) miss.push(f + ': ' + x);
}
for (const p of TC.PLACES) for (const x of [p.name, p.line, ...p.stops.map((q) => q.name)]) if (TC.t(x) === x) miss.push('tc-path: ' + x);
for (const lang of ['en', 'fr']) { TC.lang = lang; const what = TC.PLACES.flatMap((p) => p.stops.map((q) => [q.id])); for (let i = 0; i < 60; i++) what.push(['daily', TC.dayAdd('2027-01-01', i)]);
  for (const [w, day] of what) for (const seated of [false, true]) TC.sessionLines(TC.flow(w, seated, day)).concat(['arms', 'mirror', 'along', 'free', 'freeHand', 'together', 'slower'].map(TC.cue)).forEach((t) => { if (!fs.existsSync(A + TC.voiceFile(t).split('/').pop().split('?')[0])) bad.push('no clip (' + w + '): ' + t); }); }
if (miss.length) bad.push('no French for:\n    ' + [...new Set(miss)].join('\n    '));
console.log(bad.length ? 'FAILED (' + bad.length + ')\n  ' + bad.slice(0, 60).join('\n  ') : 'ALL OK: ' + n + ' sessions, ' + lines.size + ' clips');
process.exit(bad.length ? 1 : 0);
