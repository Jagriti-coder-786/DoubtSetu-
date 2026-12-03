import 'dotenv/config';
import { generateQuestion, grade, tutor } from '../server/ai.js';
import { normalize } from '../server/academic-core.js';

const SUBJECTS = [
  {
    name: 'Database Management Systems',
    chunk: {
      id: 'dbms-1',
      documentId: '000000000000000000000001',
      page: 1,
      text: 'Boyce-Codd Normal Form (BCNF) requires that for every non-trivial functional dependency X -> Y, X must be a superkey. Third Normal Form (3NF) allows X -> Y if Y is a prime attribute. Normalization eliminates insertion, deletion, and update anomalies.',
    },
    question: 'What condition must X satisfy for every non-trivial functional dependency X -> Y in BCNF?',
    referenceAnswer: 'X must be a superkey',
  },
  {
    name: 'Java Programming',
    chunk: {
      id: 'java-1',
      documentId: '000000000000000000000002',
      page: 1,
      text: 'In Java, an interface cannot be instantiated directly and supports multiple inheritance of type. Prior to Java 8, interfaces could only declare abstract methods and public static final constants. The final keyword prevents a class from being subclassed.',
    },
    question: 'What does the final keyword prevent when applied to a Java class?',
    referenceAnswer: 'It prevents the class from being subclassed or inherited.',
  },
  {
    name: 'Operating Systems',
    chunk: {
      id: 'os-1',
      documentId: '000000000000000000000003',
      page: 1,
      text: 'Deadlock occurs when four Coffman conditions hold simultaneously: mutual exclusion, hold and wait, no preemption, and circular wait. Virtual memory uses paging to map virtual addresses to physical frames via a page table.',
    },
    question: 'List the four Coffman conditions required for deadlock.',
    referenceAnswer: 'Mutual exclusion, hold and wait, no preemption, and circular wait.',
  },
  {
    name: 'Computer Networks',
    chunk: {
      id: 'cn-1',
      documentId: '000000000000000000000004',
      page: 1,
      text: 'TCP is a connection-oriented transport protocol that provides reliable, ordered byte-stream delivery using a three-way handshake (SYN, SYN-ACK, ACK), sequence numbers, and congestion control. UDP is connectionless and offers no delivery guarantee.',
    },
    question: 'What are the three steps of the TCP connection establishment handshake?',
    referenceAnswer: 'SYN, SYN-ACK, and ACK.',
  },
  {
    name: 'Mathematics',
    chunk: {
      id: 'math-1',
      documentId: '000000000000000000000005',
      page: 1,
      text: 'For a 2x2 matrix A = [[a, b], [c, d]], the determinant is ad - bc. A square matrix is invertible if and only if its determinant is non-zero. The derivative of f(x) = x^n is n * x^(n-1) by the power rule.',
    },
    question: 'When is a square matrix invertible?',
    referenceAnswer: 'If and only if its determinant is non-zero.',
  },
];

const results = [];
for (const s of SUBJECTS) {
  const ctx = [s.chunk];
  const tRes = await tutor({
    question: s.question,
    context: ctx,
    history: [],
    mode: 'direct',
    language: 'English',
  });
  const qRes = await generateQuestion(ctx, s.name, 2, 'mcq', [], 'English');
  const gCorrect = await grade(qRes, qRes.answer);
  const wrongOpt = qRes.options.find((o) => o !== qRes.answer) || '';
  const gWrong = await grade(qRes, wrongOpt);

  results.push({
    subject: s.name,
    tutorSupported: Boolean(tRes.supported),
    tutorCitationsValid: tRes.citations.every((c) => c.chunkId === s.chunk.id && c.page === 1),
    mcqGenerated: qRes.options.length === 4 && qRes.options.includes(qRes.answer),
    mcqCitationsValid: qRes.citations.every((c) => c.chunkId === s.chunk.id),
    distinctOptions: new Set(qRes.options.map(normalize)).size === 4,
    correctKeyScore: gCorrect.score,
    distractorScore: gWrong.score,
  });
}

console.log(JSON.stringify({ benchmarkCount: results.length, results }, null, 2));
