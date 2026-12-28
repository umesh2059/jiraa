// Error helpers shared by every route.

/** Throw this from a route to send `{ error: message }` with the given status code. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Express runs this for unknown URLs (registered after all routes). */
export function notFound(req, res) {
  res.status(404).json({ error: `No API route for ${req.method} ${req.originalUrl}` });
}

/**
 * Express error handler: it has 4 arguments, which is how Express knows it handles errors.
 * Express 5 sends any error thrown in an async route here automatically.
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // Errors we throw on purpose (validation, permissions, ...): safe to show the user.
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });

  // The request body was not valid JSON.
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });

  // Anything else is a bug or an outage: log the details here, show a generic message to the user.
  console.error(err);

  // Prisma could not connect (P1001 = can't reach server, P1002 = timed out).
  if (err?.name === 'PrismaClientInitializationError' || ['P1001', 'P1002'].includes(err?.code)) {
    return res.status(503).json({ error: 'Could not connect to the database. Please try again in a moment.' });
  }
  res.status(500).json({ error: 'Something went wrong on the server' });
}
