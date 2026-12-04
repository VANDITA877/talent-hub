import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";

// Every error response has the same shape, so clients (the UI, the tests) handle errors one way:
// { "error": { "code": "EMAIL_TAKEN", "message": "...", "details": [...] } }
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (req) => {
  throw new HttpError(404, "ROUTE_NOT_FOUND", `No route for ${req.method} ${req.path}`);
};

// Express knows this is the error handler because it takes 4 arguments.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const httpError = toHttpError(err);
  if (httpError.status >= 500) console.error(err);
  res.status(httpError.status).json({
    error: { code: httpError.code, message: httpError.message, details: httpError.details },
  });
};

function toHttpError(err: unknown): HttpError {
  if (err instanceof HttpError) return err;

  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ field: i.path.join(".") || null, message: i.message }));
    return new HttpError(400, "VALIDATION_ERROR", "Request is invalid", details);
  }

  // Errors raised by express.json() while reading the body.
  const type = (err as { type?: string }).type;
  if (type === "entity.parse.failed") return new HttpError(400, "INVALID_JSON", "Request body is not valid JSON");
  if (type === "entity.too.large") return new HttpError(413, "PAYLOAD_TOO_LARGE", "Request body is too large");

  // Postgres error codes: the database rules from the migration, as a last line of defence.
  const pgCode = (err as { code?: string }).code;
  if (pgCode === "23505") return new HttpError(409, "CONFLICT", "A record with this value already exists");
  if (pgCode === "23514" || pgCode === "23502") return new HttpError(400, "VALIDATION_ERROR", "Request is invalid");

  // Anything else is a bug. Log it in full, but never send internals (SQL, stack traces) to the client.
  return new HttpError(500, "INTERNAL_ERROR", "Something went wrong");
}
