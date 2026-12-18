/**
 * Validates req[source] against a zod schema and replaces it with the parsed
 * (trimmed / coerced / stripped) result. Failures go to the error handler.
 * Note: assigning req.query works in Express 4 (it is a plain property).
 */
const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) return next(result.error);
  req[source] = result.data;
  return next();
};

module.exports = validate;
