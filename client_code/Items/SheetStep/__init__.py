from anvil import *
from anvil.js import window

from ._anvil_designer import SheetStepTemplate
from ... import state, tc


class SheetStep(SheetStepTemplate):
    """One step of the group leader's sheet: what to say, what to look out for, an easier option (TC.sheetJSON)."""

    def __init__(self, **properties):
        super().__init__(**properties)
        i = self.item
        state.heading(self.name, 2)
        self.n.text, self.name.text, self.time.text = str(i["n"]), i["name"], i["time"] + (" · " + tc.t("both sides") if i["both"] else "")
        self.instead.visible = bool(i["instead"])
        self.instead.text = "%s %s. %s" % (i["instead_of"], i["instead"], i["why"])
        self.body.visible = bool(i["say"])
        for t in i["say"]:
            li = window.document.createElement("li")
            li.textContent = t
            self.dom_nodes["say"].appendChild(li)
        self.watch.text, self.easier.text = i["watch"], i["easier"]
