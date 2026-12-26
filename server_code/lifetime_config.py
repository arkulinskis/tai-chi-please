"""What lifetime access means in THIS app (Lifetime.py is the same in every app; this file is the app's own).

    APP_NAME   shown on the offer and on the Stripe receipt
    FREE       what everyone gets (shown on the offer, so people see what they keep)
    PAID       what the one-time price unlocks (shown on the offer); keep each line short
    PRICE      the one-time price in US dollars
    CAPS       fair-use limits for lifetime buyers per month, e.g. {"scans": 20} (check with Lifetime.within_cap)
    FREE_CAPS  the same limits for free users, e.g. {"scans": 3}
Written by tools/lifetime_rollout.py from APP_MAKER/money/lifetime/plan.json; edit freely afterwards.
"""
APP_NAME = "Tai Chi Please"
FREE = [
    "Every guided morning, 3 to 25 minutes, and the lymph flow",
    "Every session on a chair, in English or French",
    "Practising with family, sheets for group leaders, and one weekly time on a residence's big screen",
    "All moves with the 3D teacher, gentle mode, the 24-step path",
    "First seven mornings, and What comes next? for steps 1 to 7",
    "Your journal, grove and reminder",
]
PAID = [
    "The 24 steps in eight weeks: 40 planned mornings",
    "Eight Brocades in 21 mornings, and the complete set as one session",
    "Quiet feet: 14 mornings of footwork",
    "What comes next? for the whole form, with your shaky joins",
    "The full weekly timetable on a residence's big screen",
]
PRICE = 29
CAPS = {}
FREE_CAPS = {}
