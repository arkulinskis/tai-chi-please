"""Which moves a real instructor has checked. Nothing here is filled in by the app: an admin records a check by a named person
who agreed to be named. A check belongs to one fingerprint of the move (words and poses, TC.moveHash), so it lapses by itself
when the move changes. One row per move form: key 'crane' = standing, 'crane+' = the seated version.
"""
import datetime as dt
import re

import anvil.server
import anvil.tables as tables
from anvil.tables import app_tables

from . import common as C

KEY_RE = re.compile(r"^[a-z0-9-]{2,30}\+?$")
PRINT_RE = re.compile(r"^[0-9a-f]{4,16}$")


def _dict(r):
    return {"key": r["key"], "name": r["name"], "qualification": r["qualification"], "day": r["day"], "fingerprint": r["fingerprint"]}


@anvil.server.callable
def get_move_reviews():
    """For everyone: the name, qualification and date of each check (the browser drops the lapsed ones)."""
    return [_dict(r) for r in app_tables.move_reviews.search(tables.order_by("key"))]


@anvil.server.callable(require_user=True)
def admin_save_reviews(data):
    C.require_admin()
    if not isinstance(data, dict):
        return C.fail("That didn't arrive properly.")
    name, qualification, day = C.text(data.get("name"), 80), C.text(data.get("qualification"), 120), C.text(data.get("day"), 10)
    if len(name) < 3 or len(qualification) < 3:
        return C.fail("Give the instructor's full name and qualification, as they want them shown.")
    try:
        if not dt.date(2020, 1, 1) <= dt.date.fromisoformat(day) <= C.now().date() + dt.timedelta(days=1):
            raise ValueError
    except ValueError:
        return C.fail("Give the day they checked the moves (not in the future).")
    if data.get("consent") is not True:
        return C.fail("Only with their agreement: tick that they checked these moves and agree to be named.")
    items = data.get("items")
    if not isinstance(items, (list, tuple)) or not 1 <= len(items) <= 150:
        return C.fail("Pick at least one move they checked.")
    for i in items:
        if not isinstance(i, dict) or not KEY_RE.match(str(i.get("key") or "")) or not PRINT_RE.match(str(i.get("fingerprint") or "")):
            return C.fail("One of the moves didn't arrive properly.")

    @tables.in_transaction
    def go():
        for i in items:
            values = dict(name=name, qualification=qualification, day=day, fingerprint=i["fingerprint"], saved=C.now())
            r = app_tables.move_reviews.get(key=i["key"])
            if r is None:
                app_tables.move_reviews.add_row(key=i["key"], **values)
            else:
                r.update(**values)
    go()
    return C.ok(count=len(items))


@anvil.server.callable(require_user=True)
def admin_remove_review(key):
    C.require_admin()
    r = app_tables.move_reviews.get(key=C.text(key, 40))
    if r is None:
        return C.fail("That check is already gone.")
    r.delete()
    return C.ok()
