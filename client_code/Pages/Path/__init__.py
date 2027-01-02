import json

from anvil import *
from anvil.js import window

from ._anvil_designer import PathTemplate
from ... import state, tc


class Path(PathTemplate):
    """#path, for anyone: today's flow and free play, the six places with their thirty stops and lanterns, the garden (one plant per day
    practised) and Wen's letters (one per day practised). Drawn by theme/assets/tc-map.js from tc-path.js. Guests: kept in this browser."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        state.heading(self.title, 1)
        self._progress = tc.progress()
        self._days = tc.days()
        n = int(window.TC.pathLights(window.JSON.parse(json.dumps(tc.path()))))
        self.lead.text = "%d of 90 lanterns lit." % n if n else "Six places, from the moon gate at dawn to the moon terrace at night. The first stop is open."
        self._show_pos(bool(tc.prefs().get("chair")))

    def _draw(self, name, fn, **opts):
        getattr(window.TC, fn)(self.dom_nodes[name], window.JSON.parse(json.dumps(opts)))

    @handle("", "show")
    def _on_show(self, **event_args):
        self._draw("daily", "flowCard", kind="daily", days=self._days, done=tc.daily_done())
        self._draw("free", "flowCard", kind="free")
        self._draw("map", "pathMap", path=tc.path())
        self._draw("garden", "gardenView", days=self._days, parts=["bed", "kinds"])
        self._draw("letters", "gardenView", days=self._days, parts=["letters"])

    def _show_pos(self, chair):
        for b, on in ((self.stand_button, not chair), (self.sit_button, chair)):
            b.role = ["seg", "on"] if on else ["seg"]
            state.set_control_attr(b, "aria-pressed", "true" if on else "false")

    @handle("stand_button", "click")
    def stand_button_click(self, **event_args):
        tc.set_prefs({"chair": False})
        self._show_pos(False)

    @handle("sit_button", "click")
    def sit_button_click(self, **event_args):
        tc.set_prefs({"chair": True})
        self._show_pos(True)
