# ChronoLoad

**▶ Try it in your browser (no install): https://cslayer0.github.io/hw1/**

> **This is Version 2 (HW2).** It was revised after interviews with 4 reviewer teams.
> 📄 **[REPORT.md](REPORT.md)** (in Greek): what each team said, every change and why, and the suggestions that were not implemented.
> The original version the reviewers tested is preserved at tag [`v1`](https://github.com/cslayer0/hw1/tree/v1) · [see all changes V1 → V2](https://github.com/cslayer0/hw1/compare/v1...main).

<details>
<summary>Run it locally instead</summary>

Requires [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone https://github.com/cslayer0/hw1
cd hw1
npm install
npm run dev
```

Then open the `http://localhost:5173` address it prints.
</details>

This project integrates **both** a predictive model and a recommender system that work together:

### 1. The Predictive Model (Daily Energy Wave)

Just like a weather app forecasts hourly temperature or a navigation app predicts traffic, ChronoLoad predicts your **hourly mental clarity (%)** from 6:00 AM to 11:00 PM.

* **What it models:** It starts with a natural two-process circadian rhythm (modeling the morning analytical peak, the post-lunch afternoon dip, the early-evening creative second wind, and night wind-down).
* **Dynamic inputs:** The forecast shifts in real time based on your rhythm type (*Early bird*, *In between*, *Night owl*, which moves the whole curve earlier or later), how much you slept last night, your sleep quality (*Restless*, *Okay*, *Restorative*), how packed your schedule is (*Light Day*, *Moderate*, *Back-to-Back*), and quick micro-boosts during the day (like drinking matcha, taking a 15-minute sunlight walk, or taking a 20-minute power nap).
* **Explainable:** every percentage has an ⓘ button that shows the exact calculation with your current inputs.

### 2. The Recommender System (Mind-Match Task Router)

Instead of showing a static list sorted only by due date, ChronoLoad uses a hybrid recommender system to score and rank your tasks for the **current time window**.

* **Effort Profiling:** Tasks are grouped into three psychological effort tiers:
  * **Deep Flow:** High analytical load (coding, math proofs, debugging).
  * **Steady Rhythm:** Associative and creative work (writing, summarizing papers, wireframing).
  * **Light & Cozy:** Low-friction tasks for low-energy windows (answering emails, tidying files, organizing notes).
* **Real-Time Re-Ranking:** When your predicted clarity is high (e.g., 92% at 9:30 AM), the recommender surfaces *Deep Flow* tasks. When your clarity dips (e.g., 46% at 2:30 PM), it protects you from burnout by swapping in *Light & Cozy* 15-minute wins.
* **You stay in control:** tap **Not now** to skip a suggestion, or overrule the Auto-Tagger's effort type before saving a task.
* **Feedback Loop:** After finishing a focus session, a 1-tap check-in asks how the task felt (*Effortless Flow*, *Just Right*, or *A Bit Draining*). In this prototype it updates your **Personal Fit** score (the starting history is example data). A full version would use these check-ins to re-fit your own energy wave.

---

## How to Explore the Interactive Mockup

The mockup is a clickable, self-contained preview, so a brand-new user can test the core loops right away. On the first visit a **4-step welcome tour** explains the app and asks two quick questions (rhythm type, sleep). You can replay it any time from **Help** at the top of the app. Then:

1. **Scrub Through Time (`Rhythm` Tab):**
   * Drag the slider on the **Today's Energy Wave** card (or tap the presets *Morning*, *Midday*, *Evening*, *Wind*, which follow your rhythm type).
   * Watch the **Brain Aura** character change, and the **Matched to Your Brain Now** cards re-rank their `% Brain Match` as the hour changes. Tap **ⓘ** next to any percentage to see how it is calculated.
   * Tap **Not now** on the top suggestion to see the next best one (with Undo).
   * Toggle the **Gentle Boosts** (`Matcha`, `15m Walk`, `Power Nap`) to see the afternoon curve lift in real time.

2. **Manage Tasks (`Queue` Tab):**
   * Type a new task (or tap a sample like *"Debug Python script"*) and hit **Auto-Tag**. It previews the effort type, duration and best time window. Not right? Change the effort type before saving.
   * Each task has **Done**, **Delete** (both with Undo) and **Start focus**. Finished tasks are listed under *Done today*.

3. **Run a "What-If" Check-In (`Tune` Tab):**
   * Change your rhythm type, **Sleep Last Night** (`3.0h` to `9.5h`), sleep quality and **Today's Schedule & Social Load**.
   * The energy wave right there updates instantly, compared with a dashed *typical day*, and a message confirms the new peak.

4. **Complete a Mindful Sprint (`Focus` Tab):**
   * Tap **Start focus** on any task to open the breathing timer. The ambient sound (*Soft Rain* or *Warm Waves*, generated live with the Web Audio API) plays while the timer runs; there is a mute button.
   * Tap **Complete Session & Reflect** for the 1-tap check-in that updates your Personal Fit score.

---

## Tech Stack (Current Prototype)

* **Frontend:** React (Hooks & memoized state simulation for the energy curve and task scoring)
* **Styling:** Tailwind CSS with a custom warm oat, lavender, sage, and peach psychology palette
* **Graphics & Icons:** Custom inline SVG for the smooth cubic-bezier energy wave and expressive character states, paired with `lucide-react` icons