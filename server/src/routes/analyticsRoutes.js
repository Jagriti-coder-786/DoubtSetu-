import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  handleGetMastery,
  handleGetWeakTopics,
  handleGetRevisionQueue,
  handleGetRetentionForecast,
  handleGetRecentHistory,
  handleGetSummary
} from "../controllers/analyticsController.js";

const router = express.Router();

router.use(authenticate);

router.get("/summary", handleGetSummary);
router.get("/mastery", handleGetMastery);
router.get("/weak-topics", handleGetWeakTopics);
router.get("/revision-queue", handleGetRevisionQueue);
router.get("/retention-forecast", handleGetRetentionForecast);
router.get("/history", handleGetRecentHistory);

export default router;
