const { Router } = require('express');
const { z } = require('zod');
const { validate, idParams, id } = require('../middleware/validate');
const { authenticate, authorize, ROLES } = require('../middleware/auth');
const { forbidden } = require('../lib/errors');
const loanService = require('../services/loanService');

const router = Router();
router.use(authenticate);

const librarianOnly = authorize(ROLES.LIBRARIAN);

const createSchema = z
  .object({
    readerId: id.describe('readerId'),
    copyId: id.optional(),
    copyCode: z.string().trim().min(1, 'Código do exemplar não pode ser vazio').optional(),
  })
  .refine((v) => v.copyId || v.copyCode, {
    message: 'Informe o exemplar (copyId ou copyCode)',
    path: ['copyCode'],
  });

const listQuery = z.object({
  status: z
    .enum(['all', 'active', 'overdue', 'returned', 'fines'], { message: 'Status inválido' })
    .default('all'),
  readerId: id.optional(),
  q: z.string().trim().optional(),
});

// Lista geral (bibliotecário)
router.get('/', librarianOnly, validate({ query: listQuery }), async (req, res) => {
  res.json(await loanService.listLoans(req.valid.query));
});

// Empréstimos do leitor logado
router.get('/me', authorize(ROLES.READER), async (req, res) => {
  res.json(await loanService.listLoans({ readerId: req.user.id, status: 'all' }));
});

router.get('/:id', validate({ params: idParams }), async (req, res) => {
  const loan = await loanService.getLoan(req.valid.params.id);
  if (req.user.role === ROLES.READER && loan.readerId !== req.user.id) {
    throw forbidden('Você só pode ver os seus próprios empréstimos');
  }
  res.json(loan);
});

router.post('/', librarianOnly, validate({ body: createSchema }), async (req, res) => {
  const loan = await loanService.createLoan({ ...req.valid.body, librarianId: req.user.id });
  res.status(201).json(loan);
});

// Renovação: bibliotecário ou o próprio leitor
router.post('/:id/renew', validate({ params: idParams }), async (req, res) => {
  res.json(await loanService.renewLoan({ loanId: req.valid.params.id, user: req.user }));
});

router.post('/:id/return', librarianOnly, validate({ params: idParams }), async (req, res) => {
  res.json(await loanService.returnLoan({ loanId: req.valid.params.id }));
});

router.post('/:id/pay-fine', librarianOnly, validate({ params: idParams }), async (req, res) => {
  res.json(await loanService.payFine({ loanId: req.valid.params.id }));
});

module.exports = { router };
