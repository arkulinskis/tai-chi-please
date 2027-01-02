"""Server tests against the strict mock of Anvil (tools/testing/mock).

    python tools/testing/test_server.py          (no -I: reads anvil.yaml)          -> prints ALL OK, or the first failure

call(name, ...) runs a server function the way the browser does: by name, with require_user enforced,
and the reply must be JSON (a datetime or a row in a reply fails here, like it would break the page).
Add tests for every new server function: the happy path, bad input, and someone who isn't allowed.
"""
import datetime as dt
import importlib
import json
import os
import pathlib
import shutil
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PROJECT = HERE.parents[1]
_tmp = pathlib.Path(tempfile.mkdtemp())
shutil.copytree(PROJECT / "server_code", _tmp / "app")
(_tmp / "app" / "__init__.py").write_text("")
os.environ["ANVIL_APP_YAML"] = str(PROJECT / "anvil.yaml")  # the mock's tables follow the app's own schema
sys.path[:0] = [str(HERE / "mock"), str(_tmp)]
import anvil.server  # noqa: E402
import anvil.users  # noqa: E402
import anvil.secrets  # noqa: E402
anvil.secrets.SECRETS["admin_emails"] = "admin@example.com"  # the App Secret, faked
from anvil.tables import app_tables as T  # noqa: E402

M = {p.stem: importlib.import_module("app." + p.stem) for p in sorted((PROJECT / "server_code").glob("*.py"))}
now = dt.datetime.now(dt.timezone.utc)


def call(name, *args):
    r = anvil.server.call(name, *args)
    json.dumps(r)  # strict: must be JSON-able
    return r


def as_user(row):
    anvil.users.CURRENT[0] = row
    anvil.server.session.use(row.get_id() if row is not None else None)


def denied(name, *args):
    try:
        call(name, *args)
    except anvil.server.PermissionDenied:
        return True
    return False


def ok(r, msg=""):
    assert isinstance(r, dict) and r.get("ok"), (msg, r)
    return r


def bad(r, msg=""):
    assert isinstance(r, dict) and r.get("ok") is False and r.get("error"), (msg, r)
    return r


def person(email, name=None, **kw):
    return T.users.add_row(email=email, enabled=True, signed_up=now, display_name=name, **kw)


# ---------------------------------------------------------------------------------- accounts
admin = person("admin@example.com", "The Admin")
ana = person("ana@example.com", "Ana")
bob = person("bob@example.com")

as_user(None)
assert call("get_me") is None
assert denied("update_profile", "X")
as_user(admin)
assert call("get_me")["is_admin"] is True, "ADMIN_EMAILS become admins on first sign-in"
as_user(ana)
me = call("get_me")
assert me["name"] == "Ana" and me["is_admin"] is False
assert ana["last_seen"] is not None
as_user(bob)
assert call("get_me")["name"] == "Bob", "a name comes from the email when none is set"
bad(call("update_profile", " x "))
assert ok(call("update_profile", "  Bob   Stone "))["me"]["name"] == "Bob Stone"

# ---------------------------------------------------------------------------------- feedback
as_user(None)
bad(call("submit_feedback", "bug", "hi"))
ok(call("submit_feedback", "bug", "The button is broken", "guest@example.com", {"page": "#home", "evil": "x" * 9999}))
fb = T.feedback.search()[0]
assert fb["name"] == "Guest" and fb["email"] == "guest@example.com" and "evil" not in fb["context"] and fb["status"] == "new"
for i in range(4):
    ok(call("submit_feedback", "idea", "Idea number %d" % i))
bad(call("submit_feedback", "idea", "One too many this hour"), "rate limit")
as_user(ana)
ok(call("submit_feedback", "nonsense-kind", "Signed-in feedback"))
assert T.feedback.get(message="Signed-in feedback")["kind"] == "other"
assert denied("list_feedback")
as_user(admin)
lst = call("list_feedback")
assert lst["counts"]["new"] == 6 and len(lst["items"]) == 6
fid = lst["items"][0]["id"]
ok(call("set_feedback_status", fid, "done", "Fixed it"))
assert call("list_feedback", "done")["items"][0]["note"] == "Fixed it"
bad(call("set_feedback_status", fid, "weird"))
bad(call("set_feedback_status", "nope", "done"))
ok(call("delete_feedback", fid))
assert len(call("list_feedback")["items"]) == 5

