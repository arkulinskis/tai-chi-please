/* tc-lead.js: what a group leader needs beside the steps: for every move the common mistakes and an easier option, in
   English and French. Written from the moves in this app, not by an instructor: the sheet says so until one has checked it.
     TC.LEAD[id] = {en: [mistake, easier], fr: [mistake, easier]}
     TC.sheetJSON(kind, arg, progress, opts) -> {title, minutes, chair, steps: [{n, id, seated, name, zh, time, say: [..], watch, easier, instead}]}
     TC.moveHash(id, seated)   changes whenever the words or the poses of a move change (the instructor badge lapses then) */
(function () {
  'use strict';
  var TC = window.TC;
  var L = TC.LEAD = {
    wuji: { en: ['Locked knees, lifted chin, holding the breath.', 'Stand with one hand on a chair back, or do it sitting.'], fr: ['Genoux barrés, menton levé, souffle retenu.', "Debout avec une main sur le dossier d'une chaise, ou en position assise."] },
    neck: { en: ['Turning fast, or lifting the shoulder to meet the ear.', 'Turn only a third of the way and look with the eyes.'], fr: ["Tourner vite, ou lever l'épaule vers l'oreille.", 'Tourner seulement du tiers et regarder avec les yeux.'] },
    shoulders: { en: ['Small quick circles, tense hands.', 'Lift and drop only, or one shoulder at a time.'], fr: ['De petits cercles rapides, les mains tendues.', 'Seulement monter et relâcher, ou une épaule à la fois.'] },
    waist: { en: ['Throwing the arms, twisting the knees.', 'Hands on the hips and a small turn.'], fr: ['Lancer les bras, tordre les genoux.', 'Les mains sur les hanches et une petite rotation.'] },
    hips: { en: ['Big circles, knees falling inward.', 'Hold a chair back and circle the hips only.'], fr: ["De grands cercles, les genoux qui tombent vers l'intérieur.", "Tenir le dossier d'une chaise et faire tourner seulement les hanches."] },
    tapping: { en: ['Slapping hard, tapping on a sore place or bruise.', 'Stroke instead of tapping.'], fr: ['Taper fort, ou sur un endroit sensible ou un bleu.', 'Caresser au lieu de tapoter.'] },
    heavens: { en: ['Arching the back, forcing straight elbows.', 'Lift only to eye height, elbows soft, or one arm at a time.'], fr: ['Creuser le dos, forcer les coudes à se tendre.', 'Monter seulement à la hauteur des yeux, les coudes souples, ou un bras à la fois.'] },
    archer: { en: ['Too low a stance, shoulders up to the ears.', 'Stand almost straight and draw a small bow.'], fr: ['Une posture trop basse, les épaules près des oreilles.', 'Rester presque droit et tirer un petit arc.'] },
    separate: { en: ['Leaning sideways, pushing the upper hand hard.', 'Upper hand to forehead height only.'], fr: ['Se pencher sur le côté, pousser fort la main du haut.', 'La main du haut seulement à la hauteur du front.'] },
    owl: { en: ['The hips turn too, or the chin drops.', 'Look to the side, not behind.'], fr: ['Le bassin tourne aussi, ou le menton descend.', 'Regarder sur le côté, pas derrière.'] },
    sway: { en: ['Rounding the back, dropping the head low.', 'Lean a little side to side and leave out the circle.'], fr: ['Arrondir le dos, laisser pendre la tête.', 'Se pencher un peu de chaque côté et oublier le cercle.'] },
    toes: { en: ['Pulling down with straight knees, coming up fast.', 'Hands stop at the thighs, head stays above the heart.'], fr: ['Tirer vers le bas avec les genoux raides, se relever vite.', "Les mains s'arrêtent aux cuisses, la tête reste au-dessus du cœur."] },
    fists: { en: ['Tight fists all the way, a stance that is too deep.', 'Push open palms and stand tall.'], fr: ['Des poings serrés tout le long, une posture trop basse.', 'Pousser avec les paumes ouvertes, dans une posture haute.'] },
    bounce: { en: ['Dropping hard on stiff knees.', 'Lift the heels and lower them quietly, holding a chair.'], fr: ['Retomber fort sur des genoux raides.', 'Lever les talons et les poser sans bruit, en tenant une chaise.'] },
    's-arrive': { en: ['Sinking into the backrest, feet tucked under the seat.', 'A cushion behind the lower back is fine.'], fr: ["S'enfoncer dans le dossier, les pieds sous le siège.", "Un coussin dans le bas du dos convient très bien."] },
    's-steps': { en: ['Lifting the knee high, leaning back.', 'Slide the heel forward without lifting it.'], fr: ['Lever haut le genou, se pencher vers l\'arrière.', 'Glisser le talon vers l\'avant sans le lever.'] },
    's-circles': { en: ['Circling the shoulders instead of the waist.', 'Rock gently forward and back.'], fr: ['Faire tourner les épaules au lieu de la taille.', "Se balancer doucement d'avant en arrière."] },
    's-heels': { en: ['Stamping the heels.', 'One heel at a time.'], fr: ['Frapper le sol avec les talons.', 'Un talon à la fois.'] },
    's-bow': { en: ['Reaching for the floor, hanging the head.', 'Slide the hands only halfway along the thighs.'], fr: ['Chercher à toucher le sol, laisser pendre la tête.', "Glisser les mains seulement jusqu'à la moitié des cuisses."] },
    's-press': { en: ['Lifting the foot, leaning away from it.', 'Arms only, both feet flat.'], fr: ['Lever le pied, se pencher de l\'autre côté.', 'Seulement les bras, les deux pieds à plat.'] },
    lbreath: { en: ['Lifting the shoulders, forcing big breaths.', 'Breathe as usual and only watch the belly.'], fr: ['Lever les épaules, forcer de grandes respirations.', 'Respirer comme d\'habitude et seulement observer le ventre.'] },
    collarbone: { en: ['Pressing on the throat.', 'Rest flat fingers there and breathe.'], fr: ['Appuyer sur la gorge.', 'Y poser les doigts à plat et respirer.'] },
    'neck-sides': { en: ['Pressing deep, both hands on the front of the neck.', 'One side at a time, very light.'], fr: ["Appuyer fort, ou les deux mains à l'avant du cou.", 'Un côté à la fois, très léger.'] },
    ears: { en: ['Rubbing the skin.', 'Rest the palms over the ears instead.'], fr: ['Frotter la peau.', 'Poser plutôt les paumes sur les oreilles.'] },
    face: { en: ['Pulling the skin around the eyes.', 'Stroke only the forehead and the cheeks.'], fr: ['Tirer la peau autour des yeux.', 'Caresser seulement le front et les joues.'] },
    armpits: { en: ['Lifting the arm high, pumping hard.', 'Keep the elbow low and press as softly as a breath.'], fr: ['Lever haut le bras, presser fort.', 'Garder le coude bas et presser aussi doucement qu\'un souffle.'] },
    'arm-sweeps': { en: ['Sweeping toward the hand.', 'Sweep only the upper arm, toward the shoulder.'], fr: ['Glisser vers la main.', "Glisser seulement sur le haut du bras, vers l'épaule."] },
    belly: { en: ['Pressing deep, or right after a meal.', 'Rest the hands and breathe. Skip it in pregnancy.'], fr: ['Appuyer fort, ou tout de suite après un repas.', 'Poser les mains et respirer. À sauter pendant une grossesse.'] },
    groin: { en: ['Bending far forward to reach.', 'Rest the hands on the upper thighs and breathe.'], fr: ["Se pencher loin vers l'avant.", 'Poser les mains en haut des cuisses et respirer.'] },
    thighs: { en: ['Rounding the back to reach the knees.', 'Stroke only as far as the hands reach sitting tall.'], fr: ['Arrondir le dos pour atteindre les genoux.', "Aller seulement jusqu'où les mains se rendent, le dos long."] },
    commence: { en: ['Lifting the shoulders with the arms.', 'Raise the arms only to the ribs.'], fr: ['Lever les épaules avec les bras.', 'Monter les bras seulement à la hauteur des côtes.'] },
    'horse-mane': { en: ['Falling into the step, feet on one line.', 'A very short step, or arms only.'], fr: ['Tomber dans le pas, les pieds sur une seule ligne.', 'Un tout petit pas, ou seulement les bras.'] },
    crane: { en: ['Leaning back, weight on the front foot.', 'Leave the front foot flat.'], fr: ['Se pencher vers l\'arrière, le poids sur le pied avant.', 'Laisser le pied avant à plat.'] },
    'brush-knee': { en: ['The knee passes the toes, the push comes from the arm.', 'A short step and half the turn.'], fr: ['Le genou dépasse les orteils, la poussée vient du bras.', 'Un petit pas et la moitié de la rotation.'] },
    lute: { en: ['Locking the front knee.', 'Keep the front foot flat.'], fr: ['Barrer le genou avant.', 'Garder le pied avant à plat.'] },
    monkey: { en: ['Stepping back onto a crossed line, looking down.', 'Step in place, or arms only.'], fr: ['Reculer en croisant les pieds, regarder par terre.', 'Marcher sur place, ou seulement les bras.'] },
    'bird-tail': { en: ['Hurrying, so the four parts melt together.', 'Practise ward off and push only.'], fr: ['Se presser, et les quatre parties se mélangent.', 'Pratiquer seulement parer et pousser.'] },
    'single-whip': { en: ['A stiff hook hand, too wide a stance.', 'A relaxed fist for the hook, a small step.'], fr: ['Un crochet raide, une posture trop large.', 'Un poing mou pour le crochet, un petit pas.'] },
    clouds: { en: ['The arms swing while the waist stays still.', 'Keep the feet still and turn the waist.'], fr: ['Les bras balancent et la taille ne bouge pas.', 'Garder les pieds immobiles et tourner la taille.'] },
    'high-pat': { en: ['Reaching so far that the back bends.', 'Keep the elbow bent and the front foot flat.'], fr: ['Tendre le bras si loin que le dos plie.', 'Garder le coude plié et le pied avant à plat.'] },
    'heel-kick': { en: ['Kicking high, holding the breath.', 'Hold a chair and only lift the knee.'], fr: ['Lever le pied haut, retenir le souffle.', 'Tenir une chaise et lever seulement le genou.'] },
    'ears-fists': { en: ['Shoulders up, elbows locked.', 'Circle the fists only to chest height.'], fr: ['Les épaules levées, les coudes barrés.', 'Monter les poings seulement à la hauteur de la poitrine.'] },
    'snake-rooster': { en: ['Squatting too low, the knee twisting inward.', 'Stay high, and keep the toes of the free foot on the floor.'], fr: ["Descendre trop bas, le genou qui tourne vers l'intérieur.", 'Rester haut et garder les orteils du pied libre au sol.'] },
    shuttles: { en: ['Stepping across oneself, a shoulder up by the ear.', 'Step straight ahead, upper hand at eye height.'], fr: ["Croiser les pieds, l'épaule près de l'oreille.", 'Avancer tout droit, la main du haut à la hauteur des yeux.'] },
    needle: { en: ['Bending from the back.', 'Lower the hand only to the hip.'], fr: ['Plier avec le dos.', 'Descendre la main seulement à la hanche.'] },
    'fan-back': { en: ['Lifting the shoulder with the hand.', 'Keep both hands at chest height.'], fr: ['Lever l\'épaule avec la main.', 'Garder les deux mains à la hauteur de la poitrine.'] },
    'parry-punch': { en: ['Turning on a foot that holds the weight.', 'Take several small steps to turn.'], fr: ['Tourner sur un pied qui porte le poids.', 'Tourner en plusieurs petits pas.'] },
    'close-up': { en: ['Leaning back as the hands draw in.', 'Draw in and push with the arms only.'], fr: ['Se pencher vers l\'arrière quand les mains reviennent.', 'Ramener et pousser avec les bras seulement.'] },
    'cross-hands': { en: ['Stooping as the arms go down.', 'Circle the arms only down to the waist.'], fr: ['Se courber quand les bras descendent.', "Descendre les bras seulement jusqu'à la taille."] },
    closing: { en: ['Ending abruptly.', 'Take two extra breaths before moving on.'], fr: ['Finir trop vite.', 'Prendre deux respirations de plus avant de passer à autre chose.'] },
    holdtree: { en: ['Arms too high, shoulders tired.', 'Hold the arms at belly height, or rest the hands.'], fr: ['Les bras trop hauts, les épaules fatiguées.', 'Tenir les bras à la hauteur du ventre, ou poser les mains.'] },
    'warm-hands': { en: ['Pressing on the eyes.', 'Rest the warm hands on the belly.'], fr: ['Appuyer sur les yeux.', 'Poser les mains chaudes sur le ventre.'] }
  };
  TC.sheetJSON = function (kind, arg, progress, opts) {
    var S = TC.compose(kind, arg, progress || {}, opts || {}), fr = TC.lang === 'fr', seen = {};
    return JSON.stringify({ title: S.title, minutes: Math.max(1, Math.round(S.secs / 60)), chair: S.chair, sits: S.sits, steps: S.steps.map(function (s, i) {
      var m = TC.moveFor(s), l = L[s.id][fr ? 'fr' : 'en'], k = s.id + (s.side || ''), again = seen[k]; seen[k] = 1;
      return { n: i + 1, id: s.id, seated: !!s.seated, name: s.label && s.label !== 'new' ? s.label : m.name, zh: m.zh || '', time: TC.mmss(s.secs), say: again ? [] : m.steps, tip: again ? '' : m.tip || '', both: !!m.both && !s.side,
        watch: again ? '' : l[0], easier: again ? '' : l[1], instead: s.instead ? (fr ? TC.FR.moves[s.instead].name : TC.MOVE[s.instead].name) : '', why: s.instead ? TC.why(s.instead) : '' };
    }) });
  };
  var hc = {};
  TC.moveHash = function (id, seated) {
    var k = id + (seated ? '+' : '');
    if (hc[k]) return hc[k];
    var words = ['en', 'fr'].map(function (l) { var m = TC.moveFor({ id: id, seated: seated }, l); return [m.name, m.steps, m.tip, seated ? '' : m.gentleTip]; });
    var t = JSON.stringify([words, TC.keysFor(id, seated).map(function (q) { return [q.d, q.p, q.s, q.b || '', !!q.mir]; })]), a = 0x811c9dc5, b = 0x1234567;
    for (var i = 0; i < t.length; i++) { a = Math.imul(a ^ t.charCodeAt(i), 16777619); b = Math.imul(b ^ t.charCodeAt(i), 2246822519) + i | 0; }
    return (hc[k] = (a >>> 0).toString(16) + (b >>> 0).toString(16));
  };
})();
