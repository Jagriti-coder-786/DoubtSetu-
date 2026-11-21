import { Router } from "express";
import authRoutes from "./authRoutes.js";
import userRoutes from "./userRoutes.js";
import healthRoutes from "./healthRoutes.js";
import documentRoutes from "./documentRoutes.js";
import aiRoutes from "./aiRoutes.js";
import conversationRoutes from "./conversationRoutes.js";

const apiRouter = Router();

apiRouter.use("/health", healthRoutes);
apiRouter.use("/auth", authRoutes);
apiRouter.use("/users", userRoutes);
apiRouter.use("/documents", documentRoutes);
apiRouter.use("/ai", aiRoutes);
apiRouter.use("/conversations", conversationRoutes);

export default apiRouter;
