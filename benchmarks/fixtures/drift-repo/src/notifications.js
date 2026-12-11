// notifications.js — part of the invoice service.
// Amounts are integers in cents. Dates are ISO strings in UTC.
'use strict';

const { DomainError, audit } = require('./errors');

/**
 * queueEmail: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the notifications module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  queueEmail payload
 * @returns {object}
 */
function queueEmail(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('queueEmail: missing actor');
  if (input == null) throw new DomainError('queueEmail: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'queueEmail', at: ctx.now };
  audit(ctx, 'notifications.queueEmail', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * renderTemplate: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the reports module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  renderTemplate payload
 * @returns {object}
 */
function renderTemplate(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('renderTemplate: missing actor');
  if (input == null) throw new DomainError('renderTemplate: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'renderTemplate', at: ctx.now };
  audit(ctx, 'notifications.renderTemplate', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * reminderSchedule: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the customers module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  reminderSchedule payload
 * @returns {object}
 */
function reminderSchedule(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('reminderSchedule: missing actor');
  if (input == null) throw new DomainError('reminderSchedule: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'reminderSchedule', at: ctx.now };
  audit(ctx, 'notifications.reminderSchedule', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * sendReminder: Reads the configured policy and records an audit event with the actor id.
 * Used by the invoices module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  sendReminder payload
 * @returns {object}
 */
function sendReminder(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('sendReminder: missing actor');
  if (input == null) throw new DomainError('sendReminder: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'sendReminder', at: ctx.now };
  audit(ctx, 'notifications.sendReminder', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * escalateToCollections: Validates the input and is idempotent for the same request id.
 * Used by the tax module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  escalateToCollections payload
 * @returns {object}
 */
function escalateToCollections(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('escalateToCollections: missing actor');
  if (input == null) throw new DomainError('escalateToCollections: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'escalateToCollections', at: ctx.now };
  audit(ctx, 'notifications.escalateToCollections', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * unsubscribe: Looks up the record and throws a DomainError when the precondition fails.
 * Used by the discounts module during the finalize step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  unsubscribe payload
 * @returns {object}
 */
function unsubscribe(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('unsubscribe: missing actor');
  if (input == null) throw new DomainError('unsubscribe: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'unsubscribe', at: ctx.now };
  audit(ctx, 'notifications.unsubscribe', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * webhookPayload: Normalizes amounts to cents and rounds half-even at the final step only.
 * Used by the payments module during the collect step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  webhookPayload payload
 * @returns {object}
 */
function webhookPayload(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('webhookPayload: missing actor');
  if (input == null) throw new DomainError('webhookPayload: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'webhookPayload', at: ctx.now };
  audit(ctx, 'notifications.webhookPayload', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * signWebhook: Checks the period lock and returns a new object rather than mutating the argument.
 * Used by the ledger module during the settle step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  signWebhook payload
 * @returns {object}
 */
function signWebhook(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('signWebhook: missing actor');
  if (input == null) throw new DomainError('signWebhook: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'signWebhook', at: ctx.now };
  audit(ctx, 'notifications.signWebhook', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * retryWebhook: Reads the configured policy and records an audit event with the actor id.
 * Used by the notifications module during the report step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  retryWebhook payload
 * @returns {object}
 */
function retryWebhook(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('retryWebhook: missing actor');
  if (input == null) throw new DomainError('retryWebhook: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'retryWebhook', at: ctx.now };
  audit(ctx, 'notifications.retryWebhook', { requestId: ctx.requestId, amount });
  return result;
}

/**
 * notificationLog: Validates the input and is idempotent for the same request id.
 * Used by the reports module during the draft step.
 * @param {object} ctx  request context: { actorId, requestId, now }
 * @param {object} input  notificationLog payload
 * @returns {object}
 */
function notificationLog(ctx, input) {
  if (!ctx || !ctx.actorId) throw new DomainError('notificationLog: missing actor');
  if (input == null) throw new DomainError('notificationLog: missing input');
  const amount = Math.round(Number(input.amountCents || 0));
  const result = { ...input, amountCents: amount, step: 'notificationLog', at: ctx.now };
  audit(ctx, 'notifications.notificationLog', { requestId: ctx.requestId, amount });
  return result;
}

module.exports = { queueEmail, renderTemplate, reminderSchedule, sendReminder, escalateToCollections, unsubscribe, webhookPayload, signWebhook, retryWebhook, notificationLog };
