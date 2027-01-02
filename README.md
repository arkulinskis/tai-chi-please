# Tai Chi Please

A gentle morning practice in a bamboo forest: guided tai chi, qigong and lymphatic self-massage sessions with an animated 3D teacher, a learning path through the 24-step Yang form, and a practice journal. Anyone can do a session without signing up; an account keeps the journal, streak and path on every device. Built on [Anvil](https://anvil.works).

- **App repo:** github.com/arkulinskis/tai-chi-please (branch `master`). Anvil pulls `master`.
- **Live:** https://taichiplease.arvifun.com

## What it does

Keep this list current: it is the first thing read before every change.

**The teacher:** a small 3D figure in a tai chi outfit (jade jacket, gold sash, hair bun, calm closed eyes), in real 3D
(three.js, `theme/assets/tc-nd.js`; the SVG drawing stays as the first frame, the stills and the fallback without WebGL).
Poses are keyframes (pelvis, waist turn, hand and foot targets); arms and legs are solved with inverse kinematics, the
scene is projected with an orbiting camera and depth-sorted. Drag to look around; front / side / back / three-quarter views;
facing you the teacher is a mirror image, seen from behind they stand the way you do, so left is always the learner's left; 0.5x / 0.75x speed; golden hand trails. It stands in a bamboo forest backdrop (morning sun and mist in light
mode, moonlit grove in dark mode, swaying stalks).

**For everyone (no account needed):**
- **Landing:** the teacher cycling through form moves in an open forest (front / side / back buttons), "A morning in the forest"
  (pick one of five moments, standing or on a chair), the order drill, the programs, the lymph section, FAQ, the live "N people practised today" badge. Main button: a 7-minute session now.
- **Practice** (`#practice`): Morning flow 3/7/15/25 min (warm-up, qigong, lymph self-massage, your next form move, stillness),
  Lymph flow (9 min), Morning qigong (5 of the Eight Brocades), Form practice, the whole 24-step form, Build your own
  (pick any moves), and the morning thought (a Taoist / tai chi line that changes daily).
- **The path, with your camera** (2027-01-02, free, no account; `#path`, `#play/<stop>`): six 3D places x five stops of 1 to 3 minutes. Your own
  arms appear as lines of light over the teacher's; together they turn gold, flowers open, lanterns light (3 a stop, 90 in all). MediaPipe on
  the device, forgiving judge (`tc-match.js`). Without a camera everything opens too: each new day back at a stop lights one more lantern.
- **Free play** (`#play/free`): no teacher; the figure is you (camera, mouse or finger), the garden answers slow hands, and sixteen moves are
  recognised and named.
