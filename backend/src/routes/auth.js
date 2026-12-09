const { Router } = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { pool } = require('../db/pool');
const { validate } = require('../middleware/validate');
const { authenticate, signToken } = require('../middleware/auth');
const { unauthorized, notFound } = require('../lib/errors');

const router = Router();

const loginSchema = z.object({
  email: z
    .string({ required_error: 'E-mail é obrigatório' })
    .trim()
    .toLowerCase()
    .email('E-mail inválido'),
  password: z.string({ required_error: 'Senha é obrigatória' }).min(1, 'Senha é obrigatória'),
});

const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  registration: u.registration,
});

router.post('/login', validate({ body: loginSchema }), async (req, res) => {
  const { email, password } = req.valid.body;
  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw unauthorized('E-mail ou senha inválidos', 'INVALID_CREDENTIALS');
  }
  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', authenticate, async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) throw notFound('Usuário não encontrado');
  res.json(publicUser(rows[0]));
});

module.exports = { router, publicUser };
