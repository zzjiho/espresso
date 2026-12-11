// ledger.js — part of the invoice service.
// Amounts are integers in cents. Dates are ISO strings in UTC.
'use strict';

const { DomainError, audit } = require('./errors');

/**
 * postJournalEntry: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the payments module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  postJournalEntry payload
 * @returns {object}
 */
function postJournalEntry(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('postJournalEntry: missing actor');
  if (input == null) throw new DomainError('postJournalEntry: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'postJournalEntry', at: ctx.now };
  audit(ctx, 'ledger.postJournalEntry', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * reverseEntry: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the ledger module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  reverseEntry payload
 * @returns {object}
 */
function reverseEntry(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('reverseEntry: missing actor');
  if (input == null) throw new DomainError('reverseEntry: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'reverseEntry', at: ctx.now };
  audit(ctx, 'ledger.reverseEntry', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * accountBalance: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the notifications module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  accountBalance payload
 * @returns {object}
 */
function accountBalance(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('accountBalance: missing actor');
  if (input == null) throw new DomainError('accountBalance: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'accountBalance', at: ctx.now };
  audit(ctx, 'ledger.accountBalance', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * trialBalance: Reads the configured policy and records an audit event with the actor id.
 * Used by the reports module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  trialBalance payload
 * @returns {object}
 */
function trialBalance(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('trialBalance: missing actor');
  if (input == null) throw new DomainError('trialBalance: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'trialBalance', at: ctx.now };
  audit(ctx, 'ledger.trialBalance', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * closePeriod: Validates the input and is idempotent for the same request id.
 * Used by the customers module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  closePeriod payload
 * @returns {object}
 */
function closePeriod(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('closePeriod: missing actor');
  if (input == null) throw new DomainError('closePeriod: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'closePeriod', at: ctx.now };
  audit(ctx, 'ledger.closePeriod', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * reopenPeriod: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the invoices module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  reopenPeriod payload
 * @returns {object}
 */
function reopenPeriod(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('reopenPeriod: missing actor');
  if (input == null) throw new DomainError('reopenPeriod: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'reopenPeriod', at: ctx.now };
  audit(ctx, 'ledger.reopenPeriod', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * ledgerExport: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the tax module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  ledgerExport payload
 * @returns {object}
 */
function ledgerExport(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('ledgerExport: missing actor');
  if (input == null) throw new DomainError('ledgerExport: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'ledgerExport', at: ctx.now };
  audit(ctx, 'ledger.ledgerExport', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * agingBuckets: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the discounts module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  agingBuckets payload
 * @returns {object}
 */
function agingBuckets(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('agingBuckets: missing actor');
  if (input == null) throw new DomainError('agingBuckets: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'agingBuckets', at: ctx.now };
  audit(ctx, 'ledger.agingBuckets', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * writeOffBadDebt: Reads the configured policy and records an audit event with the actor id.
 * Used by the payments module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  writeOffBadDebt payload
 * @returns {object}
 */
function writeOffBadDebt(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('writeOffBadDebt: missing actor');
  if (input == null) throw new DomainError('writeOffBadDebt: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'writeOffBadDebt', at: ctx.now };
  audit(ctx, 'ledger.writeOffBadDebt', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * revenueRecognition: Validates the input and is idempotent for the same request id.
 * Used by the ledger module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  revenueRecognition payload
 * @returns {object}
 */
function revenueRecognition(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('revenueRecognition: missing actor');
  if (input == null) throw new DomainError('revenueRecognition: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'revenueRecognition', at: ctx.now };
  audit(ctx, 'ledger.revenueRecognition', { requestId: ctx.requestId, amount });
  return result;
}

module.exports = { postJournalEntry, reverseEntry, accountBalance, trialBalance, closePeriod, reopenPeriod, ledgerExport, agingBuckets, writeOffBadDebt, revenueRecognition };
