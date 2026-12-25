from anvil import *

from ._anvil_designer import LinkRowTemplate
from ... import state


class LinkRow(LinkRowTemplate):
    """An open row that leads somewhere: a seal, a name with a line, a count, maybe a badge.
    item = {href, seal, name, line, count, badge, share?: 0..1 (a thin progress line)}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        i = self.item
        state.set_attr(self.row, "href", i["href"])
        self.seal.text, self.name.text, self.line.text, self.count.text = i["seal"], i["name"], i["line"], i["count"]
        self.badge.text, self.badge.visible = i.get("badge") or "", bool(i.get("badge"))
        self.bar.visible = i.get("share") is not None
        if self.bar.visible:
            state.set_attr(self.bar, "style", "--share:%.3f" % i["share"])
