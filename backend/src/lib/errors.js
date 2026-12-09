// Erros HTTP com mensagem clara e um código estável para o frontend.
class HttpError extends Error {
  constructor(status, message, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const badRequest = (message, details, code = 'VALIDATION_ERROR') =>
  new HttpError(400, message, code, details);
const unauthorized = (message = 'Autenticação necessária', code = 'UNAUTHORIZED') =>
  new HttpError(401, message, code);
const forbidden = (message = 'Você não tem permissão para esta ação', code = 'FORBIDDEN') =>
  new HttpError(403, message, code);
const notFound = (message = 'Recurso não encontrado', code = 'NOT_FOUND') =>
  new HttpError(404, message, code);
const conflict = (message, code = 'CONFLICT') => new HttpError(409, message, code);
const unprocessable = (message, code = 'BUSINESS_RULE') => new HttpError(422, message, code);
const badGateway = (message, code = 'BAD_GATEWAY') => new HttpError(502, message, code);

module.exports = {
  HttpError,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  conflict,
  unprocessable,
  badGateway,
};
