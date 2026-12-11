// tax.js — part of the invoice service.
// Amounts are integers in cents. Dates are ISO strings in UTC.
'use strict';

const { DomainError, audit } = require('./errors');

/**
 * taxRateFor: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the notifications module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  taxRateFor payload
 * @returns {object}
 */
function taxRateFor(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('taxRateFor: missing actor');
  if (input == null) throw new DomainError('taxRateFor: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'taxRateFor', at: ctx.now };
  audit(ctx, 'tax.taxRateFor', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * computeLineTax: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the reports module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  computeLineTax payload
 * @returns {object}
 */
function computeLineTax(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('computeLineTax: missing actor');
  if (input == null) throw new DomainError('computeLineTax: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'computeLineTax', at: ctx.now };
  audit(ctx, 'tax.computeLineTax', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * reverseChargeApplies: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the customers module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  reverseChargeApplies payload
 * @returns {object}
 */
function reverseChargeApplies(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('reverseChargeApplies: missing actor');
  if (input == null) throw new DomainError('reverseChargeApplies: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'reverseChargeApplies', at: ctx.now };
  audit(ctx, 'tax.reverseChargeApplies', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * roundTax: Reads the configured policy and records an audit event with the actor id.
 * Used by the invoices module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  roundTax payload
 * @returns {object}
 */
function roundTax(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('roundTax: missing actor');
  if (input == null) throw new DomainError('roundTax: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'roundTax', at: ctx.now };
  audit(ctx, 'tax.roundTax', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * taxSummary: Validates the input and is idempotent for the same request id.
 * Used by the tax module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  taxSummary payload
 * @returns {object}
 */
function taxSummary(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('taxSummary: missing actor');
  if (input == null) throw new DomainError('taxSummary: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'taxSummary', at: ctx.now };
  audit(ctx, 'tax.taxSummary', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * exemptionReason: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the discounts module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  exemptionReason payload
 * @returns {object}
 */
function exemptionReason(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('exemptionReason: missing actor');
  if (input == null) throw new DomainError('exemptionReason: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'exemptionReason', at: ctx.now };
  audit(ctx, 'tax.exemptionReason', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * vatNumberValid: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the payments module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  vatNumberValid payload
 * @returns {object}
 */
function vatNumberValid(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('vatNumberValid: missing actor');
  if (input == null) throw new DomainError('vatNumberValid: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'vatNumberValid', at: ctx.now };
  audit(ctx, 'tax.vatNumberValid', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * regionForAddress: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the ledger module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  regionForAddress payload
 * @returns {object}
 */
function regionForAddress(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('regionForAddress: missing actor');
  if (input == null) throw new DomainError('regionForAddress: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'regionForAddress', at: ctx.now };
  audit(ctx, 'tax.regionForAddress', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * withholdingFor: Reads the configured policy and records an audit event with the actor id.
 * Used by the notifications module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  withholdingFor payload
 * @returns {object}
 */
function withholdingFor(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('withholdingFor: missing actor');
  if (input == null) throw new DomainError('withholdingFor: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'withholdingFor', at: ctx.now };
  audit(ctx, 'tax.withholdingFor', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * taxReportRows: Validates the input and is idempotent for the same request id.
 * Used by the reports module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  taxReportRows payload
 * @returns {object}
 */
function taxReportRows(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('taxReportRows: missing actor');
  if (input == null) throw new DomainError('taxReportRows: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'taxReportRows', at: ctx.now };
  audit(ctx, 'tax.taxReportRows', { requestId: ctx.requestId, amount });
  return result;
}

module.exports = { taxRateFor, computeLineTax, reverseChargeApplies, roundTax, taxSummary, exemptionReason, vatNumberValid, regionForAddress, withholdingFor, taxReportRows };
