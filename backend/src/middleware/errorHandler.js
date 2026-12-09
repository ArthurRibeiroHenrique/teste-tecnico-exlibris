const { HttpError } = require('../lib/errors');

// Converte qualquer erro em resposta JSON padronizada:
// { "error": { "status": 409, "code": "...", "message": "...", "details": [...] } }
// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Erro interno no servidor';
  let details;

  if (err instanceof HttpError) {
    ({ status, code, message, details } = err);
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Corpo da requisição não é um JSON válido';
  } else if (err.code === '23505') {
    status = 409;
    code = 'DUPLICATE';
    message = 'Registro duplicado: já existe um item com este valor único';
  } else if (err.code === '23503') {
    status = 409;
    code = 'REFERENCED';
    message = 'Operação não permitida: o registro está vinculado a outros dados';
  } else if (err.code === '23514') {
    status = 422;
    code = 'CONSTRAINT_VIOLATION';
    message = 'Os dados violam uma regra do banco de dados';
  }

  if (status >= 500 && process.env.NODE_ENV !== 'test') {
    console.error(err);
  }

  res.status(status).json({ error: { status, code, message, ...(details ? { details } : {}) } });
}

module.exports = { errorHandler };
