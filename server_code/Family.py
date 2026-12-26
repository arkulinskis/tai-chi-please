"""Practising with family (#together/<code>): one link, up to six homes, the same session on the same second. No video or
sound between homes, only a clock. First names only, no accounts or e-mails shown. The link ends after three hours, or when
the host ends it or the last home leaves; the names go with it.

The room says where the session is: state "wait" | "run" | "pause", pos (seconds into the session) and t0 (the server's clock
in ms at which pos applies). Every home works out the same second from that (TC.player's room mode, tc-ui.js).
"""
import datetime as dt
import re
import secrets
import time

import anvil.server
import anvil.tables as tables
from anvil.tables import app_tables

from . import common as C
from . import Lifetime

HOMES, HOURS, AWAY = 6, 3, 25  # homes in a room, hours a link lives, seconds without a sign = away
LETTERS = "abcdefghjkmnpqrstuvwxyz23456789"
CODE_RE = re.compile(r"^[a-z0-9]{12}$")
ID_RE = re.compile(r"^[a-z0-9-]{2,30}$")
ARG_RE = re.compile(r"^[a-z0-9.,-]{0,400}$")
FREE_KINDS = {"morning", "seated", "lymph", "qigong", "form", "full24", "move", "custom"}
PAID_KINDS = {"brocades", "program"}
GONE = "This link has ended. Ask for a new one, or start your own."


def _ms():
    return int(time.time() * 1000)


def _first(name):
    """A first name only: letters, at most 20, never an address."""
    word = (C.text(name, 60).split(" ") or [""])[0]
    return re.sub(r"[^\w'’-]", "", word.split("@")[0], flags=re.UNICODE)[:20]


def _steps(value):
    """The host's session as plain steps, or None when it isn't one."""
    if not isinstance(value, (list, tuple)) or not 1 <= len(value) <= 60:
        return None
    out = []
    for s in value:
        if not isinstance(s, dict) or not ID_RE.match(str(s.get("id") or "")):
            return None
        try:
            secs, offset, side = float(s.get("secs")), float(s.get("offset") or 0), int(s.get("side") or 0)
        except (TypeError, ValueError):
            return None
        if not 3 <= secs <= 900 or not 0 <= offset <= 900 or side not in (0, 1, 2):
            return None
        one = {"id": str(s["id"]), "secs": secs, "offset": offset, "seated": bool(s.get("seated")), "label": C.text(s.get("label"), 80)}
        if side:
            one["side"] = side
        if s.get("instead"):
            if not ID_RE.match(str(s["instead"])):
                return None
            one["instead"] = str(s["instead"])
        out.append(one)
    return out


def _old(room):
    return room["expires"] is None or room["expires"] < C.now()


def _end(room):
    for p in list(app_tables.together_people.search(room=room)):
        p.delete()
    room.delete()


def _sweep():
    for r in list(app_tables.together_rooms.search()):
        if _old(r):
            _end(r)


def _room(code):
    if not isinstance(code, str) or not CODE_RE.match(code):
        return None
    r = app_tables.together_rooms.get(code=code)
    return None if r is None or _old(r) else r


def _person(room, token):
    if not isinstance(token, str) or len(token) < 20:
        return None
    return app_tables.together_people.get(room=room, token=token)


def _view(room, me=None):
    now, homes = C.now(), []
    for p in app_tables.together_people.search(tables.order_by("joined"), room=room):
        homes.append({"name": p["name"], "here": (now - p["seen"]).total_seconds() < AWAY, "me": me is not None and p == me, "host": bool(p["host"])})
    return {"state": room["state"], "pos": room["pos"] or 0, "t0": room["t0"] or 0, "now": _ms(), "homes": homes}


def _session(room):
    return {"kind": room["kind"], "arg": room["arg"] or "", "steps": room["steps"]}


def _join(room, name, host=False):
    token = secrets.token_urlsafe(24)
    p = app_tables.together_people.add_row(room=room, token=token, name=name, host=host, joined=C.now(), seen=C.now())
    return token, p


