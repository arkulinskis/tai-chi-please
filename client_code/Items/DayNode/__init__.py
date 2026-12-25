from anvil import *

from ._anvil_designer import DayNodeTemplate
from ... import state


class DayNode(DayNodeTemplate):
    """One morning of a program. item = {n, t, done, on, lock, host: the page}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        i = self.item
        self.n.text = str(i["n"])
        for c in ("done", "on", "lock"):
            self.node.classes[c] = bool(i[c])
        state.set_attr(self.node, "aria-pressed", "true" if i["on"] else "false")
        state.set_attr(self.node, "data-key", str(i["n"]))
        state.set_attr(self.node, "aria-label", "Morning %d, %s%s%s" % (i["n"], i["t"], ", done" if i["done"] else "", ", lifetime access" if i["lock"] else ""))

    def pick_click(self, event):
        self.item["host"].pick(self.item["n"])
