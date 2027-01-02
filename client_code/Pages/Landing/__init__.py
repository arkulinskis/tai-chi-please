import json

from anvil import *
from anvil.js import window

from ._anvil_designer import LandingTemplate
from ... import lifetime, state, tc
from ..Program import program_rows

# The app's video on the Addanapp YouTube channel (APP_MAKER/youtube/manifest.json), shown in the Watch section.
YT_VIDEO = "pfUc2Z866qQ"
# The step-by-step how-to video (APP_MAKER/youtube/watch_both.py), the second frame in the Watch section.
YT_HOWTO = "yYn-HzAhAdY"
CYCLE = ["clouds", "horse-mane", "crane", "heel-kick", "single-whip", "snake-rooster"]
CYCLE_SIT = ["clouds", "horse-mane", "crane", "archer", "single-whip", "heavens"]  # on the chair: moves that keep their name

# the five moments of a morning: (standing, on a chair, camera angle)
PHASES = [("wuji", "s-arrive", 20), ("heavens", "waist", 28), ("armpits", "neck-sides", 18), ("clouds", "clouds", 24), ("holdtree", "holdtree", 40)]


class Landing(LandingTemplate):
    """#landing (also "About" for members): a live teacher cycling through six moves of the form in an open forest
    (front, side and back), the morning's arc (pick a moment, standing or on a chair), the order drill, the programs,
    the lymph section, questions, the Watch section. Static copy lives
    in the template; the hero's caption and the morning circle are set here."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        me = state.me()
        self.guest_cta.visible = not me
        self.member_cta.visible = bool(me)
        self.band_guest.visible = not me
        self.band_member.visible = bool(me)
        self.circle_box.visible = False
        self._i, self._timer, self._shown = 0, None, False
        self._tick = self._next  # one Python callable for every setTimeout
        self.dom_nodes["yt_cover"].addEventListener("click", self._play)
        self.dom_nodes["yt_cover_howto"].addEventListener("click", self._play_howto)
        self._sit = bool(tc.prefs().get("chair"))
        self._caption()
        self._phase = 0
        self._hero()
        self._show_phase()
        self.programs.items = program_rows()
        window.TC.chain(self.dom_nodes["chain"], window.JSON.parse('{"1":3,"2":3,"3":3,"4":2,"5":2,"6":1}'), {"at": 7})
        if lifetime.gate_on():
            self.free_text.text = ("The guided mornings, every session on a chair or in French, the lymph flow and all the moves are free, with no "
                                   "ads and no subscription. The long programs, the memory drill for the whole form and a residence's weekly "
                                   "timetable come with lifetime access: one payment of $%g, and they stay yours." % lifetime.status().get("price", 29))
        c = state.call_quiet("get_circle")
        if c and c.get("count"):
            self.circle_label.text = state.plural(c["count"], "person", "people") + " practised today"
            self.circle_box.visible = True

    def _now(self):
        cycle = CYCLE_SIT if self._sit else CYCLE
        return cycle[self._i % len(cycle)]

    def _hero(self):
        for b, on in ((self.h_stand_button, not self._sit), (self.h_sit_button, self._sit)):
            b.role = ["seg", "on"] if on else ["seg"]
            state.set_control_attr(b, "aria-pressed", "true" if on else "false")
        self.hero.seated = self._sit
        self.hero_begin_text.text = "Begin 7 minutes on a chair" if self._sit else "Begin 7 minutes now"

    def _hero_sit(self, on):
        self._sit = on
        tc.set_prefs({"chair": on})
        self._hero()
        self.hero.set_move(self._caption()[0])
        self._show_phase()

    @handle("h_stand_button", "click")
    def h_stand_button_click(self, **event_args):
        self._hero_sit(False)

    @handle("h_sit_button", "click")
    def h_sit_button_click(self, **event_args):
        self._hero_sit(True)

    def _show_phase(self):
        stand, seat, yaw = PHASES[self._phase]
        for i, b in enumerate((self.ph_arrive, self.ph_wake, self.ph_flow, self.ph_learn, self.ph_still)):
            b.classes["on"] = i == self._phase
            state.set_attr(b, "aria-pressed", "true" if i == self._phase else "false")
        for b, on in ((self.stand_button, not self._sit), (self.sit_button, self._sit)):
            b.role = ["seg", "on"] if on else ["seg"]
            state.set_control_attr(b, "aria-pressed", "true" if on else "false")
        self.arc_stage.seated = self._sit
        self.arc_stage.move = seat if self._sit else stand
        self.arc_stage.view(yaw)

    def phase_click(self, event):
        self._phase = int(event.currentTarget.getAttribute("data-phase"))
        self._show_phase()

    @handle("stand_button", "click")
    def stand_button_click(self, **event_args):
        self._hero_sit(False)

    @handle("sit_button", "click")
    def sit_button_click(self, **event_args):
        self._hero_sit(True)

    def _look(self, yaw, button):
        self.hero.view(yaw, 6 if yaw == 0 else 11)
        for b in (self.v_front, self.v_side, self.v_back):
            b.role = ["seg", "on"] if b is button else ["seg"]
            state.set_control_attr(b, "aria-pressed", "true" if b is button else "false")

    @handle("v_front", "click")
    def v_front_click(self, **event_args):
        self._look(0, self.v_front)

    @handle("v_side", "click")
    def v_side_click(self, **event_args):
        self._look(90, self.v_side)

    @handle("v_back", "click")
    def v_back_click(self, **event_args):
        self._look(180, self.v_back)

    def _caption(self):
        mid = self._now()
        m = tc.move(mid) or {}
        self.cap_seal.text = (m.get("zh") or "")[:1]
        self.cap_name.text = m.get("name") or ""
        self.cap_zh.text = (m.get("zh") or "") + " · " + (m.get("py") or "")
        return mid, m

    @handle("", "show")
    def _on_show(self, **event_args):
        self._shown = True
        days = window.JSON.parse(json.dumps({"kind": "daily", "days": tc.days(), "done": tc.daily_done()}))
        window.TC.flowCard(self.dom_nodes["daily"], days)
        window.TC.flowCard(self.dom_nodes["free"], window.JSON.parse('{"kind": "free"}'))
        self.hero.set_move(self._now())
        self._schedule()

    @handle("", "hide")
    def _on_hide(self, **event_args):
        self._shown = False
        if self._timer:
            window.clearTimeout(self._timer)
            self._timer = None

    def _schedule(self):
        mid = self._now()
        if self._timer:
            window.clearTimeout(self._timer)
        self._timer = window.setTimeout(self._tick, max(8000, (tc.move(mid) or {}).get("loop", 8) * 1000))

    def _next(self):
        self._timer = None
        if not self._shown:
            return
        self._i += 1
        mid, m = self._caption()
        self.hero.set_move(mid)
        self._schedule()

    def _play(self, event):
        """Swap the video's cover for YouTube's player (privacy-enhanced); nothing loads from YouTube before this click."""
        self.dom_nodes["yt_frame"].innerHTML = (
            '<iframe src="https://www.youtube-nocookie.com/embed/' + YT_VIDEO + '?autoplay=1&rel=0&playsinline=1" '
            'title="Tai Chi Please video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen '
            'referrerpolicy="strict-origin-when-cross-origin"></iframe>')


    def _play_howto(self, event):
        """Swap the how-to video's cover for YouTube's player (privacy-enhanced); nothing loads from YouTube before this click."""
        self.dom_nodes["yt_frame_howto"].innerHTML = (
            '<iframe src="https://www.youtube-nocookie.com/embed/' + YT_HOWTO + '?autoplay=1&rel=0&playsinline=1" '
            'title="Tai Chi Please how-to video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen '
            'referrerpolicy="strict-origin-when-cross-origin"></iframe>')