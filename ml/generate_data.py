"""Step 1: generate the synthetic data that ChronoLoad's models are trained on.

There are no real users yet, so this script *simulates* a group of them. Each
simulated person has hidden traits (own body clock, sleep need, sensitivity to a
packed schedule, ...). The models never see those traits. They only see what the
app can really ask or measure, which is what makes the prediction task realistic.

Writes two tables, one per model:
  data/clarity_checkins.csv  "how clear do you feel right now?" ratings (0-100)
  data/focus_sessions.csv    how a focus session felt, for one task

    python ml/generate_data.py
"""
from pathlib import Path

import numpy as np
import pandas as pd

SEED = 42
N_USERS = 500
N_DAYS = 14
RATINGS_PER_DAY = 5
SESSIONS_PER_DAY = 2
OUT = Path(__file__).parent / "data"

CHRONOTYPES = ["early", "middle", "owl"]
QUALITIES = ["Restless", "Okay", "Restorative"]
LOADS = ["Light Day", "Moderate", "Back-to-Back"]
EFFORTS = ["Deep Flow", "Steady Rhythm", "Light & Cozy"]
OUTCOMES = ["A Bit Draining", "Just Right", "Effortless Flow"]

# How much mental clarity each kind of task asks for, and typical lengths (min)
DEMAND = {"Deep Flow": 78, "Steady Rhythm": 62, "Light & Cozy": 42}
DURATIONS = {
    "Deep Flow": [30, 45, 50, 60, 90],
    "Steady Rhythm": [20, 30, 35, 45, 60],
    "Light & Cozy": [10, 15, 20, 30],
}


def make_users(rng):
    """Hidden traits of each simulated person."""
    chrono = rng.choice(CHRONOTYPES, N_USERS, p=[0.25, 0.45, 0.30])
    group_shift = pd.Series(chrono).map({"early": -1.2, "middle": 0.0, "owl": 1.7}).to_numpy()
    return pd.DataFrame({
        "user_id": np.arange(1, N_USERS + 1),
        "chronotype": chrono,
        # people who pick the same label still differ from each other
        "shift": group_shift + rng.normal(0, 0.5, N_USERS),
        "base": rng.normal(0, 6, N_USERS),
        "amplitude": rng.normal(1, 0.15, N_USERS).clip(0.6, 1.4),
        "sleep_need": rng.normal(7.6, 0.6, N_USERS).clip(6, 9),
        "sleep_sens": rng.normal(5.5, 1.3, N_USERS).clip(2, 9),
        "load_sens": rng.normal(1, 0.3, N_USERS).clip(0.2, 1.9),
        "caffeine_sens": rng.gamma(5, 0.2, N_USERS).clip(0.1, 2.2),
        "wake": 7.2 + 0.6 * group_shift + rng.normal(0, 0.5, N_USERS),
        # some people simply enjoy one kind of work more than another
        **{f"likes_{e}": rng.normal(0, 7, N_USERS) for e in EFFORTS},
    })


def make_days(users, rng):
    """One row per person per day: sleep, schedule and boosts."""
    d = users.loc[users.index.repeat(N_DAYS)].reset_index(drop=True)
    n = len(d)
    d["day"] = np.tile(np.arange(1, N_DAYS + 1), N_USERS)
    weekend = d["day"] % 7 >= 5
    hours = d["sleep_need"] - 0.7 + 0.6 * weekend + rng.normal(0, 1.25, n)
    # a few really bad nights, so the app's full 3.0-9.5 h range is covered
    hours = np.where(rng.random(n) < 0.08, rng.uniform(3, 5.5, n), hours)
    d["sleep_hours"] = (np.round(hours * 2) / 2).clip(3.0, 9.5)

    q = 0.45 * (d["sleep_hours"] - d["sleep_need"]) + rng.normal(0.35, 1, n)
    d["quality_i"] = np.digitize(q, [-0.75, 0.45])
    packed = rng.random(n) + np.where(weekend, -0.35, 0)
    d["load_i"] = np.digitize(packed, [0.25, 0.70])

    # Tired people reach for matcha and naps more often. The boosts still help;
    # the model has to separate that from the bad night that caused them.
    deficit = (d["sleep_need"] - d["sleep_hours"]).clip(0, 4)
    d["matcha"] = (rng.random(n) < 0.22 + 0.10 * deficit).astype(int)
    d["walk"] = (rng.random(n) < 0.28).astype(int)
    d["nap"] = (rng.random(n) < 0.08 + 0.09 * deficit).astype(int)
    d["day_noise"] = rng.normal(0, 4, n)
    return d


