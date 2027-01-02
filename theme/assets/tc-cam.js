/* tc-cam.js: the optional camera check. Off until someone switches it on; the picture is read on this device (Google's
   MediaPipe pose reader, loaded only then) and is never sent, recorded or saved. A few modest cues, and an honest "I can't
   tell" whenever the angle, the light or the frame doesn't allow one.
     TC.cam(host, step, ended) -> {stop, state}   step() -> {id, seated} of the move on show, ended() = refused or closed
     TC.camJudge(points, step, ratio) -> {cue, ok, sure}   pure: 33 pose points (x, y 0..1, visibility), ratio = width/height */
(function () {
  'use strict';
  var TC = window.TC, VER = '0.10.14', BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + VER;
  var MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
  var BEND = ['toes', 'sway', 's-bow', 'needle', 'snake-rooster', 'thighs', 'groin', 's-circles'], reader = null;
  var W = {
    look: ['Looking for you…', 'Je vous cherche…'], none: ["I can't see you. Step back until your shoulders and hips are in the picture.", 'Je ne vous vois pas. Reculez pour que vos épaules et vos hanches soient dans l\'image.'],
    dim: ["I can't tell from here. More light, or a plainer background, would help.", 'Je ne peux pas le dire d\'ici. Plus de lumière ou un fond plus simple aiderait.'],
    shoulders: ['One shoulder is higher. Let both sink.', 'Une épaule est plus haute. Laissez descendre les deux.'], level: ['Shoulders level.', 'Les épaules sont à la même hauteur.'],
    lean: ['The back is leaning. Grow tall through the top of the head.', 'Le dos penche. Grandissez-vous par le sommet de la tête.'], tall: ['The back is long.', 'Le dos est bien long.'],
    knee: ['The front knee is past the toes. A smaller bend is enough.', 'Le genou avant dépasse les orteils. Pliez un peu moins.'], turn: ["Turned halfway, I can't tell. Face the camera, or stand side-on.", 'De trois quarts, je ne peux pas le dire. Placez-vous face à la caméra ou de côté.'],
    bend: ['This move bends on purpose, so I only watch.', 'Ce mouvement plie exprès : je regarde seulement.'],
    load: ['Getting the pose reader…', 'Préparation de la lecture de posture…'], off: ['The camera is off.', 'La caméra est éteinte.'],
    refused: ["The camera wasn't allowed. The session works just as well without it.", "La caméra n'a pas été autorisée. La séance fonctionne aussi bien sans elle."], nocam: ['No camera was found on this device.', 'Aucune caméra sur cet appareil.'], net: ["The pose reader couldn't be loaded. Check the internet connection and try again.", "La lecture de posture n'a pas pu se charger. Vérifiez la connexion et réessayez."], close: ['Turn the camera off', 'Éteindre la caméra']
  };
  function say(k) { return W[k][TC.lang === 'fr' ? 1 : 0]; }
  TC.camWords = W;

  TC.camJudge = function (p, step, ratio) {
    step = step || {};
    if (!p || p.length < 33) return { cue: 'none', sure: false };
    function v(i) { return p[i].visibility == null ? 1 : p[i].visibility; }
    function seen(l, min) { return l.every(function (i) { return v(i) > min && p[i].x > -.02 && p[i].x < 1.02 && p[i].y > -.02 && p[i].y < 1.02; }); }
    function X(i) { return p[i].x * ratio; }
    if (!seen([11, 12, 23, 24], .35)) return { cue: 'none', sure: false };
    if (!seen([11, 12, 23, 24], .6)) return { cue: 'dim', sure: false };
    var sx = (X(11) + X(12)) / 2, sy = (p[11].y + p[12].y) / 2, hx = (X(23) + X(24)) / 2, hy = (p[23].y + p[24].y) / 2;
    var trunk = Math.hypot(sx - hx, sy - hy), wide = Math.abs(X(11) - X(12)) / trunk, bends = BEND.indexOf(step.id) >= 0;
    if (trunk < .1) return { cue: 'none', sure: false };
    var tilt = Math.atan2(sx - hx, hy - sy) * 180 / Math.PI;
    if (wide < .28) {  // from the side
      if (bends) return { cue: 'bend', ok: true, sure: true };
      if (Math.abs(tilt) > 20) return { cue: 'lean', sure: true };
      if (!step.seated && (seen([25, 27, 31], .6) || seen([26, 28, 32], .6))) {
        var legs = [[25, 27, 31, 29], [26, 28, 32, 30]].filter(function (l) { return seen(l.slice(0, 3), .6); });
        var far = legs.some(function (l) { var dir = Math.sign(X(l[2]) - X(l[3])) || 1; return (X(l[0]) - X(l[2])) * dir > .09 * trunk; });
        if (far) return { cue: 'knee', sure: true };
      }
      return { cue: 'tall', ok: true, sure: true };
    }
    if (wide < .5) return { cue: 'turn', sure: false };
    if (bends) return { cue: 'bend', ok: true, sure: true };
    if (Math.abs(tilt) > 14) return { cue: 'lean', sure: true };
    var low = seen([15, 16], .5) && p[15].y > sy + .1 * trunk && p[16].y > sy + .1 * trunk;  // a raised arm lifts its shoulder: no verdict then
    var slope = Math.atan2(Math.abs(p[11].y - p[12].y), Math.abs(X(11) - X(12))) * 180 / Math.PI;
    if (low && slope > 8) return { cue: 'shoulders', sure: true };
    return { cue: low ? 'level' : 'tall', ok: true, sure: true };
  };

  function load() {
    if (reader) return Promise.resolve(reader);
    return import(BASE + '/vision_bundle.mjs').then(function (V) {
      return V.FilesetResolver.forVisionTasks(BASE + '/wasm').then(function (files) {
        function make(how) { return V.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate: how }, runningMode: 'VIDEO', numPoses: 1 }); }
        return make('GPU').catch(function () { return make('CPU'); });
      });
    }).then(function (r) { reader = r; return r; });
  }
  TC.poseReader = load;   // the play page (tc-play.js) reads with the same one
  TC.cam = function (host, step, ended) {
    var dead = false, stream = null, timer = 0, cue = '', since = 0, shown = '', last = 0, n = 0;
    host.hidden = false;
    host.innerHTML = '<video muted playsinline aria-hidden="true"></video><p role="status"></p><button type="button" class="ui-btn sm" data-cam-off>' + UI.esc(say('close')) + '</button>';
    var video = host.querySelector('video'), line = host.querySelector('p');
    function tell(k, ok) { if (shown === k) return; shown = k; line.textContent = say(k); host.classList.toggle('ok', !!ok); }
    function stop() {
      if (dead) return;
      dead = true; clearTimeout(timer);
      if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
      video.srcObject = null; host.innerHTML = ''; host.hidden = true;
    }
    function fail(k) {
      if (dead) return;
      if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
      stream = null; clearTimeout(timer); tell(k); video.remove();
      setTimeout(function () { if (!dead) { stop(); ended(); } }, 6000);
    }
    host.querySelector('[data-cam-off]').addEventListener('click', function () { stop(); ended(); });
    tell('load');
    var media = navigator.mediaDevices;
    if (!media || !media.getUserMedia) fail('nocam');
    else media.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }).then(function (s) {
      if (dead) { s.getTracks().forEach(function (t) { t.stop(); }); return null; }
      stream = s; video.srcObject = s;
      s.getVideoTracks()[0].addEventListener('ended', function () { fail('off'); });
      return video.play().then(load).then(function (r) { if (!dead) { tell('look'); loop(r); } }, function (e) { console.warn('camera check:', e); fail('net'); });
    }, function (e) { fail(e && /NotFound|Overconstrained/.test(e.name) ? 'nocam' : 'refused'); });
    function loop(r) {
      if (dead || !stream) return;
      if (video.readyState >= 2 && !document.hidden) {
        var now = Math.max(last + 1, Math.round(performance.now())), out = null;
        last = now;
        try { out = r.detectForVideo(video, now); } catch (e) { console.warn('camera check:', e); fail('net'); return; }
        n++;
        var j = TC.camJudge(out && out.landmarks && out.landmarks[0], step() || {}, video.videoWidth / Math.max(1, video.videoHeight));
        if (j.cue !== cue) { cue = j.cue; since = now; }
        if (now - since > (j.ok ? 900 : 2200)) tell(cue, j.ok);  // a passing wobble is not worth a word
      }
      timer = setTimeout(function () { loop(r); }, 200);
    }
    return { stop: stop, state: function () { return { shown: shown, cue: cue, frames: n }; } };
  };
})();
