import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  handleGenerateQuiz,
  handleListQuizzes,
  handleGetQuiz,
  handleSubmitQuiz,
  handleGetAttempt
} from "../controllers/quizController.js";

const router = express.Router();

router.use(authenticate);

router.post("/generate", handleGenerateQuiz);
router.get("/", handleListQuizzes);
router.get("/attempts/:attemptId", handleGetAttempt);
router.get("/:id", handleGetQuiz);
router.post("/:id/submit", handleSubmitQuiz);

export default router;
