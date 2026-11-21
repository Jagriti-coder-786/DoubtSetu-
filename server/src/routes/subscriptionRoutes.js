import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  handleGetPlans,
  handleGetCurrentSubscription,
  handleCancelSubscription
} from "../controllers/subscriptionController.js";

const router = express.Router();

// Public plan catalog
router.get("/plans", handleGetPlans);

// Protected student subscription routes
router.use(authenticate);

router.get("/current", handleGetCurrentSubscription);
router.post("/cancel", handleCancelSubscription);

export default router;
