"""Tai Chi Please's practice helpers for the Forms pages (the engines stay JavaScript in theme/assets/tc-*.js).

    tc.move(id) / tc.MOVES / tc.cat(c) ...   the move library (from tc-moves.js, read once as JSON)
    tc.prefs() / tc.set_prefs(part)          practice settings: always kept in this browser, saved to the account too
    tc.progress()                            {move id: sessions} from the account, or this browser for guests
    tc.import_guest()                        sessions done before signing up move into the account
    tc.status / next_move / learned / stage_of   the learning path (same rules as TC.* in tc-moves.js)
    tc.today(), tc.greeting(), tc.thought(), tc.mmss(), tc.feel_name()
"""
import datetime
import json

import anvil.server
from anvil.js import window

from . import state

KEY = "taichiplease"  # browser storage prefix (UI.config.key), the same as the JavaScript version
PREF_DEFAULTS = {"minutes": 15, "time": "07:00", "voice": True, "bell": True, "wind": False, "music": True,
                 "trails": True, "circle": False, "gentle": False, "rhythm": 5,
                 "programs": {}, "drill": {}, "chair": False, "stand": "face", "lang": "en", "timetable": [], "path": {}}
_c: dict = {}


def catalog():
    if "moves" not in _c:
        data = json.loads(window.TC.catalogJSON())
        _c.update(data)
        _c["by_id"] = {m["id"]: m for m in data["moves"]}
    return _c


def moves():
    return catalog()["moves"]


def move(move_id):
    return catalog()["by_id"].get(move_id)


def cat(c):
    return catalog()["cats"].get(c) or {}


def kind(k):
    return catalog()["kinds"].get(k) or {}


def seated_move(move_id):
    """True when the move belongs to the made-for-sitting category."""
    return (move(move_id) or {}).get("cat") == "seated"


# ---------------------------------------------------------------- programs, the drill, the weekly rhythm
def programs():
    return catalog()["programs"]


def program(pid):
    return next((p for p in programs() if p["id"] == pid), None)


def program_done(pid):
    """The mornings of a program already practised, as a list of day numbers."""
    days = set((prefs().get("programs") or {}).get(pid) or [])
    for s in guest_sessions():
        a, _, n = str(s.get("program") or "").partition(".")
        if a == pid and n.isdigit():
            days.add(int(n))
    return sorted(days)


def program_next(pid):
    """The first morning not practised yet, or None when the program is complete."""
    done = set(program_done(pid))
    return next((i for i in range(1, len(program(pid)["days"]) + 1) if i not in done), None)


def drill():
    """{'1'..'23': 0..3}: how firmly each join of the form is remembered."""
    return prefs().get("drill") or {}


def save_drill(changes):
    """Keep the outcome of a round: {join number: 0..3}."""
    if not changes:
        return
    d = dict(drill())
    d.update({str(k): v for k, v in changes.items()})
    if not state.me():
        _set("guest.drill", d)
    set_prefs({"drill": d})


def form_step(n):
    """Step n (1..24) of the form as {n, name, zh, id, side}."""
    f = catalog()["form24"][n - 1]
    return {"n": f[0], "name": f[1], "zh": f[2], "id": f[3], "side": f[4]}


def rhythm(days, target=None):
    """A kind measure instead of a streak: mornings this week, and how many weeks in a row reached the target.
    This week only ever adds to the run; a week still going never breaks it."""
    target = int(target or prefs().get("rhythm") or 5)
    t = datetime.date.fromisoformat(today())
    monday = t - datetime.timedelta(days=t.weekday())
    per: dict = {}
    for d in set(days or []):
        x = datetime.date.fromisoformat(d)
        m = x - datetime.timedelta(days=x.weekday())
        per[m] = per.get(m, 0) + 1
    week = per.get(monday, 0)
    weeks, m = (1 if week >= target else 0), monday - datetime.timedelta(days=7)
    while per.get(m, 0) >= target:
        weeks += 1
        m -= datetime.timedelta(days=7)
    return {"target": target, "week": week, "weeks": weeks, "left": max(0, target - week)}


def rhythm_line(days):
    r = rhythm(days)
    if r["left"] == 0:
        line = "Your rhythm for this week is complete: %s." % state.plural(r["week"], "morning")
    elif r["week"]:
        line = "%d of %d mornings this week. Rest days belong to it." % (r["week"], r["target"])
    else:
        line = "A new week. Three quiet minutes count as a morning."
    if r["weeks"] > 1:
        line += " %d weeks in rhythm." % r["weeks"]
    return line


