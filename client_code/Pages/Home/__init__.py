import datetime
import json

import anvil.server
from anvil import *
from anvil.js import window

from ._anvil_designer import HomeTemplate
from ... import router, state, tc


class Home(HomeTemplate):
    """#home ("Today"), members only: greeting + start (length from prefs), the week and its rhythm (3, 5 or 7
    mornings, never a streak to lose), today's flow, the garden, what is next (move, program, drill), recent sessions, the morning circle, the daily calendar reminder.
    Moves sessions done as a guest into the account on the first visit after signing up."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        try:
            tc.import_guest()
        except Exception as e:
            print("guest import:", e)
        d = anvil.server.call("get_today", tc.today())
        tc.remember_server_prefs(d["prefs"])
        st, p, prog = d["stats"], d["prefs"], d["progress"]
        nx = tc.next_move(prog)
        me = state.me()
        self.greeting.text = "%s, %s" % (tc.greeting(), (me.get("name") or "").split(" ")[0])
        state.heading(self.greeting, 1)
        self.day.text = tc.day_name(tc.today())
        self.thought.text = tc.thought()[0]
        today_done = bool(st.get("practiced_today"))
        self.done_badge.visible = today_done
        self.begin_text.text = "Practise again" if today_done else "Begin morning flow"
        self._len = p.get("minutes") or 15
        self._show_len()
        self.stage.trails = bool(p.get("trails"))
        self._show_pos(bool(p.get("chair")))
        self.stage.move = "holdtree" if today_done else (nx or "clouds")
        self._path, self._daily = p.get("path") or {}, tc.daily_done()
        self._days = st["days"]
        self._show_rhythm()
        if st["sessions"]:
            up = st.get("lift")
            self.sum_line.text = "%s and %d quiet minutes so far.%s" % (
                state.plural(st["sessions"], "session"), st["minutes"], " Your mood rises by %s on average." % up if up and up > 0 else "")
        else:
            self.sum_line.text = "Three quiet minutes are enough to begin."
        self.week.items = self._week(st["days"])
        recent = d.get("recent") or []
        self.recent_card.visible = bool(recent)
        self.recent.items = recent[:3]
        self.path_rows.items = self._rows(nx, prog)
        c = d["circle"]
        names = c.get("names") or []
        others = max(0, c["count"] - len(names))
        self.faces_box.visible = bool(names)
        self.faces.items = [{"letter": n[:1], "i": i} for i, n in enumerate(names[:5])]
        if c["count"]:
            who = (", ".join(names[:3]) + (" and " + state.plural(others, "other") if others else "")) if names else state.plural(c["count"], "person", "people")
            self.circle_text.text = "%s practised in the last 24 hours. %s quiet minutes together." % (who, c["minutes"])
        else:
            self.circle_text.text = "Be the first to practise this morning."
        self.circle_note.text = "Your first name shows here when you practise." if p.get("circle") else "You practise anonymously."
        self.reminder_text.text = "Add a daily %s event to your phone's calendar. It reminds you; we never message you." % p["time"]

    @handle("", "show")
    def _on_show(self, **event_args):
        js, T = window.JSON, window.TC
        T.flowCard(self.dom_nodes["flow"], js.parse(json.dumps({"kind": "daily", "days": self._days, "done": self._daily})))
        T.gardenView(self.dom_nodes["garden"], js.parse(json.dumps({"days": self._days, "parts": ["bed"]})))

    def _rows(self, nx, prog):
        """What to do beyond the morning flow: the next move, the program under way (or the first one), the drill."""
        rows = []
        now = str(window.TC.pathNow(window.JSON.parse(json.dumps(self._path))))  # "" = all thirty stops walked
        lit = int(window.TC.pathLights(window.JSON.parse(json.dumps(self._path))))
        if not now:
            rows.append({"href": "#path", "seal": "灯", "name": "The path", "line": "Every stop walked. Come back to light the rest.", "count": "%d of 90 lanterns" % lit, "share": lit / 90.0})
        else:
            stop = json.loads(window.JSON.stringify(window.TC.stop(now)))
            rows.append({"href": "#play/" + stop["id"], "seal": "灯", "name": stop["name"], "line": "Your next stop on the path", "count": "%d of 90 lanterns" % lit, "share": lit / 90.0 if lit else None})
        if nx:
            m, la = tc.move(nx), tc.learned_at()
            rows.append({"href": router.href("move", nx), "seal": m["zh"][:1], "name": m["name"], "line": "Your next move, stage " + tc.stage_of(prog)["name"],
                         "count": "%d of %d sessions" % (min(prog.get(nx, 0), la), la)})
        else:
            rows.append({"href": "#session/full24", "seal": "林", "name": "The whole form", "line": "All 24 steps learned. Flow through them.", "count": "10 min"})
        begun = [p for p in tc.programs() if tc.program_done(p["id"]) and tc.program_next(p["id"])]
        p = begun[-1] if begun else tc.programs()[0]
        n = tc.program_next(p["id"])
        if n:
            rows.append({"href": router.href("program", p["id"]), "seal": p["zh"][:1], "name": p["name"], "line": "Morning %d: %s" % (n, p["days"][n - 1]["t"]),
                         "count": "%d of %d" % (n - 1, len(p["days"])), "share": (n - 1.0) / len(p["days"]) if n > 1 else None})
        firm = len([1 for v in tc.drill().values() if v >= 2])
        rows.append({"href": "#recall", "seal": "记", "name": "What comes next?", "line": "Remember the order of the form", "count": "%d of 23 joins" % firm})
        return rows

    def _show_rhythm(self):
        t = tc.prefs().get("rhythm") or 5
        for n, b in ((3, self.rh3), (5, self.rh5), (7, self.rh7)):
            b.role = ["seg", "on"] if n == t else ["seg"]
            state.set_control_attr(b, "aria-pressed", "true" if n == t else "false")
        self.rhythm_line.text = tc.rhythm_line(self._days)

    def _rhythm(self, n):
        tc.set_prefs({"rhythm": n})
        self._show_rhythm()

    @handle("rh3", "click")
    def rh3_click(self, **event_args):
        self._rhythm(3)

    @handle("rh5", "click")
    def rh5_click(self, **event_args):
        self._rhythm(5)

    @handle("rh7", "click")
    def rh7_click(self, **event_args):
        self._rhythm(7)

    def _week(self, days):
        today = datetime.date.today()
        monday = today - datetime.timedelta(days=today.weekday())
        out = []
        for i in range(7):
            dd = monday + datetime.timedelta(days=i)
            key = dd.isoformat()
            name = str(window.Date(key + "T12:00:00").toLocaleDateString([], {"weekday": "short"}))
            out.append({"day": dd.day, "name": name, "on": key in days, "today": dd == today})
        return out

    def _show_len(self):
        for m, b in ((3, self.len3), (7, self.len7), (15, self.len15), (25, self.len25)):
            b.role = ["seg", "on"] if m == self._len else ["seg"]
            state.set_control_attr(b, "aria-pressed", "true" if m == self._len else "false")
        state.set_attr(self.begin_link, "href", router.href("session", "morning", self._len))

    def _show_pos(self, chair):
        for b, on in ((self.stand_button, not chair), (self.sit_button, chair)):
            b.role = ["seg", "on"] if on else ["seg"]
            state.set_control_attr(b, "aria-pressed", "true" if on else "false")
        self.stage.seated = chair

    @handle("stand_button", "click")
    def stand_button_click(self, **event_args):
        tc.set_prefs({"chair": False})
        self._show_pos(False)

    @handle("sit_button", "click")
    def sit_button_click(self, **event_args):
        tc.set_prefs({"chair": True})
        self._show_pos(True)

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

    @handle("ics_button", "click")
    def ics_button_click(self, **event_args):
        tc.download_reminder()
        state.toast("Open the downloaded file to add the daily reminder", "ok")