@anvil.server.callable
def together_create(name, kind, arg, steps):
    """A new link. No account needed; the paid programs stay with people who have them."""
    first, steps = _first(name), _steps(steps)
    if not first:
        return C.fail("Please give a first name, so the others know who is there.")
    if kind not in FREE_KINDS | PAID_KINDS or not ARG_RE.match(str(arg or "")) or steps is None:
        return C.fail("That session didn't arrive properly. Please pick it again.")
    if kind in PAID_KINDS and not (kind == "program" and re.match(r"^(first7|chair7)\.|\.1$", str(arg))) and not Lifetime.unlocked(C.me()):
        return C.fail("That session is part of lifetime access.")
    if C.rate_limited("together_create", 12, 3600):
        return C.fail("That's a lot of links in one hour. Please try again later.")
    _sweep()
    code = "".join(secrets.choice(LETTERS) for _ in range(12))
    room = app_tables.together_rooms.add_row(code=code, kind=str(kind), arg=str(arg or ""), steps=steps, state="wait", pos=0, t0=0,
                                             created=C.now(), expires=C.now() + dt.timedelta(hours=HOURS))
    token, me = _join(room, first, True)
    return C.ok(code=code, token=token, session=_session(room), room=_view(room, me))


@anvil.server.callable
def together_look(code):
    """What someone with the link sees before joining: who invites, and to what."""
    if C.rate_limited("together_look", 60, 600):
        return C.fail("Please wait a moment and try again.")
    room = _room(code)
    if room is None:
        return C.fail(GONE)
    host = [h["name"] for h in _view(room)["homes"] if h["host"]]
    return C.ok(host=host[0] if host else "", session=_session(room), state=room["state"])


@anvil.server.callable
def together_join(code, name):
    if C.rate_limited("together_join", 20, 600):
        return C.fail("Please wait a moment and try again.")
    first = _first(name)
    if not first:
        return C.fail("Please give a first name, so the others know who is there.")

    @tables.in_transaction
    def go():
        room = _room(code)
        if room is None:
            return C.fail(GONE)
        if len(list(app_tables.together_people.search(room=room))) >= HOMES:
            return C.fail("Six homes are already here. Ask for another link.")
        token, me = _join(room, first)
        return C.ok(token=token, session=_session(room), room=_view(room, me))
    return go()


@anvil.server.callable
def together_poll(code, token):
    """Every home asks every two seconds."""
    room = _room(code)
    me = _person(room, token) if room is not None else None
    if me is None:
        return C.fail(GONE)
    if (C.now() - me["seen"]).total_seconds() > 8:
        me["seen"] = C.now()
    return C.ok(room=_view(room, me))


@anvil.server.callable
def together_set(code, token, action, pos=0):
    """Anyone in the room may start, pause or move on; it counts for every home. Starting leaves a few seconds, so every
    home hears about it before the first move."""
    try:
        pos = float(pos)
    except (TypeError, ValueError):
        pos = -1
    if action not in ("run", "pause") or not 0 <= pos <= 20000:
        return C.fail("That didn't arrive properly.")

    @tables.in_transaction
    def go():
        room = _room(code)
        me = _person(room, token) if room is not None else None
        if me is None:
            return C.fail(GONE)
        lead = 6000 if room["state"] == "wait" else 2500
        room.update(state=action, pos=pos, t0=_ms() + lead if action == "run" else 0)
        return C.ok(room=_view(room, me))
    return go()


@anvil.server.callable
def together_leave(code, token):
    """This home leaves (its name goes at once). The host ending it, or the last home leaving, ends the link."""
    @tables.in_transaction
    def go():
        room = _room(code)
        me = _person(room, token) if room is not None else None
        if me is None:
            return C.ok()
        waiting, host = room["state"] == "wait", bool(me["host"])
        me.delete()
        if (host and waiting) or not list(app_tables.together_people.search(room=room)):
            _end(room)
        return C.ok()
    return go()