# ---------------------------------------------------------------- the path, the garden, today's flow (rules: tc-path.js)
def path():
    """{'gate-1': {l: lanterns 1..3, d: last day, b: best % together}} from the account, or this browser for guests."""
    return prefs().get("path") or {}


def days():
    """Every day practised ('YYYY-MM-DD', sorted): one plant in the garden and one letter each. Members: call progress() first."""
    own = list(_c.get("days") or []) if state.me() else []
    return sorted(set(own) | {s["day"] for s in guest_sessions() if s.get("day")})


def daily_done():
    """Was today's flow practised today? Remembered in this browser."""
    return _get("daily.done", "") == today()


def finish_play(d):
    """Keep what the play page reports: the session in the journal, then the stop's lanterns. -> what its end card shows."""
    before, day = days(), d["data"]["day"]
    stats = log(d["data"])[1]
    _c["days"] = list((stats or {}).get("days") or _c.get("days") or [])
    out = {"days": sorted(set(before) | set(_c["days"]) | {day}), "fresh": day not in before, "member": bool(state.me())}
    if d["id"] == "daily":
        _set("daily.done", day)
    elif d["id"] != "free":
        js = window.JSON
        after = json.loads(js.stringify(window.TC.pathAfter(js.parse(json.dumps(path())), d["id"], js.parse(json.dumps(d["result"])), day)))
        one = {d["id"]: after["path"][d["id"]]}
        if state.me():
            set_prefs({"path": one})
        else:
            everything = dict(path(), **one)
            _set("guest.path", everything)
            set_prefs({"path": everything})
    return out


def learned_at():
    return catalog()["learned_at"]


# ---------------------------------------------------------------- browser storage (plain JSON: real dicts in Python)
def _get(key, default):
    try:
        raw = window.localStorage.getItem(KEY + "." + key)
        return default if raw is None else json.loads(raw)
    except Exception:
        return default


def _set(key, value):
    try:
        window.localStorage.setItem(KEY + "." + key, json.dumps(value))
    except Exception:
        pass


def guest_sessions():
    return _get("guest.sessions", []) or []


# ---------------------------------------------------------------- preferences
def prefs():
    p = dict(PREF_DEFAULTS)
    p.update(_get("prefs", {}) or {})
    return p


def remember_server_prefs(p):
    if p:
        _set("prefs", p)


def set_prefs(part):
    """Change settings: kept in this browser, and saved to the account when signed in. Returns the new settings."""
    p = prefs()
    p.update(part)
    if "path" in part:
        p["path"] = dict(prefs().get("path") or {}, **part["path"])  # one stop at a time; the others stay
    _set("prefs", p)
    if state.me():
        try:
            r = anvil.server.call_s("save_prefs", part)
            if isinstance(r, dict) and r.get("prefs"):
                _set("prefs", r["prefs"])
                return dict(PREF_DEFAULTS, **r["prefs"])
        except Exception as e:
            state.toast(str(e), "error")
    return p


# ---------------------------------------------------------------- progress
def log(data):
    """Keep one practised session: in the account, or on this device for guests (and when saving fails).
    Returns (session id or None, stats or None)."""
    if state.me():
        r: dict = {}
        try:
            r = anvil.server.call("log_session", data, today())
        except Exception as e:
            r = {"ok": False, "error": str(e)}
        if r.get("ok"):
            remember_server_prefs(r.get("prefs"))
            return r["session"]["id"], r["stats"]
        window.TC.local.add(window.JSON.parse(json.dumps(data)))
        state.toast(str(r.get("error") or "That didn't save") + " (kept on this device)", "error")
        return None, None
    window.TC.local.add(window.JSON.parse(json.dumps(data)))
    return None, json.loads(window.TC.guestStats())


def local_progress():
    p: dict = {}
    for s in guest_sessions():
        for mid in s.get("moves") or []:
            p[mid] = p.get(mid, 0) + 1
    return p


def progress():
    if not state.me():
        return local_progress()
    r = anvil.server.call_s("get_progress")
    remember_server_prefs(r.get("prefs"))
    _c["days"] = r.get("days") or []
    return r.get("progress") or {}


