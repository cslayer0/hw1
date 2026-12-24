"""Step 2: train ChronoLoad's models on the synthetic data and export them.

  Model 1  clarity predictor   (regression)       -> the energy wave
  Model 2  session recommender (classification)   -> Brain Match, the task ranking

Rules that keep the evaluation honest:
  * split by PERSON: every score is measured on people the model never saw
  * model choice uses cross-validation on the training people only; the test
    people are scored at the end and never used to choose anything
  * Model 2 is trained on Model 1's out-of-fold *predictions*, not on true
    clarity, because a prediction is all the app has when it ranks tasks

Writes src/model/chronoload-model.json (read by the app), ml/metrics.json and
src/model/parity-cases.json (lets the tests check app == Python).

    python ml/train.py
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.dummy import DummyClassifier, DummyRegressor
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import accuracy_score, log_loss, mean_absolute_error, r2_score
from sklearn.model_selection import GroupKFold, GroupShuffleSplit, cross_val_predict
from sklearn.neighbors import KNeighborsClassifier, KNeighborsRegressor
from sklearn.neural_network import MLPClassifier, MLPRegressor
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor

HERE = Path(__file__).parent
APP_MODEL_DIR = HERE.parent / "src" / "model"
SEED = 42

CHRONO = {"early": -1, "middle": 0, "owl": 1}
QUALITY = {"Restless": 0, "Okay": 1, "Restorative": 2}
LOAD = {"Light Day": 0, "Moderate": 1, "Back-to-Back": 2}
EFFORTS = ["Deep Flow", "Steady Rhythm", "Light & Cozy"]
OUTCOMES = ["A Bit Draining", "Just Right", "Effortless Flow"]
# What each outcome is worth when a task is scored for the ranking
OUTCOME_VALUE = {"A Bit Draining": 0, "Just Right": 60, "Effortless Flow": 100}

CLARITY_FEATURES = ["hour", "chronotype", "chronotype_is_middle", "sleep_hours", "sleep_quality",
                    "sleep_is_okay", "day_load", "load_is_moderate", "matcha", "walk", "nap"]
SESSION_FEATURES = ["predicted_clarity", "is_deep", "is_steady", "is_light", "duration_mins"]


def clarity_features(df):
    c, q, l = df.chronotype.map(CHRONO), df.sleep_quality.map(QUALITY), df.day_load.map(LOAD)
    return np.column_stack([
        df.hour, c, c == 0, df.sleep_hours, q, q == 1, l, l == 1, df.matcha, df.walk, df.nap,
    ]).astype(float)


def session_features(clarity, effort, duration):
    e = np.asarray(effort)
    return np.column_stack([clarity, *[e == name for name in EFFORTS], duration]).astype(float)


def v2_formula(df):
    """The hand-written formula the app used before this homework (a baseline)."""
    s = df.chronotype.map({"early": -1, "middle": 0, "owl": 1.5}).to_numpy()
    h = df.hour.to_numpy()

    def bump(size, center, width):
        return size * np.exp(-(((h - (center + s)) / width) ** 2))

    rhythm = 62 + bump(33, 9.5, 2.5) - bump(24, 14.5, 1.9) + bump(21, 18, 2.4)
    rhythm -= 38 / (1 + np.exp(-(h - (20.6 + s)) * 1.25))
    sleep = (df.sleep_hours - 7.5) * 6.2 + df.sleep_quality.map(
        {"Restless": -8, "Okay": 0, "Restorative": 4})
    packed = df.day_load == "Back-to-Back"
    load = df.day_load.map({"Light Day": 4, "Moderate": 0, "Back-to-Back": -9})
    load = load + np.where(packed, np.minimum(0, (h - 11) * -0.8), 0)
    boosts = df.matcha * bump(11, 14.2, 2.3) + df.walk * bump(9, 15.2, 3.2)
    boosts = boosts + df.nap * np.where(h >= 14 + s, bump(11, 17.5, 4.2), 0)
    return np.clip(rhythm + sleep + load + boosts, 16, 98).to_numpy()


def shrinkage(residuals, users):
    """How fast to trust one person's own check-ins over the average model.

    k = (spread within a person) / (spread between people), from a one-way
    random-effects model. The app's correction is sum(residuals) / (n + k).
    """
    g = pd.Series(residuals).groupby(np.asarray(users))
    within = g.var(ddof=1).mean()
    between = max(g.mean().var(ddof=1) - within / g.size().mean(), 1e-6)
    return within / between


def personalized_mae(residuals, users, k, n_checkins, rng):
    """MAE on a person's other ratings after learning from n of their check-ins."""
    errors = []
    for _, r in pd.Series(residuals).groupby(np.asarray(users)):
        r = rng.permutation(r.to_numpy())
        correction = r[:n_checkins].sum() / (n_checkins + k)
        errors.append(np.abs(r[20:] - correction).mean())
    return float(np.mean(errors))


