from anvil import *

from ._anvil_designer import JoinRowTemplate


class JoinRow(JoinRowTemplate):
    """A join that slipped in a round of "What comes next?". item = {n, a, b, cue}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        i = self.item
        self.names.text = "%d. %s, then %d. %s" % (i["n"], i["a"], i["n"] + 1, i["b"])
        self.cue.text = i["cue"]
