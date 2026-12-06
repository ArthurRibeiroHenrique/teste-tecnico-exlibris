const { normalizeIsbn, isValidIsbn } = require('../../src/lib/isbn');

describe('Validação de ISBN', () => {
  test('aceita ISBN-13 válido com ou sem hífens', () => {
    expect(isValidIsbn('9780132350884')).toBe(true);
    expect(isValidIsbn('978-0-13-235088-4')).toBe(true);
  });

  test('aceita ISBN-10 válido, inclusive com dígito X', () => {
    expect(isValidIsbn('0132350882')).toBe(true);
    expect(isValidIsbn('080442957X')).toBe(true);
  });

  test('rejeita dígito verificador errado e formatos inválidos', () => {
    expect(isValidIsbn('9780132350885')).toBe(false);
    expect(isValidIsbn('123')).toBe(false);
    expect(isValidIsbn('abcdefghijklm')).toBe(false);
  });

  test('normaliza removendo hífens e espaços', () => {
    expect(normalizeIsbn(' 978-0-13 235088-4 ')).toBe('9780132350884');
  });
});
