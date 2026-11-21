/**
 * Mongoose Tenant Isolation Plugin
 * Enforces logical row-level multi-tenancy by asserting that tenant-bound queries
 * include an explicit `userId` filter unless explicitly authorized with `bypassTenant: true`.
 */
export function tenantPlugin(schema, options = {}) {
  // Ensure userId field exists
  if (!schema.path("userId")) {
    schema.add({
      userId: {
        type: schema.constructor.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
      }
    });
  }

  // Pre-query hook for find, findOne, findOneAndUpdate, countDocuments, etc.
  const queryMethods = [
    "find",
    "findOne",
    "findOneAndUpdate",
    "findOneAndDelete",
    "countDocuments",
    "deleteMany",
    "updateMany"
  ];

  queryMethods.forEach((method) => {
    schema.pre(method, function (next) {
      const queryOptions = this.getOptions();
      
      // Allow explicit bypass for admin or background system workers
      if (queryOptions.bypassTenant === true) {
        return next();
      }

      const query = this.getQuery();
      
      // Assert that userId is present in the query filter
      if (!query.userId) {
        const error = new Error(
          `[TENANT ISOLATION VIOLATION] Query on collection '${this.model.collection.name}' executed without mandatory 'userId' filter.`
        );
        error.code = "TENANT_ISOLATION_VIOLATION";
        return next(error);
      }

      next();
    });
  });
}
