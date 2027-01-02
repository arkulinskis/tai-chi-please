from anvil import *

from ._anvil_designer import PracticeTemplate
from ... import lifetime, router, state, tc
from ..Program import program_rows


class Practice(PracticeTemplate):
    """#practice, open to everyone: the morning flow (3/7/15/25 minutes, the length is remembered), sessions on a
    chair, the lymph flow, qigong, the Eight Brocades, the programs, the order drill, form practice, the whole 24-step form, build your own (Dialogs/BuildSession), learn first, a thought."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        state.heading(self.title, 1)
        progress = tc.progress()
        nx = tc.next_move(progress)
        nx_name = tc.move(nx)["name"] if nx else "the whole form"
        self.lead.text = ("%s. Arrive, loosen up, help the lymph flow, learn your next tai chi move (%s), and finish in "
                          "stillness." % (tc.greeting(), nx_name))
        self.guest_note.visible = not state.me()
        n = len(tc.learned(progress))
        lock = lifetime.badge()
        self.ways.items = [
            {"href": "#play/free", "seal": "游", "name": "Free play", "line": "No steps: move slowly, and the garden answers your hands", "count": ""},
            {"href": "#path", "seal": "灯", "name": "The path", "line": "Six places, thirty short stops, a teacher who sees you through the camera", "count": "1 to 3 min"},
            {"href": "#session/seated/10", "seal": "坐", "name": "Ten minutes on a chair", "line": "Shoulders, waist, breath and cloud hands, made for sitting", "count": "10 min"},
            {"href": "#session/seated/5", "seal": "歇", "name": "Five minutes at the desk", "line": "Shoulders, waist and cloud hands without standing up", "count": "5 min"},
            {"href": "#session/lymph", "seal": "淋", "name": "Lymph flow", "line": "The full self-massage, neck to legs, with deep breathing", "count": "9 min"},
            {"href": "#session/qigong", "seal": "气", "name": "Morning qigong", "line": "Five of the Eight Brocades, framed by standing practice", "count": "8 min"},
            {"href": "#session/brocades", "seal": "八", "name": "All Eight Brocades", "line": "The complete set in its traditional order", "count": "12 min", "badge": lock},
            {"href": "#session/form", "seal": "拳", "name": "Form practice", "line": state.plural(n, "move") + " learned, plus the one you are learning" if n else "Only tai chi, starting with the first moves", "count": "10 min"},
            {"href": "#session/full24", "seal": "廿", "name": "The whole 24-step form", "line": "Start to finish, for when you know it", "count": "10 min"},
            {"href": "#recall", "seal": "记", "name": "What comes next?", "line": "Remember the order of the form, join by join", "count": "3 min"},
            {"href": "#together", "seal": "家", "name": "Practise with family", "line": "One link, and every home starts the same session together", "count": ""},
            {"href": "#residence", "seal": "院", "name": "For a residence", "line": "A big, slow picture for the common room, on a weekly timetable", "count": ""},
            {"href": "#learn", "seal": "学", "name": "Learn a move first", "line": "Any move from every angle, slowly", "count": "%d moves" % len(tc.moves())}]
        self.programs.items = program_rows()
        self.thought.text, self.thought_by.text = tc.thought()
        self.stage.move = nx or "clouds"
        self.stage.label = "The teacher demonstrating " + nx_name
        self._len = tc.prefs().get("minutes") or 15
        self._chair = bool(tc.prefs().get("chair"))
        self._show_len()
        self._show_pos()

    def _show_pos(self):
        for b, on in ((self.stand_button, not self._chair), (self.sit_button, self._chair)):
            b.role = ["seg", "on"] if on else ["seg"]
            state.set_control_attr(b, "aria-pressed", "true" if on else "false")
        self.stage.seated = self._chair

    @handle("stand_button", "click")
    def stand_button_click(self, **event_args):
        self._chair = bool(tc.set_prefs({"chair": False}).get("chair"))
        self._show_pos()

    @handle("sit_button", "click")
    def sit_button_click(self, **event_args):
        self._chair = bool(tc.set_prefs({"chair": True}).get("chair"))
        self._show_pos()

    def _show_len(self):
        for m, b in ((3, self.len3), (7, self.len7), (15, self.len15), (25, self.len25)):
            b.role = ["seg", "on"] if m == self._len else ["seg"]
            state.set_control_attr(b, "aria-pressed", "true" if m == self._len else "false")
        state.set_attr(self.begin_link, "href", router.href("session", "morning", self._len))

    def _pick(self, m):
        self._len = m
        self._show_len()
        tc.set_prefs({"minutes": m})

    @handle("len3", "click")
    def len3_click(self, **event_args):
        self._pick(3)

    @handle("len7", "click")
    def len7_click(self, **event_args):
        self._pick(7)

    @handle("len15", "click")
    def len15_click(self, **event_args):
        self._pick(15)

    @handle("len25", "click")
    def len25_click(self, **event_args):
        self._pick(25)

    def build_click(self, event):
        from ...Dialogs.BuildSession import BuildSession
        ids = alert(BuildSession(), buttons=[], large=True, role="app-dialog", title="Build your own session")
        if ids:
            router.go("session", "custom", ",".join(ids))
