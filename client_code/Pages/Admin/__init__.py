import anvil.js
from anvil import *
from anvil.js import window

from ._anvil_designer import AdminTemplate
from ... import state, tc
from ...Dialogs.LifetimeSales import LifetimeSales

TABS = ["overview", "practice", "instructor", "feedback", "users", "demo"]


class Admin(AdminTemplate):
    """#admin/<tab>: overview numbers, the old feedback inbox, users (admin / active switches) and the demo data.
    Each tab is its own address, so the browser's back button works."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        self.tab = args[0] if args and args[0] in TABS else "overview"
        self._filter = "new"
        parts = {"overview": self.overview_part, "practice": self.practice_part, "instructor": self.instructor_part, "feedback": self.feedback_part,
                 "users": self.users_part, "demo": self.demo_part}
        tabs = {"overview": self.tab_overview, "practice": self.tab_practice, "instructor": self.tab_instructor, "feedback": self.tab_feedback,
                "users": self.tab_users, "demo": self.tab_demo}
        for name in TABS:
            parts[name].visible = name == self.tab
            tabs[name].classes["on"] = name == self.tab
        self.feedback_panel.add_event_handler("x-changed", self._feedback_changed)
        self.i_rows.add_event_handler("x-changed", self._review_removed)
        getattr(self, "_" + self.tab)()

    # ---- overview
    def _overview(self):
        d = state.call("admin_overview")
        self.s_users.text, self.s_admins.text = str(d["users"]), str(d["admins"])
        self.s_admins_label.text = "admin" if d["admins"] == 1 else "admins"
        self.s_feedback.text, self.s_items.text = str(d["feedback_new"]), str(d["sessions"])
        self.demo_line.text = "Demo data is %s (%d demo people). Manage it in the Demo data tab." % (
            d["demo"]["state"], d["demo"]["counts"].get("users", 0))

    @handle("sales_button", "click")
    def sales_button_click(self, **event_args):
        alert(LifetimeSales(), buttons=[], role="app-dialog", large=True)

    # ---- practice (this app's own tab)
    def _practice(self):
        d = state.call("admin_practice_stats")
        lift = d.get("lift")
        self.p_stats.items = [
            {"n": d["today"], "label": "sessions in the last 24 hours"}, {"n": d["week"], "label": "sessions this week"},
            {"n": d["people_week"], "label": "people practising this week"}, {"n": d["minutes_week"], "label": "minutes this week"},
            {"n": "-" if lift is None else ("+" if lift > 0 else "") + str(lift), "label": "average mood lift"},
            {"n": "%s / %s" % (d["real"], d["total"]), "label": "real sessions / all (incl. demo)"}]
        self.p_moves.items = [{"name": (tc.move(m[0]) or {"name": m[0]})["name"], "n": m[1]} for m in d["top_moves"]]
        self.p_kinds.items = [{"name": tc.kind(k[0]).get("title") or k[0], "n": k[1]} for k in d["kinds"]]
        self.p_days.items = d["per_day"]
        self.p_imports.text = "%s sessions were done before signing up and moved into accounts." % d["guest_imports"]

    # ---- instructor checks (server: Reviews.py)
    def _instructor(self):
        tc.forget_reviews()
        have, live = {r["key"]: r for r in state.call("get_move_reviews")}, tc.reviews()
        rows = []
        for m in tc.moves():
            forms = [""] if m["cat"] == "seated" or window.TC.chairMove(m["id"]) != m["id"] else ["", "+"]
            for f in forms:
                key = m["id"] + f
                r = have.get(key)
                note = "Not yet checked" if r is None else "%s, %s, %s" % (r["name"], r["qualification"], r["day"])
                if r is not None and key not in live:
                    note = "Lapsed: the move changed after " + note
                rows.append({"key": key, "name": m["name"] + (" (on a chair)" if f else ""), "note": note, "has": r is not None, "ok": key in live,
                             "fingerprint": str(window.TC.moveHash(m["id"], bool(f)))})
        self.i_rows.items = rows
        self.i_count.text = "%d of %d checked" % (len([r for r in rows if r["ok"]]), len(rows))
        if not self.i_day.text:
            anvil.js.get_dom_node(self.i_day).setAttribute("type", "date")
            self.i_day.text = tc.today()

    @handle("i_all", "click")
    def i_all_click(self, **event_args):
        rows = self.i_rows.get_components()
        on = not all(getattr(r, "ticked")() for r in rows)
        for r in rows:
            getattr(r, "tick")(on)

    @handle("i_save", "click")
    def i_save_click(self, **event_args):
        items = [getattr(r, "mark")() for r in self.i_rows.get_components() if getattr(r, "ticked")()]
        r = state.call("admin_save_reviews", {"name": self.i_name.text, "qualification": self.i_qual.text, "day": self.i_day.text,
                                              "consent": bool(self.i_consent.checked), "items": items})
        if r:
            state.toast("Recorded for %s" % state.plural(r["count"], "move"), "ok")
            self._instructor()

    def _review_removed(self, **event_args):
        self._instructor()

    # ---- feedback
    def _feedback(self):
        d = state.call("list_feedback", None)
        self._fb = d
        items = [i for i in d["items"] if self._filter == "all" or i["status"] == self._filter]
        self.feedback_panel.items = items
        self.no_feedback.visible = not items
        labels = {"new": "New", "read": "Read", "done": "Done", "all": "All"}
        for key, el in (("new", self.f_new), ("read", self.f_read), ("done", self.f_done), ("all", self.f_all)):
            n = len(d["items"]) if key == "all" else d["counts"].get(key, 0)
            el.text = "%s (%d)" % (labels[key], n)
            el.role = ["seg", "on"] if key == self._filter else ["seg"]

    def _set_filter(self, value):
        self._filter = value
        self._feedback()

    @handle("f_new", "click")
    def f_new_click(self, **event_args):
        self._set_filter("new")

    @handle("f_read", "click")
    def f_read_click(self, **event_args):
        self._set_filter("read")

    @handle("f_done", "click")
    def f_done_click(self, **event_args):
        self._set_filter("done")

    @handle("f_all", "click")
    def f_all_click(self, **event_args):
        self._set_filter("all")

    def _feedback_changed(self, **event_args):
        self._feedback()

    # ---- users
    def _users(self, query=None):
        d = state.call("list_users", query or None)
        self.users_panel.items = d["users"]
        self.users_count.text = state.plural(d["total"], "person", "people")

    @handle("search_box", "pressed_enter")
    def search_box_pressed_enter(self, **event_args):
        self._users(self.search_box.text)

    @handle("search_button", "click")
    def search_button_click(self, **event_args):
        self._users(self.search_box.text)

    # ---- demo data
    def _demo(self):
        d = state.call("admin_overview")["demo"]
        counts = ", ".join("%s %s" % (v, k) for k, v in d["counts"].items())
        self.demo_status.text = "Status: %s · %s" % (d["state"], counts)
        self.demo_load_button.text = "Reload demo data" if d["state"] == "loaded" else "Load demo data"

    @handle("demo_load_button", "click")
    def demo_load_button_click(self, **event_args):
        if confirm("Demo people and content are added (any old demo rows are replaced).", title="Load the demo data?",
                   buttons=[("Cancel", False), ("Load", True)], role="app-dialog"):
            if state.call("demo_load"):
                state.toast("Done", "ok")
                self._demo()

    @handle("demo_remove_button", "click")
    def demo_remove_button_click(self, **event_args):
        if confirm("Every demo row is deleted. Real data stays.", title="Remove the demo data?",
                   buttons=[("Cancel", False), ("Remove", True)], role="app-dialog"):
            if state.call("demo_remove"):
                state.toast("Done", "ok")
                self._demo()
