import random

import anvil.js
from anvil import *
from anvil.js import window

from ._anvil_designer import RecallTemplate
from ... import lifetime, router, state, tc

FREE_SETS = 2      # the first two sections are open to everyone
CORRECT, FIRM = 3, 2   # a join goes 0..3; from 2 on it counts as remembered


class Recall(RecallTemplate):
    """#recall: "What comes next?", a drill for the order of the 24-step form. The teacher performs a step, you say
    which one follows, and the teacher flows into it while a line explains what in the body joins the two.
    #recall/<section> (seed, shoot ... grove), #recall/all (the whole form), #recall/shaky (joins not firm yet).
    Keys: 1, 2, 3 choose; Enter or the right arrow goes on. How firmly each of the 23 joins sits is kept in the
    prefs ("drill"), in this browser for guests."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        self._keys = anvil.js.report_exceptions(self._key)
        self._changes, self._asked, self._first = {}, [], 0
        self._answered, self._listening = True, False
        self.set = args[0] if args else ""
        self.links = self._links_of(self.set)
        self.chooser.visible = not self.links
        self.round.visible = bool(self.links)
        self.finish.visible = False
        if self.links:
            self._pos = -1
            state.heading(self.question, 1)
            state.live(self.feedback)
        else:
            self._choose()

    # ---------------------------------------------------------------- choosing a section
    def _links_of(self, name):
        if name == "all":
            return list(range(1, 24))
        if name == "shaky":
            return self._shaky()
        s = next((x for x in tc.catalog()["link_sets"] if x["key"] == name), None)
        return list(range(s["from"], s["to"] + 1)) if s else []

    def _shaky(self):
        d = tc.drill()
        weak = [i for i in range(1, 24) if str(i) in d and d[str(i)] < FIRM]
        return sorted(weak, key=lambda i: (d[str(i)], i))[:8]

    def _choose(self):
        d = tc.drill()
        window.TC.chain(self.dom_nodes["chain"], self._js(d), {})
        firm = len([1 for v in d.values() if v >= FIRM])
        self.chain_note.text = ("%d of 23 joins sit firmly." % firm if d else
                                "The form is 24 steps and 23 joins. The joins are the hard part, so practise them on their own.")
        locked = lifetime.badge()
        rows = []
        for i, s in enumerate(tc.catalog()["link_sets"]):
            n = s["to"] - s["from"] + 1
            ok = len([1 for k in range(s["from"], s["to"] + 1) if d.get(str(k), 0) >= FIRM])
            rows.append({"href": router.href("recall", s["key"]), "seal": tc.catalog()["stages"][i]["zh"], "name": s["name"],
                         "line": "Steps %d to %d" % (s["from"], s["to"] + 1), "count": "%d of %d joins" % (ok, n),
                         "badge": locked if i >= FREE_SETS else ""})
        rows.append({"href": router.href("recall", "all"), "seal": "廿", "name": "The whole form", "line": "All 23 joins, start to finish",
                     "count": "%d of 23 joins" % firm, "badge": locked})
        shaky = self._shaky()
        if shaky:
            rows.append({"href": router.href("recall", "shaky"), "seal": "复", "name": "Your shaky joins",
                         "line": "Only the ones that slipped lately", "count": state.plural(len(shaky), "join"), "badge": locked})
        self.sections.items = rows

    @staticmethod
    def _js(d):
        return window.JSON.parse("{%s}" % ",".join('"%d":%d' % (int(k), int(v)) for k, v in d.items()))

    # ---------------------------------------------------------------- a round
    @handle("", "show")
    def _on_show(self, **event_args):
        if not self.links or self._listening:
            return
        window.document.addEventListener("keydown", self._keys)
        self._listening = True
        window.setTimeout(anvil.js.report_exceptions(self._begin), 0)  # after the page is up: the offer dialog must not hold back the router

    def _begin(self):
        if not self._listening:
            return
        if self.set not in [s["key"] for s in tc.catalog()["link_sets"][:FREE_SETS]] and not lifetime.gate("What comes next? for the whole form"):
            router.replace("recall")
            router.show()
            return
        self._next()

    @handle("", "hide")
    def _on_hide(self, **event_args):
        self.leave()

    def leave(self):
        if self._listening:
            window.document.removeEventListener("keydown", self._keys)
            self._listening = False
        self._save()

    def _save(self):
        changes, self._changes = self._changes, {}
        tc.save_drill(changes)

    def _teach(self, n):
        """The teacher performs step n, flowing out of whatever is on show."""
        fig = self.stage.fig
        if fig is not None:
            fig.setKeys(window.TC.formKeys(n))
            fig.play()
        step = tc.form_step(n)
        self.cap_n.text = str(n)
        self.cap_name.text, self.cap_zh.text = step["name"], step["zh"]

    def _next(self):
        self._pos += 1
        if self._pos >= len(self.links):
            self._finish()
            return
        link = self.links[self._pos]
        jumped = self._pos == 0 or self.links[self._pos - 1] != link - 1
        if jumped:
            self._teach(link)
        self._link, self._answered, self._missed = link, False, False
        self.count.text = "%d of %d" % (self._pos + 1, len(self.links))
        self.feedback.visible = self.go_button.visible = False
        right = tc.form_step(link + 1)
        self.choices.items = [dict(s, k=i + 1, host=self, right=s["n"] == right["n"]) for i, s in enumerate(self._options(link, right))]
        self._chain(link)

    def _options(self, link, right):
        """The right step and two believable others. A step that would also be true is left out: the single whip comes
        twice, once before the clouds and once before the high pat."""
        now = tc.form_step(link)
        steps = [tc.form_step(n) for n in range(1, 25)]
        true_too = {steps[s["n"]]["name"] for s in steps[:-1] if s["name"] == now["name"]}
        pool = [s for s in steps if s["name"] not in true_too and s["name"] != now["name"]]
        pool.sort(key=lambda s: abs(s["n"] - right["n"]) + random.random() * 6)
        out, names = [right], {right["name"]}
        for s in pool:
            if s["name"] not in names:
                out.append(s)
                names.add(s["name"])
            if len(out) == 3:
                break
        random.shuffle(out)
        return out

    def _chain(self, at):
        d = dict(tc.drill())
        d.update({str(k): v for k, v in self._changes.items()})
        opts = {"at": at}
        if self.set not in ("all", "shaky"):
            opts.update({"from": self.links[0], "to": self.links[-1]})
        window.TC.chain(self.dom_nodes["round_chain"], self._js(d), opts)

    def picked(self, row):
        """A choice was pressed (Items/RecallChoice)."""
        if self._answered:
            return
        link = self._link
        cue = tc.catalog()["links"][link - 1]
        self.feedback.visible = True
        if not row.item["right"]:
            row.mark("no")
            self._missed = True
            self.feedback.text = "That is step %d. A hint: %s" % (row.item["n"], cue)
            return
        self._answered = True
        row.mark("yes")
        old = tc.drill().get(str(link), 0)
        self._changes[link] = 0 if self._missed else min(CORRECT, old + 1)
        self._first += 0 if self._missed else 1
        self._asked.append((link, self._missed))
        self.feedback.text = cue
        self._teach(link + 1)
        self._chain(link + 1)
        self.go_button.text = "Next join" if self._pos + 1 < len(self.links) else "See how it went"
        self.go_button.visible = True

    @handle("go_button", "click")
    def go_button_click(self, **event_args):
        if self._answered:
            self._next()

    def _key(self, event):
        if not self._listening or not self.round.visible or event.repeat or event.ctrlKey or event.metaKey or event.altKey:
            return
        k = str(event.key)
        if k in ("1", "2", "3") and not self._answered:
            rows = self.choices.get_components()
            if len(rows) >= int(k):
                self.picked(rows[int(k) - 1])
        elif self._answered and (k == "ArrowRight" or (k == "Enter" and str(event.target.tagName) not in ("BUTTON", "A"))):
            event.preventDefault()
            self._next()

    # ---------------------------------------------------------------- how it went
    def _finish(self):
        self._save()
        self.round.visible, self.finish.visible = False, True
        n = len(self._asked)
        self.f_title.text = "%d of %d from memory." % (self._first, n)
        state.heading(self.f_title, 1)
        missed = [link for link, miss in self._asked if miss]
        self.f_line.text = ("Every join held. The next step is to feel them: practise the section standing up." if not missed else
                            "These are the joins to look at again. A join holds after two clean answers.")
        self.f_missed.items = [{"a": tc.form_step(i)["name"], "b": tc.form_step(i + 1)["name"], "n": i,
                                "cue": tc.catalog()["links"][i - 1]} for i in missed]
        ids = []
        for i in (missed or self.links):
            for s in (tc.form_step(i)["id"], tc.form_step(i + 1)["id"]):
                if s not in ids:
                    ids.append(s)
        state.set_attr(self.f_practise, "href", router.href("session", "custom", ",".join(ids[:8])))
        window.TC.chain(self.dom_nodes["f_chain"], self._js(tc.drill()), {})

    @handle("again_button", "click")
    def again_button_click(self, **event_args):
        router.show()
