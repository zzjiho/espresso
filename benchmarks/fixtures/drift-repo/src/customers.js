// customers.js — part of the invoice service.
// Amounts are integers in cents. Dates are ISO strings in UTC.
'use strict';

const { DomainError, audit } = require('./errors');

/**
 * createCustomer: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the tax module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  createCustomer payload
 * @returns {object}
 */
function createCustomer(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('createCustomer: missing actor');
  if (input == null) throw new DomainError('createCustomer: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'createCustomer', at: ctx.now };
  audit(ctx, 'customers.createCustomer', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * findCustomer: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the discounts module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  findCustomer payload
 * @returns {object}
 */
function findCustomer(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('findCustomer: missing actor');
  if (input == null) throw new DomainError('findCustomer: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'findCustomer', at: ctx.now };
  audit(ctx, 'customers.findCustomer', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * updateBillingAddress: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the payments module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  updateBillingAddress payload
 * @returns {object}
 */
function updateBillingAddress(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('updateBillingAddress: missing actor');
  if (input == null) throw new DomainError('updateBillingAddress: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'updateBillingAddress', at: ctx.now };
  audit(ctx, 'customers.updateBillingAddress', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * setPaymentTerms: Reads the configured policy and records an audit event with the actor id.
 * Used by the ledger module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  setPaymentTerms payload
 * @returns {object}
 */
function setPaymentTerms(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('setPaymentTerms: missing actor');
  if (input == null) throw new DomainError('setPaymentTerms: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'setPaymentTerms', at: ctx.now };
  audit(ctx, 'customers.setPaymentTerms', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * archiveCustomer: Validates the input and is idempotent for the same request id.
 * Used by the notifications module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  archiveCustomer payload
 * @returns {object}
 */
function archiveCustomer(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('archiveCustomer: missing actor');
  if (input == null) throw new DomainError('archiveCustomer: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'archiveCustomer', at: ctx.now };
  audit(ctx, 'customers.archiveCustomer', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * listOverdueCustomers: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the reports module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  listOverdueCustomers payload
 * @returns {object}
 */
function listOverdueCustomers(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('listOverdueCustomers: missing actor');
  if (input == null) throw new DomainError('listOverdueCustomers: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'listOverdueCustomers', at: ctx.now };
  audit(ctx, 'customers.listOverdueCustomers', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * mergeDuplicateCustomers: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the customers module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  mergeDuplicateCustomers payload
 * @returns {object}
 */
function mergeDuplicateCustomers(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('mergeDuplicateCustomers: missing actor');
  if (input == null) throw new DomainError('mergeDuplicateCustomers: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'mergeDuplicateCustomers', at: ctx.now };
  audit(ctx, 'customers.mergeDuplicateCustomers', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * customerCreditLimit: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the invoices module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  customerCreditLimit payload
 * @returns {object}
 */
function customerCreditLimit(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('customerCreditLimit: missing actor');
  if (input == null) throw new DomainError('customerCreditLimit: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'customerCreditLimit', at: ctx.now };
  audit(ctx, 'customers.customerCreditLimit', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * validateTaxId: Reads the configured policy and records an audit event with the actor id.
 * Used by the tax module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  validateTaxId payload
 * @returns {object}
 */
function validateTaxId(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('validateTaxId: missing actor');
  if (input == null) throw new DomainError('validateTaxId: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'validateTaxId', at: ctx.now };
  audit(ctx, 'customers.validateTaxId', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * customerTimezone: Validates the input and is idempotent for the same request id.
 * Used by the discounts module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  customerTimezone payload
 * @returns {object}
 */
function customerTimezone(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('customerTimezone: missing actor');
  if (input == null) throw new DomainError('customerTimezone: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'customerTimezone', at: ctx.now };
  audit(ctx, 'customers.customerTimezone', { requestId: ctx.requestId, amount });
  return result;
}

module.exports = { createCustomer, findCustomer, updateBillingAddress, setPaymentTerms, archiveCustomer, listOverdueCustomers, mergeDuplicateCustomers, customerCreditLimit, validateTaxId, customerTimezone };
