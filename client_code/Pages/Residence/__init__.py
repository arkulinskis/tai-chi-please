import json
import re

import anvil.js
from anvil import *
from anvil.js import window

from ._anvil_designer import ResidenceTemplate
from ... import lifetime, router, state, tc

SESSIONS = [("Ten minutes on a chair", "seated/10"), ("Five minutes on a chair", "seated/5"), ("Morning flow, 7 minutes", "morning/7"),
            ("Morning flow, 15 minutes", "morning/15"), ("Lymph flow", "lymph"), ("Morning qigong", "qigong")]
LATE = 10  # a session still starts up to this many minutes after its time (the screen was off, another one was running)


class Residence(ResidenceTemplate):
    """#residence, open to everyone: the television in the common room. Setup (position, language, the week) and then the big
    screen: clock and next session, sessions start by the clock while the page is open, one step at a time in letters that
    read from 5 metres, a slower teacher and voice, no menus. Esc (or leaving full screen) goes back to the setup.
    The week lives in this browser and, for members, in the account (one time a week is free, the week is lifetime access).
    A reload or a power cut comes straight back to the big screen (residence.on). No server is needed while it runs."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        state.heading(self.setup_title, 1)
        self.beat.interval = 0
        self.player, self._screen, self._warned, self._since = None, None, "", 0
        tc.progress()  # brings a member's settings into this browser
        self.idle.visible = self.run.visible = self.stopped_box.visible = False
        if tc._get("residence.chair", None) is None:
            tc._set("residence.chair", True)
        self.stopped.show_for(keep=False)
        self.stopped.set_event_handler("go_on", self._go_on)
        self.stopped.set_event_handler("finish", self._to_idle)
        self.slots.add_event_handler("x-remove", self._remove)
        anvil.js.get_dom_node(self.time_box).setAttribute("type", "time")
        self._setup()
        if tc._get("residence.on", False):
            self._open()

    # ---------------------------------------------------------------- setup
    def _week(self):
        return list(tc.prefs().get("timetable") or [])

    def _name(self, what):
        return next((tc.t(a) for a, b in SESSIONS if b == what), what)

    def _setup(self):
        chair, fr = bool(tc._get("residence.chair", True)), tc.lang() == "fr"
        for b, on in ((self.sit_button, chair), (self.stand_button, not chair), (self.en_button, not fr), (self.fr_button, fr)):
            b.role = ["seg", "on"] if on else ["seg"]
            state.set_control_attr(b, "aria-pressed", "true" if on else "false")
        day = self.day_box.selected_value
        self.day_box.items = [(str(window.TC.dayName(i)), i) for i in range(7)]
        self.day_box.selected_value = day if day is not None else json.loads(window.TC.nowParts())["day"]
        what = self.what_box.selected_value
        self.what_box.items = [(tc.t(a), b) for a, b in SESSIONS]
        self.what_box.selected_value = what or "seated/10"
        rows = self._week()
        self.slots.items = [{"i": i, "when": "%s %s" % (window.TC.dayName(s["day"]), window.TC.hmText(s["time"])), "what": self._name(s["what"])} for i, s in enumerate(rows)]
        self.no_slots.visible = not rows
        self.paid_line.visible = bool(lifetime.badge())
        self.paid_line.text = "One time a week is free. The whole week is part of lifetime access: one payment of $%g for the residence, no subscription." % lifetime.status().get("price", 29)

    @handle("sit_button", "click")
    def sit_button_click(self, **event_args):
        tc._set("residence.chair", True)
        self._setup()

    @handle("stand_button", "click")
    def stand_button_click(self, **event_args):
        tc._set("residence.chair", False)
        self._setup()

    @handle("en_button", "click")
    def en_button_click(self, **event_args):
        tc.set_lang("en")
        self._setup()

    @handle("fr_button", "click")
    def fr_button_click(self, **event_args):
        tc.set_lang("fr")
        self._setup()

    def _save(self, rows):
        rows = sorted(rows, key=lambda s: (s["day"], s["time"]))
        if state.me():
            if not state.call("save_prefs", {"timetable": rows}):
                return
        p = tc.prefs()
        p["timetable"] = rows
        tc._set("prefs", p)
        self._setup()

    @handle("add_button", "click")
    def add_button_click(self, **event_args):
        t, rows = (self.time_box.text or "").strip(), self._week()
        if not re.match(r"^([01]\d|2[0-3]):[0-5]\d$", t):
            state.toast("Give the time as HH:MM.", "error")
            return
        slot = {"day": self.day_box.selected_value, "time": t, "what": self.what_box.selected_value}
        if slot in rows:
            return
        if len(rows) >= 1 and not lifetime.gate("The whole week on the big screen"):
            return
        self._save(rows + [slot])

    def _remove(self, i=0, **event_args):
        rows = self._week()
        rows.pop(i)
        self._save(rows)

    # ---------------------------------------------------------------- the big screen
    @handle("open_button", "click")
    def open_button_click(self, **event_args):
        self._open()

    def _open(self):
        self._screen = window.TC.screen(anvil.js.report_exceptions(self._close))
        tc._set("residence.on", True)
        self.setup.visible = False
        self._keep()
        self._to_idle()

    def _close(self):
        """Esc, or full screen was left: back to the setup, everything quiet."""
        tc._set("residence.on", False)
        self._stop_player()
        self.beat.interval = 0
        self.idle.visible = self.run.visible = self.stopped_box.visible = False
        self.setup.visible = True
        if self._screen is not None:
            self._screen.close()
            self._screen = None
        self._setup()

    def _compose(self, what):
        kind, _, arg = what.partition("/")
        return tc.compose(kind, arg, {}, bool(tc._get("residence.chair", True)), True)

    def _keep(self):
        """Every line of the week's sessions is fetched now and kept on this device, so a network drop changes nothing."""
        lines: list = []
        for what in sorted({s["what"] for s in self._week()} | {self._default()}):
            lines += list(window.TC.sessionLines(window.JSON.parse(json.dumps(self._compose(what)))))
        window.TC.voice.keep(lines)

    def _default(self):
        rows = self._week()
        return rows[0]["what"] if rows else "seated/10"

    def _stop_player(self):
        if self.player is not None:
            self.player.stop()
            self.player = None

    def _to_idle(self, **event_args):
        self._stop_player()
        self.run.visible = self.stopped_box.visible = False
        self.idle.visible = True
        self.scene.seated = bool(tc._get("residence.chair", True))
        self.scene.move = "clouds"
        self._warned = ""
        self.beat.interval = 1
        self._tick()

    def _due(self, now):
        """(the slot to start now or None, the next slot, minutes until it)"""
        did = tc._get("residence.did", []) or []
        start, nxt, best = None, None, 9 ** 9
        for s in self._week():
            at = int(s["time"][:2]) * 60 + int(s["time"][3:])
            tag = "%s %s" % (now["date"], s["time"])
            late = now["mins"] - at
            if s["day"] == now["day"] and 0 <= late < LATE and tag not in did:
                start = dict(s, tag=tag)
            wait = ((s["day"] - now["day"]) % 7) * 1440 - late
            if wait < 0 or (wait == 0 and tag in did):
                wait += 7 * 1440
            if wait < best:
                best, nxt = wait, s
        return start, nxt, best

    @handle("beat", "tick")
    def beat_tick(self, **event_args):
        self._tick()

    def _tick(self):
        now = json.loads(window.TC.nowParts())
        if self.stopped_box.visible:
            self._since += 1
            if self._since > 300:  # nobody touched the screen for five minutes
                self._to_idle()
            return
        if not self.idle.visible:
            return
        start, nxt, wait = self._due(now)
        if start is not None:
            tc._set("residence.did", ((tc._get("residence.did", []) or []) + [start["tag"]])[-20:])
            self._play(start["what"])
            return
        self.clock.text = str(window.TC.hmText(now["hm"]))
        self.day_text.text = tc.day_name(now["date"])
        if nxt is None:
            self.next_text.text = self._name(self._default())
        elif wait <= 1:
            self.next_text.text = "%s begins in one minute" % self._name(nxt["what"]) if tc.lang() != "fr" else "%s : on commence dans une minute" % self._name(nxt["what"])
            if self._warned != nxt["time"]:
                self._warned = nxt["time"]
                window.TC.voice.rate = 0.85
                window.TC.voice.say(window.TC.cue("soon"))
        else:
            when = str(window.TC.hmText(nxt["time"]))
            if wait >= 1440 or nxt["day"] != now["day"]:
                when = "%s %s" % (window.TC.dayName(nxt["day"]), when)
            self.next_text.text = "%s %s, %s" % (tc.t("Next:"), when, self._name(nxt["what"]))
        ctx = window.TC.audioCtx()
        self.hint.visible = not (self._screen is not None and self._screen.isFull() and ctx and ctx.state == "running")

    @handle("now_button", "click")
    def now_button_click(self, **event_args):
        if self._screen is not None:
            self._screen.full()
        self._play(self._default())

    def _play(self, what):
        self._stop_player()
        self.idle.visible = False
        self.run.visible = True
        S = self._compose(what)
        self.title.text = S["title"]
        state.heading(self.title, 1)
        nodes = {k: self.dom_nodes[k] for k in ("stage", "bar", "panel", "ctl", "left")}
        report = anvil.js.report_exceptions
        prefs = dict(tc.prefs(), voice=True, bell=True, music=True, wind=False, trails=False)
        hooks = {"done": report(self._done), "stopped": report(self._stopped), "toast": report(lambda m: None), "pref": report(lambda k, v: None)}
        self.player = window.TC.player(nodes, window.JSON.parse(json.dumps(S)), window.JSON.parse(json.dumps(prefs)), hooks, {"big": True})
        self.player.begin()

    def _stopped(self, text):
        self.run.visible = False
        self.stopped_box.visible = True
        self._since = 0

    def _go_on(self, **event_args):
        if self.player is None:
            return
        self.stopped_box.visible = False
        self.run.visible = True
        self.player.goOn()

    def _done(self, text):
        """The end: the closing words play over the clock."""
        old, self.player = self.player, None
        self._to_idle()
        self.player = old

    @handle("", "hide")
    def _on_hide(self, **event_args):
        self.leave()

    def leave(self):
        self.beat.interval = 0
        self._stop_player()
        if self._screen is not None:
            self._screen.close()
            self._screen = None
