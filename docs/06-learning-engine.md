# DOUBTSETU — Socratic Learning Engine & Mastery Algorithm

**Document Reference:** `DOC-LRN-006`  
**Version:** 1.0.0  
**Pedagogical Foundation:** Bloom's Taxonomy + Ebbinghaus Forgetting Curve + SuperMemo SM-2 Spaced Repetition

---

## 1. The Socratic Pedagogical Philosophy

Traditional EdTech chatbots optimize for immediate gratification: a student pastes a complex physics or calculus problem, and the AI instantly generates a complete, multi-step derivation. This triggers cognitive passivity—the student skims the steps, feels an **illusion of competence**, but fails to replicate the problem under exam conditions.

DoubtSetu dismantles this failure mode by operating as an unyielding **Socratic Cognitive Guide**:

```
      [Student Inquires About a Problem]
                      │
                      ▼
            ┌──────────────────┐
            │   STAGE 1: HINT  │ ──► Conceptual Clue / Diagnostic Question
            └─────────┬────────┘
                      │ Student solves / attempts
                      ▼
            ┌──────────────────┐
            │ STAGE 2: EXPLAIN │ ──► Deep Analogy + [Page X] Source Grounding
            └─────────┬────────┘
                      │ Student requests final check
                      ▼
            ┌──────────────────┐
            │ STAGE 3: ANSWER  │ ──► Rigorous Exam Rubric + Common Pitfalls
            └─────────┬────────┘
                      │
                      ▼
            [Active Recall Trigger] ──► Auto-generated Micro-Quiz on Topic
```

---

## 2. Three-Tier Socratic State Machine

### Stage 1: Conceptual Clue (HINT)
* **Goal**: Activate prior knowledge and test foundational assumptions.
* **Token Budget**: 150 tokens.
* **Format**:
  - A brief diagnostic question (e.g., *"Before applying Gauss's Law here, what symmetry does this charge distribution possess?"*).
  - Identification of the governing law without calculating values.
  - A subtle nudge directing the student to Page X of their uploaded notes.
* **Student Progression**: The student can either reply with their intermediate step or click *"I'm stuck, explain the concept"*.

### Stage 2: Conceptual Breakdown (EXPLANATION)
* **Goal**: Demystify the theoretical principles without solving the student's exact numerical homework problem.
* **Token Budget**: 450 tokens.
* **Format**:
  - Intuitive physical or real-world analogy.
  - Systematic explanation of the mechanism.
  - Verifiable citation stamps: `[Page 42]`.
  - Step-by-step schematic of the reasoning flow.

### Stage 3: Exam-Grade Synthesis (ANSWER)
* **Goal**: Provide the definitive benchmark answer aligned with competitive board marking criteria.
* **Token Budget**: 1,000 tokens.
* **Format**:
  - **Governing Law / Formula**: Clear mathematical statement.
  - **Step-by-Step Derivation**: Cleanly formatted LaTeX math notation.
  - **Final Boxed Result**: Highlighting units and dimensional validity.
  - **Marking Scheme Rubric**: Breakdown showing where step marks are awarded (e.g., *1 mark for formula, 2 marks for derivation, 1 mark for final units*).
  - **Exam Trap Warning**: Highlight the 2 most frequent errors made by candidates on this specific question.

---

## 3. Mathematical Memory Heatmap & Mastery Algorithm

A student's mastery of a topic is not a binary switch (known/unknown). It is a continuous, decaying probability distribution influenced by historical recall accuracy, response latency, problem difficulty, and elapsed time since last retrieval.

### Input Signals
1. $A$: Historical accuracy percentage on topic quizzes ($0 \le A \le 1.0$).
2. $N$: Total number of attempts on this topic ($N \ge 0$).
3. $D$: Average difficulty weight of attempted questions ($1.0 = \text{Easy}, 1.25 = \text{Medium}, 1.5 = \text{Hard}$).
4. $T_{\text{response}}$: Average time spent per question normalized against expected time ($S = \text{Speed Factor}$).
5. $\Delta t$: Days elapsed since the student last actively revised or practiced this topic.
6. $EF$: SuperMemo Easiness Factor (initialized at $2.5$, minimum $1.3$).

---

### Mathematical Formula Definition

#### Step 1: Raw Attempt Accuracy Score ($R$)
To protect against misleading scores (e.g., a student getting 1/1 correct and showing 100% mastery), we use **Bayesian Laplace Smoothing** with a prior baseline of 50%:
$$R = \frac{\text{Correct Responses} + 2}{\text{Total Questions Answered} + 4} \times 100$$

#### Step 2: Speed and Latency Modifier ($S$)
Answering an MCQ in 15 seconds indicates automated retrieval fluency; taking 180 seconds indicates effortful deduction or guessing:
$$S = \begin{cases} 
1.05 & \text{if } T_{\text{response}} \le 0.75 \times T_{\text{target}} \quad (\text{Fast Recall}) \\
1.00 & \text{if } 0.75 \times T_{\text{target}} < T_{\text{response}} \le 1.25 \times T_{\text{target}} \quad (\text{Normal}) \\
0.85 & \text{if } T_{\text{response}} > 1.25 \times T_{\text{target}} \quad (\text{Sluggish / Hesitant})
\end{cases}$$

