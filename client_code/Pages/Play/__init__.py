import json

import anvil.js
from anvil import *
from anvil.js import window

from ._anvil_designer import PlayTemplate
from ... import router, state, tc


class Play(PlayTemplate):
    """#play/<stop> (gate-1 ... moon-5), #play/daily (today's flow) and #play/free: full screen, for anyone. The whole page is the engine
    TC.play (theme/assets/tc-play.js); this Form gives it the settings and the path, and keeps what was practised."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        self._progress = tc.progress()  # first: it also brings a member's settings and path into this browser
        what = args[0] if args else "daily"
        if what not in ("daily", "free") and not window.TC.pathOpen(window.JSON.parse(json.dumps(tc.path())), what):
            what = str(window.TC.pathNow(window.JSON.parse(json.dumps(tc.path())))) or "daily"  # an unknown or closed stop: the one that is next
            router.replace("play", what)
        self._what, self.player = str(what), None

    @handle("", "show")
    def _on_show(self, **event_args):
        if self.player is None:
            self._start()

    def _start(self):
        p = tc.prefs()
        opts = {"what": self._what, "seated": bool(p.get("chair")), "prefs": p, "path": tc.path(), "place": str(window.UI.store.get("play.place", "pond"))}
        hooks = {"done": anvil.js.report_exceptions(self._done), "leave": anvil.js.report_exceptions(self._leave), "pref": anvil.js.report_exceptions(self._pref)}
        self.player = window.TC.play(self.dom_nodes["host"], window.JSON.parse(json.dumps(opts)), hooks)

    def _pref(self, k, v):
        tc.set_prefs({str(k): bool(v)})

    def _done(self, text):
        """A flow was practised: the journal first, then the path. The page is told what both hold now."""
        saved = tc.finish_play(json.loads(str(text)))
        if self.player is not None:
            self.player.saved(json.dumps(saved))

    def _leave(self, where):
        where = str(where)
        if where == "again":
            self.leave()
            self._start()
        elif where == "signup":
            router.go("auth", "signup")
        elif where == "path":
            router.go("path")
        else:
            router.go("play", where)

    @handle("", "hide")
    def _on_hide(self, **event_args):
        self.leave()

    def leave(self):
        """The router calls this when another page opens: camera, sound, clock and teacher stop."""
        if self.player is not None:
            self.player.stop()
            self.player = None
