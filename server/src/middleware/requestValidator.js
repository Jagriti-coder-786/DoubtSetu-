import { ApiError } from "../utils/apiError.js";

/**
 * Joi Schema Validation Middleware Factory
 */
export function validate(schema) {
  return (req, res, next) => {
    const validationTargets = ["body", "query", "params"];
    
    for (const target of validationTargets) {
      if (schema[target]) {
        const { error, value } = schema[target].validate(req[target], {
          abortEarly: false,
          stripUnknown: true
        });

        if (error) {
          const details = error.details.map((detail) => ({
            field: detail.path.join("."),
            message: detail.message.replace(/['"]/g, "")
          }));
          return next(ApiError.badRequest("Validation failed on request inputs.", details, "VALIDATION_ERROR"));
        }

        // Replace request object with sanitized value
        req[target] = value;
      }
    }

    next();
  };
}
