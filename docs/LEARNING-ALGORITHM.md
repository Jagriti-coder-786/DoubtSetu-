# Deterministic Mastery & Planning Algorithms

Implemented purely in [`server/learning.js`](../server/learning.js) without generative AI dependency.

## 1. Topic Mastery (`mastery(attempts, now)`)

- **Unassessed State**: Topics with `0` valid evaluated attempts return `score: null`, `accuracy: null`, `count: 0`, `confidence: 'none'` (never fabricated `0%`).
- **Evidence Weighting**: For each valid attempt $i$ with score $s_i \in [0, 1]$, difficulty $d_i \in \{1, 2, 3\}$, hints used $h_i \in \{0, 1, 2\}$, and age in days $\Delta t_i$:
  - Recency decay weight: $w_i = e^{-\Delta t_i / 30}$
  - Hint-adjusted quality: $q_i = s_i \cdot (1 - 0.15 h_i)$
  - Difficulty multiplier: $m_i = 0.8 + 0.1 d_i$
- **Retention Decay & Final Score**:
  - Let $\Delta t_{\text{last}}$ be days since the most recent attempt.
  - Retention factor: $R = 0.985^{\Delta t_{\text{last}}}$
  - Mastery: $\text{score} = \text{clamp}\left(\text{round}\left(100 \cdot \frac{\sum w_i q_i m_i}{\sum w_i} \cdot R\right), 0, 100\right)$
- **Spaced Repetition Review Interval**:
  - `score < 40` → `1` day
  - `40 ≤ score < 75` → `3` days
  - `score ≥ 75` → `7 + 2 * max(0, perfectCount - 3)` days (capped at `30` days)
- **Evidence Strength**: `limited` (`< 3` attempts), `moderate` (`3–4`), `more evidence` (`≥ 5`).

## 2. Dynamic Study Planner (`makePlan`)

- Respects `minutes` daily budget (`15–180`), `days` horizon (`1–30`), `goal` (`balanced`, `weak`, `exam`), optional `examDate` ceiling, `prerequisites`, and preserved completed tasks.
- Priority rank per topic:
  $$\text{rank}(t) = (100 - \text{score}_t) \cdot g_{\text{weak}} + \mathbf{1}_{\text{due}} \cdot 30 + g_{\text{exam}} - 12 \cdot \text{unmetPrerequisites}(t)$$
- Schedules `review` / `assessment` / `recall` activities greedily across UTC dates without exceeding each day's time budget.
- Completing a planner task records completion only and never mutates mastery without evaluated attempt evidence.

## 3. Known Limitations

- The forgetting curve ($0.985^{\Delta t}$) and difficulty multipliers are deterministic heuristics rather than empirically fitted IRT/BKT parameters.
- Prerequisite relationships rely on extracted syllabus metadata.
- Planner budgets operate on UTC calendar day strings (`YYYY-MM-DD`).
