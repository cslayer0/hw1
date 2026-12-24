# ChronoLoad

**▶ Try it in your browser (no install): https://cslayer0.github.io/hw1/**

ChronoLoad predicts how clear your mind will be through the day and suggests the task that fits right now: hard thinking at your peak, light tasks in your dip.

> **This is Version 3 (HW3, final homework).** The predictions and the recommendations used to be hand-written formulas. They now come from **two models trained on synthetic data**, which run inside the app.
> Earlier versions: [`v1`](https://github.com/cslayer0/hw1/tree/v1) (HW1) · [HW2 report, in Greek](REPORT.md)

| HW3 step | Where |
|---|---|
| 1. Synthetic data | [`ml/generate_data.py`](ml/generate_data.py) → [`ml/data/`](ml/data) · [details](#1-the-synthetic-data) |
| 2. Training | [`ml/train.py`](ml/train.py) → [`ml/metrics.json`](ml/metrics.json) · [details](#2-the-models) |
| 3. Model connected to the app | [`src/model/index.ts`](src/model/index.ts) · [details](#3-how-the-app-uses-the-models) |
| 4. Fixes and open issues | [Fixed](#4-what-was-fixed) · [**Known issues**](#known-issues) |

---

## 1. The synthetic data

The app has no real users to learn from, so `generate_data.py` simulates 500 people for 14 days each.

* Every person has **hidden traits**: own body clock, sleep need, sensitivity to a packed schedule and to caffeine, favourite kind of work. The models never see them.
* Clarity follows a body-clock rhythm (morning peak, after-lunch dip, evening second wind), minus tiredness that builds up during the day. A short night hurts more in the afternoon, and more on a packed day.
* Ratings include random noise, because people do not rate themselves perfectly.
* Tired people drink matcha and nap more often. This is a deliberate trap: a simple average makes matcha look almost useless (+1.3), although in the simulation it helps (+6.6).

| File | Rows | One row is | Target |
|---|---:|---|---|
| `clarity_checkins.csv` | 35,000 | one "how clear do you feel?" rating | `clarity_rating` (0–100) |
| `focus_sessions.csv` | 14,000 | one focus session on a task | `outcome` (*Effortless Flow*, *Just Right*, *A Bit Draining*) |

The inputs are only things the app really knows: hour, rhythm type, sleep hours and quality, schedule, boosts, and for sessions the effort type and duration.

## 2. The models

| | Model 1: Clarity | Model 2: Session outcome |
|---|---|---|
| Role | **Predictive model** (the energy wave) | **Recommender** (Brain Match, the task ranking) |
| Task | Regression, 0–100 | Classification, 3 outcomes |
| Input | hour, rhythm type, sleep, schedule, boosts | *predicted* clarity, effort type, duration |
| Chosen model | Neural network (32 + 16 units) | **Decision tree** (CART, Gini index, 32 leaves) |

**How they were tested.** 400 people are used for training and 100 are kept apart for the final test, so every score is about people the model has never seen. Models were compared with 5-fold cross-validation on the training people.

| Model 1, cross-validation | Average error (points) | R² |
|---|---:|---:|
| Always the average | 18.0 | 0.00 |
| Linear regression | 13.5 | 0.44 |
| Old V2 formula | 12.2 | 0.51 |
| k-nearest neighbors (k = 15) | 11.8 | 0.55 |
| Decision tree | 10.2 | 0.66 |
| Gradient boosting | 9.2 | 0.73 |
| **Neural network** | **9.2** | **0.73** |

| Model 2, cross-validation | Log loss (lower is better) | Accuracy |
|---|---:|---:|
| Always the most common outcome | 1.078 | 39% |
| Logistic regression | 0.887 | 60% |
| **Decision tree** | 0.847 | 59% |
| Neural network | 0.845 | 60% |
| Gradient boosting | 0.839 | 59% |
| k-nearest neighbors (k = 200) | 0.838 | 59% |

**Why these two.** The comparison includes the methods from the class (decision trees and k-NN).

* **Recommender: a decision tree.** The four best models are practically tied, so the simplest one to explain wins. The app shows which branch a task ended up in and how many similar sessions are there. At least 250 sessions per leaf keep the chances reliable.
* **Clarity: a neural network.** Here the tree and k-NN are clearly less accurate, and a tree would draw the energy wave as a staircase. Gradient boosting is equally accurate but has the same staircase problem.

**Final test on the 100 unseen people**

* **Clarity:** average error **9.5 points**, R² 0.71. The old formula: 12.1 points.
* **Session outcome:** 58% accuracy (always guessing the most common outcome: 39%).
* **Does the ranking help?** Among the 20% of sessions the model scored highest, 11% felt draining. Among the 20% it scored lowest, 89% did.
* **Does it learn cause and effect?** On new simulated people, matcha gives +6.6 points in the afternoon and the model learned +6.4 (`python ml/check_effects.py`).

> These numbers show that the models learned the *simulation*. They do not show that the app is right about real people. See [Known issues](#known-issues).

## 3. How the app uses the models

`train.py` saves the network weights and the tree's questions to `src/model/chronoload-model.json` (13 KB). `src/model/index.ts` runs them in the browser, so the app still needs no server. `npm test` checks 40 cases against Python's answers, and GitHub publishes a new version only if they agree.

**Replaced by the models:** the energy wave, the Morning / Midday / Evening buttons (now the predicted peak and dip), Brain Match and the ranking, each task's best 2 hours, and the lift shown for each boost.

**New features that the connection needed:**

* **Clarity check-in** (Rhythm → *Tell ChronoLoad*). The app never asked how the user really feels, so it could not collect the value the model predicts. The answer now moves the user's own wave.
* **Session check-ins are saved** with their conditions, and change how that kind of task is ranked for this user.
* **Real Personal Fit.** It used to start from invented history (24 reflections, 94%). It is now measured from the user's own check-ins and is empty until there is one.
* **Explanations from the model.** ⓘ splits each Clarity prediction into parts that add up exactly (Shapley values), and shows the tree branch behind each Brain Match.
* **CSV export** (Help → *Your check-ins*), with the same columns as the training data, so real data could later replace the synthetic data.

How personal learning works: the correction is the user's average miss, reduced while there are few check-ins. How much to reduce it was measured in training. On the unseen people, the average error drops from 9.5 points to 8.2 after 3 check-ins and 7.9 after 10.

<table>
<tr><th>Clarity check-in</th><th>Why this clarity?</th><th>Why this task?</th></tr>
<tr>
<td><img src="report/img/v3-checkin.jpg" width="240" alt="Check-in slider under the clarity prediction"></td>
<td><img src="report/img/v3-clarity.jpg" width="240" alt="Clarity prediction split into parts"></td>
<td><img src="report/img/v3-match.jpg" width="240" alt="Brain Match calculated from the chances of three outcomes"></td>
</tr>
</table>

## 4. What was fixed

Every screen and button was checked again. These did not work properly and were fixed:

| Problem | Fix |
|---|---|
| Refreshing the page deleted all tasks and settings | Saved in the browser. Sleep, schedule and boosts reset each new day |
| Focus timer counted up forever and ignored the task's duration | Shows time out of the planned duration, stops and asks for the check-in |
| **+5m** skipped the timer 5 minutes ahead | Makes the session 5 minutes longer |
| The timer lost time in a background tab | Follows the real clock |
| A session could be completed without starting it | The button works only after the timer has started |
| After a session, Focus kept showing the finished task; with no tasks it was blank | Shows the next best task, or a link to add one |
| "Best recharge break" could be 6 AM after a bad night | Searches only the hours after the peak |
| Boost messages always promised the same lift (e.g. "+11%") | Shows the model's lift for today's inputs |
| The app never used the real time | **Now** button |
| Auto-Tagger tagged "Decode…" as coding and did not know Greek | Matches the start of words, in English and Greek |
| Enter did nothing in the new-task box | Enter runs Auto-Tag |
| Sliders turned black with some colours | New slider style |

## Known issues

**1. The models have never seen real people.**
*What it is:* the simulator's numbers (how much an hour of sleep is worth, how deep the dip is) are assumptions. If they are wrong, the predictions are wrong too.
*What was tried:* testing only on unseen simulated people, hidden traits and noise so the task is not too easy, and personal check-ins that correct the average. The full fix is to retrain on exported real check-ins, which needs real users over several weeks.

**2. Check-ins move the wave up or down, but do not change its shape.**
*What it is:* if your personal peak is at 1 PM, the app cannot discover it. It only learns that you are generally higher or lower than average.
*What was tried:* the three rhythm types move the curve, and the check-ins add a correction. Learning a personal shape needs many ratings at different hours from each user.

**3. Early hours are weak for night owls.**
*What it is:* the wave starts at 6 AM for everybody, but the simulated night owls are asleep then, so there is no data for them before 7 AM and the model guesses.
*What was tried:* people in the data are rated only while awake, which is realistic but leaves this gap. A proper fix is to ask for the wake-up time and start the wave there.

**4. The Auto-Tagger is a list of words, not a trained model.**
*What it is:* it misses tasks without a known word. "Prepare the thesis defense" becomes *Steady Rhythm*.
*What was tried:* more words, Greek words and matching only the start of words. The effort type can still be changed by hand before saving. A real fix is a text model trained on labelled task titles.

**5. Brain Match moves in steps, and similar tasks can tie.**
*What it is:* a decision tree gives the same answer to everything in one leaf, so a small change in clarity can change nothing, or make a match jump. Two tasks of the same type and similar length often have the same score, and then keep their order in the list.
*What was tried:* limiting the tree's size, which makes the steps reliable but not smaller. A smooth model (neural network) was tested and was not more accurate, so the readable tree was kept.

**6. No alert when a session ends in the background.**
*What it is:* the "Time is up" message appears only inside the app.
*What was tried:* the timer now follows the real clock, so the time is correct when you return. A notification would need the browser's permission.

**7. Data stays in one browser.**
*What it is:* there is no account, so a phone and a laptop do not share tasks or check-ins, and clearing the browser data deletes them.
*What was tried:* saving in the browser and CSV export. Syncing needs a server, and GitHub Pages hosts only static files.

**8. The interface is only in English.** Requested by one HW2 reviewer. The reasons are in the [HW2 report](REPORT.md#6-προτάσεις-που-δεν-υλοποιήθηκαν).

---

## Check it in 2 minutes

1. Open the [app](https://cslayer0.github.io/hw1/) and go through the welcome tour.
2. On **Rhythm**, tap *Morning*, then *Midday*. The suggested task changes from Deep Flow to Light & Cozy.
3. Tap **ⓘ** next to Clarity and next to Brain Match.
4. On **Tune**, choose a short night and a *Back-to-Back* day. The wave drops.
5. Tap **Tell ChronoLoad**, move the slider and save. Your whole wave moves.
6. Tap **Start focus**, then **Complete Session & Reflect**. The answer changes the ranking of that kind of task.

## Run it locally

The app needs [Node.js](https://nodejs.org) 20 or newer:

```bash
git clone https://github.com/cslayer0/hw1
cd hw1
npm install
npm run dev      # then open the address it prints
npm test         # app predictions = Python predictions
```

To rebuild the data and the models (Python 3.12 or newer, about 1 minute):

```bash
pip install -r ml/requirements.txt
python ml/generate_data.py
python ml/train.py
```

## Tech stack

* **App:** React, Tailwind CSS, inline SVG, `lucide-react` icons, Web Audio API for the ambient sound
* **Models:** Python, NumPy, pandas, scikit-learn. In the browser: plain TypeScript, no ML library
