export const DEMO_SUBJECTS = ['DBMS', 'Java', 'DSA'];

export const DEMO_TOPICS = {
  DBMS: [
    'Introduction',
    'Relations',
    'Normalization',
    'SQL',
    'Transactions',
    'Keys',
    'ER model',
    'Indexing',
  ],
  Java: [
    'Basics',
    'OOP',
    'Classes',
    'Inheritance',
    'Threads',
    'Exceptions',
    'Collections',
    'Arrays',
  ],
  DSA: [
    'Arrays',
    'Linked lists',
    'Stacks',
    'Queues',
    'Trees',
    'Graphs',
    'Sorting',
    'Searching',
  ],
};

export const DEMO_MASTERY_INITIAL = [
  { subject: 'DBMS', topic: 'Introduction', score: 92, intervalDays: 14, accuracyAvg: 94, independenceAvg: 90, hintDependencyScore: 95, delayedRecallScore: 90 },
  { subject: 'DBMS', topic: 'Relations', score: 82, intervalDays: 7, accuracyAvg: 84, independenceAvg: 80, hintDependencyScore: 85, delayedRecallScore: 80 },
  { subject: 'DBMS', topic: 'Normalization', score: 34, intervalDays: 0, accuracyAvg: 33, independenceAvg: 45, hintDependencyScore: 55, delayedRecallScore: 0 },
  { subject: 'DBMS', topic: 'SQL', score: 68, intervalDays: 3, accuracyAvg: 70, independenceAvg: 66, hintDependencyScore: 72, delayedRecallScore: 65 },
  { subject: 'DBMS', topic: 'Transactions', score: 45, intervalDays: 1, accuracyAvg: 48, independenceAvg: 50, hintDependencyScore: 60, delayedRecallScore: 0 },
  { subject: 'DBMS', topic: 'Keys', score: 85, intervalDays: 7, accuracyAvg: 88, independenceAvg: 82, hintDependencyScore: 88, delayedRecallScore: 82 },
  { subject: 'DBMS', topic: 'ER model', score: 90, intervalDays: 14, accuracyAvg: 92, independenceAvg: 88, hintDependencyScore: 92, delayedRecallScore: 88 },
  { subject: 'DBMS', topic: 'Indexing', score: 78, intervalDays: 3, accuracyAvg: 80, independenceAvg: 75, hintDependencyScore: 80, delayedRecallScore: 74 },

  { subject: 'Java', topic: 'Basics', score: 92, intervalDays: 14, accuracyAvg: 95, independenceAvg: 90, hintDependencyScore: 95, delayedRecallScore: 88 },
  { subject: 'Java', topic: 'OOP', score: 80, intervalDays: 7, accuracyAvg: 82, independenceAvg: 78, hintDependencyScore: 84, delayedRecallScore: 76 },
  { subject: 'Java', topic: 'Classes', score: 65, intervalDays: 3, accuracyAvg: 66, independenceAvg: 64, hintDependencyScore: 70, delayedRecallScore: 60 },
  { subject: 'Java', topic: 'Inheritance', score: 70, intervalDays: 3, accuracyAvg: 72, independenceAvg: 68, hintDependencyScore: 75, delayedRecallScore: 66 },
  { subject: 'Java', topic: 'Threads', score: 32, intervalDays: 0, accuracyAvg: 30, independenceAvg: 40, hintDependencyScore: 50, delayedRecallScore: 0 },
  { subject: 'Java', topic: 'Exceptions', score: 57, intervalDays: 1, accuracyAvg: 58, independenceAvg: 55, hintDependencyScore: 65, delayedRecallScore: 0 },
  { subject: 'Java', topic: 'Collections', score: 81, intervalDays: 7, accuracyAvg: 84, independenceAvg: 78, hintDependencyScore: 85, delayedRecallScore: 77 },
  { subject: 'Java', topic: 'Arrays', score: 69, intervalDays: 3, accuracyAvg: 70, independenceAvg: 68, hintDependencyScore: 74, delayedRecallScore: 62 },

  { subject: 'DSA', topic: 'Arrays', score: 81, intervalDays: 7, accuracyAvg: 82, independenceAvg: 80, hintDependencyScore: 85, delayedRecallScore: 78 },
  { subject: 'DSA', topic: 'Linked lists', score: 35, intervalDays: 0, accuracyAvg: 34, independenceAvg: 42, hintDependencyScore: 52, delayedRecallScore: 0 },
  { subject: 'DSA', topic: 'Stacks', score: 74, intervalDays: 3, accuracyAvg: 75, independenceAvg: 72, hintDependencyScore: 78, delayedRecallScore: 70 },
  { subject: 'DSA', topic: 'Queues', score: 61, intervalDays: 3, accuracyAvg: 62, independenceAvg: 60, hintDependencyScore: 66, delayedRecallScore: 58 },
  { subject: 'DSA', topic: 'Trees', score: 49, intervalDays: 1, accuracyAvg: 50, independenceAvg: 48, hintDependencyScore: 58, delayedRecallScore: 0 },
  { subject: 'DSA', topic: 'Graphs', score: 26, intervalDays: 0, accuracyAvg: 25, independenceAvg: 35, hintDependencyScore: 45, delayedRecallScore: 0 },
  { subject: 'DSA', topic: 'Sorting', score: 80, intervalDays: 7, accuracyAvg: 82, independenceAvg: 78, hintDependencyScore: 84, delayedRecallScore: 76 },
  { subject: 'DSA', topic: 'Searching', score: 72, intervalDays: 3, accuracyAvg: 74, independenceAvg: 70, hintDependencyScore: 76, delayedRecallScore: 68 },
];

