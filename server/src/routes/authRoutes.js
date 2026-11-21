import { Router } from "express";
import { AuthController, registerSchema, loginSchema } from "../controllers/authController.js";
import { validate } from "../middleware/requestValidator.js";
import { authenticate } from "../middleware/authMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimiter.js";

const router = Router();
const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 15, message: "Too many authentication requests." });

router.post("/register", authLimiter, validate(registerSchema), AuthController.register);
router.post("/login", authLimiter, validate(loginSchema), AuthController.login);
router.post("/refresh", AuthController.refresh);
router.post("/logout", AuthController.logout);
router.get("/me", authenticate, AuthController.me);

export default router;