def export_mlp(pipeline):
    scaler, net = pipeline[0], pipeline[-1]
    return {
        "mean": scaler.mean_.round(6).tolist(),
        "scale": scaler.scale_.round(6).tolist(),
        "weights": [w.round(5).tolist() for w in net.coefs_],  # [input][output]
        "biases": [b.round(5).tolist() for b in net.intercepts_],
        "activation": net.activation,
    }


def export_tree(clf):
    """The tree as plain lists. Node i asks: is feature[i] <= threshold[i]? A leaf has feature -1."""
    t = clf.tree_
    leaf = t.children_left < 0
    return {
        "feature": np.where(leaf, -1, t.feature).tolist(),
        "threshold": np.where(leaf, 0, t.threshold).round(4).tolist(),
        "yes": t.children_left.tolist(),
        "no": t.children_right.tolist(),
        "sessions": t.n_node_samples.tolist(),
        "chances": t.value[:, 0, :].round(5).tolist(),
    }


def table(title, rows):
    print(f"\n{title}")
    print(pd.DataFrame(rows).T.round(3).to_string())


def main():
    checkins = pd.read_csv(HERE / "data" / "clarity_checkins.csv")
    sessions = pd.read_csv(HERE / "data" / "focus_sessions.csv")

    # 80% of the people for training, 20% for the final test (same split for both tables)
    split = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=SEED)
    train_idx, _ = next(split.split(checkins, groups=checkins.user_id))
    train_users = set(checkins.user_id.iloc[train_idx])
    ctr, cte = (checkins[checkins.user_id.isin(train_users) == keep] for keep in (True, False))
    strain, stest = (sessions[sessions.user_id.isin(train_users) == keep] for keep in (True, False))
    folds = GroupKFold(n_splits=5)

    # ---------------------------------------------------------------- Model 1
    X, y = clarity_features(ctr), ctr.clarity_rating.to_numpy(float)
    Xt, yt = clarity_features(cte), cte.clarity_rating.to_numpy(float)
    candidates = {
        "Always the average": DummyRegressor(),
        "Linear regression": make_pipeline(StandardScaler(), Ridge()),
        "k-nearest neighbors": make_pipeline(
            StandardScaler(), KNeighborsRegressor(n_neighbors=15, weights="distance")),
        "Decision tree": DecisionTreeRegressor(min_samples_leaf=20, random_state=SEED),
        "Gradient boosting": HistGradientBoostingRegressor(
            max_iter=250, learning_rate=0.06, max_leaf_nodes=20, random_state=SEED),
        "Neural network": make_pipeline(StandardScaler(), MLPRegressor(
            hidden_layer_sizes=(32, 16), activation="tanh", alpha=1.0, learning_rate_init=0.002,
            batch_size=256, max_iter=300, early_stopping=True, n_iter_no_change=12,
            random_state=SEED)),
    }
    clarity_cv = {}
    for name, model in candidates.items():
        p = cross_val_predict(model, X, y, groups=ctr.user_id, cv=folds)
        clarity_cv[name] = {"cv_mae": mean_absolute_error(y, p), "cv_r2": r2_score(y, p)}
        if name == "Neural network":
            oof = p
    p = v2_formula(ctr)
    clarity_cv["V2 formula (old app)"] = {"cv_mae": mean_absolute_error(y, p), "cv_r2": r2_score(y, p)}
    table("Model 1, clarity: 5-fold CV on training people", clarity_cv)

    clarity_model = candidates["Neural network"].fit(X, y)
    pred = clarity_model.predict(Xt).clip(0, 100)
    clarity_test = {"mae": mean_absolute_error(yt, pred), "r2": r2_score(yt, pred),
                    "v2_formula_mae": mean_absolute_error(yt, v2_formula(cte))}

    # personal correction from someone's own check-ins
    k_clarity = shrinkage(y - oof, ctr.user_id)
    rng = np.random.default_rng(SEED)
    personal = {n: personalized_mae(yt - pred, cte.user_id, k_clarity, n, rng)
                for n in (0, 1, 3, 5, 10, 20)}

    # ---------------------------------------------------------------- Model 2
    # Out-of-fold clarity for the training sessions: same folds of people
    s_clarity = np.empty(len(strain))
    for a, b in folds.split(X, y, ctr.user_id):
        held_out = strain.user_id.isin(ctr.user_id.iloc[b]).to_numpy()
        fold_model = clone(candidates["Neural network"])
        s_clarity[held_out] = fold_model.fit(X[a], y[a]).predict(clarity_features(strain[held_out]))
    s_clarity = s_clarity.clip(0, 100)
    t_clarity = clarity_model.predict(clarity_features(stest)).clip(0, 100)

    S = session_features(s_clarity, strain.effort_type, strain.duration_mins)
    St = session_features(t_clarity, stest.effort_type, stest.duration_mins)
    code = {o: i for i, o in enumerate(OUTCOMES)}
    o, ot = strain.outcome.map(code).to_numpy(), stest.outcome.map(code).to_numpy()
    candidates2 = {
        "Always the most common": DummyClassifier(strategy="prior"),
        "Logistic regression": make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000)),
        "k-nearest neighbors": make_pipeline(StandardScaler(), KNeighborsClassifier(n_neighbors=200)),
        # CART: every question is the cut that gives the purest groups (Gini index).
        # At least 250 sessions per leaf, so each leaf's chances are reliable.
        "Decision tree": DecisionTreeClassifier(
            criterion="gini", max_depth=6, min_samples_leaf=250, random_state=SEED),
        "Gradient boosting": HistGradientBoostingClassifier(
            max_iter=80, learning_rate=0.05, max_leaf_nodes=10, random_state=SEED),
        "Neural network": make_pipeline(StandardScaler(), MLPClassifier(
            hidden_layer_sizes=(12,), activation="tanh", alpha=0.3, learning_rate_init=0.004, batch_size=128,
            max_iter=300, early_stopping=True, n_iter_no_change=15, random_state=SEED)),
    }
    session_cv = {}
    for name, model in candidates2.items():
        proba = cross_val_predict(model, S, o, groups=strain.user_id, cv=folds, method="predict_proba")
        session_cv[name] = {"cv_log_loss": log_loss(o, proba),
                            "cv_accuracy": accuracy_score(o, proba.argmax(1))}
        if name == "Decision tree":
            oof2 = proba
    table("Model 2, session outcome: 5-fold CV on training people", session_cv)

    session_model = candidates2["Decision tree"].fit(S, o)
    proba = session_model.predict_proba(St)
    values = np.array([OUTCOME_VALUE[x] for x in OUTCOMES])
    score, actual = proba @ values, values[ot]
    session_test = {
        "log_loss": log_loss(ot, proba),
        "accuracy": accuracy_score(ot, proba.argmax(1)),
        "majority_accuracy": float(np.bincount(ot).max() / len(ot)),
    }
    # Does the ranking help? Compare how sessions the model likes really went.
    order = np.argsort(-score)
    fifth = len(order) // 5
    session_test["draining_in_top_fifth"] = float((ot[order[:fifth]] == 0).mean())
    session_test["draining_overall"] = float((ot == 0).mean())
    session_test["draining_in_bottom_fifth"] = float((ot[order[-fifth:]] == 0).mean())

    # personal correction per effort type
    resid = values[o] - oof2 @ values
    k_session = shrinkage(resid, strain.user_id.astype(str) + strain.effort_type)

    metrics = {
        "data": {"checkins": len(checkins), "sessions": len(sessions),
                 "train_people": len(train_users), "test_people": cte.user_id.nunique()},
        "clarity_cv": clarity_cv, "clarity_test": clarity_test,
        "clarity_mae_after_n_checkins": personal,
        "session_cv": session_cv, "session_test": session_test,
        "k_clarity": k_clarity, "k_session": k_session,
    }
    metrics = json.loads(json.dumps(metrics, default=float), parse_float=lambda v: round(float(v), 4))
    (HERE / "metrics.json").write_text(json.dumps(metrics, indent=2) + "\n")

    APP_MODEL_DIR.mkdir(parents=True, exist_ok=True)
    (APP_MODEL_DIR / "chronoload-model.json").write_text(json.dumps({
        "clarityFeatures": CLARITY_FEATURES,
        "clarity": export_mlp(clarity_model),
        "sessionFeatures": SESSION_FEATURES,
        "outcomes": OUTCOMES,
        "outcomeValues": values.tolist(),
        "session": export_tree(session_model),
        "kClarity": round(float(k_clarity), 3),
        "kSession": round(float(k_session), 3),
        "testMae": round(clarity_test["mae"], 1),
        "trainedOn": {"checkins": len(ctr), "sessions": len(strain), "people": len(train_users)},
    }) + "\n")

    # 40 test rows with Python's answers, so `npm test` can check the app agrees
    pick = stest.sample(40, random_state=SEED)
    c = clarity_model.predict(clarity_features(pick)).clip(0, 100)
    pr = session_model.predict_proba(session_features(c, pick.effort_type, pick.duration_mins))
    cases = [{**row, "clarity": round(float(ci), 4), "proba": [round(float(v), 5) for v in pi]}
             for row, ci, pi in zip(
                 pick.drop(columns=["user_id", "day", "outcome"]).to_dict("records"), c, pr)]
    (APP_MODEL_DIR / "parity-cases.json").write_text(json.dumps(cases, indent=1) + "\n")

    print("\nTest people (never used to choose anything):")
    print(json.dumps({k: metrics[k] for k in (
        "clarity_test", "clarity_mae_after_n_checkins", "session_test", "k_clarity", "k_session")}, indent=2))


if __name__ == "__main__":
    main()
