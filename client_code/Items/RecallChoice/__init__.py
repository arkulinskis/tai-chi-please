from anvil import *

from ._anvil_designer import RecallChoiceTemplate


class RecallChoice(RecallChoiceTemplate):
    """One answer in "What comes next?". item = a step of the form + {k: 1..3, right, host: the page}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        i = self.item
        self.k.text, self.name.text, self.zh.text = str(i["k"]), i["name"], i["zh"]
        self.thumb.seed = 3 + i["n"]
        self.thumb.label = ""
        self.thumb.mirror = i["side"] == 2
        self.thumb.move = i["id"]

    def pick_click(self, event):
        self.item["host"].picked(self)

    def mark(self, how):
        self.card.classes[how] = True
