import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import { requireAdmin } from "../middleware/roleGuard.js";
import {
  handleGetMetrics,
  handleListUsers,
  handleUpdateUserSuspension,
  handleUpdateUserRole,
  handleListSubscriptions,
  handleListAuditLogs
} from "../controllers/adminController.js";

const router = express.Router();

// Strict RBAC: All administrative routes require authenticated ADMIN role
router.use(authenticate, requireAdmin);

router.get("/metrics", handleGetMetrics);
router.get("/users", handleListUsers);
router.patch("/users/:id/status", handleUpdateUserSuspension);
router.patch("/users/:id/role", handleUpdateUserRole);
router.get("/subscriptions", handleListSubscriptions);
router.get("/audit-logs", handleListAuditLogs);

export default router;
