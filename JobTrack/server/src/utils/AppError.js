/**
 * Error with an HTTP status code. Anything thrown as an AppError is considered
 * "operational" (expected) and its message is safe to send to the client.
 */
class AppError extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errors = errors; // optional [{ field, message }]
  }
}

module.exports = AppError;
