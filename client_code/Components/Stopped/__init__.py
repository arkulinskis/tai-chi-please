import anvil.js
from anvil import *

from ._anvil_designer import StoppedTemplate
from ... import state


class Stopped(StoppedTemplate):
    """The kind end page after Stop: breathe, when to get medical help (general signs, official sources), then go on
    gently or finish. Nothing about pain or the reason is asked for or kept.
    Events: "go_on" (go on gently), "finish" (finish here), "leave" (leave without keeping it).
    .keep = False where there is nothing to save (big screen)."""

    def __init__(self, **properties):
        super().__init__(**properties)
        state.heading(self.title, 1)

    def show_for(self, keep=True):
        self.leave_button.visible = keep
        self.finish_button.text = "Finish here and keep it" if keep else "Finish here"
        anvil.js.window.setTimeout(lambda *a: state.control(self.finish_button).focus(), 60)  # a keyboard or a screen reader lands on this page

    @handle("on_button", "click")
    def on_button_click(self, **event_args):
        self.raise_event("go_on")

    @handle("finish_button", "click")
    def finish_button_click(self, **event_args):
        self.raise_event("finish")

    @handle("leave_button", "click")
    def leave_button_click(self, **event_args):
        self.raise_event("leave")
