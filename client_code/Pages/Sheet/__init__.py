import json

from anvil import *
from anvil.js import window

from ._anvil_designer import SheetTemplate
from ... import router, state, tc

SESSIONS = [("Ten minutes on a chair", "seated/10"), ("Five minutes on a chair", "seated/5"), ("Morning flow, 3 minutes", "morning/3"), ("Morning flow, 7 minutes", "morning/7"),
            ("Morning flow, 15 minutes", "morning/15"), ("Lymph flow", "lymph"), ("Morning qigong", "qigong"), ("All Eight Brocades", "brocades"), ("The whole 24-step form", "full24")]


class Sheet(SheetTemplate):
    """#sheet/<kind>/<arg>[/chair]: one session on paper for whoever leads a group: what to say, common mistakes, an easier
    option for every move (tc-lead.js), in English or French. Prints black on white from any colour mode."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        state.heading(self.title, 1)
        state.set_control_attr(self.what_box, "aria-label", "Session")
        kind = args[0] if args else "seated"
        arg = args[1] if len(args) > 1 and args[1] != "-" else ("10" if not args else "")
        self._what, self._chair = kind + ("/" + arg if arg else ""), "chair" in args[2:3]
        self._draw()

    def _draw(self):
        kind, _, arg = self._what.partition("/")
        S = json.loads(window.TC.sheetJSON(kind, arg, tc.progress(), {"chair": self._chair}))
        items = [(tc.t(a), b) for a, b in SESSIONS]
        if self._what not in [b for a, b in items]:
            items.insert(0, (S["title"], self._what))
        self.what_box.items, self.what_box.selected_value = items, self._what
        self.pos_seg.visible = not S["sits"]
        fr = tc.lang() == "fr"
        for b, on in ((self.stand_button, not self._chair), (self.sit_button, self._chair), (self.en_button, not fr), (self.fr_button, fr)):
            b.role = ["seg", "on"] if on else ["seg"]
            state.set_control_attr(b, "aria-pressed", "true" if on else "false")
        self.title.text = S["title"]
        self.meta.text = ("Feuille pour animer un groupe · environ %d minutes · %s" % (S["minutes"], "sur une chaise" if S["chair"] else "debout") if fr
                          else "Sheet for a group leader · about %d minutes · %s" % (S["minutes"], "on a chair" if S["chair"] else "standing"))
        self.checked.text = tc.review_line(S["steps"])[0]
        self.steps.items = [dict(s, instead_of="Remplace" if fr else "Instead of") for s in S["steps"]]
        at = [kind, arg or "-"] + (["chair"] if self._chair else [])
        state.set_attr(self.back_link, "href", router.href("session", *at))
        router.replace("sheet", *at)

    @handle("what_box", "change")
    def what_box_change(self, **event_args):
        self._what = self.what_box.selected_value
        self._draw()

    @handle("stand_button", "click")
    def stand_button_click(self, **event_args):
        self._chair = False
        self._draw()

    @handle("sit_button", "click")
    def sit_button_click(self, **event_args):
        self._chair = True
        self._draw()

    @handle("en_button", "click")
    def en_button_click(self, **event_args):
        tc.set_lang("en")
        self._draw()

    @handle("fr_button", "click")
    def fr_button_click(self, **event_args):
        tc.set_lang("fr")
        self._draw()

    @handle("print_button", "click")
    def print_button_click(self, **event_args):
        window.print()
