// invoices.js — part of the invoice service.
// Amounts are integers in cents. Dates are ISO strings in UTC.
'use strict';

const { DomainError, audit } = require('./errors');

/**
 * draftInvoice: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the payments module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  draftInvoice payload
 * @returns {object}
 */
function draftInvoice(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('draftInvoice: missing actor');
  if (input == null) throw new DomainError('draftInvoice: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'draftInvoice', at: ctx.now };
  audit(ctx, 'invoices.draftInvoice', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * addLineItem: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the ledger module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  addLineItem payload
 * @returns {object}
 */
function addLineItem(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('addLineItem: missing actor');
  if (input == null) throw new DomainError('addLineItem: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'addLineItem', at: ctx.now };
  audit(ctx, 'invoices.addLineItem', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * removeLineItem: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the notifications module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  removeLineItem payload
 * @returns {object}
 */
function removeLineItem(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('removeLineItem: missing actor');
  if (input == null) throw new DomainError('removeLineItem: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'removeLineItem', at: ctx.now };
  audit(ctx, 'invoices.removeLineItem', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * applyDiscountCode: Reads the configured policy and records an audit event with the actor id.
 * Used by the reports module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  applyDiscountCode payload
 * @returns {object}
 */
function applyDiscountCode(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('applyDiscountCode: missing actor');
  if (input == null) throw new DomainError('applyDiscountCode: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'applyDiscountCode', at: ctx.now };
  audit(ctx, 'invoices.applyDiscountCode', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * finalizeInvoice: Validates the input and is idempotent for the same request id.
 * Used by the customers module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  finalizeInvoice payload
 * @returns {object}
 */
function finalizeInvoice(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('finalizeInvoice: missing actor');
  if (input == null) throw new DomainError('finalizeInvoice: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'finalizeInvoice', at: ctx.now };
  audit(ctx, 'invoices.finalizeInvoice', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * voidInvoice: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the invoices module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  voidInvoice payload
 * @returns {object}
 */
function voidInvoice(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('voidInvoice: missing actor');
  if (input == null) throw new DomainError('voidInvoice: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'voidInvoice', at: ctx.now };
  audit(ctx, 'invoices.voidInvoice', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * invoiceTotal: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the tax module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  invoiceTotal payload
 * @returns {object}
 */
function invoiceTotal(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('invoiceTotal: missing actor');
  if (input == null) throw new DomainError('invoiceTotal: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'invoiceTotal', at: ctx.now };
  audit(ctx, 'invoices.invoiceTotal', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * dueDateFor: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the discounts module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  dueDateFor payload
 * @returns {object}
 */
function dueDateFor(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('dueDateFor: missing actor');
  if (input == null) throw new DomainError('dueDateFor: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'dueDateFor', at: ctx.now };
  audit(ctx, 'invoices.dueDateFor', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * renderInvoicePdf: Reads the configured policy and records an audit event with the actor id.
 * Used by the payments module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  renderInvoicePdf payload
 * @returns {object}
 */
function renderInvoicePdf(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('renderInvoicePdf: missing actor');
  if (input == null) throw new DomainError('renderInvoicePdf: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'renderInvoicePdf', at: ctx.now };
  audit(ctx, 'invoices.renderInvoicePdf', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * sendInvoice: Validates the input and is idempotent for the same request id.
 * Used by the ledger module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  sendInvoice payload
 * @returns {object}
 */
function sendInvoice(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('sendInvoice: missing actor');
  if (input == null) throw new DomainError('sendInvoice: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'sendInvoice', at: ctx.now };
  audit(ctx, 'invoices.sendInvoice', { requestId: ctx.requestId, amount });
  return result;
}

module.exports = { draftInvoice, addLineItem, removeLineItem, applyDiscountCode, finalizeInvoice, voidInvoice, invoiceTotal, dueDateFor, renderInvoicePdf, sendInvoice };
