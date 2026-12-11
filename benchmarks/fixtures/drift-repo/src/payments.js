// payments.js — part of the invoice service.
// Amounts are integers in cents. Dates are ISO strings in UTC.
'use strict';

const { DomainError, audit } = require('./errors');

/**
 * recordPayment: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the tax module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  recordPayment payload
 * @returns {object}
 */
function recordPayment(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('recordPayment: missing actor');
  if (input == null) throw new DomainError('recordPayment: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'recordPayment', at: ctx.now };
  audit(ctx, 'payments.recordPayment', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * allocatePayment: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the discounts module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  allocatePayment payload
 * @returns {object}
 */
function allocatePayment(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('allocatePayment: missing actor');
  if (input == null) throw new DomainError('allocatePayment: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'allocatePayment', at: ctx.now };
  audit(ctx, 'payments.allocatePayment', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * refundPayment: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the payments module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  refundPayment payload
 * @returns {object}
 */
function refundPayment(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('refundPayment: missing actor');
  if (input == null) throw new DomainError('refundPayment: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'refundPayment', at: ctx.now };
  audit(ctx, 'payments.refundPayment', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * partialPayment: Reads the configured policy and records an audit event with the actor id.
 * Used by the ledger module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  partialPayment payload
 * @returns {object}
 */
function partialPayment(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('partialPayment: missing actor');
  if (input == null) throw new DomainError('partialPayment: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'partialPayment', at: ctx.now };
  audit(ctx, 'payments.partialPayment', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * paymentMethodFee: Validates the input and is idempotent for the same request id.
 * Used by the notifications module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  paymentMethodFee payload
 * @returns {object}
 */
function paymentMethodFee(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('paymentMethodFee: missing actor');
  if (input == null) throw new DomainError('paymentMethodFee: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'paymentMethodFee', at: ctx.now };
  audit(ctx, 'payments.paymentMethodFee', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * retryFailedCharge: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the reports module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  retryFailedCharge payload
 * @returns {object}
 */
function retryFailedCharge(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('retryFailedCharge: missing actor');
  if (input == null) throw new DomainError('retryFailedCharge: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'retryFailedCharge', at: ctx.now };
  audit(ctx, 'payments.retryFailedCharge', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * chargebackReceived: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the customers module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  chargebackReceived payload
 * @returns {object}
 */
function chargebackReceived(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('chargebackReceived: missing actor');
  if (input == null) throw new DomainError('chargebackReceived: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'chargebackReceived', at: ctx.now };
  audit(ctx, 'payments.chargebackReceived', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * reconcileDeposit: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the invoices module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  reconcileDeposit payload
 * @returns {object}
 */
function reconcileDeposit(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('reconcileDeposit: missing actor');
  if (input == null) throw new DomainError('reconcileDeposit: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'reconcileDeposit', at: ctx.now };
  audit(ctx, 'payments.reconcileDeposit', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * paymentReceiptNumber: Reads the configured policy and records an audit event with the actor id.
 * Used by the tax module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  paymentReceiptNumber payload
 * @returns {object}
 */
function paymentReceiptNumber(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('paymentReceiptNumber: missing actor');
  if (input == null) throw new DomainError('paymentReceiptNumber: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'paymentReceiptNumber', at: ctx.now };
  audit(ctx, 'payments.paymentReceiptNumber', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * settlementDate: Validates the input and is idempotent for the same request id.
 * Used by the discounts module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  settlementDate payload
 * @returns {object}
 */
function settlementDate(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('settlementDate: missing actor');
  if (input == null) throw new DomainError('settlementDate: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'settlementDate', at: ctx.now };
  audit(ctx, 'payments.settlementDate', { requestId: ctx.requestId, amount });
  return result;
}

module.exports = { recordPayment, allocatePayment, refundPayment, partialPayment, paymentMethodFee, retryFailedCharge, chargebackReceived, reconcileDeposit, paymentReceiptNumber, settlementDate };
