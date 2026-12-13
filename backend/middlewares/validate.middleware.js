import { ZodError } from 'zod'

export function validateBody(schema) {
  return function validateRequestBody(req, res, next) {
    const result = schema.safeParse(req.body)
    if (!result.success) {
      const issues = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }))
      return res.status(400).json({
        error: 'Invalid request body.',
        details: issues,
        requestId: req.requestId,
      })
    }
    req.body = result.data
    return next()
  }
}
