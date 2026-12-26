/* tc-chair.js: every move on a chair, and everything a session step can be asked for. Loads after tc-moves.js.
     TC.CHAIR[id]   { steps, tip, keys?, start? }  the move done sitting: its own words, and its own keyframes where the
                    standing arms don't suit a chair (null in steps = the standing words are right as they are)
                    { to: id, why }                no safe seated form: this other move takes its place, by name
     TC.keysFor(id, seated)   the animation keys, on the feet or on the chair (hips on the seat, feet on the floor)
     TC.moveFor(step, lang)   the move with the right words for {id, seated, side: 2 (left and right swapped)}
     TC.sideText(text, lang)  the same sentence for the other side of the body
     TC.toChair(steps)        a composed session, sitting down
   Rules for a seated pose (tools/testing/test_poses.js checks them): the hips never leave the seat, a foot never rises more
   than 8 cm, the upper body leans 16 degrees at most, hands never pass through the body. */
(function () {
  'use strict';
  var TC = window.TC;
  function F(x, z, lift, yaw, toe) { return [x, z, lift || 0, yaw || 0, toe || 0]; }
  var L0 = F(13, 44, 0, 4), R0 = F(-13, 44, 0, -4), REST = { lh: [14, -36, 22], rh: [-14, -36, 22] };
  function x(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }

  /* ------------------------------------------------------------- four more moves made for sitting */
  var NEW = [
    { id: 's-circles', cat: 'seated', name: 'Slow circles from the seat', zh: '坐转', py: 'Zuò zhuǎn', secs: 40,
      about: "The upper body draws a small, slow circle over two steady sitting bones. It wakes the hips and the lower back without asking anything of the knees.",
      steps: ["Sit tall near the front of the chair, the hands resting on the thighs.", "Let the upper body drift a little to the left, then a little forward.", "Go on to the right, then back to the middle. Small, slow circles."],
      tip: "A circle the size of a teacup is plenty.",
      start: TC.SEATED, keys: [[1.8, { side: 0, lean: -2 }, 'in', 0], [1.8, { side: 5, lean: 1 }, 'in', 1], [1.8, { side: 0, lean: 7 }, 'out', 1], [1.8, { side: -5, lean: 1 }, 'out', 2]] },
    { id: 's-heels', cat: 'seated', name: 'Heels up, heels down', zh: '坐踮', py: 'Zuò diǎn', secs: 30,
      about: "The heels rise and sink while the toes stay on the floor. The calves work a little, and nothing lands with a bump.",
      steps: ["Both feet flat under the knees, the hands on the thighs.", "Breathe in and lift both heels. The balls of the feet stay on the floor.", "Breathe out and lower the heels softly."],
      tip: "Lift the heels only a few centimetres. Quiet feet, quiet breath.",
      start: TC.SEATED, keys: [[1.2, { lf: L0, rf: R0, sh: 0 }, '', 0], [1.8, { lf: F(13, 44, 6, 4), rf: F(-13, 44, 6, -4), sh: .6 }, 'in', 1], [1.8, { lf: L0, rf: R0, sh: 0 }, 'out', 2]] },
    { id: 's-bow', cat: 'seated', name: 'A small bow', zh: '坐躬', py: 'Zuò gōng', secs: 50,
      about: "A short bow from the hips with the hands sliding to the knees. The back lengthens and the head stays well above the heart.",
      steps: ["Breathe in and float both arms up in front, only as high as feels easy.", "Breathe out, fold a little from the hips and let the hands slide along the thighs to the knees.", "Stay for one easy breath, the head higher than the heart.", "Breathe in and come up slowly, the hands sliding back."],
      tip: "Look at the floor two steps ahead, not down at your feet.",
      start: TC.SEATED, keys: [[2.4, x(REST, { lean: 0, hdp: 0 }), 'in', 3], [1.4, { lh: [16, -16, 40], rh: [-16, -16, 40] }, 'in', 0], [1.8, { lh: [15, 12, 40], rh: [-15, 12, 40], lean: -1 }, 'in', 0],
        [1.8, { lh: [15, -14, 42], rh: [-15, -14, 42], lean: 5 }, 'out', 1], [1.8, { lean: 14, hdp: 4, lh: [14, -28, 38], rh: [-14, -28, 38] }, 'out', 1], [2.4, {}, '', 2]] },
    { id: 's-press', cat: 'seated', name: 'Heel press', zh: '坐蹬', py: 'Zuò dēng', secs: 50, both: true,
      about: "The arms open like wings while one heel slides forward and presses into the floor. All of the shape, none of the wobble.",
      steps: ["Cross the wrists in front of the chest, the right hand outside.", "Breathe out: open the arms like wings while the right heel slides forward on the floor, toes up.", "Press gently through the heel. It never leaves the floor.", "Draw the foot home and gather the hands. Then the left heel."],
      tip: "Both sitting bones stay equally heavy while the heel slides.",
      start: x(TC.SEATED, { lh: [3, -12, 26], rh: [-1, -10, 28] }), keys: [[2.4, { lh: [3, -12, 26], rh: [-1, -10, 28], rf: R0 }, 'in', 3], [1.4, {}, 'in', 0], [2.4, { rf: F(-13, 57, 0, -4, 1), rh: [-20, 2, 44], lh: [50, 2, 10] }, 'out', 1], [1.4, {}, '', 2]] }
  ];
  NEW.forEach(function (m) { TC.MOVES.push(m); TC.MOVE[m.id] = m; });

  /* ------------------------------------------------------------- every move, sitting */
  var BACK = "Come back to the start.", OTHER = "Come back, and repeat on the other side.", HOME = "Draw the foot home, ready to go on.";
  TC.CHAIR = {
    wuji: { to: 's-arrive', why: "Standing still becomes sitting tall." },
    hips: { to: 's-circles', why: "Circling the knees needs standing legs. On a chair the circle comes from the seat." },
    bounce: { to: 's-heels', why: "The heel drop is for standing. Sitting, the heels rise and sink softly." },
    toes: { to: 's-bow', why: "A deep fold can tip you off a chair. A small bow keeps the head high and the feet heavy." },
    'heel-kick': { to: 's-press', why: "Kicking from a chair can tip it. The heel presses along the floor instead." },
    'snake-rooster': { to: 's-steps', why: "The low crouch and the one-legged stand have no safe seated form. Quiet steps take their place." },

    neck: { steps: ["Sit tall, the hands resting on the thighs.", null, null, null, null] },
    shoulders: { steps: ["Let the hands rest on the thighs.", null, null] },
    waist: { steps: ["Both feet flat, the hands loose on the thighs.", "Turn gently from the waist and let the arms follow.", "Come back through the centre without effort."], tip: "Both sitting bones stay on the chair; the turn is above them." },
    tapping: { steps: [null, null, "then up the inside of the arm back to the armpit. Switch sides. Finish by patting along the tops of the thighs."] },
    holdtree: { steps: ["Both feet flat, the spine tall, clear of the back of the chair.", null, "Breathe out: let the weight drain into the seat and the feet."] },
    'warm-hands': { steps: [null, null, null] },
    heavens: { steps: [null, null, "Grow tall from the seat for a moment.", null] },
    archer: { steps: ["Sit tall with both feet flat; cross the wrists in front of the chest.", null, null], tip: "Both feet stay heavy on the floor while the chest opens." },
    separate: { steps: ["Hands in front of the belly, palms up, like holding a bowl.", "Breathe in: one hand presses up to the sky, palm up; the other presses down above the thigh, palm down.", null], tip: "Feel the stretch from the lifted palm down to the opposite sitting bone." },
    owl: { steps: ["Sit tall, the hands resting on the thighs.", null, null] },
    sway: { steps: ["Sit near the front of the chair, feet flat, the hands on the thighs.", "Breathe out and lean the upper body a little toward the left knee, the neck long.", "Swing slowly through the front to the other side. Both sitting bones stay heavy.", null], tip: "A small curve is a good curve. The hands on the thighs carry some of the weight." },
    fists: { steps: ["Sit tall, both feet flat, loose fists beside the waist, palms up.", null, null] },

    lbreath: { steps: [null, null, null], start: TC.SEATED, keys: [[5, { lh: [6, -31, 14], rh: [-6, -31, 14], sh: 0 }, 'out', 2], [4, { lh: [6, -30, 18], rh: [-6, -30, 18], sh: 1 }, 'in', 1]] },
    collarbone: { steps: [null, null, null] }, 'neck-sides': { steps: [null, null, null] }, ears: { steps: [null, null, null] }, face: { steps: [null, null, null] },
    armpits: { steps: [null, null, null] },
    'arm-sweeps': { steps: ["Rest the left arm in front of you, relaxed. Lay the right palm on the left wrist.", null, null] },
    belly: { steps: [null, null, null], start: TC.SEATED, keys: [[1.1, { lh: [-5, -31, 15], rh: [-8, -32, 16] }, '', 1], [1.1, { lh: [-5, -20, 14], rh: [-8, -21, 15] }, '', 1], [1.1, { lh: [8, -20, 14], rh: [5, -21, 15] }, '', 1], [1.1, { lh: [8, -31, 15], rh: [5, -32, 16] }, '', 2]] },
    groin: { steps: [null, null, null], tip: "Sit tall, so there is a little room in the creases.", start: TC.SEATED, keys: [[1, { lh: [11, -35, 17], rh: [-11, -35, 17], lean: 3 }, '', 1], [1.2, { lh: [13, -30, 14], rh: [-13, -30, 14], lean: 1 }, '', 2]] },
    thighs: { steps: ["Lay the hands on the thighs, just above the knees.", "Sweep slowly up the tops of the thighs to the hip creases.", "Lift off and repeat, ten slow strokes."], tip: "Always toward the body, as light as a sleeve sliding over the skin.",
      start: TC.SEATED, keys: [[1.3, { lean: 7, lh: [13, -32, 38], rh: [-13, -32, 38] }, '', 0], [1.5, { lean: 4, lh: [13, -34, 27], rh: [-13, -34, 27] }, '', 1], [1, { lean: 2, lh: [12, -34, 17], rh: [-12, -34, 17] }, '', 1], [.8, { lh: [13, -24, 26], rh: [-13, -24, 26] }, '', 2]] },

    commence: { steps: ["Sit near the front of the chair, feet flat and hip-width apart.", null, "Breathe out: let the elbows sink and press the palms down toward the thighs.", "Rest, rooted in the seat and the feet.", BACK] },
    'horse-mane': { steps: ["Turn a little right; hold an imaginary ball, right hand on top.", "Slide the left foot a little forward, heel first.", "Breathe out: part the hands, the left hand rising to eye height, the right hand settling above the right thigh.", HOME, OTHER], tip: "Place the heel without weight, then let the whole foot settle." },
    crane: { steps: [null, "Sit tall over the right hip; the left foot slides a little forward, light on the floor.", "Separate the hands: the right hand rises beside the right temple, palm in; the left hand presses down above the left thigh.", BACK], tip: "The front foot is so light that a sheet of paper could slide under it." },
    'brush-knee': { steps: [null, "Slide the left foot a little forward, heel first.", "Breathe out: the left hand brushes past the left knee as the right palm pushes forward from the ear.", HOME, OTHER], tip: "The push starts in the seat, goes through the waist and leaves by the palm." },
    lute: { steps: [null, "The left heel slides forward, toes up. Raise the left hand to nose height, the right hand by the left elbow, as if holding a lute.", BACK] },
    monkey: { steps: ["Sit tall, both feet flat; left hand forward, palm up.", null, "Draw the left foot back a little and set it down softly.", "Breathe out: push the right palm forward past the ear while the left hand draws back to the waist.", "The other side follows. Then we come back to the start."] },
    'bird-tail': { steps: ["Hold the ball on the right, then slide the left foot a little forward, heel first.", "Ward off: the left forearm rounds up in front of the chest like a shield; the right hand sinks above the right thigh.", "Roll back: reach both hands forward, then turn a little right, drawing the hands down and back in an arc.", "Press: turn back, the right palm joins the left wrist, and press forward.", "Push: separate the hands, draw them to the belly, then push forward and up.", "Come back; then the right side."] },
    'single-whip': { steps: [null, "Turn left and slide the left foot a little forward, heel first.", "Breathe out: the left palm turns out and pushes forward while the hook stays behind.", BACK], tip: "Both sitting bones stay heavy as the arms open wide." },
    clouds: { steps: ["Turn a little left: the left hand floats up in front of the face, palm in, the right hand sweeps low above the thighs.", null, "Let the weight settle into the left hip.", "And then into the right hip.", null] },
    'high-pat': { steps: [null, "The right hand passes by the ear and pats forward at face height, palm down, while the left hand withdraws, palm up, to the waist.", BACK], tip: "Grow a little taller in the spine as the hand reaches out." },
    'ears-fists': { steps: ["Both palms turn up and lower to either side of the knees.", "Slide the right foot a little forward, the hands sinking and closing into loose fists.", "Breathe out: circle the fists up and in to ear height.", BACK] },
    shuttles: { steps: [null, "Slide the left foot a little forward, heel first.", "Breathe out: the left forearm rises and turns above the forehead, palm out, as the right palm pushes forward.", null] },
    needle: { steps: ["Sit tall. The right hand rises beside the ear.", "Breathe out: lean a little forward from the hips and send the right fingertips down between the knees.", null, "Come up slowly and return."], tip: "Lean only a little. The back stays long, like a bamboo pole.",
      start: TC.SEATED, keys: [[2.6, x(REST, { lean: 0 }), 'in', 3], [2.4, { rh: [-18, 12, 12], lh: [13, -30, 26] }, 'in', 0], [2.6, { lean: 13, rh: [-2, -24, 42], lh: [14, -31, 26] }, 'out', 1], [1.8, {}, '', 2]] },
    'fan-back': { steps: ["Raise both hands in front of the chest, the left palm near the right wrist.", "Slide the left foot a little forward, heel first.", "Breathe out: the right hand opens up above the right temple, palm out, as the left palm pushes forward.", BACK] },
    'parry-punch': { steps: ["Settle into the left hip; the right fist circles down to the left ribs, the left palm rises.", "Slide the right foot a little forward and turn the fist over in a back-fist, to deflect.", "The left hand parries forward as the right fist draws back to the waist. Slide the left foot forward.", "Breathe out: punch slowly with the right fist at chest height, the left hand guarding at the forearm.", BACK] },
    'close-up': { steps: ["With the right fist forward, slip the left hand under the right forearm.", "Open the hands, palms up, then in, and draw them toward the chest.", "Breathe out: push forward with both palms.", BACK], tip: "The spine stays tall while the hands come and go." },
    'cross-hands': { steps: ["Turn a little right; open both arms up and out in a big circle.", "Breathe out: circle the hands down to cross above the thighs.", "Breathe in: lift the crossed wrists to the chest, right hand outside. Arms round, like holding a ring.", BACK] },
    closing: { steps: [null, "Breathe out slowly as the hands float down to the thighs.", "Let both feet grow heavy on the floor.", "Sit quietly. Notice how you feel.", null] }
  };
  TC.chairMove = function (id) { var c = TC.CHAIR[id]; return c && c.to ? c.to : id; };

  /* ------------------------------------------------------------- keys on the chair */
  var cache = {};
  TC.keysFor = function (id, seated) {
    if (!seated || !TC.MOVE[id] || TC.MOVE[id].cat === 'seated') return TC.moveKeys(id);
    var c = TC.CHAIR[id] || {};
    if (c.to) return TC.moveKeys(c.to);
    if (cache[id]) return cache[id];
    var k;
    if (c.keys) {
      k = TC.build(c.keys, c.start);
      if (TC.MOVE[id].both) k = k.concat(TC.mirrorKeys(k).map(function (q) { q.mir = true; return q; }));
    } else k = TC.moveKeys(id).map(function (q) { return { d: q.d, p: TC.seatPose(q.p), b: q.b, s: q.s, mir: q.mir }; });
    k.moveId = id; k.chair = true;
    return (cache[id] = k);
  };
  TC.lengthFor = function (id, seated) { return TC.loopLength(TC.keysFor(id, seated)); };

  /* A session, sitting down: every step seated, moves without a safe seated form replaced by name. `instead` = the move it
     stands in for (it still counts as that move on the person's path). */
  TC.toChair = function (steps) {
    return steps.map(function (s) {
      var to = TC.chairMove(s.id), o = {}, k;
      for (k in s) o[k] = s[k];
      o.id = to; o.seated = true;
      if (to !== s.id) {
        o.instead = s.id;
        var L = TC.lengthFor(to, true);
        if (s.side) { o.secs = Math.round(L / 2 * Math.max(1, Math.round(s.secs / (L / 2)))); o.offset = s.side === 2 ? L / 2 : 0; }
        else { o.secs = Math.round(Math.max(1, Math.round(s.secs / L)) * L); o.offset = 0; }
      } else {
        var a = TC.moveLength(s.id), b = TC.lengthFor(s.id, true);
        if (Math.abs(a - b) > .05) { o.secs = Math.round(Math.max(1, Math.round(s.secs / b)) * b); o.offset = 0; }
      }
      return o;
    });
  };

  /* ------------------------------------------------------------- words */
  var MASC = /^(pied|pieds|bras|avant-bras|talon|genou|c\u00f4t\u00e9|coude|poing|poignet|coin|flanc|pouce)$/i;
  TC.sideText = function (t, lang) {
    if (!t) return t;
    if (lang !== 'fr') return t.replace(/\b(left|right)\b/gi, function (w) {
      var o = w.toLowerCase() === 'left' ? 'right' : 'left';
      return w[0] === w[0].toUpperCase() ? o[0].toUpperCase() + o.slice(1) : o;
    });
    var w = t.split(/([\s,.;:()]+)/);
    return w.map(function (q, i) {
      if (/^(droit|droite)$/i.test(q)) return 'gauche';
      if (/^gauche$/i.test(q)) return MASC.test(w[i - 2] || '') || (/^avant$/i.test(w[i - 2] || '') && MASC.test(w[i - 4] || '')) ? 'droit' : 'droite';
      return q;
    }).join('');
  };
  TC.lang = 'en';
  var mc = {};
  /* The words of one session step in one language. */
  TC.moveFor = function (step, lang) {
    lang = lang || TC.lang;
    var m = TC.MOVE[step.id], c = step.seated && m.cat !== 'seated' && TC.CHAIR[step.id] || null, key = [lang, step.id, c ? 1 : 0, step.side === 2 ? 2 : 1].join('|');
    if (mc[key]) return mc[key];
    var fr = lang === 'fr' && TC.FR && TC.FR.moves[step.id], fc = fr && c && TC.FR.chair[step.id] || null, o = {}, k;
    for (k in m) o[k] = m[k];
    if (fr) { o.name = fr.name; o.about = fr.about; o.steps = fr.steps; o.tip = fr.tip; o.gentleTip = fr.gentle || ''; }
    if (c) {
      var w = fr ? fc : c;
      o.steps = o.steps.map(function (t, i) { return w && w.steps && w.steps[i] || t; }); o.tip = w && w.tip || o.tip;
    }
    if (step.side === 2) { o.steps = o.steps.map(function (t) { return TC.sideText(t, lang); }); o.tip = TC.sideText(o.tip, lang); }
    return (mc[key] = o);
  };
  TC.why = function (id, lang) { var c = TC.CHAIR[id]; return !c || !c.to ? '' : (lang || TC.lang) === 'fr' ? TC.FR.chair[id].why : c.why; };
})();
