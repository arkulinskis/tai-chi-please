/* tc-play.js: the play page's engine (2027-01-02): a stop of the path, today's flow, or free play, in one of the six places.
     TC.play(host, {what, seated, place, prefs, path, test}, hooks) -> api      what = a stop id ('gate-1') | 'daily' | 'free'
     hooks.done(json)   practised: {data (for log_session), result, id, practised}; the page saves it and answers with api.saved({days, path, got, more, opened, member})
     hooks.leave(where) 'path' | 'again' | a stop id | 'free' | 'signup'
   With the camera (tc-cam.js's pose reader, on this device only): your arms are two lines of light over the teacher's; gold = together.
   TC.Match judges, kindly; TC.Known names the moves you make in free play, where the figure is you. Without a camera everything works too:
   you follow along, and in free play the mouse or a finger leads the hands.
   Words are English in here and go through TC.t (tc-words.js). Tests: opts.test = no camera, api.feed(33 points); TC.playing = the open one. */
(function () {
  'use strict';
  var TC = window.TC, BONES = [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [11, 23], [12, 24], [23, 24]];
  function t(s) { return TC.t(s); }
  function esc(s) { return UI.esc(s); }
  function ss(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

  /* ---------------------------------------------------------------- the camera: points, or a plain reason why not */
  TC.Eye = function (fake) {
    var video = null, stream = null, reader = null, last = 0, seenT = -1, pts = null, dead = false;
    return {
      fake: !!fake, video: function () { return video; }, points: function () { return pts; }, ratio: function () { return video && video.videoWidth ? video.videoWidth / video.videoHeight : 4 / 3; },
      start: function () {
        if (fake) return Promise.resolve();
        var md = navigator.mediaDevices, W = TC.camWords; function no(k) { var e = new Error(W[k][TC.lang === 'fr' ? 1 : 0]); e.plain = true; return e; }
        if (!md || !md.getUserMedia) return Promise.reject(no('nocam'));
        return md.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false }).then(function (s) {
          if (dead) { s.getTracks().forEach(function (x) { x.stop(); }); throw no('off'); }
          stream = s; video = document.createElement('video'); video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.srcObject = s;
          return video.play().then(TC.poseReader).then(function (r) { reader = r; }, function (e) { console.warn('pose reader:', e); throw no('net'); });
        }, function (e) { throw no(e && /NotFound|Overconstrained/.test(e.name) ? 'nocam' : 'refused'); });
      },
      step: function (now) {   // -> true when there is a new picture
        if (fake) { var f = pts && seenT !== last; seenT = last; return !!f; }
        if (!reader || !video || video.readyState < 2 || video.currentTime === seenT || now - last < 42) return false;
        seenT = video.currentTime; last = Math.max(last + 1, Math.round(now));
        var out = reader.detectForVideo(video, last); pts = out && out.landmarks && out.landmarks[0] || null; return true;
      },
      feed: function (p) { pts = p; last++; },
      stop: function () { dead = true; if (stream) stream.getTracks().forEach(function (x) { x.stop(); }); stream = reader = pts = null; if (video) { video.srcObject = null; video = null; } },
      draw: function (cv, bare) {   // your picture as a mirror, with the lines the reader found
        var x = cv.getContext('2d'), W = cv.width, H = cv.height; x.clearRect(0, 0, W, H);
        if (video && video.readyState > 1 && !bare) { x.save(); x.translate(W, 0); x.scale(-1, 1); x.drawImage(video, 0, 0, W, H); x.restore(); } else { x.fillStyle = '#16241d'; x.fillRect(0, 0, W, H); }
        if (!pts) return; x.lineCap = 'round'; x.lineWidth = Math.max(3, W / 70);
        BONES.forEach(function (b, i) { var p = pts[b[0]], q = pts[b[1]]; if ((p.visibility || 0) < .4 || (q.visibility || 0) < .4) return; x.strokeStyle = i < 4 ? '#ffd25e' : 'rgba(255,255,255,.55)'; x.beginPath(); x.moveTo((1 - p.x) * W, p.y * H); x.lineTo((1 - q.x) * W, q.y * H); x.stroke(); });
      }
    };
  };

  /* ---------------------------------------------------------------- the brushstroke: the way your hands went, in ink */
  /* pts = [lx, ly, rx, ry, ...] in centimetres from the middle of the shoulders. Slow = a full brush, quick = a dry one. */
  TC.brush = function (cv, pts, quiet) {
    var W = cv.width, H = cv.height, x = cv.getContext('2d'), n = pts.length / 4, k = Math.min(W / 172, H / 150), i, h; x.clearRect(0, 0, W, H); x.lineCap = 'round'; x.lineJoin = 'round';
    for (h = 0; h < 2; h++) for (i = 2; i < n; i++) {
      var a = (i - 1) * 4 + h * 2, b = i * 4 + h * 2, z = (i - 2) * 4 + h * 2, v = Math.hypot(pts[b] - pts[a], pts[b + 1] - pts[a + 1]); if (v > 45) continue;
      function X(j) { return W / 2 - pts[j] * k; } function Y(j) { return H * .46 - pts[j + 1] * k; }   // your left on the left, like a mirror
      var w = (quiet ? 2.2 : 5.4) * k * (.35 + 1.1 / (1 + v * .32)); x.strokeStyle = h ? (quiet ? '#8b948c' : '#1d2b24') : (quiet ? '#b3b9ae' : '#2e6a44'); x.globalAlpha = quiet ? .5 : .34 + .4 / (1 + v * .2); x.lineWidth = w;
      x.beginPath(); x.moveTo((X(z) + X(a)) / 2, (Y(z) + Y(a)) / 2); x.quadraticCurveTo(X(a), Y(a), (X(a) + X(b)) / 2, (Y(a) + Y(b)) / 2); x.stroke();
    }
    x.globalAlpha = 1;
    if (!quiet) { x.fillStyle = '#b4432f'; var s = Math.min(W, H) * .1; x.fillRect(W - s * 1.5, H - s * 1.5, s, s); x.fillStyle = '#fff8ea'; x.font = '700 ' + s * .7 + 'px "Noto Serif SC", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('静', W - s, H - s * .96); }
  };
  TC.strokes = { all: function () { return UI.store.get('strokes', {}) || {}; },
    /* keeps the first one and the newest one of every stop, on this device only -> the first, when it is from another day */
    keep: function (id, pts, day) { var a = TC.strokes.all(), o = a[id]; if (!o) o = a[id] = { first: pts, day: day }; else { o.last = pts; o.lastDay = day; } try { UI.store.set('strokes', a); } catch (e) { console.warn('brushstroke not kept:', e); } return o.day !== day ? o : null; } };

  var CUE = { slow: 'A little slower. There is no hurry here.', side: 'Like a mirror: my left is on your left.', 'L+': 'Left hand a little higher', 'L-': 'Let the left hand sink', 'L>': 'Left hand further out', 'L<': 'Left hand closer to you', 'R+': 'Right hand a little higher', 'R-': 'Let the right hand sink', 'R>': 'Right hand further out', 'R<': 'Right hand closer to you' };

  TC.play = function (host, opts, hooks) {
    var prefs = opts.prefs || {}, free = opts.what === 'free', seated = !!opts.seated, flow = free ? { id: 'free', title: 'Free play', place: opts.place || 'pond', steps: [], secs: 0 } : TC.flow(opts.what, seated);
    var place = flow.place, fig = null, eye = null, phase = 'ready', dead = false, raf = 0, lastNow = 0, clock = 0, idx = 0, el = 0, playing = false, speed = 1, practised = 0, startedAt = null, stopWind = null, wake = null;
    var learner = TC.Learner(), match = null, known = null, cam = false, lastP = null, hold = 0, armSum = 0, armN = 0, both = 0, praise = 0, praised = 0, slowSaid = -99, said = {}, ink = [], inkT = -1, awake = .1, lastKey = -1, met = [], moved = 0, hand = null, hands = { l: [20, -40, 20], r: [-20, -40, 20] }, body = { px: 0, sink: 4 }, home = null, fpsT = 0, fpsN = 0, slowed = false, ended = null, lostFor = 0, lastSeen = 0, prevHand = null, calmEma = 1, path = opts.path || {};
    var first = !free && flow.id !== 'daily' && !path[flow.id];
    function call(n) { var h = hooks && hooks[n]; if (h) { try { h.apply(null, [].slice.call(arguments, 1)); } catch (e) { console.error(e); } } }

    host.innerHTML = '<div class="tp" data-phase="ready"><div class="tc-stage tp-stage"><div class="tp-in"></div></div><div class="tp-catch" hidden></div>' +
      '<header class="tp-top"><button type="button" class="tp-b" data-x aria-label="' + esc(t('Close')) + '">' + UI.icon('x') + '</button><h1>' + esc(t(flow.title)) + '</h1><span class="tp-left" aria-hidden="true"></span></header>' +
      '<div class="tp-bar" aria-hidden="true"><i></i></div><div class="tp-cue" role="status" aria-live="polite"></div>' +
      '<div class="tp-say"><b></b><span class="tp-zh"></span><p></p></div>' +
      '<canvas class="tp-me" width="320" height="240" hidden aria-hidden="true"></canvas><div class="tp-ctl"></div><section class="tp-card" aria-live="polite"></section></div>';
    var root = host.firstChild, $ = function (s) { return root.querySelector(s); }, me = $('.tp-me'), card = $('.tp-card');
    function setPhase(p) { phase = p; root.setAttribute('data-phase', p); }
    function move(i) { return TC.moveFor(flow.steps[i == null ? idx : i]); }

    function build() {
      if (fig) fig.stop();
      fig = TC.mountStage($('.tp-in'), { place: place, yaw: prefs.stand === 'back' && !free ? 176 : 7, pitch: 3, trails: prefs.trails !== false, seated: seated, gentle: !!prefs.gentle, move: free ? null : flow.steps[0].id, onKey: key, label: t('Your teacher, showing the current movement') });
      if (free) fig.setPose(TC.startPose(seated ? 's-arrive' : 'wuji'));
    }
    function world() { return fig && fig.nd && fig.nd.place ? fig.nd.place() : null; }

    /* ---------------------------------------------------------------- before you begin */
    function ready(err) {
      setPhase('ready'); var places = free ? '<div class="tp-places" role="group" aria-label="' + esc(t('Choose a place')) + '">' + TC.PLACES.map(function (p) { return '<button type="button" data-place="' + p.key + '" aria-pressed="' + (p.key === place) + '"><span>' + p.zh + '</span>' + esc(t(p.name)) + '</button>'; }).join('') + '</div>' : '';
      var d = flow.id === 'daily', s = TC.stop(flow.id), line = free ? 'No teacher, no steps. Move slowly and the garden answers: petals follow your hands, flowers open, lanterns wake. When you make a move I know, I say its name.' : d ? 'Three moves, about three minutes. Another flow waits tomorrow.' : s.cross ? 'The moves of this place, one flowing into the next.' : TC.moveFor(flow.steps[0]).about;
      card.innerHTML = '<h2>' + esc(t(free ? 'Free play' : flow.title)) + '</h2><p>' + esc(t(line)) + '</p>' + places + (err ? '<p class="tp-err" role="alert">' + esc(err) + '</p>' : '') +
        '<button type="button" class="ui-btn primary lg" data-go="cam">' + UI.icon('camera') + esc(t('Begin with the camera')) + '</button>' +
        '<button type="button" class="ui-btn lg" data-go="plain">' + UI.icon('play') + esc(t(free ? 'Begin with the mouse or a finger' : 'Follow without a camera')) + '</button>' +
        '<p class="tp-small">' + esc(t('The picture is read on this device. It is never sent, recorded or saved.')) + '</p><p class="tp-small">' + esc(t('If anything hurts, or you feel dizzy, stop.')) + '</p>';
      $('.tp-ctl').innerHTML = ''; $('.tp-cue').textContent = '';
    }
    function useCam() {
      setPhase('load'); card.innerHTML = '<div class="tp-wait"><i></i></div><h2>' + esc(t('Opening the camera…')) + '</h2><p>' + esc(t('Say yes when the browser asks. The first time, the pose reader (about 10 MB) is fetched too.')) + '</p><button type="button" class="ui-btn" data-go="plain">' + esc(t('Go on without it')) + '</button>';
      TC.unlockAudio(); var mine = eye = TC.Eye(opts.test);
      eye.start().then(function () { if (dead || eye !== mine) return; cam = true; arms(); }, function (e) { if (!e.plain) console.error(e); if (dead || eye !== mine) return; mine.stop(); eye = null; ready(e.plain ? e.message : t('The camera could not start. You can follow without it.')); });
    }
    function arms() {
      setPhase('arms'); hold = armSum = armN = both = 0; me.hidden = false; me.className = 'tp-me big';
      card.innerHTML = '<h2>' + esc(t('Both arms out to the sides')) + '</h2><p data-why>' + esc(t('So I can see how long they are. A metre or two from the camera is good.')) + '</p><div class="tp-hold"><i></i></div><button type="button" class="ui-btn" data-skip>' + esc(t('Start without it')) + '</button>';
      if (prefs.voice !== false) TC.voice.say(TC.cue('arms'));
    }
    function armsStep(f, dt) {
      var why = '', ok = false;
      if (!f) why = "I can't see you yet. Step back until your shoulders and hands are in the picture.";
      else if (!f.v[0] || !f.v[1]) why = 'I need to see both hands. Step back a little.';
      else { var k = learner.arm(), l = Math.hypot(f.a[2], f.a[3]) * k, r = Math.hypot(f.a[6], f.a[7]) * k; ok = f.a[2] * k > .72 && -f.a[6] * k > .72 && Math.abs(f.a[3]) < .5 && Math.abs(f.a[7]) < .5; why = ok ? 'Good. Hold it…' : 'Both arms out to the sides, like a scarecrow.'; if (ok && hold > .3) { armSum += (l + r) / 2; armN++; } }
      hold = ok ? hold + dt : Math.max(0, hold - dt * 2); $('.tp-hold i').style.transform = 'scaleX(' + Math.min(1, hold / 1.3) + ')'; var w = card.querySelector('[data-why]'), txt = t(why); if (w.textContent !== txt) w.textContent = txt;
      if (f && f.v[0] && f.v[1]) both += dt;   // arms that can't go out this far: twelve seconds in the picture are enough, an average arm will do
      if (hold > 1.3 || both > 12) { if (armN && hold > 1.3) learner.arm(armSum / armN); if (prefs.bell !== false) TC.bell(.1); begin(); }
    }

    /* ---------------------------------------------------------------- practising */
    function begin() {
      if (dead) return; TC.unlockAudio(); setPhase('run'); card.innerHTML = ''; me.hidden = true; me.className = 'tp-me'; startedAt = new Date().toISOString(); practised = 0; ink = []; home = null;
      if (cam && !free) match = TC.Match({ seated: seated }); if (free) known = TC.Known(null, seated);
      if (prefs.wind) stopWind = TC.wind(); if (prefs.music !== false) TC.music.start(); if (prefs.bell !== false) TC.bell(.14);
      if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { if (dead || phase !== 'run') l.release(); else wake = l; }).catch(function () {});
      var w = world(); if (w) { w.lanterns(!free); w.lit(0); }
      $('.tp-catch').hidden = !(free && !cam); playing = true; controls();
      if (prefs.voice !== false) { if (!free) TC.voice.say(TC.cue('safety')); TC.voice.say(TC.cue(free ? (cam ? 'free' : 'freeHand') : cam ? 'mirror' : 'along')); }
      if (!free) step(0); else line('', '', cam ? 'Move as you like, slowly.' : 'Lead the hands with the mouse or a finger. The other hand follows.');
    }
    function step(i) {
      idx = i; el = 0; said = { 0: 1 }; lastKey = -1; var s = flow.steps[i], m = move(); fig.setKeys(TC.keysFor(s.id, s.seated)); fig.speed(speed); if (playing) fig.play(); else fig.pause();
      line(m.name, m.zh, m.steps[0]); if (prefs.voice !== false) { if (i) TC.voice.stop(); TC.voice.say(TC.introLine(m)); }
      if (i && prefs.bell !== false) TC.bell(.08);
    }
    function line(n, zh, p) { $('.tp-say b').textContent = t(n); $('.tp-zh').textContent = zh || ''; $('.tp-say p').textContent = t(p); }
    function key(k0) {
      if (phase !== 'run' || free) return; var k = TC.wordKey(k0), m = move(), txt = m.steps[k.s]; if (txt == null || (k.s === lastKey && !k.mir === !said.mir)) return;
      lastKey = k.s; said.mir = k.mir; $('.tp-say p').textContent = k.mir ? TC.sideText(txt, TC.lang) : txt;
      if (prefs.voice !== false && !k.mir && !said[k.s]) { said[k.s] = 1; TC.voice.say(txt); }
    }
    function controls() {
      if (phase !== 'run') return; function b(a, i, l, on) { return '<button type="button" class="tp-b' + (on ? ' on' : '') + '" data-' + a + ' aria-label="' + esc(t(l)) + '" title="' + esc(t(l)) + '"' + (on == null ? '' : ' aria-pressed="' + !!on + '"') + '>' + UI.icon(i) + '</button>'; }
      $('.tp-ctl').innerHTML = b('voice', prefs.voice !== false ? 'volume' : 'mute', 'Spoken guidance', prefs.voice !== false) + b('music', 'music', 'Calm music', prefs.music !== false) + (cam ? b('me', 'camera', 'Show my picture', !me.hidden) : '') + (free ? '' : '<button type="button" class="tp-b tp-txt" data-speed aria-label="' + esc(t('Speed')) + '">' + speed + '×</button>') +
        (free ? '' : b('pause', playing ? 'pause' : 'play', playing ? 'Pause' : 'Play')) + '<button type="button" class="tp-b tp-txt" data-stop>' + esc(t(free ? 'Finish' : 'Stop')) + '</button>';
    }
    function cue(s, good) { var c = $('.tp-cue'); if (c.textContent !== s) { c.textContent = s; } c.classList.toggle('good', !!good); }

    function tick(now) {
      raf = 0; if (dead) return; raf = requestAnimationFrame(tick); var dt = lastNow ? Math.min(.25, (now - lastNow) / 1000) : 0; lastNow = now; if (!fig) return;
      clock += dt; var w = world(), fresh = false, f = null;
      if (cam && eye) {
        try { fresh = eye.step(now); } catch (e) { console.error('pose reader:', e); eye.stop(); eye = null; cam = false; match = null; controls(); cue(t('The camera stopped. Go on, just follow.')); }
        if (fresh) { f = learner.read(eye.points(), eye.ratio(), seated, clock); if (f) lastSeen = clock; if (!me.hidden) eye.draw(me); }
        lostFor = clock - lastSeen; if (fresh) lastP = f;
      }
      if (phase === 'arms') { if (fresh) armsStep(f, Math.min(.2, clock - (armsStep.t || clock))); if (fresh) armsStep.t = clock; }
      if (phase === 'run' && playing) { practised += dt; if (free) freeTick(dt, f, fresh, w); else followTick(dt, f, fresh, w); }
      if (phase === 'run') { var left = free ? practised : Math.max(0, flow.secs / 1 - flow.steps.slice(0, idx).reduce(function (a, s) { return a + s.secs; }, 0) - el) / speed; $('.tp-left').textContent = TC.mmss(left); }
      if (w) w.wake(awake);
      // a slow computer: first the glow goes, then the sharpness
      fpsT += dt; fpsN++; if (fpsT > 4) { if (phase === 'run' && fpsN / fpsT < 22 && !document.hidden) { if (!slowed && w) { slowed = true; w.slow(); } else if (fig.nd && fig.nd.ctx && fig.nd.ctx.renderer.getPixelRatio() > 1) { fig.nd.ctx.renderer.setPixelRatio(1); } } fpsT = fpsN = 0; }
    }
    function lines(f, arms, w) {   // the learner's arms, hung on the teacher's shoulders
      if (!w) return; if (!f) { w.you(null); return; } var J = fig.J, m = fig.mirror() ? -1 : 1;
      w.you([0, 1].map(function (k) { if (!f.v[k]) return null; var s = J[k ? 'rsh' : 'lsh'], a = f.a.slice(k * 4, k * 4 + 4), T = window.THREE, z = s[2] * .01 + .2; function P(x, y) { return new T.Vector3(m * (s[0] + x) * .01, (s[1] + y) * .01, z); } return [P(0, 0), P(a[0] * 29, a[1] * 29), P(a[2] * 57, a[3] * 57), arms && arms[k] != null ? arms[k] : .5]; }));
    }
    function followTick(dt, f, fresh, w) {
      el += dt * speed; var J = fig.J, total = flow.secs, doneS = flow.steps.slice(0, idx).reduce(function (a, s) { return a + s.secs; }, 0) + el, p = Math.min(1, doneS / total); $('.tp-bar i').style.transform = 'scaleX(' + p + ')';
      if (match) {
        match.teacher(clock, J);
        if (fresh) {
          var r = match.learner(clock, f); lines(f, r.arms, w); if (w) w.aura(r.seen && r.arms ? ss(.45, .85, r.arms[0] || 0) : 0, r.seen && r.arms ? ss(.45, .85, r.arms[1] || 0) : 0);
          root.style.setProperty('--tog', r.together.toFixed(3)); awake += (.1 + .9 * ss(.25, .8, r.together) * (.35 + .65 * p) - awake) * .03;
          praise = r.together > .74 ? praise + 1 : 0;
          if (lostFor > 2.5) cue(t("I can't see you. Step back into the picture."));
          else if (r.cue) { cue(t(CUE[r.cue])); if (r.cue === 'slow' && clock - slowSaid > 25) { slowSaid = clock; if (prefs.voice !== false) TC.voice.say(TC.cue('slower')); } }
          else if (praise > 40) { cue(t('Together.'), true); if (praise === 60 && clock - praised > 30 && prefs.voice !== false && !TC.voice.busy()) { praised = clock; TC.voice.say(TC.cue('together')); } }
          else cue('');
          if (f && f.v[0] && f.v[1] && clock - inkT > .13) { inkT = clock; ink.push(Math.round(17 + f.a[2] * 57), Math.round(f.a[3] * 57), Math.round(-17 + f.a[6] * 57), Math.round(f.a[7] * 57)); }
        } else if (lostFor > 2.5) { cue(t("I can't see you. Step back into the picture.")); if (w) { w.you(null); w.aura(0, 0); } }
      } else awake = .1 + .9 * p;
      if (el >= flow.steps[idx].secs) { if (idx < flow.steps.length - 1) step(idx + 1); else finish(); }
    }

    /* Free play: the figure is you. Camera = your arms and your hips; else the pointer leads one hand and the other answers like a mirror. */
    function freeTick(dt, f, fresh, w) {
      var k = 1 - Math.exp(-dt * 9), to = null;
      if (cam) {
        if (lastP && lostFor < .6) {
          to = [0, 1].map(function (n) { if (!lastP.v[n]) return null; var x = lastP.a[n * 4 + 2], y = lastP.a[n * 4 + 3], d = Math.min(1, Math.hypot(x, y)); return [(n ? -17 : 17) + x * 55, y * 55, 6 + Math.sqrt(1 - d * d) * 40]; });
          if (fresh && f && f.hips) { if (!home) home = { x: f.sh[0], y: f.sh[1], T: f.T }; home.x += (f.sh[0] - home.x) * .004; home.y += (f.sh[1] - home.y) * .004; body.to = { px: Math.max(-16, Math.min(16, (f.sh[0] - home.x) / home.T * 47)), sink: Math.max(0, Math.min(26, 4 + (home.y - f.sh[1]) / home.T * 47)) }; }
          if (lostFor < .6) cue(clock - (freeTick.named || -9) < 4 ? $('.tp-cue').textContent : '', true);
        } else if (lostFor > 2.5) cue(t("I can't see you. Step back into the picture."));
      } else if (hand) to = hand;
      if (to) { [['l', 0], ['r', 1]].forEach(function (q) { var g = to[q[1]], h = hands[q[0]]; if (g) for (var i = 0; i < 3; i++) h[i] += (g[i] - h[i]) * k; }); }
      if (body.to) { body.px += (body.to.px - body.px) * k * .5; body.sink += (body.to.sink - body.sink) * k * .5; }
      var base = TC.startPose(seated ? 's-arrive' : 'wuji'), p = TC.merge(base, { lh: hands.l.slice(), rh: hands.r.slice() }); if (!seated) { p.px = body.px; p.sink = body.sink; } p.hdy = Math.max(-28, Math.min(28, (hands.l[0] + hands.r[0]) * .5));
      fig.setPose(p); if (!fig.J) return; var F = TC.feat(fig.J), now4 = [F.a[2], F.a[3], F.a[6], F.a[7]], v = 0;
      if (prevHand && dt > 0) v = Math.max(Math.hypot(now4[0] - prevHand[0], now4[1] - prevHand[1]), Math.hypot(now4[2] - prevHand[2], now4[3] - prevHand[3])) / dt; prevHand = now4;
      calmEma += ((1 - ss(1, 2.4, v)) - calmEma) * (1 - Math.exp(-dt / .6)); var go = ss(.05, .22, v) * calmEma; moved += go * dt;
      awake = Math.max(.08, Math.min(1, awake + (go * .05 - .006 - (1 - calmEma) * .06) * dt)); if (w) w.aura(go * .9, go * .9);
      root.style.setProperty('--tog', awake.toFixed(3));
      if (calmEma < .3 && clock - (freeTick.named || -9) > 4) cue(t('Slower, and the garden comes closer.'));
      else if (!cam && calmEma > .5 && clock - (freeTick.named || -9) > 4) cue('');
      if (clock - inkT > .13) { inkT = clock; ink.push(Math.round(17 + F.a[2] * 57), Math.round(F.a[3] * 57), Math.round(-17 + F.a[6] * 57), Math.round(F.a[7] * 57)); }
      var hit = known.add(clock, cam ? (fresh || lostFor < .3 ? lastP : null) : F);
      if (hit && (freeTick.id !== hit.id || clock - freeTick.named > 12)) { freeTick.id = hit.id; freeTick.named = clock; var nu = met.indexOf(hit.id) < 0; if (nu) met.push(hit.id); known.reset(); awake = Math.min(1, awake + .2); cue(t('That was') + ' ' + quote(t(TC.MOVE[hit.id].name)) + '.', true); if (prefs.bell !== false) TC.bell(.09); if (w && met.length) { w.lanterns(true); w.lit(Math.min(3, met.length)); } metLine(); }
      var near = w && Math.floor(practised / 60); if (near && near !== freeTick.min) { freeTick.min = near; if (prefs.bell !== false) TC.bell(.05); }
    }
    function quote(s) { return TC.lang === 'fr' ? '« ' + s + ' »' : '“' + s + '”'; }
    function metLine() { line('', '', ''); $('.tp-say p').textContent = t('Moves you made:') + ' ' + met.map(function (m) { return t(TC.MOVE[m].name); }).join(', '); }
    function point(e) {   // the pointer in the plane of the chest: the hand on that side goes there
      var r = host.getBoundingClientRect(), s = fig.J, H = r.height, nd = fig.nd, y, x; if (!s || !nd || !nd.ctx) return; var c = nd.ctx.camera, T = window.THREE, v = new T.Vector3((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / H * 2 - 1), .5).unproject(c).sub(c.position), k = (.25 - c.position.z) / v.z; v.multiplyScalar(k).add(c.position);
      x = -v.x * 100 - s.chest[0]; y = v.y * 100 - s.chest[1]; if (!point.side || Math.abs(x) > 26) point.side = x >= 0 ? 1 : -1; var d = Math.hypot(x - point.side * 17, y), q = d > 54 ? 54 / d : 1, X = point.side * 17 + (x - point.side * 17) * q, Y = Math.max(-54, y * q), z = 8 + Math.sqrt(Math.max(0, 1 - Math.min(1, d / 54) * Math.min(1, d / 54))) * 36;
      var a = [X, Y, z], b = [-X, Y, z]; hand = point.side > 0 ? [a, b] : [b, a];
    }

    /* ---------------------------------------------------------------- the end */
    function quiet() { TC.hush(); if (stopWind) { stopWind(); stopWind = null; } TC.music.stop(); if (wake) { try { wake.release(); } catch (e) { /* already gone */ } wake = null; } }
    function finish() {
      if (phase === 'end') return; var res = match ? match.result() : { together: 0, calm: 1, seen: 0 }; res.cam = !!match; var w = world(), day = TC.today(), full = free ? practised >= 30 : true;
      setPhase('end'); playing = false; if (!free) fig.pause(); quiet(); cue(''); $('.tp-ctl').innerHTML = ''; $('.tp-catch').hidden = true; if (w) { w.you(null); w.aura(0, 0); } me.hidden = true; if (eye) { eye.stop(); eye = null; } cam = false; root.style.removeProperty('--tog');
      var moves = free ? met.slice() : flow.steps.map(function (s) { return s.id; }).concat(flow.steps.map(function (s) { return s.instead; }).filter(Boolean)), n = free || flow.id === 'daily' ? 0 : TC.pathAfter(path, flow.id, res, day).got, got = free ? 0 : n || TC.lanterns(res);
      awake = 1; ended = { res: res, got: got, full: full, old: ink.length > 80 && full && res.cam ? TC.strokes.keep(flow.id, ink.slice(0, 2400), day) : null };
      for (var i = 1; i <= got; i++) (function (k) { setTimeout(function () { if (dead) return; if (w) w.lit(k); if (prefs.bell !== false) TC.bell(.1 + k * .02); }, 500 + k * 750); })(i);
      if (prefs.voice !== false && practised >= 30) setTimeout(function () { if (!dead) TC.voice.say(TC.cue(new Date().getHours() < 12 ? 'closing' : 'closingDay')); }, 1000 + got * 750);
      setTimeout(function () { if (!dead) results(); }, free ? 700 : 1300 + got * 750);
      if (full) call('done', JSON.stringify({ id: flow.id, result: res, practised: practised, data: { day: day, kind: free ? 'free' : flow.id === 'daily' ? 'daily' : 'path', minutes: Math.max(.2, Math.round(practised / 6) / 10), title: free ? 'Free play' : flow.id === 'daily' ? 'Today’s flow' : flow.title, moves: moves, count: moves.length, feel_before: null, feel_after: null, note: '', started: startedAt } }));
    }
    function results() {
      var e = ended, r = e.res, head = !e.full ? 'A short visit' : free ? 'The garden heard you.' : ['', 'One lantern is lit.', 'Two lanterns are lit.', 'All three lanterns are lit.'][e.got], sub;
      if (!e.full) sub = 'Half a minute is enough to count. Come back whenever you like.';
      else if (free) sub = '';
      else if (r.cam && r.seen >= .4) sub = r.together >= .7 ? 'You and the teacher moved as one.' : r.together >= .48 ? 'You were close, most of the way.' : 'You did the whole flow. Closer comes with the mornings.';
      else sub = e.got < 3 ? 'Each new day you come back to this lights one more.' : 'Walked on three different days. It is yours.';
      var b = flow.id !== 'free' && path[flow.id] && path[flow.id].b, pc = Math.round(r.together * 100), num = r.cam && r.seen >= .4 && e.full ? '<p class="tp-num"><b>' + pc + '%</b> ' + esc(t('together with the teacher')) + (b ? '<span>' + esc(pc > b ? t('Your best so far. Before:') + ' ' + b + '%' : t('Your best:') + ' ' + b + '%') + '</span>' : '') + '</p>' : '';
      if (free && e.full) num = '<p class="tp-num"><b>' + TC.mmss(practised) + '</b> ' + esc(t('in the garden')) + '<span>' + esc(met.length ? t('Moves you made:') + ' ' + met.map(function (m) { return t(TC.MOVE[m].name); }).join(', ') : t('No move I know this time. That is free play, too.')) + '</span></p>';
      var two = !!e.old, draw = ink.length > 80 && e.full && (r.cam || free);
      setPhase('result'); card.innerHTML = '<h2>' + esc(t(head)) + '</h2>' + (sub ? '<p>' + esc(t(sub)) + '</p>' : '') + num + (draw ? '<div class="tp-ink' + (two ? ' two' : '') + '">' + (two ? '<figure><canvas width="360" height="300"></canvas><figcaption>' + esc(t('The first time') + ', ' + dayText(e.old.day)) + '</figcaption></figure>' : '') + '<figure><canvas width="360" height="300" data-now></canvas><figcaption>' + esc(t(two ? 'Today' : 'The way your hands went, in ink')) + '</figcaption></figure></div>' : '') + '<div data-saved></div><div class="tp-go"></div>';
      if (draw) TC.brush(card.querySelector('[data-now]'), ink); if (two) TC.brush(card.querySelector('canvas'), e.old.first, true);
      after(); var h = card.querySelector('h2'); h.tabIndex = -1; h.focus({ preventScroll: true });
    }
    function dayText(d) { return new Date(d + 'T12:00:00').toLocaleDateString(TC.lang === 'fr' ? 'fr-CA' : 'en-CA', { day: 'numeric', month: 'long' }); }
    function after() {
      if (phase !== 'result') return; var s = ended.saved, go = card.querySelector('.tp-go'), nxt = ended.full && flow.id !== 'daily' && !free && TC.stop(flow.id).next, html = '';
      if (s) {
        var G = TC.garden(s.days, TC.today()), last = G[G.length - 1], L = TC.letter(s.days.length, TC.lang), tm = TC.daily(TC.dayAdd(TC.today(), 1)), rr = TC.toRare(s.days.length);
        if (s.fresh && last) html += '<div class="tp-row"><svg viewBox="-12 -20 24 26" width="46" height="50" aria-hidden="true"><path d="M0 3C-7 0 -6 -9 0 -14C6 -9 7 0 0 3Z" fill="' + last.spec[6] + '"/><path d="M0 4C-8 2 -7 -5 -4 -8C-3 -3 -1 -1 0 -1C1 -1 3 -3 4 -8C7 -5 8 2 0 4Z" fill="#4f9a58"/></svg><div><b>' + esc(t('A bud for your garden')) + '</b><span>' + esc(t('It opens tomorrow morning.') + ' ' + (last.rare ? t('This one is rare.') : rr.left === 1 ? t('Your next morning brings a rare one.') : TC.lang === 'fr' ? 'Encore ' + rr.left + ' matins avant une fleur rare.' : rr.left + ' mornings to a rare flower.')) + '</span></div></div>';
        if (s.fresh && L) html += '<details class="tp-letter"><summary>' + UI.icon('mail') + '<span><b>' + esc(t('A letter from Wen')) + '</b><span>' + esc(L.n + ' · ' + L.title) + '</span></span></summary><p>' + esc(L.text) + '</p></details>';
        html += '<div class="tp-row"><span class="tp-seal" aria-hidden="true">' + TC.PLACES.filter(function (p) { return p.key === tm.place; })[0].zh + '</span><div><b>' + esc(t('Tomorrow')) + '</b><span>' + esc(t(tm.name) + ', ' + t(TC.PLACES.filter(function (p) { return p.key === tm.place; })[0].name).replace(/^The /, 'the ').replace(/^L([ae'’])/, 'l$1')) + '</span></div><button type="button" class="ui-btn sm" data-ics>' + esc(t('Remind me')) + '</button></div>';
        if (!s.member) html += '<p class="tp-small">' + esc(t('Kept on this device. A free account keeps your lanterns, garden and letters everywhere.')) + ' <button type="button" class="tp-link" data-to="signup">' + esc(t('Create a free account')) + '</button></p>';
      }
      card.querySelector('[data-saved]').innerHTML = html;
      go.innerHTML = (nxt ? '<button type="button" class="ui-btn primary lg" data-to="' + nxt + '">' + esc(t('Next:') + ' ' + t(TC.stop(nxt).name)) + '</button>' : '<button type="button" class="ui-btn primary lg" data-to="path">' + esc(t('To the path')) + '</button>') + '<div><button type="button" class="ui-btn" data-to="again">' + esc(t('Once more')) + '</button>' + (nxt ? '<button type="button" class="ui-btn" data-to="path">' + esc(t('To the path')) + '</button>' : '') + '</div>';
    }

    /* ---------------------------------------------------------------- hands on */
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || dead) return; function has(a) { return b.hasAttribute('data-' + a); }
      if (has('x')) { if (phase === 'run' && practised > 25) return stop(); return call('leave', 'path'); }
      if (has('place')) { place = flow.place = b.getAttribute('data-place'); UI.store.set('play.place', place); build(); [].forEach.call(card.querySelectorAll('[data-place]'), function (q) { q.setAttribute('aria-pressed', q === b); }); return; }
      if (has('go')) { if (b.getAttribute('data-go') === 'cam') useCam(); else { if (eye) { eye.stop(); eye = null; } cam = false; begin(); } return; }
      if (has('skip')) return begin();
      if (has('to')) return call('leave', b.getAttribute('data-to'));
      if (has('ics')) { var n = new Date(); TC.tomorrow(('0' + n.getHours()).slice(-2) + ':' + ('0' + Math.floor(n.getMinutes() / 5) * 5).slice(-2)); b.disabled = true; b.textContent = t('Open the file'); return; }
      if (has('pause')) return pause(playing);
      if (has('stop')) return stop();
      if (has('speed')) { speed = speed === 1 ? .75 : speed === .75 ? .5 : 1; fig.speed(speed); b.textContent = speed + '×'; return; }
      if (has('me')) { me.hidden = !me.hidden; if (!me.hidden && eye) eye.draw(me); return controls(); }
      if (has('voice') || has('music')) { var k = has('voice') ? 'voice' : 'music'; prefs[k] = prefs[k] === false; call('pref', k, prefs[k]); if (k === 'voice' && !prefs.voice) TC.hush(); if (k === 'music') { if (prefs.music) TC.music.start(); else TC.music.stop(); } return controls(); }
    });
    function pause(v) { playing = !v; if (free) return; if (v) { fig.pause(); TC.hush(); TC.music.pause(); } else { fig.play(); TC.music.resume(); } controls(); }
    /* Stop: at once. Most of a flow done counts as done (stopping is part of the practice); less is a visit. */
    function stop() { if (phase !== 'run') return; var d = flow.steps.slice(0, idx).reduce(function (a, s) { return a + s.secs; }, 0) + el; if (free || d >= flow.secs * .7) finish(); else { quiet(); playing = false; fig.pause(); if (eye) { eye.stop(); eye = null; } cam = false; match = null; cue(''); var w = world(); if (w) { w.you(null); w.aura(0, 0); } setPhase('result'); $('.tp-ctl').innerHTML = ''; ended = { res: {}, got: 0, full: false }; card.innerHTML = '<h2>' + esc(t('We stop here.')) + '</h2><p>' + esc(t('Sit down and breathe gently. That was a good decision. The stop waits for you.')) + '</p><p class="tp-small">' + esc(t('Chest pain, trouble breathing or fainting: call for emergency help.')) + '</p><div class="tp-go"><button type="button" class="ui-btn primary lg" data-to="path">' + esc(t('To the path')) + '</button><div><button type="button" class="ui-btn" data-to="again">' + esc(t('Once more')) + '</button></div></div>'; } }
    function onPoint(e) { if (phase === 'run' && free && !cam) { point(e); } }
    $('.tp-catch').addEventListener('pointermove', onPoint); $('.tp-catch').addEventListener('pointerdown', function (e) { point.side = 0; onPoint(e); });
    function onKey(e) { if (/input|textarea|select/i.test(e.target && e.target.tagName || '')) return; if (e.key === 'Escape') { e.preventDefault(); if (phase === 'run') stop(); else call('leave', 'path'); } else if (e.key === ' ' && phase === 'run' && !free && !/button/i.test(e.target.tagName)) { e.preventDefault(); pause(playing); } }
    function onHide() { if (document.hidden && phase === 'run' && playing && !free) pause(true); }
    document.addEventListener('keydown', onKey); document.addEventListener('visibilitychange', onHide);

    build(); ready(); raf = requestAnimationFrame(tick);
    var api = {
      saved: function (json) { ended.saved = typeof json === 'string' ? JSON.parse(json) : json; after(); },
      begin: begin, useCam: useCam, finish: finish, figure: function () { return fig; }, world: world, feed: function (p) { if (eye) eye.feed(p); },
      state: function () { return { phase: phase, idx: idx, el: el, cam: cam, practised: practised, awake: awake, met: met, cue: $('.tp-cue').textContent, result: match ? match.result() : null, tog: root.style.getPropertyValue('--tog') }; },
      skip: function (s) { el += s; practised += s; },
      stop: function () { dead = true; if (raf) cancelAnimationFrame(raf); quiet(); if (eye) eye.stop(); if (fig) fig.stop(); document.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide); if (TC.playing === api) TC.playing = null; host.innerHTML = ''; }
    };
    TC.playing = api; return api;
  };
})();
