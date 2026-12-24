"""Did the clarity model learn the right cause and effect?

In the synthetic data tired people drink more matcha and nap more, so a naive
average can hide the lift. The simulator knows the true effect of each boost, so
here it is compared with what the exported model learned, on new simulated people.

    python ml/check_effects.py
"""
import json

import numpy as np
import pandas as pd

import generate_data as g
from train import APP_MODEL_DIR, clarity_features


def predict(net, x):
    x = (x - np.array(net["mean"])) / np.array(net["scale"])
    layers = list(zip(net["weights"], net["biases"]))
    for i, (w, b) in enumerate(layers):
        x = x @ np.array(w) + np.array(b)
        if i < len(layers) - 1:
            x = np.tanh(x)
    return x[:, 0]


def main():
    net = json.loads((APP_MODEL_DIR / "chronoload-model.json").read_text())["clarity"]
    rng = np.random.default_rng(7)  # not the seed of the training data
    days = g.make_days(g.make_users(rng), rng)
    days = days.loc[days.index.repeat(5)].reset_index(drop=True)
    hour = g.pick_hours(days, rng)
    rows = g.inputs(days, hour)
    print("Average change in clarity when the boost is added")
    for boost, (start, end) in {"matcha": (14, 17), "walk": (14, 18), "nap": (15, 20)}.items():
        when = hour.between(start, end)
        true = g.true_clarity(days.assign(**{boost: 1}), hour) - g.true_clarity(days.assign(**{boost: 0}), hour)
        learned = predict(net, clarity_features(rows.assign(**{boost: 1}))) - predict(
            net, clarity_features(rows.assign(**{boost: 0})))
        naive = rows[boost].eq(1) & when, rows[boost].eq(0) & when
        rating = pd.Series(g.true_clarity(days, hour))
        print(f"  {boost:7}{start}:00-{end}:00  true {true[when].mean():+.1f}   "
              f"model {learned[when].mean():+.1f}   "
              f"naive average {rating[naive[0]].mean() - rating[naive[1]].mean():+.1f}")


if __name__ == "__main__":
    main()
