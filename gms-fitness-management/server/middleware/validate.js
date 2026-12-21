export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const issues = result.error?.issues || result.error?.errors || [];
      const details = issues.map((issue) => ({
        field: Array.isArray(issue.path) ? issue.path.join('.') : 'input',
        message: issue.message
      }));
      return res.status(400).json({
        error: details[0]?.message || 'Validation failed',
        details
      });
    }
    req.validatedBody = result.data;
    next();
  };
}
