from anvil import *

from ._anvil_designer import ReviewRowTemplate
from ... import state


class ReviewRow(ReviewRowTemplate):
    """Admin, Instructor: one move form with its check. item = {key, name, note, has, ok, fingerprint}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        self.box.text, self.note.text = self.item["name"], self.item["note"]
        self.row.classes["ok"] = self.item["ok"]
        self.remove_button.visible = self.item["has"]

    def mark(self):
        return {"key": self.item["key"], "fingerprint": self.item["fingerprint"]}

    def ticked(self):
        return bool(self.box.checked)

    def tick(self, on):
        self.box.checked = on

    @handle("remove_button", "click")
    def remove_button_click(self, **event_args):
        if state.call("admin_remove_review", self.item["key"]):
            self.parent.raise_event("x-changed")
