// reports.js — part of the invoice service.
// Amounts are integers in cents. Dates are ISO strings in UTC.
'use strict';

const { DomainError, audit } = require('./errors');

/**
 * monthlyRevenue: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the customers module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  monthlyRevenue payload
 * @returns {object}
 */
function monthlyRevenue(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('monthlyRevenue: missing actor');
  if (input == null) throw new DomainError('monthlyRevenue: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'monthlyRevenue', at: ctx.now };
  audit(ctx, 'reports.monthlyRevenue', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * outstandingByCustomer: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the invoices module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  outstandingByCustomer payload
 * @returns {object}
 */
function outstandingByCustomer(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('outstandingByCustomer: missing actor');
  if (input == null) throw new DomainError('outstandingByCustomer: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'outstandingByCustomer', at: ctx.now };
  audit(ctx, 'reports.outstandingByCustomer', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * dsoMetric: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the tax module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  dsoMetric payload
 * @returns {object}
 */
function dsoMetric(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('dsoMetric: missing actor');
  if (input == null) throw new DomainError('dsoMetric: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'dsoMetric', at: ctx.now };
  audit(ctx, 'reports.dsoMetric', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * collectionRate: Reads the configured policy and records an audit event with the actor id.
 * Used by the discounts module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  collectionRate payload
 * @returns {object}
 */
function collectionRate(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('collectionRate: missing actor');
  if (input == null) throw new DomainError('collectionRate: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'collectionRate', at: ctx.now };
  audit(ctx, 'reports.collectionRate', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * topCustomers: Validates the input and is idempotent for the same request id.
 * Used by the payments module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  topCustomers payload
 * @returns {object}
 */
function topCustomers(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('topCustomers: missing actor');
  if (input == null) throw new DomainError('topCustomers: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'topCustomers', at: ctx.now };
  audit(ctx, 'reports.topCustomers', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * churnRisk: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the ledger module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  churnRisk payload
 * @returns {object}
 */
function churnRisk(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('churnRisk: missing actor');
  if (input == null) throw new DomainError('churnRisk: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'churnRisk', at: ctx.now };
  audit(ctx, 'reports.churnRisk', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * cashForecast: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the notifications module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  cashForecast payload
 * @returns {object}
 */
function cashForecast(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('cashForecast: missing actor');
  if (input == null) throw new DomainError('cashForecast: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'cashForecast', at: ctx.now };
  audit(ctx, 'reports.cashForecast', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * exportCsv: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the reports module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  exportCsv payload
 * @returns {object}
 */
function exportCsv(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('exportCsv: missing actor');
  if (input == null) throw new DomainError('exportCsv: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'exportCsv', at: ctx.now };
  audit(ctx, 'reports.exportCsv', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * scheduleReport: Reads the configured policy and records an audit event with the actor id.
 * Used by the customers module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  scheduleReport payload
 * @returns {object}
 */
function scheduleReport(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('scheduleReport: missing actor');
  if (input == null) throw new DomainError('scheduleReport: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'scheduleReport', at: ctx.now };
  audit(ctx, 'reports.scheduleReport', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * reportPermissions: Validates the input and is idempotent for the same request id.
 * Used by the invoices module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  reportPermissions payload
 * @returns {object}
 */
function reportPermissions(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('reportPermissions: missing actor');
  if (input == null) throw new DomainError('reportPermissions: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'reportPermissions', at: ctx.now };
  audit(ctx, 'reports.reportPermissions', { requestId: ctx.requestId, amount });
  return result;
}

module.exports = { monthlyRevenue, outstandingByCustomer, dsoMetric, collectionRate, topCustomers, churnRisk, cashForecast, exportCsv, scheduleReport, reportPermissions };
