const { z } = require('zod');
const { badRequest } = require('../lib/errors');

function toDetails(zodError) {
  return zodError.issues.map((issue) => ({
    field: issue.path.join('.') || null,
    message: issue.message,
  }));
}

/**
 * Valida body/query/params com schemas zod.
 * Os dados validados (e convertidos) ficam em req.valid.body / req.valid.query / req.valid.params.
 */
function validate(schemas) {
  return (req, _res, next) => {
    req.valid = req.valid || {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        const details = toDetails(result.error);
        return next(badRequest(`Dados inválidos: ${details[0].message}`, details));
      }
      req.valid[part] = result.data;
    }
    return next();
  };
}

const id = z.coerce
  .number({ invalid_type_error: 'ID deve ser um número' })
  .int('ID deve ser um número inteiro')
  .positive('ID deve ser positivo');

const idParams = z.object({ id });

module.exports = { validate, idParams, id };
