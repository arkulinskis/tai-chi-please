/* tc-nd.js: the teacher in real 3D (New Dawn, 2026-12-25), drawn with ND.stage (nd-stage.js + three.js).
     TC.teach3d(host, fig, opts) -> ND handle | null. host = the .tc-stage box, fig = the live TC.Figure in it.
   TC.Figure stays the clock and the brain (keyframes, IK joints, mirror, gentle, seated, step mode, drag to look around);
   this file only draws fig.J (the joints of the pose being shown) as a clothed person on a stone floor in a bamboo grove,
   seen from fig.cam. So everything that listens to the figure (footprint map, player, step mode) works unchanged, and
   without WebGL the SVG teacher simply stays. While 3D is on the SVG is transparent and only catches the drag.
   opts: { shift: 0..0.4 (moves the teacher to the right on wide boxes), zoom, seed }. In the 24-step form a gold ring marks
   the full foot (where the weight is).
   Anatomy rules: hands stay in line with the forearm (never a bent wrist), fingers relaxed; elbows and knees bend one way.
   All sizes are centimetres (as in tc-figure.js), scaled by .01 in the scene. */
(function () {
  'use strict';
  var TC = window.TC, D = Math.PI / 180;
  if (!TC || !window.ND) return;

  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ss(a, b, x) { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function mix(a, b, u) { return a + (b - a) * u; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b, k) { k = k == null ? 1 : k; return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function lerp(a, b, u) { return [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function norm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  var PAL = {
    light: { robe: '#2f7049', robeIn: '#e9e2cc', pants: '#2c3530', skin: '#e6bd95', hair: '#1d2320', gold: '#c98d2c', shoe: '#20261f', sole: '#f1ead6', lip: '#a8604c',
      stone: '#d8d6c3', stone2: '#c3c4ae', moss: '#b9c99f', near: '#5b9a64', far: '#c3d5b0', leafN: '#5f9c5a', leafF: '#bfd3a4', sun: '#f3cf7d', wood: '#8a5a34',
      sky: '#fffbea', ground: '#a9b98c', key: '#fff3d8', rim: '#ffdf9e', hemi: 1.55, keyI: 2.5, rimI: 1.1 },
    dark: { robe: '#4b9a68', robeIn: '#d9dfcf', pants: '#c3cfc3', skin: '#dfb58c', hair: '#141a17', gold: '#e7b75c', shoe: '#0f1512', sole: '#cfd6c8', lip: '#9b5846',
      stone: '#41574a', stone2: '#2b3d33', moss: '#1b3024', near: '#2f6a45', far: '#1a3527', leafN: '#357a4a', leafF: '#1c3a2a', sun: '#e3e7d2', wood: '#7a5234',
      sky: '#c6dccf', ground: '#1b2b21', key: '#eaf3e6', rim: '#bfe3cc', hemi: 1.05, keyI: 2.0, rimI: 1.5 }
  };
  /* Hands that are not simply relaxed: finger curl [left, right] by move (0 open, 1 fist). */
  var CURL = { 'ears-fists': [.95, .95], 'parry-punch': [.18, .95], 'single-whip': [.15, .6], 'snake-rooster': [.15, .55], archer: [.2, .55], fists: [.95, .95] };

  var PALMUP = { fists: 1, 'parry-punch': 1 };

  /* ------------------------------------------------ a soft tube whose rings are moved every frame */
  function Loft(T, rings, sides, mat, shape, flip) {
    this.r = rings; this.s = sides; this.shape = shape || 2;
    var g = this.g = new T.BufferGeometry(), idx = [], i, j;
    this.p = new Float32Array(rings * sides * 3);
    for (i = 0; i < rings - 1; i++) for (j = 0; j < sides; j++) {
      var a = i * sides + j, b = i * sides + (j + 1) % sides;
      if (flip) idx.push(a, a + sides, b, b, a + sides, b + sides); else idx.push(a, b, a + sides, b, b + sides, a + sides);
    }
    g.setIndex(idx);
    g.setAttribute('position', new T.BufferAttribute(this.p, 3));
    this.cs = [];
    for (j = 0; j < sides; j++) {
      var w = j / sides * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), e = 2 / this.shape;
      this.cs.push([Math.sign(c) * Math.pow(Math.abs(c), e), Math.sign(s) * Math.pow(Math.abs(s), e)]);
    }
    this.mesh = new T.Mesh(g, mat);
    this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  Loft.prototype.ring = function (i, c, ax, ay, ra, rb, rbBack) {
    var p = this.p, k = i * this.s * 3;
    for (var j = 0; j < this.s; j++) {
      var u = this.cs[j][0] * ra, q = this.cs[j][1], v = q * (q < 0 && rbBack != null ? rbBack : rb);
      p[k++] = c[0] + ax[0] * u + ay[0] * v; p[k++] = c[1] + ax[1] * u + ay[1] * v; p[k++] = c[2] + ax[2] * u + ay[2] * v;
    }
  };
  Loft.prototype.done = function () { this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals(); };

  /* A limb: a tube from a over the bend b to c with a rounded elbow or knee. prof = [[t 0..2, radius], ...]; t = 1 is the joint. */
  function limb(loft, a, b, c, prof, droop) {
    var n = cross(sub(b, a), sub(c, b)); if (len(n) < 1e-3) n = [1, 0, 0]; n = norm(n);
    var q0 = lerp(a, b, .7), q1 = lerp(b, c, .3), i, pts = [];
    for (i = 0; i < prof.length; i++) {
      var t = prof[i][0], p;
      if (t < .7) p = lerp(a, b, t);
      else if (t > 1.3) p = lerp(b, c, t - 1);
      else { var u = (t - .7) / .6; p = lerp(lerp(q0, b, u), lerp(b, q1, u), u); }
      pts.push(p);
    }
    var flat = droop ? 1 - Math.abs(norm(sub(c, b))[1]) : 0;
    for (i = 0; i < pts.length; i++) {
      var tan = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])), ay = norm(cross(tan, n)), r = prof[i][1], c0 = pts[i];
      if (droop) { var s = droop * flat * ss(1.1, 1.85, prof[i][0]); c0 = [c0[0], c0[1] - s, c0[2]]; r += s * .7; }
      loft.ring(i, c0, n, ay, r, r);
    }
    loft.done();
  }

  var SLEEVE = [[-.12, .2], [-.1, 3.4], [-.04, 5.9], [.06, 7], [.22, 7], [.42, 6.5], [.62, 6.1], [.8, 5.8], [1, 5.6], [1.2, 5.5], [1.42, 5.5], [1.62, 5.7], [1.8, 6], [1.9, 6.1], [1.905, 5.2], [1.86, 4.6]];
  var CUFF = [[1.76, 6.05], [1.77, 6.5], [1.84, 6.6], [1.925, 6.6], [1.93, 5.4], [1.88, 4.8]];
  var TROUSER = [[-.05, 2.6], [.02, 5.4], [.14, 7.5], [.34, 8.5], [.55, 8.6], [.78, 8.1], [1, 7.9], [1.2, 7.8], [1.42, 7.9], [1.62, 7.7], [1.8, 7.2], [1.9, 6.2], [1.95, 4.8], [1.97, 4.3]];
  /* the jacket, from the hem to the collar: [height above the pelvis, half width, half depth] */
  var JACKET = [[-17, 18.6, 11], [-17.4, 21, 13.2], [-11, 20.6, 12.8], [-4, 18.4, 11.4], [3, 14.4, 9.9], [9, 13, 9.3], [15, 12.8, 9.3], [23, 13.4, 9.8], [32, 14.8, 10.2], [40, 15.9, 9.8], [45, 16, 9], [48.5, 14, 8], [51, 10.4, 7], [53, 7, 6], [54.5, 5.6, 5.4]];

  TC.teach3d = function (host, fig, opts) {
    opts = opts || {};
    if (!host || !fig || host.clientWidth < 40) return null;
    var h = window.ND.stage(host, { fov: opts.place ? 34 : 27, sharp: opts.place ? 1.5 : 2, camera: [0, 1.2, 5], look: [0, .85, 0], build: function (ctx) {
      var T = ctx.THREE, scene = ctx.scene, R = ctx.renderer, small = ctx.small;
      R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
      var P = {}, mats = {}, dark = null;
      ['robe', 'robeIn', 'pants', 'skin', 'hair', 'gold', 'shoe', 'sole', 'lip', 'stone', 'stone2', 'wood'].forEach(function (k) {
        var rough = { skin: .62, gold: .38, hair: .55, shoe: .7, stone: .95, stone2: .95, wood: .6 }[k] || .82;
        mats[k] = k === 'robe' && !small ? new T.MeshPhysicalMaterial({ roughness: .68, sheen: .7, sheenRoughness: .5, sheenColor: new T.Color('#cfe8b8') }) : new T.MeshStandardMaterial({ roughness: rough, metalness: k === 'gold' ? .35 : 0 });
        mats[k].side = k === 'robe' || k === 'robeIn' || k === 'pants' ? T.DoubleSide : T.FrontSide;
      });

      /* -------------------------------------------- light: it follows the camera, so every view is well lit */
      var hemi = new T.HemisphereLight(), key = new T.DirectionalLight(), rim = new T.DirectionalLight(), aim = new T.Object3D();
      key.castShadow = true; key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .012;
      var sc = key.shadow.camera; sc.left = -1.5; sc.right = 1.5; sc.top = 1.7; sc.bottom = -1.3; sc.near = .5; sc.far = 9;
      key.target = aim; rim.target = aim; scene.add(hemi, key, rim, aim);

      /* -------------------------------------------- the body */
      var root = new T.Group(); root.scale.setScalar(.01); scene.add(root);
      function mesh(g, m, par, noShadow) { var o = new T.Mesh(g, mats[m] || m); o.castShadow = !noShadow; o.receiveShadow = !noShadow; (par || root).add(o); return o; }
      function loft(prof, sides, m, shape, flip) { var L = new Loft(T, prof.length, sides, mats[m], shape, flip); root.add(L.mesh); return L; }
      var jacket = loft(JACKET, 30, 'robe', 2.35, true), sash = new Loft(T, 5, 30, mats.gold, 2.35, true), collar = new Loft(T, 4, 20, mats.robeIn, 2, true), neck = new Loft(T, 3, 14, mats.skin, 2, true);
      root.add(sash.mesh, collar.mesh, neck.mesh);
      var limbs = {}, hands = {}, shoes = {};
      ['l', 'r'].forEach(function (s) {
        limbs[s] = { arm: loft(SLEEVE, 16, 'robe'), cuff: loft(CUFF, 16, 'robeIn'), leg: loft(TROUSER, 18, 'pants'), wrist: loft([0, 0, 0], 10, 'skin') };
        hands[s] = makeHand(s === 'l' ? 1 : -1); shoes[s] = makeShoe();
      });
      var pelvis = mesh(new T.SphereGeometry(1, 20, 14), 'pants');
      var buttons = [16, 25, 34, 43].map(function () {
        var g = new T.Group(); root.add(g);
        var bar = mesh(new T.CapsuleGeometry(.42, 4.6, 4, 8), 'gold', g); bar.rotation.z = Math.PI / 2;
        mesh(new T.SphereGeometry(.85, 10, 8), 'gold', g).position.z = .35; return g;
      });
      var head = makeHead();

      function makeHand(side) {  // +z along the forearm, the palm faces -y; the thumb is on the inner side
        var g = new T.Group(), fingers = []; root.add(g);
        var palm = mesh(new T.SphereGeometry(1, 16, 12), 'skin', g); palm.scale.set(3.1, 1.45, 4.3); palm.position.z = 3.6;
        [[-2.05, 3], [-.7, 3.5], [.7, 3.35], [2, 2.7]].forEach(function (f, i) {
          var a = new T.Group(); a.position.set(f[0] * side * -1, .1, 6.6 - Math.abs(i - 1.4) * .35); g.add(a);
          var p1 = mesh(new T.CapsuleGeometry(.74, f[1] - .7, 4, 8), 'skin', a); p1.rotation.x = Math.PI / 2; p1.position.z = f[1] / 2;
          var b = new T.Group(); b.position.z = f[1]; a.add(b);
          var p2 = mesh(new T.CapsuleGeometry(.64, f[1] - .9, 4, 8), 'skin', b); p2.rotation.x = Math.PI / 2; p2.position.z = f[1] / 2 - .2;
          fingers.push([a, b, i]);
        });
        var th = new T.Group(); th.position.set(-2.3 * side, -.3, 2.6); th.rotation.set(.35, -.75 * side, 0); g.add(th);
        var t1 = mesh(new T.CapsuleGeometry(.86, 3.4, 4, 8), 'skin', th); t1.rotation.x = Math.PI / 2; t1.position.z = 2;
        return { g: g, f: fingers, th: th, side: side, q: null, curl: .2 };
      }
      function makeShoe() {  // z forward from the heel, y up from the ground
        var g = new T.Group(); root.add(g);
        function body(rows) {
          var L = new Loft(T, rows.length, 16, null, 2.5);
          rows.forEach(function (r, i) { L.ring(i, [0, r[3], r[0]], [1, 0, 0], [0, 1, 0], r[1], r[2]); });
          L.done(); return L.g;
        }
        mesh(body([[-4.6, .1, .1, 3], [-4.4, 2.6, 2.2, 3.4], [-2.5, 3.6, 3.3, 4], [1.5, 3.7, 3.3, 4.1], [6, 4, 2.5, 3.3], [11, 4.4, 1.9, 2.7], [15, 3.8, 1.5, 2.3], [17, 2.2, 1, 1.9], [17.6, .1, .1, 1.7]]), 'shoe', g);
        mesh(body([[-5, .1, .1, .7], [-4.8, 2.9, .75, .75], [0, 3.9, .75, .75], [6, 4.2, .75, .75], [11, 4.7, .75, .75], [15.2, 4.1, .75, .8], [17.6, 2.4, .7, .9], [18.2, .1, .1, .9]]), 'sole', g);
        var sock = mesh(new T.CylinderGeometry(3.4, 3.7, 6, 14), 'sole', g); sock.position.set(0, 6.6, -.4);
        return g;
      }
      function makeHead() {
        var g = new T.Group(); root.add(g);
        function skull(k, hair) {
          var s = new T.SphereGeometry(1, 40, 30), p = s.attributes.position;
          for (var i = 0; i < p.count; i++) {
            var x = p.getX(i), y = p.getY(i), z = p.getZ(i), low = Math.max(0, -y), f = k;
            if (hair) f = mix(1.085, .9, ss(-.05, .2, z * .9 - .16 - Math.max(0, y - .3) * 1.5 - Math.abs(x) * .28) + ss(.35, .7, low) * (z > -.3 ? 1 : ss(-1, -.3, z)));
            f = Math.max(f, .86);
            var jaw = 1 - .3 * Math.pow(low, 1.6);
            p.setXYZ(i, x * 8.5 * jaw * f, y * 11.2 * f, (z * 9.6 + low * low * (z > 0 ? .6 : 1.6)) * f);
          }
          s.computeVertexNormals(); return s;
        }
        mesh(skull(1), 'skin', g); mesh(skull(1, true), 'hair', g);
        var nose = mesh(new T.SphereGeometry(1, 14, 12), 'skin', g); nose.scale.set(1.15, 2.1, 1.5); nose.position.set(0, -1.6, 9.3); nose.rotation.x = -.22;
        [-1, 1].forEach(function (s) {
          var ear = mesh(new T.SphereGeometry(1, 12, 10), 'skin', g); ear.scale.set(.9, 2.3, 1.5); ear.position.set(s * 8.4, -.8, -.2); ear.rotation.y = s * .35;
          var eye = mesh(new T.TorusGeometry(1.55, .24, 6, 14, Math.PI * .8), 'hair', g, true); eye.position.set(s * 3.4, 1.7, 8.72); eye.rotation.set(-.05, s * .34, Math.PI * 1.1);
          var brow = mesh(new T.TorusGeometry(3.4, .27, 6, 14, Math.PI * .34), 'hair', g, true); brow.position.set(s * 3.4, .7, 8.75); brow.rotation.set(-.2, s * .34, Math.PI * .33);
        });
        var mouth = mesh(new T.TorusGeometry(2.6, .28, 6, 14, Math.PI * .34), 'lip', g, true); mouth.position.set(0, -3.4, 8.55); mouth.rotation.set(.12, 0, Math.PI * 1.33);
        mesh(new T.SphereGeometry(3.9, 18, 14), 'hair', g).position.set(0, 11.6, -4.6);
        var band = mesh(new T.TorusGeometry(2.7, .55, 8, 18), 'gold', g); band.position.set(0, 9.9, -3.9); band.rotation.x = Math.PI / 2 - .4;
        var pin = mesh(new T.CylinderGeometry(.32, .32, 13, 8), 'gold', g); pin.position.set(0, 11.6, -4.6); pin.rotation.set(0, 0, Math.PI / 2 - .12);
        return g;
      }

      /* -------------------------------------------- the floor: a round stone with an inlaid ring, moss that fades out */
      var stone = mesh(new T.LatheGeometry([[92.5, -7], [92.5, -2.4], [91, -.6], [88, 0], [0, 0]].map(function (p) { return new T.Vector2(p[0], p[1]); }), 72), 'stone');
      stone.castShadow = false;
      var ringM = new T.MeshStandardMaterial({ roughness: .9 });
      [[79, 81], [54, 54.8]].forEach(function (r) { var o = new T.Mesh(new T.RingGeometry(r[0], r[1], 72), ringM); o.rotation.x = -Math.PI / 2; o.position.y = .12; o.receiveShadow = true; root.add(o); });
      var place = opts.place && TC.Place ? TC.Place(ctx, opts.place, { small: small }) : null, HV = ['l', 'r'].map(function () { return { p: new T.Vector3(0, 1, 0), v: new T.Vector3(), has: false }; });
      var moss = (function () {
        var g = new T.CircleGeometry(1, 8), n, ring = new T.RingGeometry(.1, 7, 56, 14), p = ring.attributes.position, c = new Float32Array(p.count * 4);
        g.dispose();
        for (n = 0; n < p.count; n++) { var d = Math.hypot(p.getX(n), p.getY(n)); c.set([1, 1, 1, .95 * (1 - ss(2.6, 6.8, d))], n * 4); }
        ring.setAttribute('color', new T.BufferAttribute(c, 4));
        var m = new T.Mesh(ring, new T.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
        m.rotation.x = -Math.PI / 2; m.position.y = -.07; scene.add(m); return m;
      })();
      var discs = {};
      ['l', 'r'].forEach(function (s) {
        var o = discs[s] = new T.Mesh(new T.RingGeometry(9.2, 11.4, 40), new T.MeshBasicMaterial({ transparent: true, depthWrite: false }));
        o.rotation.x = -Math.PI / 2; o.position.y = .3; root.add(o);
      });
      /* the chair (seated practice): a plain wooden one, no arms */
      var chair = new T.Group(); root.add(chair); chair.visible = false;
      (function () {
        function box(w, hh, d, x, y, z, rx) { var o = mesh(new T.BoxGeometry(w, hh, d, 1, 1, 1), 'wood', chair); o.position.set(x, y, z); if (rx) o.rotation.x = rx; return o; }
        var S = TC.SEAT || 46;
        var seat = new T.Shape(), w = 21, d0 = -17, d1 = 19, r = 5;
        seat.moveTo(-w + r, d0); seat.lineTo(w - r, d0); seat.quadraticCurveTo(w, d0, w, d0 + r); seat.lineTo(w, d1 - r); seat.quadraticCurveTo(w, d1, w - r, d1); seat.lineTo(-w + r, d1); seat.quadraticCurveTo(-w, d1, -w, d1 - r); seat.lineTo(-w, d0 + r); seat.quadraticCurveTo(-w, d0, -w + r, d0);
        var sg = mesh(new T.ExtrudeGeometry(seat, { depth: 2, bevelEnabled: true, bevelSize: .8, bevelThickness: .8, bevelSegments: 3, curveSegments: 6 }), 'wood', chair); sg.rotation.x = Math.PI / 2; sg.position.y = S - .8;
        [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (q) {
          var l = mesh(new T.CylinderGeometry(1.7, 1.25, S - 3, 12), 'wood', chair); l.position.set(q[0] * 17.5, (S - 3) / 2, q[1] > 0 ? 15 : -14);
          if (q[1] < 0) { var b = mesh(new T.CylinderGeometry(1.2, 1.6, 44, 12), 'wood', chair); b.position.set(q[0] * 16.5, S + 20, -18.6); b.rotation.x = -.13; }
        });
        [14, 27, 39].forEach(function (y, i) { box(31, i === 2 ? 6 : 3.6, 1.5, 0, S + y, -17 - y * .13, -.13); });
        box(33, 2.2, 1.6, 0, 17, 15); box(33, 2.2, 1.6, 0, 17, -14);
      })();

      /* -------------------------------------------- the bamboo: real stalks all around; the ones between you and the teacher step aside */
      var rand = rng(opts.seed ? opts.seed * 911 + 7 : 6421), N = small ? 30 : 46, stalks = [], i;
      var prof = [], y = 0;
      while (y < 7) { var sg = .34 + .1 * Math.sin(y * 3); [[1, 0], [.94, .03], [.93, sg - .045], [1.13, sg - .02], [1.13, sg - .005]].forEach(function (q) { prof.push(new T.Vector2(q[0], y + q[1])); }); y += sg; }
      var stalkM = new T.MeshLambertMaterial(), leafM = new T.MeshLambertMaterial({ side: T.DoubleSide });
      var trunk = new T.InstancedMesh(new T.LatheGeometry(prof, small ? 8 : 12), stalkM, N); trunk.frustumCulled = false; scene.add(trunk);
      var LV = 6, leafG = (function () {
        var v = [], idx = [], r2 = rng(99);
        for (var k = 0; k < 5; k++) {
          var a = (k - 2) * .55 + (r2() - .5) * .3, L = .3 + r2() * .16, dx = Math.sin(a), dz = Math.cos(a) * .55, w = .024, b = v.length / 3, dr = .08 + r2() * .1;
          var px = dz, pz = -dx, pl = Math.hypot(px, pz) || 1; px /= pl; pz /= pl;
          v.push(0, 0, 0, dx * L * .4 + px * w, .015, dz * L * .4 + pz * w, dx * L * .4, .0, dz * L * .4, dx * L * .4 - px * w, .015, dz * L * .4 - pz * w, dx * L, -dr, dz * L);
          idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 1, b + 4, b + 2, b + 2, b + 4, b + 3);
        }
        var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
      })();
      var leaves = new T.InstancedMesh(leafG, leafM, N * LV); leaves.frustumCulled = false; scene.add(leaves);
      for (i = 0; i < N; i++) {
        var ang = (i + rand() * .8) / N * Math.PI * 2 * 5, rad = i % 3 === 0 ? 1.75 + rand() * .7 : 2.5 + rand() * 2.6, st = { x: Math.sin(ang) * rad, z: Math.cos(ang) * rad, d: rad, w: .034 + rand() * .034, lean: (rand() - .5) * .09, lean2: (rand() - .5) * .09, ph: rand() * 6.3, sp: .35 + rand() * .3, lv: [] };
        for (var j = 0; j < LV; j++) st.lv.push([.75 + rand() * 2.6, rand() * 6.28, .75 + rand() * .7]);
        stalks.push(st);
      }
      var sun = new T.Mesh(new T.CircleGeometry(1.1, 56), new T.MeshBasicMaterial()); scene.add(sun);

      /* -------------------------------------------- the ribbons the hands leave in the air */
      var TR = 46, ribbons = {}, ribM = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false });
      ['l', 'r'].forEach(function (s) {
        var g = new T.BufferGeometry(), c = new Float32Array(TR * 2 * 4), ix = [];
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(TR * 2 * 3), 3));
        for (var k = 0; k < TR; k++) { var al = Math.pow(k / (TR - 1), 1.6) * .6; c.set([1, 1, 1, al, 1, 1, 1, al], k * 8); if (k) { var q = k * 2; ix.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
        g.setAttribute('color', new T.BufferAttribute(c, 4)); g.setIndex(ix);
        var m = ribbons[s] = new T.Mesh(g, ribM); m.frustumCulled = false; m.visible = false; root.add(m);
      });

      if (place) { moss.visible = false; sun.visible = false; }
      function paint() {
        var d = place ? false : !!document.querySelector('html.ui-dark') || !!host.closest('.ui-dark'); if (d === dark) return;
        dark = d; P = PAL[d ? 'dark' : 'light'];
        for (var k in mats) mats[k].color.set(P[k]);
        hemi.color.set(P.sky); hemi.groundColor.set(P.ground); hemi.intensity = P.hemi; key.color.set(P.key); key.intensity = P.keyI; rim.color.set(P.rim); rim.intensity = P.rimI;
        if (place) { mats.robe.color.set('#3c9160'); mats.pants.color.set('#ece5d2'); var K = place.look; key.color.set(K.key[0]); key.intensity = K.key[1]; rim.color.set(K.rim[0]); rim.intensity = K.rim[1]; hemi.color.set(K.hemi[0]); hemi.groundColor.set(K.hemi[1]); hemi.intensity = K.hemi[2]; }
        ringM.color.set(P.stone2); moss.material.color.set(P.moss); sun.material.color.set(P.sun); ribM.color.set(P.gold); discs.l.material.color.set(P.gold); discs.r.material.color.set(P.gold);
        var a = new T.Color(P.near), b = new T.Color(P.far), la = new T.Color(P.leafN), lb = new T.Color(P.leafF), c = new T.Color();
        stalks.forEach(function (st, n) {
          var u = ss(1.8, 4.6, st.d); trunk.setColorAt(n, c.copy(a).lerp(b, u));
          for (var j = 0; j < LV; j++) leaves.setColorAt(n * LV + j, c.copy(la).lerp(lb, cl(u + (j % 3) * .08, 0, 1)));
        });
        trunk.instanceColor.needsUpdate = leaves.instanceColor.needsUpdate = true;
      }
      var mo = new MutationObserver(function () { paint(); if (h) h.redraw(); });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });

      /* -------------------------------------------- posing */
      var M4 = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), V2 = new T.Vector3(), E = new T.Euler(), M5 = new T.Matrix4();
      function basis(o, x, yy, z) { M4.makeBasis(V.set(x[0], x[1], x[2]), V2.set(yy[0], yy[1], yy[2]), new T.Vector3(z[0], z[1], z[2])); (o.isQuaternion ? o : o.quaternion).setFromRotationMatrix(M4); }
      function pose(J, dt, t) {
        var up = norm(sub(J.chest, J.pel)), up0 = up, latH = norm(sub(J.lhp, J.rhp)), latC = norm([J.lsh[0] - J.rsh[0], J.lsh[1] - J.rsh[1], J.lsh[2] - J.rsh[2]]);
        var fwdC = norm(cross(latC, up));
        // the thighs push the front of the jacket forward and shorten it (deep stances, sitting)
        var fw = norm(cross(latH, up)), thigh = Math.max(dot(norm(sub(J.lkn, J.lhp)), fw), dot(norm(sub(J.rkn, J.rhp)), fw), 0), f = ss(.25, 1, thigh), g = ss(.02, .55, thigh), br = Math.sin(t * 1.35) * .22;
        // a deep bow folds at the hips: the skirt of the jacket keeps hanging along the thighs
        var fold = ss(.25, .7, 1 - up[1]), hang = norm(lerp(up, norm(sub(J.pel, lerp(J.lkn, J.rkn, .5))), fold));
        function at(hh) { var u = ss(4, 42, hh), low = ss(4, -4, hh), up = low ? norm(lerp(up0, hang, low)) : up0, lat = norm(lerp(latH, latC, u)), fd = norm(cross(lat, up)); return [add(J.pel, up, hh), norm(cross(up, fd)), fd]; }
        JACKET.forEach(function (r, n) {
          var hh = r[0] < 0 ? r[0] * (1 - .72 * f) : r[0], a = at(hh), low = ss(4, -12, r[0]);
          jacket.ring(n, a[0], a[1], a[2], r[1] + low * 1.1 + (r[0] > 20 && r[0] < 46 ? br : 0), r[2] + low * (2.5 + g * 3 + f * 2.6) + (r[0] > 20 && r[0] < 46 ? br * 1.4 : 0), r[2] + low * .8 + fold * (3 * ss(8, 2, r[0]) - 1.5 * ss(-6, -17, r[0])));
        });
        jacket.done();
        [[6.9, 12.6, 9.2], [7, 14, 10.2], [9.2, 13.7, 10], [11.4, 13.5, 9.9], [11.5, 12.5, 9.2]].forEach(function (r, n) { var a = at(r[0]); sash.ring(n, a[0], a[1], a[2], r[1], r[2]); }); sash.done();
        [[53, 6.4, 6], [57, 5.5, 5.4], [57.2, 4.9, 4.8], [53.4, 4.9, 4.8]].forEach(function (r, n) { var a = at(r[0]); collar.ring(n, a[0], a[1], a[2], r[1], r[2]); }); collar.done();
        buttons.forEach(function (b, n) {
          var hh = 17 + n * 9, a = at(hh), k = 0; while (JACKET[k + 1][0] < hh) k++;
          var u = (hh - JACKET[k][0]) / (JACKET[k + 1][0] - JACKET[k][0]), q = add(a[0], a[2], mix(JACKET[k][2], JACKET[k + 1][2], u) + .35 + (hh > 20 && hh < 46 ? br * 1.4 : 0));
          b.position.set(q[0], q[1], q[2]); basis(b, a[1], up, a[2]);
        });
        pelvis.position.set(J.pel[0], J.pel[1] - 2, J.pel[2]); basis(pelvis, latH, up, norm(cross(latH, up))); pelvis.scale.set(14 - fold * 3, 9.5 - fold * 3, 9.4 - fold * 3);
        // head: its own axes from the eyes and the crown
        var hx = norm(sub(J.eyeL, J.eyeR)), hz0 = norm(sub(lerp(J.eyeL, J.eyeR, .5), J.head)), hy = norm(cross(hz0, hx)), hz = norm(cross(hx, hy));
        head.position.set(J.head[0], J.head[1], J.head[2]); basis(head, hx, hy, hz); head.rotateX(.1);
        var n0 = at(49)[0], n1 = add(add(J.head, hy, -6), hz, -1.6);
        [n0, lerp(n0, n1, .5), n1].forEach(function (c, n) { neck.ring(n, c, latC, fwdC, 4.9 - n * .25, 4.7 - n * .2); }); neck.done();
        var mir = fig.state && fig.state.key && fig.state.key.mir, cu = CURL[fig.moveId] || [.2, .2];
        ['l', 'r'].forEach(function (s) {
          var L = limbs[s], side = s === 'l' ? 1 : -1, a = J[s + 'sh'], b = J[s + 'el'], c = J[s + 'wr'];
          limb(L.arm, a, b, c, SLEEVE, 2.1); limb(L.cuff, a, b, c, CUFF, 2.1);
          limb(L.leg, J[s + 'hp'], J[s + 'kn'], J[s + 'an'], TROUSER);
          var d = norm(sub(c, b)), px = norm(cross(d, Math.abs(d[1]) > .9 ? [0, 0, 1] : [0, 1, 0])), py = cross(d, px);
          [[-7, 3], [-2, 2.7], [1.6, 2.4]].forEach(function (r, n) { L.wrist.ring(n, add(c, d, r[0]), px, py, r[1], r[1] * .88); }); L.wrist.done();
          // which way the palm looks: down when the arm is level, in when it hangs, out when it is raised, to the body when close to it
          var H = hands[s], med = [-side * latC[0], -side * latC[1], -side * latC[2]], dy = dot(d, up), dm = dot(d, med), rel = sub(c, J.chest), z = dot(rel, fwdC), yy = dot(rel, up);
          var close = (1 - ss(12, 24, z)) * (1 - ss(28, 40, yy)) * ss(-52, -44, yy) * 1.6 + Math.max(0, dm) * 1.1, w = [0, 0, 0];
          w = add(w, up, -(1 - Math.abs(dy))); w = add(w, med, Math.max(0, -dy) * 1.1); w = add(w, fwdC, Math.max(0, dy) * ss(16, 26, z + (yy > 34 ? 30 : 0)) * 1.2); w = add(w, fwdC, -close);
          if (PALMUP[fig.moveId]) w = add(w, up, 4 * ss(26, 16, z) * ss(-14, -24, yy));  // a fist waiting at the waist looks up; it turns over on the way out
          w = add(w, d, -dot(w, d)); if (len(w) < .05) w = add(med, d, -dot(med, d));
          var yv = norm(w).map(function (q) { return -q; }), xv = norm(cross(yv, d));
          basis(Q, xv, yv, d);
          if (!H.q) H.q = Q.clone(); else H.q.slerp(Q, dt ? 1 - Math.exp(-dt * 7) : 1);
          // keep the hand exactly in line with the forearm: only the roll is eased
          V.set(0, 0, 1).applyQuaternion(H.q); H.q.premultiply(new T.Quaternion().setFromUnitVectors(V, V2.set(d[0], d[1], d[2])));
          H.g.quaternion.copy(H.q); H.g.position.set(c[0], c[1], c[2]);
          var want = cu[(s === 'l') !== !!mir ? 0 : 1]; H.curl += (want - H.curl) * (dt ? 1 - Math.exp(-dt * 3) : 1);
          H.f.forEach(function (q) { var k = H.curl + q[2] * .03; q[0].rotation.x = k * 1.45; q[1].rotation.x = k * 1.75 + .06; });
          H.th.rotation.x = .35 + H.curl * .5; H.th.rotation.y = side * mix(-.75, .62, ss(.55, .95, H.curl));  // in a fist the thumb lies across the fingers
          // shoes
          var he = J[s + 'he'], to = J[s + 'to'], zf = norm(sub(to, he)), xf = norm(cross([0, 1, 0], zf)), yf = cross(zf, xf), sh = shoes[s], o = add(add(he, yf, -1), zf, 2.5);
          sh.position.set(o[0], Math.max(0, o[1]), o[2]); basis(sh, xf, yf, zf);
        });
        // weight: the pelvis over the line between the feet
        var A = J.ran, Bf = J.lan, ab = [Bf[0] - A[0], 0, Bf[2] - A[2]], L2 = dot(ab, ab) || 1, share = cl(((J.pel[0] - A[0]) * ab[0] + (J.pel[2] - A[2]) * ab[2]) / L2, 0, 1), sat = fig.chair && fig.chair(), form = (TC.MOVE[fig.moveId] || {}).cat === 'form';
        ['l', 'r'].forEach(function (s) {
          var an = J[s + 'an'], lift = ss(9, 7, an[1]), o = discs[s], w = (s === 'l' ? share : 1 - share) * lift, m = lerp(J[s + 'he'], J[s + 'to'], .5);
          if (J[s === 'l' ? 'ran' : 'lan'][1] > 10) w = lift;
          o.position.x = m[0]; o.position.z = m[2]; o.material.opacity = sat || !form ? 0 : Math.pow(w, 1.4) * .95; o.scale.setScalar(.92 + w * .14);
        });
        chair.visible = !!sat;
      }
      function ribbon(cam) {
        ['l', 'r'].forEach(function (s) {
          var tr = fig.trails() ? fig.trailPts[s] : [], m = ribbons[s], n = tr.length; m.visible = n > 5; if (!m.visible) return;
          var p = m.geometry.attributes.position.array;
          for (var k = 0; k < TR; k++) {
            var q = Math.max(0, k - (TR - n)), a = tr[Math.min(n - 1, q)], b = tr[Math.min(n - 1, q + 1)], c = tr[Math.max(0, q - 1)], w = norm(cross(sub(b, c), cam)), r = .25 + 1.15 * k / TR;
            p.set([a[0] + w[0] * r, a[1] + w[1] * r, a[2] + w[2] * r, a[0] - w[0] * r, a[1] - w[1] * r, a[2] - w[2] * r], k * 6);
          }
          m.geometry.attributes.position.needsUpdate = true;
        });
      }

      /* -------------------------------------------- the camera: eases to fig.cam, follows the travelling moves a little */
      var sit = null, yaw = null, pitch = 11, fx = 0, fz = 0, high = 0, asp = 1, shift = 0, foot = 0;
      paint();
      return {
        resize: function (w, hh) {
          asp = w / hh; shift = asp > 1.25 ? (opts.shift || 0) : 0;
          // a control bar lies over the bottom: the teacher moves up and back so the feet stay in sight
          var bar = host.querySelector('.mv-bar'); foot = bar && bar.offsetHeight ? Math.min(.3, (bar.offsetHeight + 10) / hh) : 0;
          if (shift || foot) ctx.camera.setViewOffset(w, hh, -shift * w, foot * hh / 2, w, hh); else ctx.camera.clearViewOffset();
        },
        frame: function (t, dt) {
          if (!fig.J) fig.poseNow();
          var J = fig.J, C = fig.cam, mir = fig.mirror(), ty = (mir ? -1 : 1) * C.yaw, still = ctx.still;
          if (yaw == null || still) { yaw = ty; pitch = C.pitch; }
          else { var dd = ((ty - yaw + 540) % 360 + 360) % 360 - 180, k = 1 - Math.exp(-dt * (fig.dragging() ? 26 : 4.2)); yaw += dd * k; pitch += (C.pitch - pitch) * k; }
          /* The picture swaps sides while the camera passes the teacher's side, where the outline is the same either way. */
          if (fig.auto && fig.auto() && !still) { var gap = Math.abs(((ty - yaw + 540) % 360 + 360) % 360 - 180); if (gap > 1.5) mir = Math.cos(yaw * D) > 0; }
          root.scale.x = mir ? -.01 : .01;
          pose(J, still ? 0 : dt, still ? 0 : t);
          fx += ((mir ? -1 : 1) * J.pel[0] * .008 - fx) * (still ? 1 : 1 - Math.exp(-dt * 2)); fz += (J.pel[2] * .008 - fz) * (still ? 1 : 1 - Math.exp(-dt * 2));
          var cy = Math.cos(yaw * D), sy = Math.sin(yaw * D), cp = Math.cos(pitch * D), sp = Math.sin(pitch * D), fit = asp * (1 - shift * .9);
          var tan = Math.tan((place ? 17 : 13.5) * D), dist = Math.max(2.32 / (2 * tan), 1.72 / (2 * tan * Math.max(.4, fit))) * (opts.zoom || 1) / (1 - foot * .85), cam = ctx.camera, ly = .97;
          var top = cl(Math.max(J.lhd[1], J.rhd[1]) * .01 + .12 - 1.98, 0, .4);  // hands overhead: step back and look a little higher
          high += (top - high) * (still ? 1 : 1 - Math.exp(-dt * 1.6)); dist *= 1 + high * .45; ly += high * .42;
          var low = J.pel[1] < 60 ? 1 : 0;  // on a chair: a little closer, and the feet well inside the picture
          sit = sit == null || still ? low : sit + (low - sit) * (1 - Math.exp(-dt * 2)); dist *= 1 - sit * .07; ly -= sit * .16;
          cam.position.set(fx + sy * cp * dist, ly + sp * dist, fz + cy * cp * dist); cam.lookAt(fx, ly, fz);
          aim.position.set(fx, .7, fz);
          if (place) {   // the light comes from the place's own sun; the hands stir the air
            var HS = HV.map(function (h, k) {
              var q = J[k ? 'rhd' : 'lhd'], x = (mir ? -1 : 1) * q[0] * .01, y = q[1] * .01, z = q[2] * .01;
              if (h.has && dt > 0) { h.v.x += ((x - h.p.x) / dt - h.v.x) * .3; h.v.y += ((y - h.p.y) / dt - h.v.y) * .3; h.v.z += ((z - h.p.z) / dt - h.v.z) * .3; }
              h.p.set(x, y, z); h.has = true; return h; });
            place.frame(still ? 0 : t, still ? 0 : dt, HS);
          }
          var kx = place && place.look.sun[0] > 0 ? .75 : -.75;   // from the sun's side, but always from the front half
          key.position.set(fx + (sy * .75 + cy * kx) * 3, 4.1, fz + (cy * .75 - sy * kx) * 3);
          rim.position.set(fx + (-sy * .9 + cy * .8) * 3, 2.6, fz + (-cy * .9 - sy * .8) * 3);
          ribbon([(mir ? -1 : 1) * sy, sp, cy]);
          // bamboo
          var tt = still ? 0 : t;
          if (place && !place.bamboo) { trunk.visible = leaves.visible = false; }
          for (var n = 0; n < N && trunk.visible; n++) {
            var s = stalks[n], front = (s.x - fx) * sy + (s.z - fz) * cy, side = Math.abs((s.x - fx) * cy - (s.z - fz) * sy), k2 = ss(.35, -.35, front - Math.max(0, side - 1.5) * .35) * (place ? (n / N < place.bamboo && (side > 1.9 || s.d > 3.4) ? 1 : 0) : 1), sw = Math.sin(tt * s.sp + s.ph) * .012;
            E.set(s.lean2 + sw * .6, 0, s.lean + sw); Q.setFromEuler(E); M4.compose(V.set(s.x, -.08, s.z), Q, V2.set(s.w * k2, k2 > .001 ? 1 : 0, s.w * k2)); trunk.setMatrixAt(n, M4);
            for (var j = 0; j < LV; j++) {
              var l = s.lv[j]; M5.makeRotationY(l[1]); M5.scale(V2.setScalar(l[2] * k2)); M5.setPosition(Math.sin(l[1]) * s.w * 0, l[0], 0);
              M4.compose(V.set(s.x, -.08, s.z), Q, V2.set(1, 1, 1)).multiply(M5); leaves.setMatrixAt(n * LV + j, M4);
            }
          }
          trunk.instanceMatrix.needsUpdate = leaves.instanceMatrix.needsUpdate = true;
          // the sun or moon stays up on the right of the picture
          V.set(tan * asp * .56, tan * .56, -1).multiplyScalar(16).applyQuaternion(cam.quaternion); sun.position.copy(cam.position).add(V); sun.quaternion.copy(cam.quaternion);
        },
        render: place && place.render ? function (s2, c2) { if (place.render) place.render(s2, c2); else ctx.renderer.render(s2, c2); } : null,
        root: root, place: place,
        dispose: function () { mo.disconnect(); if (place) place.dispose(); if (fig.lite) { fig.lite(false); } }
      };
    } });
    if (!h) return null;
    var on = new MutationObserver(function () { fig.lite(host.classList.contains('nd-on')); });
    on.observe(host, { attributes: true, attributeFilter: ['class'] });
    fig.onDraw = function () { h.redraw(); };
    h.mirrored = function () { return fig.mirror(); };
    h.place = function () { return h.api ? h.api.place : null; };
    var off = h.dispose; h.dispose = function () { on.disconnect(); fig.onDraw = null; off(); host.classList.remove('nd-on'); };
    return h;
  };
})();