#### Step 3: Base Acquisition Score ($M_0$)
$$M_0 = \min\left(100, R \times S \times \min(1.0, 0.4 + 0.2 \times N)\right)$$
*Notice that for $N < 3$ attempts, the score is mathematically capped to prevent unearned "Mastered" classifications during the cold-start phase.*

#### Step 4: Spaced Repetition Memory Decay ($M(t)$)
Memory decays logarithmically according to an adjusted Ebbinghaus curve moderated by the topic's repetition interval ($I$) and easiness factor ($EF$):
$$M(t) = M_0 \times \exp\left( - \frac{\lambda \times \Delta t}{I \times EF} \right)$$
Where:
- $\lambda = 0.15$ (Curriculum decay coefficient).
- $I$: Current revision interval in days (starts at 1, escalates to 3, 7, 16, 35 upon successful recalls).
- $\Delta t$: Days elapsed since last quiz or Socratic review.

---

### Heatmap Classification Tiers

| Tier Name | Score Range | UI Hex Color | Visual Meaning | Pedagogical Action |
| :--- | :--- | :--- | :--- | :--- |
| **Critical** | `0 – 30` | `#EF4444` (Crimson) | Severe cognitive deficit / Not retained | Immediate intervention; prioritized in daily study planner |
| **Weak** | `31 – 50` | `#F97316` (Amber) | Partial recall with frequent errors | Schedule Socratic hint breakdown & 5-question micro-quiz |
| **Developing**| `51 – 70` | `#FBBF24` (Yellow) | Conceptual grasp present; slow latency | Flashcard speed drill; practice medium-difficulty problems |
| **Good** | `71 – 85` | `#3B82F6` (Indigo) | Reliable recall under normal conditions | Spaced review scheduled in 7 days |
| **Mastered** | `86 – 100` | `#10B981` (Emerald) | High-speed, high-accuracy retention | Spaced review scheduled in 21–30 days |

> **Pedagogical Note on Mastery Estimation**:
> The DoubtSetu UI explicitly labels this metric as an **"Algorithmic Mastery Score"** derived from digital retrieval events, distinguishing it from an infallible measure of biological neuro-synaptic retention.

---

## 4. Spaced-Repetition Daily Decay Cron (BullMQ)

Every midnight (UTC), a background BullMQ cron job evaluates all `topicMastery` records:

```javascript
export async function processDailyMemoryDecayJob() {
  const activeMasteryRecords = await TopicMastery.find({
    masteryScore: { $gt: 0 }
  });

  for (const record of activeMasteryRecords) {
    const daysSince = Math.floor((Date.now() - record.lastRevisedAt) / (1000 * 60 * 60 * 24));
    if (daysSince > 0) {
      // Apply decay formula
      const decayedScore = Math.max(0, Math.round(
        record.masteryScore * Math.exp(- (0.15 * daysSince) / (record.repetitionIntervalDays * record.easinessFactor))
      ));
      
      record.masteryScore = decayedScore;
      record.status = deriveMasteryStatus(decayedScore);
      await record.save();
    }
  }
}
```

---

## 5. Quiz & Active Recall Architecture

### 1. Multi-Format Assessment Generation
The quiz engine prompts Gemini 1.5 Flash using strict JSON schema validation to produce 4 distinct formats directly derived from indexed document chunks:
* **Multiple Choice Questions (MCQs)**: 4 options with plausible distractors, common mathematical trap answers, and detailed rationales.
* **Short-Answer Concept Prompts**: Questions requiring a 1–2 sentence keyword-specific explanation evaluated by semantic string comparison.
* **Rapid-Fire Flashcards**: Front question / Back answer cards optimized for high-volume active recall drills.
* **Fill-in-the-Blank Prompts**: Key terms or formula symbols removed from canonical textbook definitions.

### 2. Tamper-Proof Evaluation Architecture
To prevent browser dev-tools inspection and cheating:
1. When `POST /api/quizzes/generate` runs, the full question set with `correctIndex` and `explanation` is stored in MongoDB.
2. The response sent to the React client has `correctIndex` and `explanation` stripped out.
3. The client submits only an array of answers: `{ responses: [{ questionId, selectedOption, timeSpentSeconds }] }`.
4. The server performs ground-truth evaluation, updates the `quizAttempts` collection, recalibrates `topicMastery`, and only then returns the solutions to the client.

### 3. Negative Marking Toggle
For competitive examinations (e.g. JEE/NEET), a toggle applies realistic scoring:
* Correct Answer: $+4$ marks
* Incorrect Distractor: $-1$ mark
* Unattempted: $0$ marks
This trains students in **risk-reward calibration** and discourages blind guessing.
