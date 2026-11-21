import { Router } from "express";
import authRoutes from "./authRoutes.js";
import userRoutes from "./userRoutes.js";
import healthRoutes from "./healthRoutes.js";
import documentRoutes from "./documentRoutes.js";
import aiRoutes from "./aiRoutes.js";
import conversationRoutes from "./conversationRoutes.js";
import quizRoutes from "./quizRoutes.js";
import analyticsRoutes from "./analyticsRoutes.js";
import subscriptionRoutes from "./subscriptionRoutes.js";
import paymentRoutes from "./paymentRoutes.js";
import adminRoutes from "./adminRoutes.js";

const apiRouter = Router();

apiRouter.use("/health", healthRoutes);
apiRouter.use("/auth", authRoutes);
apiRouter.use("/users", userRoutes);
apiRouter.use("/documents", documentRoutes);
apiRouter.use("/ai", aiRoutes);
apiRouter.use("/conversations", conversationRoutes);
apiRouter.use("/quizzes", quizRoutes);
apiRouter.use("/analytics", analyticsRoutes);
apiRouter.use("/subscriptions", subscriptionRoutes);
apiRouter.use("/payments", paymentRoutes);
apiRouter.use("/admin", adminRoutes);

export default apiRouter;