def true_clarity(d, hour):
    """What the person actually experiences at `hour` (never shown to the model).

    Based on the two-process idea: a body-clock rhythm (morning
    peak, after-lunch dip, evening second wind), minus sleep pressure that builds
    up during the day. The numbers are assumptions, not measurements.
    """
    t = hour - d["shift"]
    awake = (hour - d["wake"]).clip(lower=0)
    body_clock = (
        8 * np.cos(2 * np.pi * (t - 15.0) / 24)
        + 11 * np.cos(4 * np.pi * (t - 10.2) / 24)
        + 13 * np.cos(6 * np.pi * (t - 10.2) / 24)
    )
    pressure = 26 * (1 - np.exp(-awake / 16))
    inertia = -12 * np.exp(-awake / 0.7)  # grogginess right after waking up
    night = -24 / (1 + np.exp(-(t - 21.6) * 1.3))

    deficit = (d["sleep_need"] - d["sleep_hours"]).clip(lower=0)
    oversleep = (d["sleep_hours"] - d["sleep_need"] - 1).clip(lower=0)
    # a short night hurts more as the day goes on
    sleep = -d["sleep_sens"] * deficit * (0.75 + 0.03 * awake) - 2.0 * oversleep
    quality = np.choose(d["quality_i"], [-8.5, 0.0, 4.0])

    # a packed day drains gradually, and drains tired people more
    drain = np.choose(d["load_i"], [-0.25, 0.25, 1.15]) * (hour - 9).clip(lower=0)
    load = -d["load_sens"] * drain * (1 + 0.12 * deficit) + np.choose(d["load_i"], [2, 0, -2])

    def lift(start, length):  # quick rise, slow fade
        x = (t - start).clip(lower=0) / length
        return x * np.exp(1 - x)

    boosts = (
        d["matcha"] * 10 * d["caffeine_sens"] * lift(12.8, 1.5)
        + d["walk"] * 8 * lift(13.3, 1.8)
        + d["nap"] * 11 * lift(14.6, 2.2)
    )
    return (
        71 + d["base"] + d["amplitude"] * body_clock - pressure + inertia + night
        + sleep + quality + load + boosts + d["day_noise"]
    ).clip(2, 100)


def pick_hours(d, rng):
    """A random half-hour while the person is awake, inside the app's 6:00-23:00."""
    first = d["wake"].clip(lower=6.0)
    h = first + rng.random(len(d)) * (23.0 - first)
    return (np.round(h * 2) / 2).clip(6.0, 23.0)


def inputs(d, hour):
    """The columns the app can really provide."""
    return pd.DataFrame({
        "user_id": d["user_id"],
        "day": d["day"],
        "hour": hour,
        "chronotype": d["chronotype"],
        "sleep_hours": d["sleep_hours"],
        "sleep_quality": np.array(QUALITIES)[d["quality_i"]],
        "day_load": np.array(LOADS)[d["load_i"]],
        "matcha": d["matcha"],
        "walk": d["walk"],
        "nap": d["nap"],
    })


def make_checkins(days, rng):
    d = days.loc[days.index.repeat(RATINGS_PER_DAY)].reset_index(drop=True)
    hour = pick_hours(d, rng)
    # nobody rates themselves perfectly: noise, and the slider moves in steps of 5
    rating = true_clarity(d, hour) + rng.normal(0, 6, len(d))
    out = inputs(d, hour)
    out["clarity_rating"] = (np.round(rating / 5) * 5).clip(0, 100).astype(int)
    return out.sort_values(["user_id", "day", "hour"], ignore_index=True)


def make_sessions(days, rng):
    d = days.loc[days.index.repeat(SESSIONS_PER_DAY)].reset_index(drop=True)
    n = len(d)
    hour = pick_hours(d, rng)
    effort = rng.choice(EFFORTS, n)
    duration = np.array([rng.choice(DURATIONS[e]) for e in effort])
    likes = d[[f"likes_{e}" for e in EFFORTS]].to_numpy()
    likes = likes[np.arange(n), [EFFORTS.index(e) for e in effort]]

    # gap > 0: more clarity than the task needs. gap < 0: the task is too hard now.
    demand = pd.Series(effort).map(DEMAND).to_numpy() + rng.normal(0, 4, n)
    gap = (true_clarity(d, hour) + likes - demand).to_numpy()

    # Flow happens when challenge meets capacity. Too hard drains quickly;
    # far too easy is rarely flow, but still mostly fine.
    flow = 1.5 - ((gap - 5) / 13) ** 2
    right = 0.9 - ((gap - 5) / np.where(gap > 5, 45, 26)) ** 2
    drain = -1.2 + (-gap).clip(0) / 8 + (gap - 25).clip(0) / 40 + (duration - 30) / 60
    u = np.stack([drain, right, flow], axis=1) + rng.gumbel(size=(n, 3))

    out = inputs(d, hour)
    out["effort_type"] = effort
    out["duration_mins"] = duration
    out["outcome"] = np.array(OUTCOMES)[u.argmax(axis=1)]
    return out.sort_values(["user_id", "day", "hour"], ignore_index=True)


def main():
    rng = np.random.default_rng(SEED)
    users = make_users(rng)
    days = make_days(users, rng)
    checkins = make_checkins(days, rng)
    sessions = make_sessions(days, rng)
    OUT.mkdir(exist_ok=True)
    checkins.to_csv(OUT / "clarity_checkins.csv", index=False)
    sessions.to_csv(OUT / "focus_sessions.csv", index=False)

    print(f"{len(checkins):,} clarity check-ins, {len(sessions):,} focus sessions, {N_USERS} users")
    print("\nClarity rating:", checkins["clarity_rating"].describe().round(1).to_dict())
    print("\nMean rating by hour (middle chronotype):")
    mid = checkins[checkins.chronotype == "middle"]
    print(mid.groupby(mid.hour.astype(int)).clarity_rating.agg(["mean", "size"]).round(0).T.to_string())
    print("\nSession outcomes by effort type:")
    print(pd.crosstab(sessions.effort_type, sessions.outcome, normalize="index").round(2))


if __name__ == "__main__":
    main()
