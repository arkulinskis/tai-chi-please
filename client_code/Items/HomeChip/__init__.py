from anvil import *

from ._anvil_designer import HomeChipTemplate


class HomeChip(HomeChipTemplate):
    """One home in a family session: a first name, dimmed while there is no sign of it. item = {name, here, me}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        self.who.text = self.item["name"]
        self.chip.classes["away"] = not self.item["here"]
        self.chip.classes["me"] = self.item["me"]
