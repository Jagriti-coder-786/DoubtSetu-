# DoubtSetu — Academic Quality Report

- **Engine:** `server/academic-quality.js` + `server/academic.js` + `server/academic-core.js`
- **Question Quality Guards:** Strictly rejects syllabus-lookup stems (`"Which of the following topics is included in Module V according to the syllabus?"`, `"According to the resource..."`, `"What does this process achieve?"`), Hindi/Hinglish syllabus-lookup variants, duplicate stems, and implausible distractors.
- **Notes Quality Guards:** Requires 3 substantive distinct sections, a developed example, low copy ratio, and low lexical repetition.
- **Verification:** 56/56 deterministic academic-quality tests + 19/19 academic integration tests passed.
