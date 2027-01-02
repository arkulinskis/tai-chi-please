/* _voice: the teacher's voice. Every spoken line is a recorded clip (assets/vo-<hash>.mp3), made ahead of time with
     Kokoro, an open-source neural voice, by tools/make_voice.py. No browser speech, so the voice is the same everywhere.
     TC.voiceLines() lists every line the app can say; the flow test checks each one has its clip.
     TC.voice: say(text) queues a line (lines never cut each other off), stop() silences it, preload(texts) fetches ahead.
   (moved unchanged from the JavaScript version's web/pages/_voice.html) */
(function () {
  'use strict';
  var TC = window.TC;
  var VER = 'k1';  // change this (and run tools/make_voice.py) to re-record every line, e.g. with another voice

  TC.CUES = {
    welcome: 'Good morning. Stand tall, soften your knees, and let your breathing slow down.',
    welcomeSeat: 'Good morning. Sit tall, let your shoulders soften, and let your breathing slow down.',
    hello: 'Welcome. Stand tall, soften your knees, and let your breathing slow down.',
    helloSeat: 'Welcome. Sit tall, let your shoulders soften, and let your breathing slow down.',
    safety: 'If anything hurts, or you feel dizzy, stop and rest. Stopping is part of the practice.',
    stopped: 'We stop here. Sit down and breathe gently. That was a good decision.',
    soon: 'We begin in one minute. Find a steady chair, and put both feet on the floor.',
    on: 'Spoken guidance is on. I will talk you through each move.',
    side: 'Now the same on the other side.',
    last: 'And now, the last move.',
    in: 'Breathe in.',
    out: 'Breathe out.',
    arms: 'Stretch both arms out to the sides, so I can see how long they are.',
    mirror: 'Follow me, like a mirror. My left is on your left. The arms first, and the rest will come.',
    along: 'Follow along with me. There is nothing to get wrong.',
    free: 'This is your garden. Move as you like, slowly, and it will answer.',
    freeHand: 'This is your garden. Lead the hands slowly, and it will answer.',
    together: 'Yes. Together.',
    slower: 'A little slower. There is no hurry here.',
    closing: 'That is your practice for this morning. Well done. Take a moment to notice how you feel.',
    closingDay: 'That is your practice for today. Well done. Take a moment to notice how you feel.'
  };
  /* Every line one composed session can say. */
  TC.sessionLines = function (S) {
    var seat = S.steps[0].seated, out = ['welcome', 'welcomeSeat', 'hello', 'helloSeat', 'safety', 'stopped', 'soon', 'side', 'last', 'in', 'out', 'closing', 'closingDay'].filter(function (k) { return !/^(welcome|hello)/.test(k) || /Seat/.test(k) === !!seat; }).map(TC.cue);
    S.steps.forEach(function (s) { var m = TC.moveFor(s); out.push(TC.introLine(m)); out = out.concat(m.steps.slice(1), m.tip || []); });
    return out;
  };
  /* What the teacher says when a move starts: its name and the first step. */
  TC.introLine = function (m) { return m.name + '. ' + m.steps[0]; };
  TC.voiceLines = function (lang) {
    lang = lang || 'en';
    var C = lang === 'fr' ? TC.FR.cues : TC.CUES, out = Object.keys(C).map(function (k) { return C[k]; });
    function add(st) {
      var m = TC.moveFor(st, lang);
      out.push(TC.introLine(m));
      m.steps.slice(1).forEach(function (s) { out.push(s); });
      if (m.tip) out.push(m.tip);
    }
    TC.MOVES.forEach(function (m) {
      add({ id: m.id });
      if (m.cat !== 'seated' && !TC.CHAIR[m.id].to) add({ id: m.id, seated: true });
    });
    // the whole form shows some moves one side at a time: their right-hand side has its own words
    TC.FORM24.forEach(function (f) { if (f[4] === 2) { add({ id: f[3], side: 2 }); add({ id: TC.chairMove(f[3]), seated: true, side: 2 }); } });
    return out.filter(function (t, i) { return out.indexOf(t) === i; });
  };
  TC.cue = function (k) { return (TC.lang === 'fr' && TC.FR.cues[k]) || TC.CUES[k]; };
  function fnv(s) {  // FNV-1a, the same in tools/make_voice.py
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  TC.voiceFile = function (text) { return '_/theme/vo-' + fnv(VER + '|' + text) + '.mp3'; };

  var cache = {}, queue = [], cur = null, lastEnd = 0, KEEP = 'tc-voice-' + VER;
  /* The bytes of one clip. Clips kept with TC.voice.keep() (big screen, family) come from this device, network or not. */
  function clip(url) {
    function net() { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }); }
    if (!window.caches) return net();
    return caches.match(url).then(function (r) { return r ? r.arrayBuffer() : net(); }, net);
  }
  function load(text) {
    var url = TC.voiceFile(text), a = TC.audioCtx();
    if (!a) return Promise.resolve(null);
    if (!cache[url]) {
      cache[url] = clip(url)
        .then(function (b) { return new Promise(function (res, rej) { a.decodeAudioData(b, res, rej); }); })
        .catch(function () { delete cache[url]; return null; });
    }
    return cache[url];
  }
  /* A slower voice at the same pitch: a media element does that, a buffer can't. */
  function slow(url, buf, token, g) {
    clip(url).then(function (b) {
      if (cur !== token) return;
      var el = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' })));
      el.preservesPitch = true; el.playbackRate = TC.voice.rate; el.volume = .95;
      function over() { URL.revokeObjectURL(el.src); if (cur !== token) return; cur = null; lastEnd = Date.now(); if (!queue.length) TC.music.duck(false); setTimeout(pump, 700); }
      token.src = { stop: function () { el.onended = el.onerror = null; el.pause(); } };
      el.onended = over; el.onerror = over;
      el.play().catch(over);
    }, function () { if (cur === token) { cur = null; pump(); } });
  }
  function pump() {
    if (cur || !queue.length) return;
    var token = {}, line = queue.shift(), url = TC.voiceFile(line); cur = token;
    load(line).then(function (buf) {
      if (cur !== token) return;
      if (!buf) { cur = null; pump(); return; }
      var a = TC.audioCtx(), src = a.createBufferSource(), g = a.createGain();
      g.gain.value = .95; src.buffer = buf; src.connect(g); g.connect(a.destination);
      TC.music.duck(true);
      src.onended = function () {
        if (cur !== token) return;
        cur = null; lastEnd = Date.now();
        setTimeout(function () { if (!cur && !queue.length) TC.music.duck(false); }, 600);
        setTimeout(pump, 450);  // a small breath between lines
      };
      if (TC.voice.rate !== 1) { src.disconnect(); slow(url, buf, token, g); return; }
      token.src = src; src.start();
    });
  }
  TC.voice = {
    said: [],  // the last lines asked for, newest last (the flow test reads it)
    say: function (text) { if (text) { TC.voice.said = TC.voice.said.slice(-30).concat([text]); queue.push(text); pump(); } },
    stop: function () {
      queue = [];
      if (cur && cur.src) { try { cur.src.onended = null; cur.src.stop(); } catch (e) {} }
      if (cur) lastEnd = Date.now();
      cur = null;
      TC.music.duck(false);
    },
    busy: function () { return !!cur || queue.length > 0; },
    quietFor: function () { return this.busy() ? 0 : Date.now() - lastEnd; },
    preload: function (texts) { texts.forEach(function (t) { load(t); }); },
    rate: 1,  // .85 on the big screen
    /* Fetch every line of a list of sessions now and keep it on this device. -> Promise of how many are ready */
    keep: function (texts) {
      if (!window.caches) return Promise.resolve(0);
      var n = 0, urls = texts.map(TC.voiceFile).filter(function (u, i, a) { return a.indexOf(u) === i; });
      return caches.open(KEEP).then(function (c) {
        return urls.reduce(function (p, u) {
          return p.then(function () { return c.match(u); }).then(function (hit) { return hit || c.add(u); }).then(function () { n++; }, function () {});
        }, Promise.resolve());
      }).then(function () { return n; }, function () { return n; });
    }
  };
  TC.say = TC.voice.say;
  TC.hush = TC.voice.stop;

  /* Calm music for a session: long ambient tracks streamed by ArkMusic (web/pages/_arkmusic.html), quiet,
     dipping while the teacher speaks. Switched by the "Calm music" pref (prefs.music). */
  var M = function () { return window.ArkMusic; };
  TC.music = {
    tracks: ['never-morning', 'divine-light', 'small-and-grand-wonder', 'a-moment', 'coming-home'],
    start: function () { if (M()) M().play(TC.music.tracks, { volume: 0.3, fade: 3 }); },
    stop: function () { if (M()) M().stop(2); },
    pause: function () { if (M()) M().pause(); },
    resume: function () { if (M()) M().resume(); },
    duck: function (on) { if (M()) M().duck(on ? 0.45 : 1, on ? 0.3 : 1.2); }
  };
})();