# ---------------------------------------------------------------------------------- admin
as_user(ana)
for fn, args in [("admin_overview", ()), ("list_users", ()), ("set_admin", (bob.get_id(), True)), ("demo_load", ()), ("demo_remove", ())]:
    assert denied(fn, *args), fn
as_user(admin)
ov = call("admin_overview")
assert ov["users"] == 3 and ov["admins"] == 1 and ov["feedback_new"] == 5
assert len(call("list_users")["users"]) == 3 and len(call("list_users", "bob")["users"]) == 1
ok(call("set_admin", bob.get_id(), True))
assert bob["is_admin"] is True
bad(call("set_admin", admin.get_id(), False), "can't remove your own admin")
ok(call("set_enabled", bob.get_id(), False))
assert bob["enabled"] is False
bad(call("set_enabled", admin.get_id(), False))
ok(call("set_enabled", bob.get_id(), True))
ok(call("set_admin", bob.get_id(), False))
assert bob["is_admin"] is False

# ---------------------------------------------------------------------------------- demo data + practice
today = now.date().isoformat()
yesterday = (now.date() - dt.timedelta(days=1)).isoformat()
as_user(None)
circ = call("get_circle")
assert M["DemoData"].state() == "loaded" and circ["count"] >= 4, "demo loads on first visit and people practised this morning"
assert "Rafael" not in circ["names"], "people who didn't opt in stay anonymous"
assert all("@" not in n for n in circ["names"])
assert denied("get_today", today)
assert denied("log_session", {"day": today, "kind": "morning", "minutes": 15})
assert denied("list_sessions")
assert denied("save_prefs", {"voice": False})

as_user(ana)
t0 = call("get_today", today)
assert t0["stats"]["sessions"] == 0 and t0["stats"]["streak"] == 0 and t0["prefs"]["minutes"] == 15 and t0["circle"]["count"] >= 4
good = {"day": yesterday, "kind": "morning", "minutes": 15.3, "title": "Morning flow", "moves": ["wuji", "commence", "commence", "BAD id!", "horse-mane"],
        "feel_before": 2, "feel_after": 4, "note": "Lovely"}
r = ok(call("log_session", good, today))
assert r["session"]["moves"] == ["wuji", "commence", "horse-mane"], "move ids are cleaned and de-duplicated"
assert r["stats"]["streak"] == 1 and r["progress"]["commence"] == 1
for badone in [dict(good, day="2020-13-40"), dict(good, day="nope"), dict(good, kind="party"), dict(good, minutes=0), dict(good, minutes="x"), "junk"]:
    bad(call("log_session", badone, today), badone)
r = ok(call("log_session", dict(good, day=today, feel_before=9, feel_after=True), today))
assert r["session"]["feel_before"] is None and r["session"]["feel_after"] is None, "bad feelings are dropped, not stored"
st = r["stats"]
assert st["streak"] == 2 and st["practiced_today"] and st["sessions"] == 2
assert call("get_today", today)["progress"]["commence"] == 2
j = call("list_sessions", today)
assert len(j["sessions"]) == 2 and j["stats"]["best"] == 2 and j["stats"]["lift"] == 2.0
sid = j["sessions"][0]["id"]
ok(call("update_session", sid, "  Felt like a crane  ", 5))
assert call("list_sessions")["sessions"][0]["note"] == "Felt like a crane"

as_user(bob)
bad(call("update_session", sid, "hacked"), "can't edit someone else's session")
bad(call("delete_session", sid), "can't delete someone else's session")
bad(call("delete_session", "nonsense"))
assert call("list_sessions")["sessions"] == []

# guest sessions move into the account; running it twice doesn't duplicate
guest = [{"day": yesterday, "kind": "lymph", "minutes": 9, "moves": ["belly"], "started": (now - dt.timedelta(days=1)).isoformat()},
         {"day": today, "kind": "qigong", "minutes": 8, "moves": ["heavens"], "started": now.isoformat()},
         {"day": "bad", "kind": "qigong", "minutes": 8}]
