/* tc-place.js: the six places of the path, in 3D (2027-01-02). tc-nd.js calls TC.Place(ctx, id, opts) when a stage has a place.
     TC.Place(ctx, id, {small}) -> { light, bamboo, ground, frame(t, dt, hands), wake(0..1), lit(n), aura(l, r), you(points|null), render(scene, cam), resize(w, h), dispose }
     TC.LOOKS[id] = the colours and the props of a place: gate, pond, bridge, tea, ridge, moon
   One GLSL function draws sky, sun or moon, stars, drawn clouds and mountains for any direction; the dome uses it, and the water uses it
   again for what it mirrors, so the mountains really stand in the pond. Air stays clear on purpose: no fog, no haze (the user's rule).
   wake = how awake the garden is: flowers open, lanterns warm up. aura = light in the hands. you = the learner's own arms as lines of light. */
(function () {
  'use strict';
  var TC = window.TC;
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function ss(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

  TC.LOOKS = {
    gate: { top: '#5d9fd3', mid: '#f6d3a8', hor: '#ffe6bd', sun: [-.5, .17, -1], sunC: '#ffd68a', sunSize: .035, hills: ['#a9bccb', '#86a3a8', '#5f8a7c', '#426f58'], snow: .2, cloud: .5, cloudC: '#fff4e2', stars: 0,
      grass: ['#6f9a4c', '#8fb25a'], water: 0, key: ['#ffe2b4', 2.5], rim: ['#ffc98a', 1.5], hemi: ['#dcecff', '#8a9a5e', 1.45], props: ['moongate'], trees: [['plum', -3.5, -2.3, 1], ['plum', 4.1, -4.2, .85]], bamboo: 1, drift: ['#f7c6cf', 46, 0], flower: '#e8879c' },
    pond: { top: '#2f86cf', mid: '#8cc6ea', hor: '#dff1f2', sun: [.62, .42, -1], sunC: '#fff4cf', sunSize: .03, hills: ['#9fc3d6', '#78aab0', '#4f8f7c', '#36745a'], snow: .55, cloud: .75, cloudC: '#ffffff', stars: 0,
      grass: ['#5f9d4e', '#86b85a'], water: 1, wc: '#1d6d72', key: ['#fff6df', 2.9], rim: ['#d6f2ff', 1.2], hemi: ['#d4ecff', '#6f9a5e', 1.5], props: ['lotus', 'rocks'], trees: [['willow', -4, -3.1, 1.05], ['willow', 4.7, -4.6, .9]], bamboo: 0, drift: ['#dff0c0', 26, 0], flower: '#f3a9c4' },
    bridge: { top: '#4f93cf', mid: '#bcd8e6', hor: '#ffe9c4', sun: [.7, .3, -1], sunC: '#ffe3a4', sunSize: .03, hills: ['#a8b6c6', '#a08f8c', '#a8674c', '#8a4630'], snow: .15, cloud: .6, cloudC: '#fff6ea', stars: 0,
      grass: ['#9aa04a', '#c29a4a'], water: 1, wc: '#235f6b', key: ['#ffe6b8', 2.8], rim: ['#ffc07a', 1.4], hemi: ['#e2eefc', '#a07a48', 1.4], props: ['bridge', 'rocks'], trees: [['maple', -3.6, -2.5, 1.05], ['maple', 4, -3.4, .95], ['maple', -5.8, -6, 1.2]], bamboo: 0, drift: ['#e0502e', 60, 0], flower: '#f0b64a' },
    tea: { top: '#3a4f93', mid: '#e58d6b', hor: '#ffc27a', sun: [-.72, .09, -1], sunC: '#ffb35c', sunSize: .045, hills: ['#8d7fa6', '#6c6390', '#4b4a74', '#33375a'], snow: 0, cloud: .8, cloudC: '#ffb48a', stars: .25,
      grass: ['#55753f', '#73853f'], water: 0, key: ['#ffc58c', 2.2], rim: ['#ff9d6a', 1.9], hemi: ['#b9b6e6', '#6a6a44', 1.35], props: ['teahouse', 'lanterns'], trees: [['pine', -4.3, -2.7, 1], ['maple', 4.9, -3.5, .9]], bamboo: 0, drift: ['#ffd76a', 30, 1], flower: '#ffcf7a' },
    ridge: { top: '#2a6fbe', mid: '#7fb8e4', hor: '#f4e4cf', sun: [-.42, .2, -1], sunC: '#fff0c0', sunSize: .03, hills: ['#aec6dd', '#8aa9c9', '#6286ac', '#3f6486'], snow: 1, tall: 1.7, cloud: .3, cloudC: '#ffffff', stars: 0,
      grass: ['#7c8f63', '#9a9b78'], water: 0, key: ['#fff0d2', 3], rim: ['#cfe6ff', 1.5], hemi: ['#cfe4ff', '#8f8a74', 1.45], props: ['cliffs', 'rocks'], trees: [['pine', -3.5, -2.4, 1.15], ['pine', 4.2, -3.8, 1], ['pine', 6.2, -6.5, 1.3]], bamboo: 0, drift: ['#ffffff', 34, 0], flower: '#a8b8f0' },
    moon: { top: '#0b1738', mid: '#1f3a6b', hor: '#4a6a9a', sun: [.36, .215, -1], sunC: '#f4efd8', sunSize: .075, moon: 1, hills: ['#34507f', '#263f69', '#1a2e50', '#111f39'], snow: .3, cloud: .35, cloudC: '#5b76a8', stars: 1,
      grass: ['#27473f', '#35594a'], water: 1, wc: '#0d2440', key: ['#dbe6ff', 2.1], rim: ['#9fc0ff', 1.9], hemi: ['#8fa9e0', '#26382f', 1.15], props: ['terrace', 'lanterns', 'floating'], trees: [['plum', -3.9, -2.9, 1.05], ['pine', 4.9, -4.2, 1]], bamboo: 0, drift: ['#ffe28a', 44, 1], flower: '#dfe6ff' }
  };
  TC.PLACE_IDS = ['gate', 'pond', 'bridge', 'tea', 'ridge', 'moon'];

  var SKY = [
    'uniform vec3 top, mid, hor, sunC, sunD, h0, h1, h2, h3, cloudC; uniform float sunS, moon, stars, cloud, snow, tall, T;',
    'float h1f(float n) { return fract(sin(n) * 43758.5453); }',
    'float h2f(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1f(i), h1f(i + 1.), f); }',
    'float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2f(i), h2f(i + vec2(1, 0)), f.x), mix(h2f(i + vec2(0, 1)), h2f(i + vec2(1, 1)), f.x), f.y); }',
    'float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 7.1; a *= .5; } return s; }',
    // a mountain line: sharp peaks (folded noise) over broad shoulders
    'float peak(float a, float f, float s) { float x = a * f + s, r = 0., w = .55; for (int i = 0; i < 4; i++) { r += w * (1. - abs(2. * n1(x) - 1.)); x = x * 2.17 + 3.3; w *= .46; } return r; }',
    'vec3 sky(vec3 d) {',
    '  float e = d.y, a = atan(d.x, -d.z), ca = dot(d, sunD);',
    '  vec3 c = mix(hor, mid, smoothstep(.0, .2, e)); c = mix(c, top, smoothstep(.1, .62, e));',
    '  if (stars > 0.) { vec2 g = vec2(a * 46., e * 52.); vec2 i = floor(g); float r = h2f(i); vec2 o = vec2(h2f(i + 3.1), h2f(i + 7.7)) * .7 + .15; float k = smoothstep(.10 * (r * 8. - 7.), 0., length(fract(g) - o)) * step(.875, r); c += vec3(.9, .95, 1.) * k * stars * smoothstep(.05, .2, e) * (.7 + .3 * sin(T * 1.7 + r * 60.)); }',
    '  float ang = acos(clamp(ca, -1., 1.)), disc = smoothstep(sunS * 1.03, sunS * .97, ang);',
    '  c += sunC * (exp(-ang * (moon > .5 ? 9. : 6.)) * (moon > .5 ? .16 : .34));',
    '  if (disc > 0.) { vec3 m = sunC * (moon > .5 ? 1.06 : 1.7); if (moon > .5) { vec2 q = vec2(a - atan(sunD.x, -sunD.z), e - sunD.y) / sunS; m *= 1. - .17 * smoothstep(.46, .62, fbm(q * 1.9 + 4.)) - .1 * smoothstep(.5, .6, fbm(q * 5. + 1.)); } c = mix(c, m, disc); }',
    // drawn clouds: long flat banks with a lit top edge
    '  if (cloud > 0. && e > -.02) { vec2 p = vec2(a * 2.6 + T * .004, e * 15.); float f = fbm(p + fbm(p * .7) * .8), g = fbm(p + vec2(0., .32) + fbm(p * .7) * .8); float k = smoothstep(.56, .62, f + cloud * .13 - abs(e - .17) * 1.1); c = mix(c, mix(cloudC * .84, cloudC, smoothstep(.0, .12, f - g + .05)), k * .92 * smoothstep(.0, .06, e)); }',
    '  float w = fwidth(e) * 1.2 + .0006;',
    '  for (int i = 0; i < 4; i++) { float fi = float(i);',
    '    float fr = i == 0 ? 2.1 : i == 1 ? 2.9 : i == 2 ? 4.1 : 5.6, am = (i == 0 ? .17 : i == 1 ? .115 : i == 2 ? .072 : .036) * tall, s0 = 11.3 * fi + 2.7;',
    '    float hh = peak(a, fr, s0) * am - .018 - .004 * fi, k = smoothstep(w, -w, e - hh); if (k <= 0.) continue;',
    '    vec3 hc = i == 0 ? h0 : i == 1 ? h1 : i == 2 ? h2 : h3; float dp = (hh - e) / am;',
    // light from the sun's side: folds running down from the ridge
    '    float fold = n2(vec2(a * fr * 9. + dp * 2.2, dp * 3.1 + fi * 9.)) - n2(vec2(a * fr * 9. + dp * 2.2 + .28 * sign(a - atan(sunD.x, -sunD.z)), dp * 3.1 + fi * 9. + .1));',
    '    hc *= 1. + fold * .55; if (i < 2) hc = mix(hc, mix(vec3(.94, .96, 1.), sunC, .22) * (moon > .5 ? .42 : 1.), snow * smoothstep(.27, .2, dp + fold * .35 + n2(vec2(a * 60., e * 90.)) * .12) * (i == 0 ? 1. : .55));',
    '    else hc *= .93 + .14 * n2(vec2(a * 190., e * 260.)); c = mix(c, hc, k); }',
    '  return c; }'].join('\n');

  TC.Place = function (ctx, id, opts) {
    var T = ctx.THREE, scene = ctx.scene, R = ctx.renderer, L = TC.LOOKS[id] || TC.LOOKS.gate, small = opts.small, rand = rng(id.length * 733 + id.charCodeAt(0) * 91), trash = [];
    var root = new T.Group(); scene.add(root);
    function col(h) { return new T.Color(h); }
    function mat(c, o) { var m = new T.MeshStandardMaterial(Object.assign({ color: col(c), roughness: .85 }, o || {})); trash.push(m); return m; }
    function add(g, m, x, y, z, par) { var o = new T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = o.receiveShadow = true; (par || root).add(o); trash.push(g); return o; }
    var U = { T: { value: 0 }, sunD: { value: new T.Vector3().fromArray(L.sun).normalize() }, sunS: { value: L.sunSize }, moon: { value: L.moon || 0 }, stars: { value: L.stars }, cloud: { value: L.cloud }, snow: { value: L.snow }, tall: { value: L.tall || 1 } };
    [['top', L.top], ['mid', L.mid], ['hor', L.hor], ['sunC', L.sunC], ['cloudC', L.cloudC], ['h0', L.hills[0]], ['h1', L.hills[1]], ['h2', L.hills[2]], ['h3', L.hills[3]]].forEach(function (u) { U[u[0]] = { value: col(u[1]) }; });

    var dome = new T.Mesh(new T.SphereGeometry(90, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: U,
      vertexShader: 'varying vec3 D; void main() { D = (modelMatrix * vec4(position, 0.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec3 D;\n' + SKY + '\nvoid main() { gl_FragColor = vec4(sky(normalize(D)), 1.);\n#include <colorspace_fragment>\n}' }));
    dome.frustumCulled = false; dome.renderOrder = -10; root.add(dome);

    /* ---------------------------------------------------------------- the ground: an island in the water, or a meadow */
    var far = L.water ? 5.6 : 42, ground = (function () {
      var g = new T.RingGeometry(.1, 1, small ? 64 : 96, small ? 26 : 40), p = g.attributes.position, c = new Float32Array(p.count * 3), a = col(L.grass[0]), b = col(L.grass[1]), q = new T.Color(), n;
      for (n = 0; n < p.count; n++) {
        var x = p.getX(n), y = p.getY(n), r = Math.hypot(x, y), th = Math.atan2(y, x), rr = Math.pow(r, 1.9) * far * (L.water ? 1 + .07 * Math.sin(th * 3 + 1) + .05 * Math.sin(th * 7) : 1), X = Math.cos(th) * rr, Z = -Math.sin(th) * rr;
        var bump = ss(2.4, 5, rr) * (.09 * Math.sin(X * 1.3 + 2) * Math.cos(Z * 1.1) + .05 * Math.sin(X * 3.1) * Math.sin(Z * 2.7)), edge = L.water ? -.55 * ss(far * .84, far * 1.04, rr) : 0;
        p.setXYZ(n, X, -.075 + bump + edge, Z); q.copy(a).lerp(b, .5 + .5 * Math.sin(X * 2.1 + Math.sin(Z * 1.7) * 2)).multiplyScalar(.86 + .2 * rand()); if (L.water && rr > far * .88) q.lerp(col('#8c8266'), .7); c.set([q.r, q.g, q.b], n * 3);
      }
      g.setAttribute('color', new T.BufferAttribute(c, 3)); g.computeVertexNormals();
      var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }); trash.push(m); var o = add(g, m); o.castShadow = false; return o;
    })();
    var water = null;
    if (L.water) {
      water = new T.Mesh(new T.CircleGeometry(80, 64), new T.ShaderMaterial({ uniforms: Object.assign({ wc: { value: col(L.wc) } }, U), extensions: { derivatives: true },
        vertexShader: 'varying vec3 W; void main() { vec4 w = modelMatrix * vec4(position, 1.); W = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: 'varying vec3 W; uniform vec3 wc;\n' + SKY + [
          'void main() { vec3 v = normalize(W - cameraPosition); float dist = length(W - cameraPosition), q = 1. / (1. + dist * .09);',
          '  vec2 p = W.xz; float t = T * .35, e = .05; vec2 p1 = p * vec2(1.1, 2.2) + vec2(t, t * .6), p2 = p * vec2(3.1, 5.2) - vec2(t * 1.3, t);',
          '  vec2 g = vec2(n2(p1 + vec2(e, 0.)) - n2(p1 - vec2(e, 0.)), n2(p1 + vec2(0., e)) - n2(p1 - vec2(0., e))) * .55 + vec2(n2(p2 + vec2(e, 0.)) - n2(p2 - vec2(e, 0.)), n2(p2 + vec2(0., e)) - n2(p2 - vec2(0., e))) * .3;',
          '  vec3 n = normalize(vec3(-g.x * q, 1., -g.y * q * 1.6)); vec3 r = reflect(v, n); r.y = abs(r.y);',
          '  float f = .12 + .88 * pow(1. - max(dot(-v, n), 0.), 3.2); vec3 c = mix(wc * (.8 + .25 * n2(p * .6)), sky(normalize(r)), clamp(f, 0., .96));',
          '  c += sunC * pow(max(dot(r, sunD), 0.), moon > .5 ? 260. : 420.) * 1.1;',
          '  gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}'].join('\n') }));
      water.rotation.x = -Math.PI / 2; water.position.y = -.3; root.add(water);
    }

    /* ---------------------------------------------------------------- instanced greenery */
    var M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3(), UPV = new T.Vector3(0, 1, 0);
    function inst(g, m, list, shadow) {   // list: [x, y, z, rx, ry, rz, sx, sy, sz, colour]
      var o = new T.InstancedMesh(g, m, list.length); trash.push(g, o);
      list.forEach(function (a, i) { E.set(a[3], a[4], a[5]); M4.compose(V.set(a[0], a[1], a[2]), Q.setFromEuler(E), S.set(a[6], a[7], a[8])); o.setMatrixAt(i, M4); if (a[9]) o.setColorAt(i, a[9]); });
      o.castShadow = !!shadow; o.receiveShadow = true; o.frustumCulled = false; root.add(o); return o;
    }
    function blade(w, h, bend) { var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * .6, h * .55, bend * .35, w * .6, h * .55, bend * .35, 0, h, bend], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 1, .2, 0, 1, .2, 0, 1, .2, 0, 1, .2, 0, 1, .2], 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]); return g; }
    function leafG(w, h) { var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, -h, 0, w, 0, h * .18, -w, 0, h * .18, 0, h, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); return g; }
    function tint(c, k) { return col(c).offsetHSL((rand() - .5) * .03, 0, (rand() - .5) * (k || .12)); }
    var lam = new T.MeshLambertMaterial({ side: T.DoubleSide }); trash.push(lam);
    lam.onBeforeCompile = function (s) { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0')); };   // a leaf is as bright from behind
    (function () {   // grass: none on the stone, thick round it, thinner far away
      var list = [], n = small ? 1300 : 3600;
      while (list.length < n) { var a = rand() * 6.283, r = 1.05 + Math.pow(rand(), 1.5) * (L.water ? far - 1.5 : 11), s = .7 + rand() * .8; list.push([Math.sin(a) * r, -.09, Math.cos(a) * r, 0, rand() * 6.28, (rand() - .5) * .5, s, s * (.7 + rand() * .7), s, tint(rand() < .5 ? L.grass[0] : L.grass[1], .2)]); }
      inst(blade(.012, .17, .05), lam, list);
    })();
    /* flowers round the stone: closed while you arrive, open as you move together */
    var FL = small ? 34 : 70, blooms = [], petals, hearts, pet = (function () { var g = leafG(.022, .05); g.translate(0, .05, 0); g.rotateX(.9); return g; })(), flowerAt = -1;
    (function () {
      var stems = [], i; for (i = 0; i < FL; i++) { var a = i / FL * 6.283 * 3 + rand() * .5, r = 1.08 + rand() * rand() * 1.9, h = .12 + rand() * .2; blooms.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, y: h - .07, s: .7 + rand() * .7, at: rand() * .8, yaw: rand() * 6 }); stems.push([Math.sin(a) * r, -.08, Math.cos(a) * r, 0, rand() * 6, (rand() - .5) * .1, .5, h / .17 * 1.05, .5, tint(L.grass[0], .1)]); }
      inst(blade(.012, .17, .004), lam, stems);
      petals = inst(pet, lam, blooms.reduce(function (o) { for (var k = 0; k < 6; k++) o.push([0, 0, 0, 0, 0, 0, 1, 1, 1, tint(L.flower, .1)]); return o; }, []));
      var hm = new T.MeshLambertMaterial({ color: col('#f6c445') }); trash.push(hm); hearts = inst(new T.SphereGeometry(.013, 8, 6), hm, blooms.map(function (b) { return [b.x, b.y, b.z, 0, 0, 0, b.s, b.s, b.s]; }));
    })();
    function open(v) {
      if (Math.abs(v - flowerAt) < .004) return; flowerAt = v;
      blooms.forEach(function (b, i) {
        var o = ss(b.at, b.at + .2, v), tip = .15 + o * 1.05, s = b.s * (.55 + .6 * o);
        for (var k = 0; k < 6; k++) { E.set(tip - .9, b.yaw + k * 1.0472, 0, 'YXZ'); M4.compose(V.set(b.x, b.y, b.z), Q.setFromEuler(E), S.set(s, s, s)); petals.setMatrixAt(i * 6 + k, M4); }
      }); petals.instanceMatrix.needsUpdate = true;
    }

    /* ---------------------------------------------------------------- trees */
    var barkM = mat('#5b4636', { roughness: 1 }), sway = [];
    function tree(kind, x, z, k) {
      var wood = [], leaf = [], tips = [], pineB = kind === 'pine', n = small ? .5 : 1;
      function twig(p, d, len, r, depth) {
        var q = p.clone().addScaledVector(d, len), mid = p.clone().lerp(q, .5); Q.setFromUnitVectors(UPV, d); E.setFromQuaternion(Q);
        wood.push([mid.x, mid.y, mid.z, E.x, E.y, E.z, r, len * 1.06, r]);
        if (depth <= 1) tips.push(q); if (!depth) return;
        var m = pineB ? 3 : 2 + (rand() < .6 ? 1 : 0);
        for (var i = 0; i < m; i++) { var w = new T.Vector3(rand() - .5, kind === 'willow' ? .25 : pineB ? -.02 : .22 + rand() * .25, rand() - .5).normalize(); twig(q, d.clone().multiplyScalar(pineB ? .35 : .8).add(w.multiplyScalar(pineB ? .95 : .85)).normalize(), len * (.62 + rand() * .2), r * .62, depth - 1); }
      }
      var lean = x < 0 ? .22 : -.22, base = new T.Vector3(0, -.1, 0), d0 = new T.Vector3(lean, 1, .05).normalize();
      if (pineB) { var p = base, d = d0, i; for (i = 0; i < 4; i++) { var nx = p.clone().addScaledVector(d, .72); twig(p, d, .76, .1 - i * .018, 0); if (i) { for (var s = -1; s <= 1; s += 2) twig(nx, new T.Vector3(s, .18, (rand() - .5) * .8).normalize(), .5 - i * .06, .04, 1); } d = d.clone().add(new T.Vector3((rand() - .5) * .5, 0, (rand() - .5) * .3)).normalize(); p = nx; } tips.push(p); }
      else twig(base, d0, kind === 'willow' ? 1.25 : 1.05, .1, kind === 'willow' ? 3 : 4);
      var C = { plum: ['#f6b8c6', '#fbdde2', '#ee8fa6'], maple: ['#c9341f', '#e4602b', '#f09a3a'], willow: ['#86b552', '#a5c968', '#6d9f45'], pine: ['#2f6b4a', '#3f7f55', '#25573d'] }[kind];
      tips.forEach(function (q) {
        var m = Math.round(n * (pineB ? 120 : kind === 'willow' ? 74 : kind === 'maple' ? 40 : 26)), j;
        for (j = 0; j < m; j++) {
          var a = rand() * 6.283, r = Math.sqrt(rand()), X, Y, Z, s = .7 + rand() * .7;
          if (pineB) { X = q.x + Math.cos(a) * r * .55; Z = q.z + Math.sin(a) * r * .5; Y = q.y + .1 * (1 - r) + rand() * .1; leaf.push([X, Y, Z, rand() - .5, a, rand() * 1.2 - .6, s * .5, s * 1.25, s * .5, tint(C[j % 3], .1)]); continue; }
          if (kind === 'willow') { var st = Math.floor(rand() * 7), dn = rand(); X = q.x + Math.cos(st * 2.4) * .28 + dn * .05; Z = q.z + Math.sin(st * 2.4) * .28; Y = q.y - dn * (1 + .5 * Math.sin(st * 9)); leaf.push([X, Y, Z, .2, rand() * 6, 2.9 + (rand() - .5) * .7, s * .55, s * 1.1, s * .55, tint(C[j % 3], .1)]); continue; }
          var b = rand() * 3.14; X = q.x + Math.cos(a) * r * .34; Z = q.z + Math.sin(a) * r * .34; Y = q.y + Math.cos(b) * .2; leaf.push([X, Y, Z, rand() * 3, rand() * 6, rand() * 3, s * (kind === 'plum' ? .8 : 1.1), s * (kind === 'plum' ? .7 : 1), s, tint(C[j % 3], .1)]);
        }
      });
      var g = new T.Group(), keep = root; g.position.set(x, 0, z); g.scale.setScalar(k * 1.12); root.add(g); root = g;
      inst(new T.CylinderGeometry(.72, 1, 1, 8), barkM, wood, true); inst(leafG(.036, .05), lam, leaf, !small); root = keep; sway.push({ g: g, ph: rand() * 6 });
    }
    L.trees.forEach(function (t) { if (!small || Math.abs(t[1]) < 5) tree(t[0], t[1], t[2], t[3]); });

    /* ---------------------------------------------------------------- things people built */
    var glowM = [], paper = [], tex = (function () { var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); var t = new T.CanvasTexture(c); trash.push(t); return t; })();
    function halo(x, y, z, s, c, par) { var m = new T.SpriteMaterial({ map: tex, color: col(c), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }); trash.push(m); var o = new T.Sprite(m); o.position.set(x, y, z); o.scale.setScalar(s); (par || root).add(o); return m; }
    function lantern(x, y, z, s, c) {
      var g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); root.add(g);
      var m = new T.MeshStandardMaterial({ color: col(c || '#d8452e'), emissive: col('#ff8a3c'), emissiveIntensity: 0, roughness: .7 }); trash.push(m);
      add(new T.LatheGeometry([[0, .15], [.055, .15], [.11, .11], [.135, .04], [.135, -.04], [.11, -.11], [.055, -.15], [0, -.15]].map(function (q) { return new T.Vector2(q[0], q[1]); }), 18), m, 0, 0, 0, g);
      var d = mat('#2b211c'); add(new T.CylinderGeometry(.06, .06, .035, 14), d, 0, .165, 0, g); add(new T.CylinderGeometry(.06, .06, .03, 14), d, 0, -.165, 0, g); add(new T.CylinderGeometry(.006, .006, .16, 5), mat('#c98d2c'), 0, -.25, 0, g); add(new T.CylinderGeometry(.005, .005, .2, 5), d, 0, .27, 0, g);
      return { g: g, m: m, h: halo(0, 0, .05, .9, '#ff9a4a', g), v: 0, want: 0, ph: rand() * 6 };
    }
    /* your three lanterns hang on a bent pole beside the stone: they light while you practise */
    var mine = [], pole = mat('#4a3628');
    (function () {
      var c = new T.CatmullRomCurve3([[1.5, -.1, -.75], [1.52, 1.1, -.78], [1.42, 1.86, -.72], [1.08, 2.06, -.66], [.62, 2.02, -.6]].map(function (p) { return new T.Vector3(p[0], p[1], p[2]); }));
      var g = new T.Group(), keep = root; root.add(g); root = g; add(new T.TubeGeometry(c, 30, .02, 8), pole); mine = [lantern(1.3, 1.62, -.7, .78), lantern(1.0, 1.74, -.65, .78), lantern(.7, 1.72, -.61, .78)]; root = keep; mine.g = g; g.visible = false;
    })();
    var near = [];
    var build = {
      moongate: function () {
        var sh = new T.Shape(); sh.moveTo(-6.4, -.2); sh.lineTo(6.4, -.2); sh.lineTo(6.4, 2.75); sh.lineTo(-6.4, 2.75); sh.lineTo(-6.4, -.2); var h = new T.Path(); h.absarc(0, 1.24, 1.3, 0, 6.2832, true); sh.holes.push(h);
        var z = -2.75; add(new T.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: false, curveSegments: 48 }), mat('#f3e9d6', { roughness: .95 }), 0, 0, z - .15);
        var fr = add(new T.TorusGeometry(1.3, .065, 10, 72), mat('#6f6a60'), 0, 1.24, z + .16); fr.castShadow = false;
        var tiles = [], i; for (i = 0; i < 58; i++) { [-1, 1].forEach(function (s) { tiles.push([-6.4 + i * .2245, 2.83, z + s * .17, s * .95, 0, 0, 1, 1, 1]); }); }
        var slate = mat('#3f4a4f', { roughness: .6 }); inst(new T.CylinderGeometry(.075, .085, .46, 8), slate, tiles, true); add(new T.BoxGeometry(12.9, .1, .18), slate, 0, 2.98, z); add(new T.BoxGeometry(12.8, .07, .5), mat('#8a5a34'), 0, 2.72, z);
        inst(new T.BoxGeometry(1, 1, 1), mat('#a7a493'), [0, 1, 2, 3, 4, 5].map(function (n) { return [(n % 2 ? .07 : -.07), -.07, -1.15 - n * .62 - (n > 2 ? .2 : 0), 0, (rand() - .5) * .2, 0, .62 + rand() * .15, .06, .42]; }));
        near.push(lantern(-2.05, 1.95, z + .42, .95), lantern(2.05, 1.95, z + .42, .95));
      },
      lotus: function () {
        var pads = [], buds = [], i, r2, a; for (i = 0; i < (small ? 40 : 90); i++) { a = 2.2 + rand() * 1.9; r2 = 6 + rand() * 10; if (i % 4 === 0) a = rand() * 6.28; var s = .2 + rand() * .32, X = Math.sin(a) * r2, Z = Math.cos(a) * r2; pads.push([X, -.285 + (i % 3) * .003, Z, 0, rand() * 6, 0, s, 1, s, tint('#4f9a58', .12)]); if (i % 3 === 0) for (var k = 0; k < 14; k++) { var ring = k < 8 ? 0 : 1; buds.push([X, -.25 + ring * .03, Z, ring ? .45 : 1, k * .785 + ring * .4, 0, 3.1, 2.6, 3, tint(ring ? '#ffd9e6' : '#f290b5', .07)]); } }
        inst(new T.CylinderGeometry(1, .96, .012, 22, 1, false, .2, 5.9), lam, pads); var g = leafG(.022, .05); g.translate(0, .05, 0);
        var o = new T.InstancedMesh(g, lam, buds.length); trash.push(g, o); buds.forEach(function (b, n) { E.set(b[3], b[4], 0, 'YXZ'); M4.compose(V.set(b[0], b[1], b[2]), Q.setFromEuler(E), S.set(b[6], b[7], b[8])); o.setMatrixAt(n, M4); o.setColorAt(n, b[9]); }); E.order = 'XYZ'; o.frustumCulled = false; root.add(o);
      },
      rocks: function () {
        var g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position, i, l = []; for (i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); var k = .8 + .28 * Math.sin(V.x * 3.1 + V.y * 2) * Math.cos(V.z * 2.7 + V.x); p.setXYZ(i, V.x * k, V.y * k * .72, V.z * k); } g.computeVertexNormals();
        for (i = 0; i < (small ? 10 : 20); i++) { var a = 1.9 + rand() * 2.5, r = L.water ? far * (.82 + rand() * .32) : 4 + rand() * 5, s = .18 + rand() * .42; l.push([Math.sin(a) * r, -.2, Math.cos(a) * r, 0, rand() * 6, 0, s, s, s, tint('#8f8f86', .12)]); }
        inst(g, mat('#ffffff', { roughness: .95, flatShading: false }), l, true);
      },
      bridge: function () {
        var z = -7.2, w = 7.2, f = function (x) { return -.05 + 1.12 * Math.cos(Math.max(-1, Math.min(1, x / w * 2)) * Math.PI / 2); }, red = mat('#b5331f', { roughness: .55 }), deck = [], post = [], i;
        for (i = 0; i < 44; i++) { var x = -w / 2 + (i + .5) * w / 44; deck.push([x, f(x), z, 0, 0, Math.atan((f(x + .05) - f(x - .05)) * 10), .15, .05, 1.15]); } inst(new T.BoxGeometry(1, 1, 1), mat('#8a4a30'), deck, true);
        for (i = 0; i <= 10; i++) { x = -w / 2 + i * w / 10; [-.55, .55].forEach(function (d) { post.push([x, f(x) + .28, z + d, 0, 0, 0, .075, .66, .075]); }); } inst(new T.BoxGeometry(1, 1, 1), red, post, true);
        [-.55, .55].forEach(function (d) { [.56, .3].forEach(function (h, n) { var c = []; for (i = 0; i <= 24; i++) { x = -w / 2 - .1 + i * (w + .2) / 24; c.push(new T.Vector3(x, f(x) + h, z + d)); } add(new T.TubeGeometry(new T.CatmullRomCurve3(c), 48, n ? .024 : .036, 6), red); }); });
        var arc = []; for (i = 0; i <= 24; i++) { x = -w / 2 + i * w / 24; arc.push(new T.Vector3(x, f(x) - .1, z + .5)); } add(new T.TubeGeometry(new T.CatmullRomCurve3(arc), 48, .07, 6), red);
        near.push(lantern(-2.9, 1.75, -4.6, .9), lantern(3.1, 1.7, -4.9, .9)); [[-2.9, -4.6], [3.1, -4.9]].forEach(function (q) { add(new T.CylinderGeometry(.03, .04, 2.2, 8), pole, q[0] + .16, 1, q[1]); var b = add(new T.CylinderGeometry(.02, .02, .3, 6), pole, q[0] + .04, 2.06, q[1]); b.rotation.z = Math.PI / 2; });
      },
      teahouse: function () {
        var g = new T.Group(), keep = root, w = mat('#6b4127', { roughness: .7 }), slate = mat('#35404a', { roughness: .55 }), i; g.position.set(0, 0, -5.6); root.add(g); root = g;
        add(new T.BoxGeometry(5.4, .36, 3.2), mat('#8d877a'), 0, .06, 0); add(new T.BoxGeometry(5.1, .08, 3), w, 0, .28, 0);
        [-2.3, -.78, .78, 2.3].forEach(function (x) { [-1.25, 1.25].forEach(function (z) { add(new T.CylinderGeometry(.07, .08, 2.1, 10), w, x, 1.35, z); }); });
        var sm = new T.MeshStandardMaterial({ color: col('#fff1d2'), emissive: col('#ffb765'), emissiveIntensity: .55, roughness: 1 }); trash.push(sm); paper.push(sm);
        [-1.54, 0, 1.54].forEach(function (x) { add(new T.BoxGeometry(1.42, 1.75, .03), sm, x, 1.25, -.35); for (i = 0; i < 5; i++) add(new T.BoxGeometry(.022, 1.75, .05), w, x - .6 + i * .3, 1.25, -.34); for (i = 0; i < 5; i++) add(new T.BoxGeometry(1.42, .022, .05), w, x, .55 + i * .35, -.34); });
        add(new T.BoxGeometry(5.1, .16, .12), w, 0, 2.38, 1.25);
        // a roof with lifted corners: a four-sided shape whose eaves rise towards the corners
        function roof(rw, rd, y0, hh) { var N = 24, K = 9, v = [], ix = [], a, k; for (k = 0; k <= K; k++) for (a = 0; a <= N * 4; a++) { var s = Math.floor(a / N) % 4, u = (a % N) / N * 2 - 1, t = k / K, r = t, x = [u, 1, -u, -1][s], z = [1, -u, -1, u][s], cn = Math.pow(Math.abs(u), 3), lift = cn * .32 * t * t; v.push(x * (rw * r + .02) + (k ? 0 : x * rw * .3), y0 + hh * Math.pow(1 - t, 1.55) + lift, z * (rd * r + .02)); if (k < K && a < N * 4) { var b = k * (N * 4 + 1) + a; ix.push(b, b + N * 4 + 1, b + 1, b + 1, b + N * 4 + 1, b + N * 4 + 2); } } var q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(v, 3)); q.setIndex(ix); q.computeVertexNormals(); slate.side = T.DoubleSide; return add(q, slate); }
        roof(3.5, 2.3, 2.42, 1.25); add(new T.BoxGeometry(2.3, .12, .16), slate, 0, 3.72, 0); root = keep;
        [-1.54, 0, 1.54].forEach(function (x) { near.push(lantern(x, 2.02, -4.2, .8)); });
      },
      lanterns: function () { [[-2.6, 1.35, -1.9], [2.9, 1.3, -2.3]].forEach(function (q) { add(new T.CylinderGeometry(.025, .035, 1.8, 8), pole, q[0] - .14, .8, q[2]); near.push(lantern(q[0], q[1], q[2], .85)); var b = add(new T.CylinderGeometry(.018, .018, .28, 6), pole, q[0] - .04, 1.66, q[2]); b.rotation.z = Math.PI / 2; }); },
      cliffs: function () { var g = new T.CylinderGeometry(1, 1.35, 1, 9, 5), p = g.attributes.position, i; for (i = 0; i < p.count; i++) { var q = .82 + .3 * Math.abs(Math.sin(p.getX(i) * 7 + p.getY(i) * 5) * Math.cos(p.getZ(i) * 6)); p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } g.computeVertexNormals(); inst(g, mat('#ffffff', { flatShading: true, roughness: 1 }), [[-7.5, 1.4, -11], [-9.3, 2.1, -14], [7.8, 1.7, -12.5], [10.2, 2.6, -16], [-5.6, .7, -9]].map(function (c, n) { return [c[0], c[1] - .5, c[2], 0, n * 1.7, 0, 1.1 + n * .12, c[1] * 2.6, 1.1, tint('#8b9098', .08)]; }), true); },
      terrace: function () {
        var st = mat('#b9c3d6', { roughness: .8 }), post = [], rail = [], n, N = 15; for (n = 0; n <= N; n++) { var a = Math.PI - .95 + n / N * 1.9, r = 4.1; post.push([Math.sin(a) * r, .28, Math.cos(a) * r, 0, a, 0, .15, .74, .15]); if (n < N) { var b = a + 1.9 / N / 2, l = r * 1.9 / N; rail.push([Math.sin(b) * r, .58, Math.cos(b) * r, 0, b, 0, l, .07, .1], [Math.sin(b) * r, .2, Math.cos(b) * r, 0, b, 0, l, .3, .05]); } }
        inst(new T.BoxGeometry(1, 1, 1), st, post.concat(rail), true); inst(new T.SphereGeometry(.1, 12, 10), st, post.map(function (q) { return [q[0], .72, q[2], 0, 0, 0, 1, 1, 1]; }), true);
      },
      floating: function () { for (var i = 0; i < (small ? 6 : 12); i++) { var a = 2.35 + rand() * 1.6, r = 6.6 + rand() * 8, o = lantern(Math.sin(a) * r, -.13, Math.cos(a) * r, .8, '#f0b070'); o.float = o.g.position.clone(); near.push(o); } }
    };
    L.props.forEach(function (p) { build[p](); });
    near.forEach(function (l, i) { l.at = i / Math.max(1, near.length) * .7; });

    /* ---------------------------------------------------------------- what drifts in the air: petals, leaves or fireflies. Hands stir them */
    var DN = Math.round(L.drift[1] * (small ? .6 : 1) * 2), fly = L.drift[2], dm = fly ? new T.MeshBasicMaterial({ map: tex, color: col(L.drift[0]).multiplyScalar(1.5), transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }) : lam, air = [], drift, lastH = null;
    if (fly) trash.push(dm);
    (function () { var i; for (i = 0; i < DN; i++) air.push({ p: new T.Vector3((rand() - .5) * 7, rand() * 2.7, (rand() - .72) * 5.5), v: new T.Vector3(), a: rand() * 6, w: .6 + rand() * 1.6, s: .7 + rand() * .7 }); drift = inst(fly ? new T.PlaneGeometry(.085, .085) : leafG(.017, .026), dm, air.map(function () { return [0, 0, 0, 0, 0, 0, 1, 1, 1, fly ? null : tint(L.drift[0], .14)]; })); })();
    function stir(t, dt, H) {
      if (dt > 0) air.forEach(function (q, i) {
        if (fly) { q.v.x += Math.sin(t * .7 + q.a) * .05 * dt; q.v.y += Math.sin(t * .9 + q.a * 2) * .06 * dt; q.v.z += Math.cos(t * .6 + q.a) * .05 * dt; }
        else { q.v.x += (.07 + .1 * Math.sin(t * .5 + q.a) - q.v.x) * dt * .6; q.v.y += (-.13 + .05 * Math.sin(t * 1.3 + q.a) - q.v.y) * dt * .9; q.v.z += (.03 * Math.cos(t + q.a) - q.v.z) * dt * .6; }
        if (H) H.forEach(function (h) { var dx = q.p.x - h.p.x, dy = q.p.y - h.p.y, dz = (q.p.z - h.p.z) * .5, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < .62) { var k = (1 - d / .62) * dt; q.v.x += (h.v.x * 3.2 - dy * 1.6 * h.turn) * k; q.v.y += (h.v.y * 3.2 + dx * 1.6 * h.turn + .25) * k; q.v.z += h.v.z * 1.5 * k; } });
        q.v.multiplyScalar(1 - dt * (fly ? .5 : .35)); q.p.addScaledVector(q.v, dt);
        if (q.p.y < -.05 || q.p.y > 3.1 || Math.abs(q.p.x) > 3.9) { q.p.set((rand() - .5) * 7, q.p.y < 0 ? 2.5 + rand() * .5 : rand() * 2.4, (rand() - .72) * 5.5); q.v.set(0, 0, 0); }
      });
      air.forEach(function (q, i) { var s = q.s; if (fly) { s *= .35 + .65 * Math.pow(.5 + .5 * Math.sin(t * q.w + q.a), 2); E.set(0, 0, 0); } else E.set(t * q.w + q.a, t * q.w * .7, q.a); M4.compose(q.p, Q.setFromEuler(E), S.set(s, s, s)); drift.setMatrixAt(i, M4); }); drift.instanceMatrix.needsUpdate = true;
    }

    /* ---------------------------------------------------------------- light in the hands, and the learner's own arms */
    var auras = [0, 1].map(function () { var m = halo(0, 1, 0, .5, '#ffcf70'); m.depthTest = false; return m; }), auraO = root.children.slice(-2), want = [0, 0];
    var youM = [0, 1].map(function () { var m = new T.MeshBasicMaterial({ color: col('#dff3ff'), transparent: true, opacity: 0, depthTest: false, depthWrite: false }); trash.push(m); return m; }), you = new T.Group(), parts = [], cA = col('#e6f4ff'), cB = col('#ffd25e').multiplyScalar(1.25);
    root.add(you); you.visible = false; [0, 1].forEach(function (k) { ['u', 'f', 'e', 'w'].forEach(function (n) { var o = new T.Mesh(n === 'w' ? new T.SphereGeometry(.042, 16, 12) : n === 'e' ? new T.SphereGeometry(.02, 12, 10) : new T.CylinderGeometry(.013, .013, 1, 8), youM[k]); trash.push(o.geometry); o.renderOrder = 20; you.add(o); parts.push(o); }); });
    function bone(o, a, b) { V.subVectors(b, a); var l = V.length() || .001; o.position.addVectors(a, b).multiplyScalar(.5); o.scale.set(1, l, 1); o.quaternion.setFromUnitVectors(UPV, V.divideScalar(l)); }

    /* ---------------------------------------------------------------- the last pass: bright things glow, corners calm down */
    var post = opts.plain ? null : (function () {
      var cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), g = new T.BufferGeometry(), qs = new T.Scene(), quad, size = new T.Vector2(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); quad = new T.Mesh(g); quad.frustumCulled = false; qs.add(quad);
      var VS = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
      function M(f, un) { var m = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: un, depthTest: false, depthWrite: false }); trash.push(m); return m; }
      var bright = M('uniform sampler2D s; varying vec2 u; void main() { vec3 c = texture2D(s, u).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.02, 1.6, l), 1.); }', { s: { value: null } });
      var blur = M('uniform sampler2D s; uniform vec2 d; varying vec2 u; void main() { vec3 c = texture2D(s, u).rgb * .227; c += (texture2D(s, u + d * 1.385).rgb + texture2D(s, u - d * 1.385).rgb) * .316; c += (texture2D(s, u + d * 3.231).rgb + texture2D(s, u - d * 3.231).rgb) * .07; gl_FragColor = vec4(c, 1.); }', { s: { value: null }, d: { value: new T.Vector2() } });
      var comp = M('uniform sampler2D s, b, b2; varying vec2 u; void main() { vec3 c = texture2D(s, u).rgb + texture2D(b, u).rgb * .55 + texture2D(b2, u).rgb * .8; c = min(c, .82) + (1. - exp(-max(c - .82, 0.) * 2.6)) * .18; float v = smoothstep(.55, 1.2, length((u - .5) * vec2(1.2, 1.)) * 1.25); c *= 1. - v * .22; gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}', { s: { value: null }, b: { value: null }, b2: { value: null } });
      var half = { type: T.HalfFloatType, depthBuffer: false }, A = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples: small ? 2 : 4 }), B = [0, 1, 2, 3].map(function () { return new T.WebGLRenderTarget(2, 2, half); }); trash.push(A, g); B.forEach(function (x) { trash.push(x); });
      function go(m, to) { quad.material = m; R.setRenderTarget(to); R.render(qs, cam); }
      function soft(a, b) { blur.uniforms.s.value = a.texture; blur.uniforms.d.value.set(1 / a.width, 0); go(blur, b); blur.uniforms.s.value = b.texture; blur.uniforms.d.value.set(0, 1 / a.height); go(blur, a); }
      return function (sc, c) {
        R.getDrawingBufferSize(size); if (A.width !== size.x || A.height !== size.y) { A.setSize(size.x, size.y); B.forEach(function (x, i) { var k = i < 2 ? 4 : 10; x.setSize(Math.max(1, size.x / k | 0), Math.max(1, size.y / k | 0)); }); }
        R.setRenderTarget(A); R.render(sc, c); bright.uniforms.s.value = A.texture; go(bright, B[0]); soft(B[0], B[1]); blur.uniforms.s.value = B[0].texture; blur.uniforms.d.value.set(0, 0); go(blur, B[2]); soft(B[2], B[3]); soft(B[2], B[3]);
        comp.uniforms.s.value = A.texture; comp.uniforms.b.value = B[0].texture; comp.uniforms.b2.value = B[2].texture; go(comp, null);
      };
    })();

    var awake = .12, wakeTo = .12; open(.12);
    var api = {
      look: L, bamboo: L.bamboo, near: near, mine: mine,
      wake: function (v) { wakeTo = Math.max(0, Math.min(1, v)); },
      lanterns: function (on) { mine.g.visible = !!on; }, lit: function (n) { mine.forEach(function (l, i) { l.want = i < n ? 1 : 0; }); },
      aura: function (l, r) { want = [l, r]; },
      you: function (pts) {   // [[sh, el, wr, sim], [..]] in metres in the scene, or null
        you.visible = !!pts; if (!pts) return;
        pts.forEach(function (a, k) { var o = parts.slice(k * 4, k * 4 + 4), on = !!a; o.forEach(function (x) { x.visible = on; }); if (!on) return; bone(o[0], a[0], a[1]); bone(o[1], a[1], a[2]); o[2].position.copy(a[1]); o[3].position.copy(a[2]); youM[k].color.copy(cA).lerp(cB, ss(.35, .8, a[3])); youM[k].opacity += ((.95) - youM[k].opacity) * .12; });
      },
      frame: function (t, dt, H) {   // H = [{p, v}, {p, v}] the two hands in the scene
        U.T.value = t; awake += (wakeTo - awake) * (dt ? 1 - Math.exp(-dt * .9) : 1); open(awake); E.order = 'XYZ';
        near.forEach(function (l) { l.want = Math.max(L.stars ? .55 : .12, ss(l.at, l.at + .25, awake)); });
        near.concat(mine).forEach(function (l) { l.v += (l.want - l.v) * (dt ? 1 - Math.exp(-dt * 2.2) : 1); var k = l.v * (.93 + .07 * Math.sin(t * 2.3 + l.ph)); l.m.emissiveIntensity = k * (L.stars ? 1.9 : 1.5); l.h.opacity = k * (L.stars > .1 ? .6 : .3); l.g.rotation.z = Math.sin(t * .9 + l.ph) * .04; if (l.float) { l.g.position.y = l.float.y + Math.sin(t * .8 + l.ph) * .015; l.g.position.x = l.float.x + Math.sin(t * .05 + l.ph) * .5; } });
        paper.forEach(function (m) { m.emissiveIntensity = .12 + awake * .3; });
        sway.forEach(function (s) { s.g.rotation.z = Math.sin(t * .5 + s.ph) * .008; });
        if (H) { H.forEach(function (h, k) { h.turn = k ? -1 : 1; var o = auraO[k]; o.position.copy(h.p); auras[k].opacity += (want[k] * .75 - auras[k].opacity) * (dt ? 1 - Math.exp(-dt * 4) : 1); o.scale.setScalar(.26 + .24 * auras[k].opacity); }); }
        stir(t, dt, H);
      },
      render: post, slow: function () { post = null; api.render = null; },
      dispose: function () { trash.forEach(function (x) { if (x.dispose) x.dispose(); }); }
    };
    return api;
  };
})();
