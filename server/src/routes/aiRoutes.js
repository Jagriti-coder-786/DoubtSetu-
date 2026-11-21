import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  askQuestion,
  getHint,
  getExplanation,
  getAnswer,
  submitFeedback
} from "../controllers/aiController.js";

const router = express.Router();

router.use(authenticate);

router.post("/ask", askQuestion);
router.post("/hint", getHint);
router.post("/explain", getExplanation);
router.post("/answer", getAnswer);
router.post("/feedback", submitFeedback);

export default router;
