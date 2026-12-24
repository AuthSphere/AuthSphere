export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse({
    body: req.body,
    query: req.query,
    params: req.params,
  });

  if (!result.success) {
    const issues = result.error.issues || [];
    const errorMessages = issues.map((err) => ({
      field: err.path.join("."),
      message: err.message,
    }));

    if (req.logger) {
      req.logger.warn("Validation failed", {
        method: req.method,
        path: req.originalUrl,
        fields: errorMessages.map((e) => e.field),
      });
    }

    return res.status(400).json({
      success: false,
      message: "Validation Error",
      errors:
        errorMessages.length > 0
          ? errorMessages
          : [{ message: "Invalid request payload" }],
    });
  }

  if (result.data.body !== undefined) req.body = result.data.body;
  if (result.data.params !== undefined) req.params = result.data.params;
  if (result.data.query !== undefined) {
    Object.defineProperty(req, "query", {
      value: result.data.query,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  }

  return next();
};
