import json

import anvil.js
from anvil import *
from anvil.js import window

from ._anvil_designer import SessionTemplate
from ... import lifetime, router, state, tc
from ...Dialogs.Postcard import Postcard

TOGGLES = ["voice", "bell", "wind", "music", "gentle"]


class Session(SessionTemplate):
    """#session/<kind>/<arg>[/chair], full screen, for anyone (no account needed). kind: morning/<2|3|7|15|25>, seated/<5|10>, lymph,
    qigong, brocades, program/<id>.<morning>, form, full24, move/<id>, custom/<id,id,...> (TC.compose in tc-moves.js).
    Standing / On a chair is remembered and holds for every session (/chair in the address asks for the chair once).
    Stop (always on screen, or Esc) -> Components/Stopped. Camera check: tc-cam.js, off unless switched on.
    Intro (Forms: position, teacher facing or turned away, how do you feel, settings, what's inside) -> the player (TC.player in tc-ui.js: the teacher,
    steps lighting up, breathing orb, voice + bell, forest sound, music, wake lock, keys) -> done (Forms: grove,
    feeling after, note; saved to the journal, or in this browser for guests)."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        kind = args[0] if args else "morning"
        arg = args[1] if len(args) > 1 and args[1] != "-" else ""
        self._progress = tc.progress()  # first: it also brings a member's settings into this browser
        self.prefs = tc.prefs()
        self._chair = bool(self.prefs.get("chair")) or args[2:3] == ("chair",) or list(args[2:3]) == ["chair"]
        if kind == "morning" and not arg:
            arg = str(self.prefs.get("minutes") or 15)
        if kind == "program":
            pid, _, day = arg.partition(".")
            if tc.program(pid) is None:
                pid = "first7"
            arg = "%s.%s" % (pid, day if day.isdigit() else (tc.program_next(pid) or 1))
        self._kind, self._arg = kind, arg
        self._gate = self._needs()
        self.S = self._compose()
        self.player = None
        self._logged, self._data = None, None
        self.done.visible = self.stopped_box.visible = False
        self.stopped.set_event_handler("go_on", self._go_on)
        self.stopped.set_event_handler("finish", self._finish_stopped)
        self.stopped.set_event_handler("leave", self._leave_stopped)
        self._cam = None
        self.t_cam.checked = False
        self._intro()
        self._theme_icon()

    def _compose(self):
        return tc.compose(self._kind, self._arg, self._progress, self._chair, self.prefs.get("gentle"))

    def _needs(self):
        """What lifetime access has to cover before this session may start ("" = open to everyone)."""
        if self._kind == "brocades":
            return "All Eight Brocades"
        if self._kind == "program":
            pid, _, day = self._arg.partition(".")
            p = tc.program(pid)
            if not p["free"] and int(day) > 1:
                return p["name"]
        return ""

    # ---------------------------------------------------------------- intro
    def _intro(self):
        S = self.S
        mins = max(1, int(round(S["secs"] / 60.0)))
        self.title.text = S["title"]
        state.heading(self.title, 1)
        self.intro_title.text = S["title"]
        state.heading(self.intro_title, 2)
        line = S.get("line") or tc.kind(S["kind"]).get("line") or ""
        self.intro_line.text = line
        self.intro_line.visible = bool(line) and S["kind"] not in ("move", "custom")
        self.intro_meta.text = "About %d minutes%s" % (mins, "" if state.me() else " · no account needed")
        for k in TOGGLES:
            getattr(self, "t_" + k).checked = bool(self.prefs.get(k))
        self.t_gentle.visible = not S["chair"]
        self.gentle_text.visible = bool(self.prefs.get("gentle")) and not S["chair"]
        self.cam_note.visible = bool(self.t_cam.checked)
        self.pos_seg.visible = not S["sits"]  # a sitting session is seated whatever the switch says
        self.chair_note.visible = S["chair"]
        self._segs()
        text, good = tc.review_line(S["steps"])
        self.review_text.text = text
        self.review_box.classes["ok"] = good
        at = [self._kind, self._arg or "-"] + (["chair"] if S["chair"] else [])
        state.set_attr(self.sheet_link, "href", router.href("sheet", *at))
        state.set_attr(self.family_link, "href", router.href("together", "new", *at))
        self.lang_button.text = "English" if tc.lang() == "fr" else "Français"
        rows, cur = [], None
        for s in S["steps"]:
            c = tc.move(s["id"])["cat"]
            if c != cur:
                cur = c
                rows.append({"head": c})
            rows.append({"name": s.get("label") if s.get("label") and s.get("label") != "new" else tc.move(s["id"])["name"],
                         "new": s.get("label") == "new", "instead": tc.move(s["instead"])["name"] if s.get("instead") else "", "t": tc.mmss(s["secs"])})
        self.inside.items = rows
        self.inside_summary.text = "What's inside (%s)" % state.plural(len(S["steps"]), "step")

    def _segs(self):
        back = self.prefs.get("stand") == "back"
        for b, on in ((self.stand_button, not self._chair), (self.sit_button, self._chair), (self.face_button, not back), (self.back_button, back)):
            b.role = ["seg", "on"] if on else ["seg"]
            state.set_control_attr(b, "aria-pressed", "true" if on else "false")

    def _again(self):
        """The session is put together again (other position, language or gentle mode) and the teacher starts afresh."""
        self.S = self._compose()
        self._intro()
        if self.player is not None:
            self.player.stop()
            self.player = None
            self._start_player()
            p = self.player
            if p is not None and self.feel_before.value is not None:
                p.feelBefore(self.feel_before.value)

    def _sit(self, on):
        self._chair = on
        self.prefs = tc.set_prefs({"chair": on})
        self._again()

    @handle("stand_button", "click")
    def stand_button_click(self, **event_args):
        self._sit(False)

    @handle("sit_button", "click")
    def sit_button_click(self, **event_args):
        self._sit(True)

    def _stand(self, value):
        self.prefs = tc.set_prefs({"stand": value})
        self._segs()
        if self.player is not None:
            self.player.setPref("stand", value)

    @handle("face_button", "click")
    def face_button_click(self, **event_args):
        self._stand("face")

    @handle("back_button", "click")
    def back_button_click(self, **event_args):
        self._stand("back")

    @handle("lang_button", "click")
    def lang_button_click(self, **event_args):
        tc.set_lang("en" if tc.lang() == "fr" else "fr")
        self.lang_button.text = "English" if tc.lang() == "fr" else "Français"
        if self.intro.visible:
            self._again()

    def _theme_icon(self):
        dark = bool(window.document.querySelector("html.ui-dark"))
        self.theme_button.role = ["btn", "btn-ghost", "btn-icon", "ic-sun" if dark else "ic-moon"]

    @handle("", "show")
    def _on_show(self, **event_args):
        if self.player is None and not self.done.visible and not self.stopped_box.visible:
            self._start_player()

    def _start_player(self):
        nodes = {k: self.dom_nodes[k] for k in ("stage", "bar", "panel", "ctl", "left")}
        hooks = {"done": anvil.js.report_exceptions(self._done), "toast": anvil.js.report_exceptions(self._toast),
                 "pref": anvil.js.report_exceptions(self._pref), "stopped": anvil.js.report_exceptions(self._stopped)}
        self.player = window.TC.player(nodes, window.JSON.parse(json.dumps(self.S)),
                                       window.JSON.parse(json.dumps(self.prefs)), hooks)

    @handle("", "hide")
    def _on_hide(self, **event_args):
        self.leave()

    def leave(self):
        """The router calls this when another page opens: stop the sound, the clock, the wake lock and the teacher."""
        self._cam_off()
        if self.player is not None:
            self.player.stop()
            self.player = None

    def _toast(self, msg):
        state.toast(str(msg))

    def _pref(self, k, v):
        tc.set_prefs({str(k): bool(v)})

    def _toggle(self, k):
        v = bool(getattr(self, "t_" + k).checked)
        self.prefs[k] = v
        tc.set_prefs({k: v})
        if self.player is not None:
            self.player.setPref(k, v)

    @handle("t_voice", "change")
    def t_voice_change(self, **event_args):
        self._toggle("voice")

    @handle("t_bell", "change")
    def t_bell_change(self, **event_args):
        self._toggle("bell")

    @handle("t_wind", "change")
    def t_wind_change(self, **event_args):
        self._toggle("wind")

    @handle("t_music", "change")
    def t_music_change(self, **event_args):
        self._toggle("music")

    @handle("t_gentle", "change")
    def t_gentle_change(self, **event_args):
        """Gentle today (on the intro): the teacher stands taller, kicks lower, and the heel drop leaves the session."""
        v = bool(self.t_gentle.checked)
        self.prefs = tc.set_prefs({"gentle": v})
        self._again()

    # ---------------------------------------------------------------- camera check (tc-cam.js: all on this device)
    @handle("t_cam", "change")
    def t_cam_change(self, **event_args):
        self.cam_note.visible = bool(self.t_cam.checked)
        if not self.t_cam.checked:
            self._cam_off()
            return
        self._cam = window.TC.cam(self.dom_nodes["cam"], anvil.js.report_exceptions(self._cam_step), anvil.js.report_exceptions(self._cam_ended))

    def _cam_step(self):
        return self.player.stepNow() if self.player is not None else None

    def _cam_ended(self):
        """The camera was refused, unplugged or closed from its own button."""
        self._cam = None
        self.t_cam.checked = False
        self.cam_note.visible = False

    def _cam_off(self):
        if self._cam is not None:
            self._cam.stop()
            self._cam = None

    @handle("feel_before", "change")
    def feel_before_change(self, **event_args):
        if self.player is not None:
            self.player.feelBefore(self.feel_before.value)

    @handle("begin_button", "click")
    def begin_button_click(self, **event_args):
        if self.player is None:
            return
        if self._gate and not lifetime.gate(self._gate):
            return
        self.intro.visible = False
        self.intro_ctl.visible = False
        self.lang_button.visible = False
        self.player.begin()

    @handle("theme_button", "click")
    def theme_button_click(self, **event_args):
        dark = bool(window.document.querySelector("html.ui-dark"))
        state.set_theme("light" if dark else "dark")
        self._theme_icon()

    # ---------------------------------------------------------------- leaving and finishing
    def _away(self):
        self.leave()
        router.go("home" if state.me() else "practice")

    @handle("close_button", "click")
    def close_button_click(self, **event_args):
        p = self.player
        if p is None:
            router.go("home" if state.me() else "practice")
            return
        if p.state().phase == "run":
            p.halt()
        else:
            self._away()

    def _stopped(self, text):
        """Stop was pressed: the sound is already off. The session waits behind the kind end page."""
        self._cam_off()
        self.t_cam.checked = False
        self.stopped.show_for(keep=json.loads(str(text))["practised"] >= 30)
        self.run.visible = False
        self.stopped_box.visible = True
        window.scrollTo(0, 0)

    def _go_on(self, **event_args):
        self.stopped_box.visible = False
        self.run.visible = True
        if self.player is not None:
            self.player.goOn()

    def _finish_stopped(self, **event_args):
        self.stopped_box.visible = False
        if self.player is not None:
            self.player.finish()

    def _leave_stopped(self, **event_args):
        self._away()

    def _done(self, text):
        """The player finished (or "Save and finish"): log it, then show the done screen."""
        d = json.loads(str(text))
        data, practised = d["data"], d["practised"]
        if self._kind == "program":
            data["program"] = self._arg
        self._data, self._practised = data, practised
        if (data.get("minutes") or 0) < 0.5:
            self._show_done(None, True)
            return
        self._logged, stats = tc.log(data)
        self._show_done(stats, False)

    def _show_done(self, stats, too_short):
        me = state.me()
        data = self._data or {}
        self.run.visible = False
        self.done.visible = True
        first = (me.get("name") or "").split(" ")[0] if me else ""
        self.done_title.text = "A short visit" if too_short else "Well done" + (", " + first if first else "") + "."
        state.heading(self.done_title, 1)
        self.done_line.text = "Too short to log. Even one slow breath counts, though." if too_short else tc.thought()[0]
        self.chips.visible = not too_short
        self.chip_time.text = tc.mmss(self._practised or 0) + " practised"
        self.chip_moves.text = state.plural(data.get("count") or len(data.get("moves") or []), "move")
        self.streak_chip.visible = bool(stats)
        if stats:
            r = tc.rhythm(stats.get("days"))
            self.chip_streak.text = state.plural(max(1, r["week"]), "morning") + " this week"
        self._program_done(too_short)
        self.grove_card.visible = bool(stats and stats.get("days"))
        if stats and stats.get("days"):
            self.grove.days = stats["days"]
        self.after_card.visible = not too_short
        self.postcard_card.visible = not too_short
        now = window.Date()
        self.tomorrow_time.text = "%02d:%02d" % (now.getHours(), now.getMinutes() // 5 * 5)
        anvil.js.get_dom_node(self.tomorrow_time).setAttribute("type", "time")
        self._stats = stats
        fb = data.get("feel_before")
        self.before_line.visible = bool(fb)
        self.before_line.text = "Before: " + tc.feel_name(fb) if fb else ""
        self.guest_card.visible = not me and not too_short
        self.home_link.visible = bool(me)
        self.more_link.visible = not me
        self.journal_link.visible = bool(me)
        window.scrollTo(0, 0)

    @handle("tomorrow_button", "click")
    def tomorrow_button_click(self, **event_args):
        window.TC.tomorrow((self.tomorrow_time.text or "").strip())
        state.toast("Open the downloaded file to add it to your calendar", "ok")

    def _program_done(self, too_short):
        """After a program morning: how far along it is, and the way to the next one."""
        self.program_box.visible = self._kind == "program" and not too_short
        if not self.program_box.visible:
            return
        pid = self._arg.partition(".")[0]
        p, nx = tc.program(pid), tc.program_next(pid)
        self.program_line.text = "%s: %d of %d mornings done." % (p["name"], len(tc.program_done(pid)), len(p["days"]))
        self.program_next.text = "Next time: " + p["days"][nx - 1]["t"] if nx else "The whole program is yours. Begin again whenever you like."
        state.set_attr(self.program_box, "href", router.href("program", pid))

    @handle("postcard_button", "click")
    def postcard_button_click(self, **event_args):
        data, stats, me = self._data or {}, getattr(self, "_stats", None) or {}, state.me()
        days = list(stats.get("days") or [])
        if data.get("day") and data["day"] not in days:
            days.append(data["day"])
        form_moves = [m for m in (data.get("moves") or []) if (tc.move(m) or {}).get("cat") == "form"]
        card = {"days": days, "mornings": len(days) or 1, "minutes": (self._practised or 0) / 60.0,
                "move": form_moves[-1] if form_moves else "crane", "gentle": bool(self.prefs.get("gentle")),
                "first_name": ((me.get("name") or "").split(" ")[0] if me else "")}
        alert(Postcard(card=card), title="Your morning postcard", buttons=[], role="app-dialog", large=True)

    @handle("save_button", "click")
    def save_button_click(self, **event_args):
        note = self.note_box.text or ""
        feel = self.feel_after.value
        if state.me() and self._logged:
            if state.call("update_session", self._logged, note, feel):
                state.toast("Saved to your journal", "ok")
                router.go("home")
        else:
            window.TC.local.annotate((self._data or {}).get("started"), feel, note)
            state.toast("Saved on this device", "ok")
            self.save_button.enabled = False
