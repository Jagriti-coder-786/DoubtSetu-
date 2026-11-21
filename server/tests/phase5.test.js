import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import app from "../src/app.js";
import { User } from "../src/models/User.js";
import { Subject } from "../src/models/Subject.js";
import { Topic } from "../src/models/Topic.js";
import { Document } from "../src/models/Document.js";
import { DocumentChunk } from "../src/models/DocumentChunk.js";
import { QuizSet } from "../src/models/QuizSet.js";
import { QuizAttempt } from "../src/models/QuizAttempt.js";
import { TopicMastery } from "../src/models/TopicMastery.js";
import { RevisionSchedule } from "../src/models/RevisionSchedule.js";
import { TokenService } from "../src/services/tokenService.js";
import { computeBayesianMastery, updateTopicMastery } from "../src/services/bayesianMasteryService.js";
import { calculateSM2, mapAccuracyToQuality, scheduleSM2Review } from "../src/services/sm2Service.js";
import { validateQuestionStructure, generateDeterministicQuestions } from "../src/services/questionGeneratorService.js";
import { createQuiz, getQuizById, submitQuizAttempt } from "../src/services/quizService.js";

describe("Phase 5: Active Recall, Bayesian Mastery, SM-2 Spaced Repetition & Analytics Suite", () => {
  let userA;
  let userB;
  let tokenA;
  let tokenB;
  let subjectA;
  let topicA;
  let docA;
  let chunkA;

  beforeEach(async () => {
    userA = await User.create({
      fullName: "Arjun Verma",
      email: "arjun.verma@doubtsetu.test",
      passwordHash: "secure_hash_arjun",
      role: "STUDENT",
      planTier: "FREE"
    });

    userB = await User.create({
      fullName: "Diya Patel",
      email: "diya.patel@doubtsetu.test",
      passwordHash: "secure_hash_diya",
      role: "STUDENT",
      planTier: "FREE"
    });

    tokenA = TokenService.generateAccessToken(userA);
    tokenB = TokenService.generateAccessToken(userB);

    subjectA = await Subject.create({
      userId: userA._id,
      name: "Physics",
      code: "PHY101"
    });

    topicA = await Topic.create({
      userId: userA._id,
      subjectId: subjectA._id,
      title: "Electrostatics & Gauss's Theorem",
      unitName: "Unit 1: Electrostatics",
      difficultyLevel: "MEDIUM"
    });

    docA = await Document.create({
      userId: userA._id,
      title: "Class 12 Physics Notes",
      originalFileName: "physics_notes.pdf",
      fileSize: 10240,
      fileSha256: "sha256_mock_notes",
      storageKey: "/tmp/physics_notes.pdf",
      processingStatus: "COMPLETED",
      totalPages: 10,
      totalChunks: 1
    });

    chunkA = await DocumentChunk.create({
      userId: userA._id,
      documentId: docA._id,
      subjectId: subjectA._id,
      topicId: topicA._id,
      pageNumber: 3,
      pageStart: 3,
      pageEnd: 3,
      chunkIndex: 0,
      heading: "Gauss's Theorem and Flux Integration",
      text: "Gauss's Law states that the net outward normal electric flux through any closed Gaussian surface equals the total enclosed electric charge divided by the permittivity of vacuum epsilon_0. The electric field outside a spherical shell drops with the square of the radial distance.",
      tokenCount: 42,
      embedding: new Array(768).fill(0.036)
    });
  });

  // ===========================================================================
  // MODULE 3: BAYESIAN MASTERY ENGINE TESTS
  // ===========================================================================

  describe("Module 3: Bayesian Laplace-Smoothed Mastery Engine", () => {
    it("Scenario 1: should correctly handle zero attempts with uniform prior (alpha=1, beta=1)", () => {
      const stats = computeBayesianMastery(0, 0, 1, 1);
      // P = (0 + 1) / (0 + 1 + 1) = 0.50
      expect(stats.probability).toBe(0.5);
      expect(stats.percentage).toBe(50.0);
      expect(stats.accuracy).toBe(0);
      expect(stats.status).toBe("WEAK");
      expect(stats.confidence).toBe(0); // N=0
    });

    it("Scenario 2: should calculate exact posterior probability for 8 correct out of 10 attempts", () => {
      const stats = computeBayesianMastery(8, 10, 1, 1);
      // P = (8 + 1) / (10 + 2) = 9/12 = 0.75
      expect(stats.probability).toBe(0.75);
      expect(stats.percentage).toBe(75.0);
      expect(stats.accuracy).toBe(80.0);
      expect(stats.status).toBe("GOOD");
      expect(stats.confidence).toBeGreaterThan(0.6);
    });

    it("Scenario 3: should assign MASTERED status when posterior probability >= 0.90", () => {
      const stats = computeBayesianMastery(19, 20, 1, 1);
      // P = (19 + 1) / (20 + 2) = 20/22 = 0.9091
      expect(stats.probability).toBe(0.9091);
      expect(stats.percentage).toBe(90.9);
      expect(stats.status).toBe("MASTERED");
    });

    it("Scenario 4: should assign CRITICAL status when posterior probability < 0.40", () => {
      const stats = computeBayesianMastery(1, 10, 1, 1);
      // P = (1 + 1) / (10 + 2) = 2/12 = 0.1667
      expect(stats.probability).toBe(0.1667);
      expect(stats.percentage).toBe(16.7);
      expect(stats.status).toBe("CRITICAL");
    });

    it("Scenario 5: should update TopicMastery document atomically in database", async () => {
      const mastery = await updateTopicMastery({
        userId: userA._id,
        subjectId: subjectA._id,
        topicId: topicA._id,
        correctInAttempt: 4,
        totalInAttempt: 5
      });

      expect(mastery.totalAttempts).toBe(5);
      expect(mastery.successfulRecalls).toBe(4);
      expect(mastery.incorrectAttempts).toBe(1);
      // P = (4 + 1) / (5 + 2) = 5/7 = 0.7143 -> DEVELOPING
      expect(mastery.masteryScore).toBe(71.4);
      expect(mastery.status).toBe("DEVELOPING");
    });
  });

  // ===========================================================================
  // MODULE 4: SUPERMEMO SM-2 SPACED REPETITION ENGINE TESTS
  // ===========================================================================

  describe("Module 4: SuperMemo SM-2 Spaced Repetition Engine", () => {
    it("Scenario 6: should map percentage accuracy to correct 0-5 recall quality rating", () => {
      expect(mapAccuracyToQuality(95)).toBe(5);
      expect(mapAccuracyToQuality(85)).toBe(4);
      expect(mapAccuracyToQuality(70)).toBe(3);
      expect(mapAccuracyToQuality(50)).toBe(2);
      expect(mapAccuracyToQuality(30)).toBe(1);
      expect(mapAccuracyToQuality(10)).toBe(0);
    });

    it("Scenario 7: should reset repetition count and schedule 1-day retry when quality < 3", () => {
      const result = calculateSM2({
        quality: 2,
        repetitionCount: 4,
        easinessFactor: 2.5,
        intervalDays: 15
      });

      expect(result.nextRepetitionCount).toBe(0);
      expect(result.nextIntervalDays).toBe(1);
      // delta = 0.1 - (5 - 2) * (0.08 + (5 - 2) * 0.02) = 0.1 - 3 * (0.08 + 0.06) = 0.1 - 0.42 = -0.32
      // EF' = 2.5 - 0.32 = 2.18
      expect(result.nextEasinessFactor).toBe(2.18);
    });

    it("Scenario 8: should advance through intervals 1d -> 6d -> (I * EF) for successful reviews", () => {
      // Repetition 0: First success (q=4)
      const step1 = calculateSM2({ quality: 4, repetitionCount: 0, easinessFactor: 2.5, intervalDays: 1 });
      expect(step1.nextRepetitionCount).toBe(1);
      expect(step1.nextIntervalDays).toBe(1);

      // Repetition 1: Second success (q=4)
      const step2 = calculateSM2({ quality: 4, repetitionCount: step1.nextRepetitionCount, easinessFactor: step1.nextEasinessFactor, intervalDays: step1.nextIntervalDays });
      expect(step2.nextRepetitionCount).toBe(2);
      expect(step2.nextIntervalDays).toBe(6);

      // Repetition 2: Subsequent interval (q=4)
      const step3 = calculateSM2({ quality: 4, repetitionCount: step2.nextRepetitionCount, easinessFactor: step2.nextEasinessFactor, intervalDays: step2.nextIntervalDays });
      expect(step3.nextRepetitionCount).toBe(3);
      // nextInterval = round(6 * EF')
      expect(step3.nextIntervalDays).toBeGreaterThan(6);
    });

    it("Scenario 9: should enforce minimum Easiness Factor floor at 1.3 even after repeated failures", () => {
      let ef = 2.5;
      for (let i = 0; i < 10; i++) {
        const res = calculateSM2({ quality: 0, repetitionCount: 0, easinessFactor: ef, intervalDays: 1 });
        ef = res.nextEasinessFactor;
      }
      expect(ef).toBe(1.3);
    });

    it("Scenario 10: should update TopicMastery and upsert RevisionSchedule record", async () => {
      const scheduled = await scheduleSM2Review({
        userId: userA._id,
        subjectId: subjectA._id,
        topicId: topicA._id,
        quality: 4
      });

      expect(scheduled.repetitionCount).toBe(1);
      expect(scheduled.repetitionIntervalDays).toBe(1);
      expect(scheduled.reviewHistory.length).toBe(1);

      const revision = await RevisionSchedule.findOne({ userId: userA._id, topicId: topicA._id });
      expect(revision).toBeDefined();
      expect(revision.status).toBe("PENDING");
    });
  });

  // ===========================================================================
  // MODULE 1: AI QUESTION GENERATION & PROVENANCE TESTS
  // ===========================================================================

  describe("Module 1: AI Question Generation & Provenance Validation", () => {
    it("Scenario 11: should validate question structure and reject malformed questions", () => {
      const validQ = {
        prompt: "What is the net electric flux through a closed surface according to Gauss's Theorem?",
        options: ["Q / epsilon_0", "Q * epsilon_0", "Zero always", "Infinity"],
        correctIndex: 0,
        explanation: "Gauss's law states flux equals enclosed charge over permittivity."
      };
      expect(validateQuestionStructure(validQ)).toBe(true);

      const invalidOptionsCount = { ...validQ, options: ["Opt1", "Opt2"] };
      expect(validateQuestionStructure(invalidOptionsCount)).toBe(false);

      const missingExplanation = { ...validQ, explanation: "" };
      expect(validateQuestionStructure(missingExplanation)).toBe(false);

      const outOfRangeIndex = { ...validQ, correctIndex: 5 };
      expect(validateQuestionStructure(outOfRangeIndex)).toBe(false);
    });

    it("Scenario 12: should generate questions with accurate document and page provenance", () => {
      const questions = generateDeterministicQuestions([chunkA], 2, "MEDIUM", {
        subjectId: subjectA._id,
        topicId: topicA._id
      });

      expect(questions.length).toBeGreaterThanOrEqual(1);
      const q = questions[0];
      expect(q.options.length).toBe(4);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThanOrEqual(3);
      expect(q.correctText).toBe(q.options[q.correctIndex]);
      expect(q.sourceDocumentId.toString()).toBe(docA._id.toString());
      expect(q.sourcePage).toBe(3);
      expect(q.sourceChunkIds[0].toString()).toBe(chunkA._id.toString());
    });
  });

  // ===========================================================================
  // MODULE 2: INTERACTIVE QUIZ ENGINE & TENANT ISOLATION TESTS
  // ===========================================================================

  describe("Module 2: Interactive Quiz Engine, Submission & Anti-Leakage Defense", () => {
    it("Scenario 13: should create a QuizSet and sanitize confidential answers in EXAM mode", async () => {
      const quiz = await createQuiz({
        userId: userA._id,
        subjectId: subjectA._id,
        topicId: topicA._id,
        count: 2,
        difficulty: "MEDIUM",
        mode: "EXAM"
      });

      expect(quiz._id).toBeDefined();
      expect(quiz.questions.length).toBe(2);

      // Fetch for taking in exam mode
      const sanitized = await getQuizById({
        quizId: quiz._id,
        userId: userA._id,
        forTaking: true
      });

      expect(sanitized.questions[0].correctIndex).toBeUndefined();
      expect(sanitized.questions[0].correctText).toBeUndefined();
      expect(sanitized.questions[0].explanation).toBeUndefined();
    });

    it("Scenario 14: should submit quiz, grade answers, and return updated Bayesian and SM-2 data", async () => {
      const quiz = await createQuiz({
        userId: userA._id,
        subjectId: subjectA._id,
        topicId: topicA._id,
        count: 2,
        difficulty: "MEDIUM",
        mode: "PRACTICE"
      });

      const q0 = quiz.questions[0];
      const q1 = quiz.questions[1];

      // Submit 1 correct and 1 wrong answer
      const submitRes = await submitQuizAttempt({
        quizId: quiz._id,
        userId: userA._id,
        responses: [
          { questionId: q0.questionId, selectedOption: q0.correctIndex, timeSpentSeconds: 15 },
          { questionId: q1.questionId, selectedOption: (q1.correctIndex + 1) % 4, timeSpentSeconds: 20 }
        ],
        durationSeconds: 35
      });

      expect(submitRes.totalQuestions).toBe(2);
      expect(submitRes.correctCount).toBe(1);
      expect(submitRes.accuracyPercentage).toBe(50);
      expect(submitRes.bayesianMastery).toBeDefined();
      expect(submitRes.spacedRepetition).toBeDefined();
      expect(submitRes.review.length).toBe(2);
      expect(submitRes.review[0].isCorrect).toBe(true);
      expect(submitRes.review[1].isCorrect).toBe(false);
    });

    it("Scenario 15: should enforce strict tenant isolation (User B cannot access or submit User A quiz)", async () => {
      const quizA = await createQuiz({
        userId: userA._id,
        subjectId: subjectA._id,
        topicId: topicA._id,
        count: 2
      });

      // User B tries to fetch User A's quiz
      const getRes = await request(app)
        .get(`/api/quizzes/${quizA._id}`)
        .set("Authorization", `Bearer ${tokenB}`);
      expect(getRes.status).toBe(404);

      // User B tries to submit User A's quiz
      const submitRes = await request(app)
        .post(`/api/quizzes/${quizA._id}/submit`)
        .set("Authorization", `Bearer ${tokenB}`)
        .send({ responses: [], durationSeconds: 10 });
      expect(submitRes.status).toBe(404);
    });
  });

  // ===========================================================================
  // MODULE 5: LEARNING ANALYTICS ENDPOINTS
  // ===========================================================================

  describe("Module 5: Learning Analytics Endpoints", () => {
    beforeEach(async () => {
      // Seed mastery record for User A
      await updateTopicMastery({
        userId: userA._id,
        subjectId: subjectA._id,
        topicId: topicA._id,
        correctInAttempt: 1,
        totalInAttempt: 5
      });
      await scheduleSM2Review({
        userId: userA._id,
        subjectId: subjectA._id,
        topicId: topicA._id,
        quality: 2
      });
    });

    it("Scenario 16: GET /api/analytics/mastery should return Bayesian topic distribution", async () => {
      const res = await request(app)
        .get("/api/analytics/mastery")
        .set("Authorization", `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.totalTopicsTracked).toBe(1);
      expect(res.body.data.averageMasteryScore).toBeDefined();
      expect(res.body.data.distribution).toBeDefined();
    });

    it("Scenario 17: GET /api/analytics/weak-topics should return topics needing intervention", async () => {
      const res = await request(app)
        .get("/api/analytics/weak-topics")
        .set("Authorization", `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data[0].status).toBe("CRITICAL");
    });

    it("Scenario 18: GET /api/analytics/revision-queue should return scheduled SM-2 reviews", async () => {
      const res = await request(app)
        .get("/api/analytics/revision-queue")
        .set("Authorization", `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data[0].repetitionIntervalDays).toBe(1);
    });

    it("Scenario 19: GET /api/analytics/retention-forecast should return 14-day modeled decay points", async () => {
      const res = await request(app)
        .get("/api/analytics/retention-forecast")
        .set("Authorization", `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBe(15); // Days 0 through 14
      expect(res.body.data[0].day).toBe(0);
      expect(res.body.data[0].retentionPercentage).toBe(100);
      expect(res.body.data[14].retentionPercentage).toBeLessThan(100);
    });
  });
});
