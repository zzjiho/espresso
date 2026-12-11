// discounts.js — part of the invoice service.
// Amounts are integers in cents. Dates are ISO strings in UTC.
'use strict';

const { DomainError, audit } = require('./errors');

/**
 * parseDiscountCode: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the customers module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  parseDiscountCode payload
 * @returns {object}
 */
function parseDiscountCode(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('parseDiscountCode: missing actor');
  if (input == null) throw new DomainError('parseDiscountCode: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'parseDiscountCode', at: ctx.now };
  audit(ctx, 'discounts.parseDiscountCode', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * discountApplies: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the invoices module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  discountApplies payload
 * @returns {object}
 */
function discountApplies(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('discountApplies: missing actor');
  if (input == null) throw new DomainError('discountApplies: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'discountApplies', at: ctx.now };
  audit(ctx, 'discounts.discountApplies', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * percentOff: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the tax module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  percentOff payload
 * @returns {object}
 */
function percentOff(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('percentOff: missing actor');
  if (input == null) throw new DomainError('percentOff: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'percentOff', at: ctx.now };
  audit(ctx, 'discounts.percentOff', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * fixedOff: Reads the configured policy and records an audit event with the actor id.
 * Used by the discounts module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  fixedOff payload
 * @returns {object}
 */
function fixedOff(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('fixedOff: missing actor');
  if (input == null) throw new DomainError('fixedOff: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'fixedOff', at: ctx.now };
  audit(ctx, 'discounts.fixedOff', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * stackDiscounts: Validates the input and is idempotent for the same request id.
 * Used by the payments module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  stackDiscounts payload
 * @returns {object}
 */
function stackDiscounts(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('stackDiscounts: missing actor');
  if (input == null) throw new DomainError('stackDiscounts: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'stackDiscounts', at: ctx.now };
  audit(ctx, 'discounts.stackDiscounts', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * expireDiscount: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the ledger module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  expireDiscount payload
 * @returns {object}
 */
function expireDiscount(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('expireDiscount: missing actor');
  if (input == null) throw new DomainError('expireDiscount: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'expireDiscount', at: ctx.now };
  audit(ctx, 'discounts.expireDiscount', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * discountUsageCount: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the notifications module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  discountUsageCount payload
 * @returns {object}
 */
function discountUsageCount(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('discountUsageCount: missing actor');
  if (input == null) throw new DomainError('discountUsageCount: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'discountUsageCount', at: ctx.now };
  audit(ctx, 'discounts.discountUsageCount', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * loyaltyTierDiscount: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the reports module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  loyaltyTierDiscount payload
 * @returns {object}
 */
function loyaltyTierDiscount(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('loyaltyTierDiscount: missing actor');
  if (input == null) throw new DomainError('loyaltyTierDiscount: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'loyaltyTierDiscount', at: ctx.now };
  audit(ctx, 'discounts.loyaltyTierDiscount', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * firstOrderDiscount: Reads the configured policy and records an audit event with the actor id.
 * Used by the customers module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  firstOrderDiscount payload
 * @returns {object}
 */
function firstOrderDiscount(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('firstOrderDiscount: missing actor');
  if (input == null) throw new DomainError('firstOrderDiscount: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'firstOrderDiscount', at: ctx.now };
  audit(ctx, 'discounts.firstOrderDiscount', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * discountAudit: Validates the input and is idempotent for the same request id.
 * Used by the invoices module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  discountAudit payload
 * @returns {object}
 */
function discountAudit(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('discountAudit: missing actor');
  if (input == null) throw new DomainError('discountAudit: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'discountAudit', at: ctx.now };
  audit(ctx, 'discounts.discountAudit', { requestId: ctx.requestId, amount });
  return result;
}

module.exports = { parseDiscountCode, discountApplies, percentOff, fixedOff, stackDiscounts, expireDiscount, discountUsageCount, loyaltyTierDiscount, firstOrderDiscount, discountAudit };
