import json

import anvil.js
import anvil.server
from anvil import *
from anvil.js import window

from ._anvil_designer import TogetherTemplate
from ... import lifetime, router, state, tc

CHOICES = [("Morning flow, 7 minutes", "morning/7"), ("Morning flow, 15 minutes", "morning/15"), ("Ten minutes on a chair", "seated/10"),
           ("Lymph flow", "lymph"), ("Morning qigong", "qigong")]


class Together(TogetherTemplate):
    """#together (make a link), #together/new/<kind>/<arg>[/chair] (a link for that session), #together/<code> (join).
    Every home plays the same session on the same second (server: Family.py; the clock: TC.player's room mode). First
    names only, no video between homes. A home that stops or closes leaves on its own; the others go on."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        state.heading(self.door_title, 1)
        self.beat.interval = 0
        self.player, self.room, self._token, self._code, self._busy, self._sure = None, None, "", "", False, False
        self._clock = window.TC.serverClock()
        self._left = False
        self.stopped.set_event_handler("go_on", self._go_on)
        self.stopped.set_event_handler("finish", self._finish)
        self.stopped.set_event_handler("leave", self._quit)
        self.run.visible = self.stopped_box.visible = self.lobby.visible = self.ended.visible = False
        me = state.me()
        self.first_box.text = tc._get("together.name", "") or ((me.get("name") or "").split(" ")[0] if me else "")
        prefs = tc.prefs()
        self._chair = bool(prefs.get("chair"))
        if args and args[0] != "new":
            self._guest(args[0])
            return
        self._host = True
        items = [(tc.t(a), b) for a, b in CHOICES]
        if len(args) > 1:
            mine = "/".join([args[1]] + [a for a in args[2:3] if a != "-"])
            self._chair = "chair" in args[3:4] or self._chair
            if mine not in [b for a, b in items]:
                S = tc.compose(args[1], args[2] if args[2:3] and args[2] != "-" else "", {}, False)
                items.insert(0, (S["title"], mine))
            self.what_box.items, self.what_box.selected_value = items, mine
        else:
            self.what_box.items, self.what_box.selected_value = items, "seated/10" if self._chair else "morning/7"
        self._position()

    # ---------------------------------------------------------------- the door: make a link, or join one
    @handle("what_box", "change")
    def _position(self, **event_args):
        self.pos_seg.visible = not str(self.what_box.selected_value).startswith("seated")
        for b, on in ((self.stand_button, not self._chair), (self.sit_button, self._chair)):
            b.role = ["seg", "on"] if on else ["seg"]
            state.set_control_attr(b, "aria-pressed", "true" if on else "false")

    @handle("stand_button", "click")
    def stand_button_click(self, **event_args):
        self._chair = False
        self._position()

    @handle("sit_button", "click")
    def sit_button_click(self, **event_args):
        self._chair = True
        self._position()

    def _guest(self, code):
        self._host, self._code = False, code
        self.pick_box.visible = False
        kept = tc._get("together." + code, "")
        if kept:  # this home was here already (the page was reloaded): straight back in
            r = state.call_quiet("together_poll", code, kept)
            look = state.call_quiet("together_look", code) if r and r.get("ok") else None
            if r and r.get("ok") and look and look.get("ok"):
                self._token = kept
                self._enter(look["session"], r["room"])
                return
        r = anvil.server.call("together_look", code)
        if not r.get("ok"):
            self._gone(r.get("error"))
            return
        S = self._compose(r["session"])
        self.door_title.text = "%s invites you to practise" % r["host"] if r["host"] else "You are invited to practise"
        self.door_line.text = "%s, about %d minutes. It starts in every home at the same moment. No camera, no microphone, no account." % (S["title"], max(1, round(S["secs"] / 60.0)))
        self.go_button.text = "Join"
        self.go_button.role = ["btn", "btn-primary", "btn-lg", "ic-check"]

    def _compose(self, session):
        return json.loads(window.TC.roomSession(session["kind"], session["arg"], json.dumps(session["steps"])))

    @handle("go_button", "click")
    def go_button_click(self, **event_args):
        window.TC.unlockAudio()
        name = (self.first_box.text or "").strip()
        if self._host:
            kind, _, arg = str(self.what_box.selected_value).partition("/")
            S = tc.compose(kind, arg, tc.progress(), self._chair, tc.prefs().get("gentle"))
            if kind == "brocades" and not lifetime.gate("All Eight Brocades"):
                return
            r = state.call("together_create", name, kind, arg, S["steps"])
        else:
            r = state.call("together_join", self._code, name)
        if not r:
            return
        tc._set("together.name", name)
        if self._host:
            self._code = r["code"]
            router.replace("together", self._code)
        self._token = r["token"]
        tc._set("together." + self._code, self._token)
        self._enter(r["session"], r["room"])

    def _enter(self, session, room):
        self.S = self._compose(session)
        self.door_title.text = self.S["title"]
        self.door_line.text = "About %d minutes" % max(1, round(self.S["secs"] / 60.0))
        self.pick_box.visible = self.name_box.visible = False
        self.lobby.visible = True
        self.link_text.text = window.location.origin + window.location.pathname + router.href("together", self._code)
        state.set_control_attr(self.link_text, "readonly", "readonly")
        state.set_control_attr(self.link_text, "aria-label", "The link for your family")
        self._show(room)
        self.beat.interval = 2

    @handle("share_button", "click")
    def share_button_click(self, **event_args):
        done = window.TC.share(tc.t("Practise tai chi with me, at the same moment, each at home:"), self.link_text.text)
        if done == "copied":
            state.toast("Link copied. Send it to your family.", "ok")
        elif not done:
            state.toast("Copy the link from the box and send it.", "error")

    @handle("start_button", "click")
    def start_button_click(self, **event_args):
        window.TC.unlockAudio()
        self._set("run", 0)

    # ---------------------------------------------------------------- the room
    def _ask(self, fn, *args):
        """One call that also reads the server's clock. None when the network is away (the session plays on)."""
        sent = self._clock.begin()
        try:
            r = anvil.server.call_s(fn, self._code, self._token, *args)
        except Exception:
            return None
        if self._left:
            return None
        if r.get("ok") and r.get("room"):
            self._clock.end(sent, r["room"]["now"])
            self._sure = fn == "together_set"
            self._show(r["room"])
        elif not r.get("ok"):
            self._gone(r.get("error"))
        return r

    @handle("beat", "tick")
    def beat_tick(self, **event_args):
        if self._busy or not self._token:
            return
        self._busy = True
        try:
            self._ask("together_poll")
        finally:
            self._busy = False

    def _set(self, action, pos):
        r = self._ask("together_set", str(action), float(pos))
        if r is None and not self._left:
            state.toast("No connection just now. Try again in a moment.", "error")

    def _show(self, room):
        was, self.room = self.room, room
        if was is None or was["homes"] != room["homes"]:
            self.homes.items = room["homes"]
            self.who.text = " · ".join(h["name"] for h in room["homes"] if h["here"])
        if room["state"] == "wait" or self.stopped_box.visible:
            return
        if self.player is None and self.lobby.visible:
            self._play()
        if self.player is not None:
            self._sync()

    def _sync(self):
        r = self.room
        if self.player is None or r is None:
            return
        self.player.sync(window.JSON.parse(json.dumps({"state": r["state"], "pos": r["pos"], "t0": r["t0"]})), self._clock.shift(), self._sure)

    def _play(self):
        self.door.visible = self.lobby.visible = False
        self.run.visible = True
        self.title.text = self.S["title"]
        state.heading(self.title, 1)
        nodes = {k: self.dom_nodes[k] for k in ("stage", "bar", "panel", "ctl", "left")}
        report = anvil.js.report_exceptions
        hooks = {"done": report(self._done), "toast": report(lambda m: state.toast(str(m))), "pref": report(lambda k, v: tc.set_prefs({str(k): bool(v)})),
                 "stopped": report(self._stopped), "room": report(self._set)}
        self.player = window.TC.player(nodes, window.JSON.parse(json.dumps(self.S)), window.JSON.parse(json.dumps(tc.prefs())), hooks, {"room": True})
        self.player.begin()

    def _stopped(self, text):
        self.stopped.show_for(keep=True)
        self.run.visible = False
        self.stopped_box.visible = True
        window.scrollTo(0, 0)

    def _go_on(self, **event_args):
        if self.player is None:
            return
        self.stopped_box.visible = False
        self.run.visible = True
        self.player.goOn()
        self._sync()

    def _finish(self, **event_args):
        if self.player is None:
            return
        self.stopped_box.visible = False
        self.player.finish()

    def _quit(self, **event_args):
        self.leave()
        router.go("home" if state.me() else "practice")

    @handle("leave_button", "click")
    def leave_button_click(self, **event_args):
        self._quit()

    def _done(self, text):
        d = json.loads(str(text))
        names = [h["name"] for h in (self.room or {}).get("homes", []) if not h["me"]]
        if (d["data"].get("minutes") or 0) >= 0.5:
            tc.log(d["data"])
        self.leave(silent=True)
        self.run.visible = False
        self.door.visible = self.ended.visible = True
        self.lobby.visible = self.pick_box.visible = self.name_box.visible = False
        self.door_title.text = "Well done, all of you." if names else "Well done."
        self.door_line.text = ("You practised with %s. " % ", ".join(names) if names else "") + "The link has ended and the names are deleted."
        window.scrollTo(0, 0)

    def _gone(self, why):
        self.leave()
        self.run.visible = self.stopped_box.visible = False
        self.door.visible = self.ended.visible = True
        self.lobby.visible = self.pick_box.visible = self.name_box.visible = False
        self.door_title.text = "This link has ended"
        self.door_line.text = "A link lasts three hours, or until everyone has left. Ask for a new one, or make your own."

    @handle("", "hide")
    def _on_hide(self, **event_args):
        self.leave()

    def leave(self, silent=False):
        """Another page opens, or the session is over: this home's name goes, the others go on."""
        if self._left:
            return
        self._left = True
        self.beat.interval = 0
        if self.player is not None and not silent:
            self.player.stop()
            self.player = None
        if self._token:
            tc._set("together." + self._code, "")
            code, token = self._code, self._token
            window.setTimeout(lambda *a: state.call_quiet("together_leave", code, token), 0)  # the next page doesn't wait for it