export const DEMO_SESSION_ENTRIES = [
  {
    stage: 0,
    label: 'Hint',
    text: 'A department phone number appears in three student records. If only one row changes, what happens to the consistency of the department data?',
    attemptFeedback: '',
    understandingLevel: 'initial',
    citations: [
      {
        id: 'demo:14:0',
        documentId: 'demo',
        page: 14,
        quote: 'Repeating non-key attributes across rows causes update anomalies when one copy changes.',
      },
    ],
  },
  {
    stage: 1,
    label: 'Explanation',
    text: 'Exactly — repeated facts can become inconsistent. When we separate department attributes into a Department relation and link each student via a foreign key (dept_id), only one row stores the phone number. Why does referencing instead of duplicating prevent insertion and deletion anomalies too?',
    attemptFeedback: 'Good reasoning: you identified that partial updates leave conflicting values across rows.',
    understandingLevel: 'solid',
    citations: [
      {
        id: 'demo:15:0',
        documentId: 'demo',
        page: 15,
        quote: 'Decomposing relations around functional dependencies removes transitive redundancy and isolates entity updates.',
      },
    ],
  },
  {
    stage: 2,
    label: 'Answer',
    text: 'Normalization reduces redundant facts by organizing attributes into dependency-clean relations (1NF -> 2NF -> 3NF -> BCNF). Storing each fact in a single authoritative relation prevents insertion, deletion, and update anomalies while preserving lossless joins.',
    attemptFeedback: 'Strong synthesis: referencing a single authoritative row eliminates all three anomaly classes.',
    understandingLevel: 'solid',
    citations: [
      {
        id: 'demo:16:0',
        documentId: 'demo',
        page: 16,
        quote: 'Normalization ensures each non-key attribute depends on the key, the whole key, and nothing but the key.',
      },
    ],
  },
];

export const DEMO_RECALL_QUESTIONS = [
  {
    question: 'What is the main purpose of database normalization?',
    options: [
      'Reduce redundancy and prevent data anomalies',
      'Remove all primary and foreign keys',
      'Store every attribute in one flat table',
      'Increase intentional data duplication',
    ],
    correct: 0,
    explanation: 'Normalization structures relations around functional dependencies so each fact lives once, avoiding update, insertion, and deletion anomalies.',
    citations: [{ id: 'demo:14:0', documentId: 'demo', page: 14, quote: 'Normalization reduces redundancy and helps prevent update anomalies.' }],
  },
  {
    question: 'What happens if one copy of a repeated department phone number changes?',
    options: [
      'The database deletes the entire relation',
      'An update anomaly creates conflicting records',
      'All unrelated rows rewrite themselves automatically',
      'A new candidate key is generated',
    ],
    correct: 1,
    explanation: 'Updating only one copy of duplicated data leaves stale values in other rows, creating an update anomaly.',
    citations: [{ id: 'demo:14:0', documentId: 'demo', page: 14, quote: 'Repeating non-key attributes across rows causes update anomalies when one copy changes.' }],
  },
  {
    question: 'What does First Normal Form (1NF) strictly require?',
    options: [
      'Numeric values in every column',
      'At most one row per table',
      'Atomic attribute values with no repeating groups',
      'Elimination of all foreign keys',
    ],
    correct: 2,
    explanation: '1NF mandates that every attribute domain contains only indivisible (atomic) values.',
    citations: [{ id: 'demo:15:0', documentId: 'demo', page: 15, quote: 'First Normal Form requires atomic values in every cell without repeating groups.' }],
  },
];