assert ok(call("import_guest_sessions", guest))["added"] == 2
assert ok(call("import_guest_sessions", guest))["added"] == 0
bad(call("import_guest_sessions", "x"))
assert call("get_today", today)["stats"]["streak"] == 2

# preferences
p = ok(call("save_prefs", {"minutes": 25, "time": "06:30", "voice": False, "circle": 1, "evil": "x"}))["prefs"]
assert p["minutes"] == 25 and p["time"] == "06:30" and p["voice"] is False and p["circle"] is True and "evil" not in p
assert ok(call("save_prefs", {"minutes": 3, "rhythm": 3}))["prefs"]["rhythm"] == 3  # the shortest morning, a 3-day rhythm
bad(call("save_prefs", {"rhythm": 4}))
bad(call("save_prefs", {"drill": [1]}))
# the path only gains; anything that isn't a stop's record is refused, and nothing is lost by it
_day = now.date().isoformat()
d = ok(call("save_prefs", {"path": {"gate-1": {"l": 2, "d": _day, "b": 61}}}))["prefs"]["path"]
d = ok(call("save_prefs", {"path": {"gate-1": {"l": 1, "d": "2026-01-05", "b": 80}, "gate-2": {"l": 3, "d": _day, "b": 0}}}))["prefs"]["path"]
assert d == {"gate-1": {"l": 2, "d": _day, "b": 80}, "gate-2": {"l": 3, "d": _day, "b": 0}}, d
for w in ([1], {"gate-9": {"l": 1, "d": _day}}, {"gate-3": {"l": 4, "d": _day}}, {"gate-3": {"l": True, "d": _day}}, {"gate-3": {"l": 1, "d": "soon"}}, {"gate-3": {"l": 1, "d": _day, "b": "x"}}, {"gate-3": 2}):
    bad(call("save_prefs", {"path": w}), w)
assert call("get_progress")["prefs"]["path"] == d
for k in ("path", "daily", "free"):
    _s = ok(call("log_session", {"day": _day, "kind": k, "minutes": 2, "title": k, "moves": ["clouds"]}))["session"]
    assert _s["kind"] == k and _day in call("get_progress")["days"]
    ok(call("delete_session", _s["id"]))
d = ok(call("save_prefs", {"drill": {"1": 2, "9": 3, "24": 1, "x": 1, "2": 7, "3": True}}))["prefs"]["drill"]
assert d == {"1": 2, "9": 3}, d
day1 = dict(good, day=today, kind="program", program="form24.2")
assert ok(call("log_session", day1, today))["prefs"]["programs"] == {"form24": [2]}
assert ok(call("log_session", dict(day1, program="form24.99"), today))["prefs"]["programs"] == {"form24": [2]}
ok(call("save_prefs", {"minutes": 25}))
bad(call("save_prefs", {"minutes": 12}))
bad(call("save_prefs", {"time": "25:99"}))
bad(call("save_prefs", "x"))
assert "Bob" in call("get_circle")["names"], "opting in shows your first name in the circle"

as_user(ana)
ok(call("delete_session", sid))
assert len(call("list_sessions")["sessions"]) == 1

# admin: stats, demo data
assert denied("admin_practice_stats")
as_user(admin)
ps = call("admin_practice_stats")
assert ps["today"] >= 4 and ps["guest_imports"] == 2 and ps["real"] == 5 and len(ps["per_day"]) == 14 and ps["top_moves"]
ok(call("demo_remove"))
assert M["DemoData"].state() == "removed" and not T.users.search(is_demo=True) and not T.sessions.search(is_demo=True)
assert len(T.sessions.search()) == 5, "removing demo data keeps real sessions"
as_user(None)
assert call("get_circle")["count"] == 2
assert M["DemoData"].state() == "removed", "removed demo data doesn't come back by itself"
as_user(admin)
ok(call("demo_load"))
ok(call("demo_load"))
n_demo = len(T.sessions.search(is_demo=True))
ok(call("demo_load"))
assert len(T.sessions.search(is_demo=True)) == n_demo, "reloading replaces the demo instead of doubling it"
assert call("admin_overview")["sessions"] == n_demo + 5