def import_guest():
    """After signing up or in: move the sessions done as a guest into the account."""
    items, joins = guest_sessions(), _get("guest.drill", None)
    if not state.me():
        return 0
    if joins:
        anvil.server.call_s("save_prefs", {"drill": joins})
        _set("guest.drill", None)
    stops = _get("guest.path", None)
    if stops:
        r = anvil.server.call_s("save_prefs", {"path": stops})
        if not (r or {}).get("ok"):
            raise Exception((r or {}).get("error") or "The path wasn't saved.")
        _set("guest.path", None)
    if not items:
        return 0
    r = anvil.server.call_s("import_guest_sessions", items)
    _set("guest.sessions", [])
    added = (r or {}).get("added") or 0
    if added:
        state.toast(state.plural(added, "earlier session") + " moved into your journal", "ok")
    return added


def status(move_id, prog):
    n = (prog or {}).get(move_id, 0)
    return "learned" if n >= learned_at() else "learning" if n > 0 else "new"


def next_move(prog):
    for mid in catalog()["path"]:
        if status(mid, prog) != "learned":
            return mid
    return None


def learned(prog):
    return [mid for mid in catalog()["path"] if status(mid, prog) == "learned"]


def stage_of(prog):
    nx = next_move(prog)
    stages = catalog()["stages"]
    if not nx:
        return stages[-1]
    return [s for s in stages if nx in s["moves"]][0]


# ---------------------------------------------------------------- language, instructor, sessions
def t(text):
    """One line in the language in use (tc-words.js); most texts are translated on the page by themselves."""
    return str(window.TC.t(text))


def lang():
    return str(window.TC.lang)


def set_lang(value):
    """'en' or 'fr' for the whole app: the open page changes at once, and it is remembered."""
    value = "fr" if value == "fr" else "en"
    window.TC.language(value)
    set_prefs({"lang": value})


def compose(kind, arg, prog, chair=False, gentle=False):
    """One session as a dict (TC.compose in tc-moves.js); chair = the whole session sitting down."""
    S = window.TC.compose(kind, arg, prog, {"gentle": bool(gentle), "chair": bool(chair)})
    return json.loads(window.JSON.stringify(S))


def reviews():
    """{'crane' or 'crane+' (the seated form): {name, qualification, day}} for the checks that still hold. A check lapses
    by itself when the words or the poses of the move change (TC.moveHash)."""
    if "reviews" not in _c:
        rows = state.call_quiet("get_move_reviews")
        if rows is None:
            return {}
        _c["reviews"] = {r["key"]: r for r in rows if str(window.TC.moveHash(r["key"].rstrip("+"), r["key"].endswith("+"))) == r["fingerprint"]}
    return _c["reviews"]


def forget_reviews():
    _c.pop("reviews", None)


def review_line(steps):
    """The honest line about instructors for a list of steps [{id, seated}]. -> (text, all of them checked?)"""
    keys = sorted({s["id"] + ("+" if s.get("seated") and move(s["id"])["cat"] != "seated" else "") for s in steps})
    have = [reviews()[k] for k in keys if k in reviews()]
    if not have:
        return "Not yet checked by an instructor", False
    who = "%s, %s, %s" % (have[0]["name"], have[0]["qualification"], day_name(have[0]["day"], True))
    if len(have) < len(keys):
        return "%d of %d moves checked by an instructor: %s" % (len(have), len(keys), who), False
    names = sorted({h["name"] for h in have})
    return ("Checked by %s" % who if len(names) == 1 else "Every move checked by an instructor: %s" % ", ".join(names)), True


# ---------------------------------------------------------------- small helpers
def today():
    return str(window.TC.today())


def greeting():
    return str(window.TC.greeting())


def thought():
    t = window.TC.thought()
    return str(t[0]), str(t[1])


def mmss(secs):
    return str(window.TC.mmss(secs))


def feel_name(n):
    for v, name in catalog()["feels"]:
        if v == n:
            return name
    return ""


def day_name(iso, short=False):
    """'Saturday, 7 November' (or 'Sat, 7 Nov') in the browser's language, like the JavaScript version."""
    opts = {"weekday": "short", "day": "numeric", "month": "short"} if short else {"weekday": "long", "day": "numeric", "month": "long"}
    return str(window.Date(iso + "T12:00:00").toLocaleDateString([], opts))


def download_reminder():
    p = prefs()
    window.TC.downloadReminder(p.get("time"), p.get("minutes"))
