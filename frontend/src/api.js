// Cliente HTTP da API. Todas as chamadas passam por aqui.
const TOKEN_KEY = 'biblioteca.token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(status, message, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details || [];
  }
}

let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

async function request(method, path, body) {
  const headers = { Accept: 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Não foi possível conectar à API. Verifique se o backend está no ar.');
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const err = data?.error;
    if (response.status === 401 && path !== '/auth/login') onUnauthorized();
    throw new ApiError(
      response.status,
      err?.message || `Erro inesperado (HTTP ${response.status})`,
      err?.code,
      err?.details
    );
  }
  return data;
}

const qs = (params = {}) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return entries.length ? `?${new URLSearchParams(entries)}` : '';
};

export const api = {
  login: (email, password) => request('POST', '/auth/login', { email, password }),
  me: () => request('GET', '/auth/me'),

  books: (params) => request('GET', `/books${qs(params)}`),
  book: (id) => request('GET', `/books/${id}`),
  createBook: (data) => request('POST', '/books', data),
  updateBook: (id, data) => request('PUT', `/books/${id}`, data),
  deleteBook: (id) => request('DELETE', `/books/${id}`),
  lookupIsbn: (isbn) => request('GET', `/isbn/${encodeURIComponent(isbn)}`),

  createCopy: (bookId, data) => request('POST', `/books/${bookId}/copies`, data),
  updateCopy: (id, data) => request('PUT', `/copies/${id}`, data),
  deleteCopy: (id) => request('DELETE', `/copies/${id}`),

  readers: (params) => request('GET', `/readers${qs(params)}`),
  reader: (id) => request('GET', `/readers/${id}`),
  createReader: (data) => request('POST', '/readers', data),
  updateReader: (id, data) => request('PUT', `/readers/${id}`, data),

  loans: (params) => request('GET', `/loans${qs(params)}`),
  myLoans: () => request('GET', '/loans/me'),
  createLoan: (data) => request('POST', '/loans', data),
  renewLoan: (id) => request('POST', `/loans/${id}/renew`),
  returnLoan: (id) => request('POST', `/loans/${id}/return`),
  payFine: (id) => request('POST', `/loans/${id}/pay-fine`),

  overdueReport: () => request('GET', '/reports/overdue'),
  summary: () => request('GET', '/reports/summary'),
  topBooks: (limit = 10) => request('GET', `/reports/top-books${qs({ limit })}`),

  reserve: (bookId) => request('POST', '/reservations', { bookId }),
  myReservations: () => request('GET', '/reservations/me'),
  reservations: (params) => request('GET', `/reservations${qs(params)}`),
  cancelReservation: (id) => request('DELETE', `/reservations/${id}`),
};
