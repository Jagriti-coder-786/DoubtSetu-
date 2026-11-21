import { Router } from "express";
import { UserController, updateProfileSchema } from "../controllers/userController.js";
import { validate } from "../middleware/requestValidator.js";
import { authenticate } from "../middleware/authMiddleware.js";
import { requireAdmin } from "../middleware/roleGuard.js";

const router = Router();

router.use(authenticate);

router.get("/profile", UserController.getProfile);
router.patch("/profile", validate(updateProfileSchema), UserController.updateProfile);
router.get("/admin/list", requireAdmin, UserController.listUsers);

export default router;
