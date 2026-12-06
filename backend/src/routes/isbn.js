// Diferencial: busca dados do livro pelo ISBN na Open Library (API pública).
const { Router } = require('express');
const { z } = require('zod');
const config = require('../config');
const { validate } = require('../middleware/validate');
const { authenticate, authorize, ROLES } = require('../middleware/auth');
const { notFound, badGateway } = require('../lib/errors');
const { normalizeIsbn, isValidIsbn } = require('../lib/isbn');

const router = Router();
router.use(authenticate, authorize(ROLES.LIBRARIAN));

const params = z.object({
  isbn: z
    .string()
    .transform(normalizeIsbn)
    .refine(isValidIsbn, 'ISBN inválido: informe um ISBN-10 ou ISBN-13 com dígito verificador correto'),
});

function extractYear(publishDate) {
  const match = String(publishDate || '').match(/\d{4}/);
  return match ? Number(match[0]) : null;
}

router.get('/:isbn', validate({ params }), async (req, res) => {
  const { isbn } = req.valid.params;
  const url = `${config.openLibraryUrl}/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`;
  let data;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json();
  } catch {
    throw badGateway('Não foi possível consultar a Open Library agora. Preencha os dados manualmente.', 'OPEN_LIBRARY_UNAVAILABLE');
  }
  const book = data[`ISBN:${isbn}`];
  if (!book) throw notFound('ISBN não encontrado na Open Library', 'ISBN_NOT_FOUND');
  res.json({
    isbn,
    title: [book.title, book.subtitle].filter(Boolean).join(': '),
    authors: (book.authors || []).map((a) => a.name).join(', '),
    publisher: book.publishers?.[0]?.name ?? null,
    year: extractYear(book.publish_date),
    cover: book.cover?.medium ?? null,
    source: 'Open Library',
  });
});

module.exports = { router };
