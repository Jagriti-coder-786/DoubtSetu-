import Joi from "joi";
import { User } from "../models/User.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { ApiError } from "../utils/apiError.js";

export const updateProfileSchema = {
  body: Joi.object({
    fullName: Joi.string().trim().min(2).max(100).optional(),
    targetExam: Joi.string().trim().optional(),
    targetExamDate: Joi.date().iso().optional()
  })
};

export class UserController {
  static async getProfile(req, res, next) {
    try {
      const user = await User.findById(req.user._id);
      if (!user) {
        throw ApiError.notFound("User not found.");
      }
      return ApiResponse.success(res, { user: user.toSafeObject() });
    } catch (error) {
      next(error);
    }
  }

  static async updateProfile(req, res, next) {
    try {
      const { fullName, targetExam, targetExamDate } = req.body;
      const user = await User.findById(req.user._id);

      if (!user) {
        throw ApiError.notFound("User not found.");
      }

      if (fullName) user.fullName = fullName;
      if (targetExam !== undefined) user.targetExam = targetExam;
      if (targetExamDate !== undefined) user.targetExamDate = new Date(targetExamDate);

      await user.save();

      return ApiResponse.success(res, {
        user: user.toSafeObject(),
        message: "Profile updated successfully."
      });
    } catch (error) {
      next(error);
    }
  }

  static async listUsers(req, res, next) {
    try {
      const page = parseInt(req.query.page, 10) || 1;
      const limit = parseInt(req.query.limit, 10) || 20;
      const skip = (page - 1) * limit;

      const [users, total] = await Promise.all([
        User.find().skip(skip).limit(limit).sort({ createdAt: -1 }),
        User.countDocuments()
      ]);

      return ApiResponse.success(res, {
        users: users.map((u) => u.toSafeObject()),
        pagination: {
          page,
          limit,
          totalItems: total,
          totalPages: Math.ceil(total / limit)
        }
      });
    } catch (error) {
      next(error);
    }
  }
}
