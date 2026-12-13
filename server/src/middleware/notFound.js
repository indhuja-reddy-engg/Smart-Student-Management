/**
 * Runs when no route matched the request.
 * Keeps the error format the same as real errors.
 */
export default function notFound(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}
