from anvil import *

from ._anvil_designer import SlotRowTemplate


class SlotRow(SlotRowTemplate):
    """One time in a residence's week. item = {when, what, i}; raises "x-remove" on the panel with i."""

    def __init__(self, **properties):
        super().__init__(**properties)
        self.when.text, self.what.text = self.item["when"], self.item["what"]

    @handle("remove_button", "click")
    def remove_button_click(self, **event_args):
        self.parent.raise_event("x-remove", i=self.item["i"])
