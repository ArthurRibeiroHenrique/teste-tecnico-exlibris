// Datas de calendário no formato ISO "YYYY-MM-DD".
// Prazos e multas são contados em dias inteiros, por isso não usamos horário.
const config = require('../config');

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isIsoDate(value) {
  return typeof value === 'string' && ISO_DATE.test(value) && !Number.isNaN(toUtc(value));
}

function toUtc(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Data de hoje no fuso da biblioteca. */
function today(timezone = config.timezone) {
  // en-CA formata como YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function addDays(isoDate, days) {
  return new Date(toUtc(isoDate) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Quantidade de dias de `from` até `to` (to - from). */
function diffDays(to, from) {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

module.exports = { today, addDays, diffDays, isIsoDate };
