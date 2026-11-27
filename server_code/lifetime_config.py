"""What lifetime access means in THIS app (Lifetime.py is the same in every app; this file is the app's own).

    APP_NAME   shown on the offer and on the Stripe receipt
    FREE       what everyone gets (shown on the offer, so people see what they keep)
    PAID       what $34 unlocks (shown on the offer); keep each line short
    CAPS       fair-use limits for lifetime buyers per month, e.g. {"scans": 20} (check with Lifetime.within_cap)
    FREE_CAPS  the same limits for free users, e.g. {"scans": 3}
Written by tools/lifetime_rollout.py from APP_MAKER/money/lifetime/plan.json; edit freely afterwards.
"""
APP_NAME = "Tai Chi Please"
FREE = [
    "The morning flow (7, 15 or 25 minutes)",
    "Form practice and every single move",
    "The move library, journal, streaks and grove",
]
PAID = [
    "The lymph self-massage routine",
    "The qigong flow",
    "The whole 24-step form in one session",
    "Build your own session",
]
CAPS = {}
FREE_CAPS = {}