- **Reasons to come back** (never a streak to lose): Today's flow (`#play/daily`, another one each day, tomorrow's is announced), a garden that
  grows one plant per day practised (today's is a bud that opens tomorrow, a rare one every 7th), 21 letters from Wen (one per day practised),
  "the first time / today" brushstrokes of the way the hands went (on the device only), a calendar reminder.
- **On a chair** (free, round 2): every session, program and move seated, with one remembered switch (Standing / On a chair) on the
  session page, Practice, Today, Landing and each move; `/chair` at the end of an address asks for it once. Own poses and words
  (`tc-chair.js`: TC.CHAIR, keysFor, moveFor); a move with no safe seated form is replaced by a named other one ("Instead of ...").
- **French** (round 2; button "Français", also in the session, sheet and big screen): all wording and voice, Québec, vous (`tc-fr.js`);
  pages stay English in the code and `tc-words.js` translates them as they are drawn (`TC.missing()` lists what is still English).
  Admin and the legal pages are English.
- **Stop when it hurts** (round 2): a safety line before Begin, Stop always on screen (or Esc), then Components/Stopped: go on, finish,
  or when to get medical help (Canada.ca and Québec.ca links). Nothing about the reason is asked or kept.
- **The teacher faces me / has their back to me** (round 2): remembered; words and voice change hands on the second side.
- **Camera check** (round 2, off by default; `tc-cam.js`): MediaPipe pose on the device, few cues, says when it can't tell. Nothing is sent.
- **Practise with family** (`#together`; Pages/Together, `server_code/Family.py`): one link, up to 6 homes, the same session on the same
  second, first names only, no video; the link and the names are deleted after 3 hours or when everyone has left.
- **For a residence** (`#residence`; Pages/Residence, `tc-screen.js`): big screen with a clock, sessions that start by a weekly timetable,
  slow voice, no menus, Esc leaves; the clips of the week stay on the device. One weekly time is free, the whole week is lifetime access.
- **Sheet for a group leader** (`#sheet/<kind>/<arg>[/chair]`; Pages/Sheet, `tc-lead.js`): what to say, what to look out for, an easier
  option per move, English or French, printable.
- **Checked by an instructor** (round 2; Admin, Instructor; `Reviews.py`): every move says "Not yet checked by an instructor" until an admin
  records a real person's check (name, qualification, date, consent). It lapses by itself when the move's words or poses change (TC.moveHash).
- **Same time tomorrow** (done screen): one calendar file for tomorrow, made on the device.
- **Programs** (`#program/<id>`; TC.PROGRAMS): First seven mornings and Seven mornings on a chair (free), The 24 steps in eight
  weeks (40), Eight Brocades (21), Quiet feet (14) (lifetime access from morning 2). No dates, so nothing is ever missed.
- **What comes next?** (`#recall`; Pages/Recall): the order of the form, join by join, with a body cue for each of the 23 joins;
  the first two sections are free, the rest is lifetime access. **All Eight Brocades** (`#session/brocades`, lifetime access).
- **Lifetime access:** one payment ($29, `server_code/lifetime_config.py`); everything is open until a Stripe key is set.
- **Session player** (`#session/...`, full screen): intro with "how do you feel?" and sound settings; the teacher performs each
  step while its instruction lights up; breathing orb (follows the move's in/out breath, or a natural 4-in / 5-out rhythm);
  spoken guidance (a natural recorded voice: every line pre-recorded with the open-source Kokoro model, played in a queue so
  no line is cut off; welcome, each step once, "other side", the tip, then gentle breath cues), a singing-bowl bell between steps (Web Audio), optional forest wind sound; screen wake
  lock; segmented progress bar; prev / pause / next, view and speed; space and arrow keys. Done screen: a red "好" seal,
  minutes, moves, mornings this week, the grove growing a stalk, "how do you feel now?", a journal note. Form moves show a small
  "Feet first" footprint map in the step panel.
- **Morning postcard** (done screen, guests too, 2026-11-20): "Make a postcard" paints a 1080 x 1350 picture on the device
  (TC.postcard: the bamboo stage with the teacher in the move of the day, the 好 seal, today's thought, the grove,
  "N mornings", "Try a 7-minute morning: <address>"); Share (phone share sheet with the image), Save image, Copy link
  (`#session/morning/7`). First name only when ticked (members). No server, no tables.
- **Gentle today** (2026-11-20; session intro, Move page, Profile; saved like the other settings): the teacher stands
  taller (stance at most half as deep), kicks only to about knee height, leans less; sessions swap the heel drop
  (Bouncing on the toes) for quiet standing; 8 harder moves get a text-only easier version; "Keep a chair beside you, and
  stop if anything hurts." A FAQ line on the landing page.
- **Learn** (`#learn`): Your path (the 24-step form in six stages: Seed, Shoot, Stalk, Node, Leaf, Grove; a move is learned
  after 3 sessions), All moves (48, by category, each with a still of its most telling moment), The 24 steps (the form in
  order), Lymph guide (body map with numbered points on the teacher, the order, four rules, who should ask a doctor first).
- **Move** (`#move/<id>`): one move up close, steps lighting up with the animation, Chinese name + pinyin, form step numbers,
  breath badge, "Practise it, 3 minutes", previous / next. **Feet first** (form moves, 2026-11-20): a top-down footprint map
  under the stage (numbered prints where the feet rest, the weighted foot filled = "full", the free one outlined = "empty",
  a dot for the weight, "Weight: 70% on the L foot"), following the teacher live and swapping sides with the view. **Flow / One
  step at a time**: the teacher pauses before each new step; Next step or Space goes on. **Gentle today** switch.
- **Guests:** sessions are kept in the browser (grove, streak and path work); they move into the account on sign-up.
- Sign-up / sign-in, the feedback form, Privacy & Terms (`#legal`).

**For members:**
- **Today** (`#home`): greeting + morning thought, start button with the preferred length, the week with a chosen rhythm
  (3, 5 or 7 mornings; no streak to lose), the grove (one bamboo stalk per morning over 4 weeks), next move, program and drill,
  the morning circle (count of people who practised in 24 h, first names only of those who opted in), the daily calendar
  reminder (.ics download), recent sessions.
- **Journal** (`#journal`): stats, month calendar of mornings, every session with feeling before -> after and a note;
  edit or delete.
- **Profile:** practice settings (length, morning time, voice, bell, forest sound, on a chair, trails, show my first name in the
  morning circle), the calendar reminder, name, appearance, password reset.

**For admins** (`#admin`; your admin email (App Secret `admin_emails`) becomes an admin on first sign-in):
- **Practice:** sessions in the last 24 h / week, people this week, minutes, average mood lift, most practised moves, kinds
  of session, the last 14 days, sessions imported from guests.
- **Feedback inbox:** New / Read / Done, private notes.
- **Users:** search, make admin, disable an account.
- **Demo data:** six fictional early risers with a month of sessions (some this morning), so the circle and stats are alive; remove or reload it.

## Setting it up in Anvil (once)

1. In the Anvil editor: **Create app → Clone from GitHub**, and paste `https://github.com/arkulinskis/tai-chi-please`.
2. **Users** service: email + password and "Continue with Google", sign-up allowed (already set in `anvil.yaml`; check it).
3. Open the app in the editor. If it shows a **Schema Mismatch** alert, choose **"The schema of the source code is correct"** so Anvil creates the tables.
4. **Run** it and sign up with **your admin email** (App Secret `admin_emails`) straight away (that account becomes the admin).
5. **Publish** (Publish → public URL, or your own domain).

<!-- libraries:start -->
## Libraries and outside services

What this project uses besides its own code. Generated by `APP_MAKER/tools/libraries.py`; to change it, edit `APP_MAKER/libraries/catalog.py` and re-run the script.

| Name | How it gets in | Used here for |
|---|---|---|
| [Arkvital music library (ArkMusic)](https://arkvital-media.addanapp.workers.dev) | Outside web service | Background music: the user's licensed Audiio tracks, streamed from our own Cloudflare R2 bucket by a small shared player. |
| [YouTube embeds](https://developers.google.com/youtube/player_parameters) | Outside web service | Plays a YouTube video inside the page (the privacy-friendlier youtube-nocookie address). |
| [Google Fonts](https://fonts.google.com) | Loaded from a CDN | Noto Serif SC, Nunito Sans, Shippori Mincho B1 |

**Built into the browser:** Canvas 2D, Web Audio API, Web Share, Screen Wake Lock, localStorage, Clipboard, File downloads (Blob).

**Anvil platform:** Anvil, Anvil Data Tables, Anvil JS bridge (anvil.js), Anvil Secrets, Anvil Users, Anvil Email, Anvil Google service, Anvil HTTP, Anvil timezones (anvil.tz).

**Build and test tools (not shipped):** Kokoro text-to-speech, NumPy, axe-core, Node.js, Headless Chrome (DevTools Protocol), PyYAML, soundfile.

<!-- libraries:end -->

## Working on it

See `.claude/skills/taichiplease/SKILL.md`. In short:

```
python -I tools/check.py --ui                    # syntax, server tests, headless UI tests → ALL CHECKS PASSED
python -I tools/preview/devserver.py 8765        # the app on in-memory data: http://localhost:8765/  (?as=ana#home, ?as=admin#admin)
python tools/deploy.py                           # dry run (needs PyYAML, so no -I)
python tools/deploy.py --push "Message"          # deploy: commit + push to GitHub, Anvil pulls it
```

## Project layout

```
web/            the interface: core.js/core.css (shared engine + design tokens), app.js (header, footer), pages/*.html
                pages/_figure.html (3D teacher + bamboo stage + sound), _moves.html (all content), _state.html (shared helpers)
client_code/    Main.py (the only Anvil form: bridge to the server, sign-in), legal.py
server_code/    common.py, Accounts.py, Feedback.py, Admin.py, DemoData.py, legal_server.py, Practice.py (sessions, journal, prefs, circle)
assets/         icon.svg + generated PNG icons, pictures (served at _/theme/<name>)
tools/          sync_to_anvil.py (settings + table schema), deploy.py, check.py, preview/ (dev server, UI tests, screenshots), testing/
```