# ---------------------------------------------------------------------------------- settings of round 2: chair, teacher, language, timetable
as_user(ana)
p = ok(call("save_prefs", {"chair": True, "stand": "back", "lang": "fr"}))["prefs"]
assert p["chair"] is True and p["stand"] == "back" and p["lang"] == "fr"
p = ok(call("save_prefs", {"stand": "sideways", "lang": "xx"}))["prefs"]
assert p["stand"] == "face" and p["lang"] == "en", "unknown values fall back"
slot = {"day": 2, "time": "10:30", "what": "seated/10"}
assert ok(call("save_prefs", {"timetable": [slot]}))["prefs"]["timetable"] == [slot]
for wrong in ("x", [slot, 3], [dict(slot, day=7)], [dict(slot, day=True)], [dict(slot, time="25:00")], [dict(slot, what="brocades")], [dict(slot, time="10:%02d" % i) for i in range(30)]):
    bad(call("save_prefs", {"timetable": wrong}), wrong)
real_unlocked = M["Lifetime"].unlocked
M["Lifetime"].unlocked = lambda *a, **k: False
bad(call("save_prefs", {"timetable": [slot, dict(slot, day=4)]}), "a week needs lifetime access")
M["Lifetime"].unlocked = lambda *a, **k: True
assert len(ok(call("save_prefs", {"timetable": [slot, dict(slot, day=0)]}))["prefs"]["timetable"]) == 2
M["Lifetime"].unlocked = lambda *a, **k: False
assert len(ok(call("save_prefs", {"timetable": [slot, dict(slot, day=1)]}))["prefs"]["timetable"]) == 2, "times that are there can still be changed"
M["Lifetime"].unlocked = real_unlocked

# ---------------------------------------------------------------------------------- instructor checks: only an admin, only with a name and consent
good = {"name": "Test Person", "qualification": "Test qualification", "day": now.date().isoformat(), "consent": True, "items": [{"key": "crane", "fingerprint": "abcd1234"}, {"key": "crane+", "fingerprint": "beef"}]}
as_user(None)
assert call("get_move_reviews") == [] and denied("admin_save_reviews", good)
as_user(ana)
assert denied("admin_save_reviews", good) and denied("admin_remove_review", "crane")
as_user(admin)
for wrong in (None, dict(good, consent=False), dict(good, consent="yes"), dict(good, name=""), dict(good, qualification=" "), dict(good, day="2999-01-01"), dict(good, day="soon"), dict(good, items=[]), dict(good, items=[{"key": "../x", "fingerprint": "ab12"}]), dict(good, items=[{"key": "crane"}])):
    bad(call("admin_save_reviews", wrong), wrong)
assert ok(call("admin_save_reviews", good))["count"] == 2 and ok(call("admin_save_reviews", dict(good, name="Second Person", items=good["items"][:1])))["count"] == 1
as_user(None)
revs = {r["key"]: r for r in call("get_move_reviews")}
assert set(revs) == {"crane", "crane+"} and revs["crane"]["name"] == "Second Person" and set(revs["crane"]) == {"key", "name", "qualification", "day", "fingerprint"}
as_user(admin)
ok(call("admin_remove_review", "crane"))
bad(call("admin_remove_review", "crane"))

# ---------------------------------------------------------------------------------- practising with family
steps = [{"id": "wuji", "secs": 30, "offset": 0, "label": ""}, {"id": "s-press", "secs": 40, "seated": True, "instead": "heel-kick", "label": "13. Kick", "side": 1, "evil": "<x>"}]
as_user(ana)
bad(call("together_create", "", "morning", "7", steps)); bad(call("together_create", "Ana", "nope", "7", steps)); bad(call("together_create", "Ana", "morning", "7 <b>", steps))
for wrong in ("x", [], [{"id": "wuji"}], [{"id": "WU JI", "secs": 30}], [{"id": "wuji", "secs": 9999}], steps * 40):
    bad(call("together_create", "Ana", "morning", "7", wrong), wrong)
