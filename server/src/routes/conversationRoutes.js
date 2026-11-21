import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  createConversationHandler,
  listConversationsHandler,
  getConversationHandler,
  updateConversationHandler,
  deleteConversationHandler,
  postMessageHandler
} from "../controllers/conversationController.js";

const router = express.Router();

router.use(authenticate);

router.post("/", createConversationHandler);
router.get("/", listConversationsHandler);
router.get("/:id", getConversationHandler);
router.patch("/:id", updateConversationHandler);
router.delete("/:id", deleteConversationHandler);

router.post("/:id/messages", postMessageHandler);

export default router;
