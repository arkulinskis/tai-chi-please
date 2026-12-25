from anvil import *

from ._anvil_designer import ProgramTemplate
from ... import lifetime, router, state, tc


def program_rows(leave_out=""):
    """Every program as a LinkRow item (this page and Practice)."""
    rows, lock = [], lifetime.badge()
    for p in tc.programs():
        if p["id"] == leave_out:
            continue
        n, done = len(p["days"]), len(tc.program_done(p["id"]))
        rows.append({"href": router.href("program", p["id"]), "seal": p["zh"][:1], "name": p["name"], "line": p["line"],
                     "count": "%d of %d" % (done, n) if done else state.plural(n, "morning"), "share": float(done) / n if done else None,
                     "badge": "" if p["free"] else lock})
    return rows


class Program(ProgramTemplate):
    """#program/<id>: a plan, one morning at a time. The teacher shows the move the chosen morning is about; every
    morning is a node you can open; Begin starts #session/program/<id>.<morning>. Nothing is ever missed: the next
    morning is simply the first one not done yet. Paid programs: morning 1 is open to everyone."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        self.p = tc.program(args[0] if args else "") or tc.programs()[0]
        tc.progress()  # brings a member's settings (the mornings done) into this browser
        self.title.text, self.line.text = self.p["name"], self.p["line"]
        state.heading(self.title, 1)
        self._done = tc.program_done(self.p["id"])
        self._lock = bool(lifetime.badge()) and not self.p["free"]
        self.others.items = program_rows(self.p["id"])
        n = int(args[1]) if len(args) > 1 and args[1].isdigit() else tc.program_next(self.p["id"]) or 1
        self._show(max(1, min(len(self.p["days"]), n)))

    def _show(self, n):
        d, total = self.p["days"][n - 1], len(self.p["days"])
        self.n = n
        self.day_title.text = d["t"]
        state.heading(self.day_title, 2)
        self.day_n.text = "Morning %d of %d, about %d minutes" % (n, total, d["minutes"])
        self.day_why.text = d["why"]
        self.day_moves.text = ", ".join(d["moves"]) + "."
        self.stage.seated = d["seated"]
        self.stage.move = d["show"]
        self.stage.label = "The teacher showing " + tc.move(d["show"])["name"]
        state.set_attr(self.begin_link, "href", router.href("session", "program", "%s.%d" % (self.p["id"], n)))
        self.begin_text.text = "Practise again" if n in self._done else "Begin morning %d" % n
        self.lock_note.visible = self._lock and n > 1
        self.lock_note.text = "Morning 1 is free. The rest is part of lifetime access."
        self.progress.text = "%d of %d mornings done" % (len(self._done), total) if self._done else "Take the mornings at your own pace. A day off changes nothing."
        self.nodes.items = [{"n": i + 1, "t": x["t"], "done": i + 1 in self._done, "on": i + 1 == n, "lock": self._lock and i > 0, "host": self}
                            for i, x in enumerate(self.p["days"])]

    def pick(self, n):
        key = state.focus_key()
        self._show(n)
        state.refocus(self.nodes, key)