M["Lifetime"].unlocked = lambda *a, **k: False
bad(call("together_create", "Ana", "brocades", "", steps)); bad(call("together_create", "Ana", "program", "form24.5", steps))
ok(call("together_create", "Ana", "program", "chair7.4", steps))
M["Lifetime"].unlocked = real_unlocked
r = ok(call("together_create", "Ana ana@example.com Lopez", "morning", "7", steps))
code, host = r["code"], r["token"]
assert len(code) == 12 and r["room"]["state"] == "wait" and r["room"]["homes"] == [{"name": "Ana", "here": True, "me": True, "host": True}]
assert "evil" not in r["session"]["steps"][1] and r["session"]["steps"][1]["instead"] == "heel-kick"
as_user(None)
look = ok(call("together_look", code))
assert look["host"] == "Ana" and "homes" not in look and "token" not in json.dumps(look)
bad(call("together_look", "aaaaaaaaaaaa")); bad(call("together_look", {"x": 1})); bad(call("together_poll", code, "guess")); bad(call("together_set", code, "guess", "run", 0)); bad(call("together_poll", code, None))
g = ok(call("together_join", code, "leo@example.com"))
assert [h["name"] for h in g["room"]["homes"]] == ["Ana", "leo"], "an address is never shown"
assert "@" not in json.dumps(g) and host not in json.dumps(g), "no address and no one else's key"
bad(call("together_join", code, "  "))
run = ok(call("together_set", code, g["token"], "run", 0))["room"]
assert run["state"] == "run" and 5000 < run["t0"] - run["now"] <= 6000
bad(call("together_set", code, g["token"], "dance", 0)); bad(call("together_set", code, g["token"], "run", -4)); bad(call("together_set", code, g["token"], "run", "NaN"))
assert ok(call("together_set", code, host, "pause", 12.5))["room"]["pos"] == 12.5
for i in range(4):
    ok(call("together_join", code, "Home%d" % i))
bad(call("together_join", code, "Seventh"))
ok(call("together_leave", code, host))
assert "Ana" not in [h["name"] for h in ok(call("together_poll", code, g["token"]))["room"]["homes"]]
room = T.together_rooms.get(code=code)
room["expires"] = now - dt.timedelta(minutes=1)
bad(call("together_poll", code, g["token"])); bad(call("together_look", code))
r2 = ok(call("together_create", "Bo", "seated", "10", steps))
assert T.together_rooms.get(code=code) is None and "leo" not in [p["name"] for p in T.together_people.search()], "names go with the link"
ok(call("together_leave", r2["code"], r2["token"]))
bad(call("together_look", r2["code"]))
ok(call("together_leave", r2["code"], r2["token"]))

# ---------------------------------------------------------------------------------- Privacy & Terms
if "legal_server" in M:
    as_user(ana)
    st = call("legal_state")
    assert st["signedIn"] and st["accepted_version"] is None
    ok(call("legal_accept", st["version"], "signup"))
    assert ana["legal_source"] == "signup" and call("legal_state")["accepted_version"] == st["version"]

# ---------------------------------------------------------------------------------- every callable is covered by a permission check
# A callable that changes data without require_user / a C.require_* check is a security hole. List the public ones here.
PUBLIC = {"log_client_error", "session_ping", "get_me", "submit_feedback", "get_circle", "legal_state", "legal_accept", "lifetime_status", "lifetime_confirm",
          "get_move_reviews", "together_create", "together_look", "together_join", "together_poll", "together_set", "together_leave"}
for name, (f, need) in sorted(anvil.server.CALLABLES.items()):
    if name in PUBLIC:
        continue
    assert need, "%s is callable by anyone: add require_user=True (or list it in PUBLIC in test_server.py)" % name

# two first visitors at once: only one of them may load the demo data
for row in T.app_settings.search():
    row.delete()
assert M["DemoData"].state() == "never" and M["DemoData"]._claim() is True and M["DemoData"]._claim() is False

print("ALL OK (%d server functions)" % len(anvil.server.CALLABLES))
