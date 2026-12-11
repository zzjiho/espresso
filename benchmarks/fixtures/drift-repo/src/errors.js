'use strict';

class DomainError extends Error {}

function audit(ctx, event, data) {
  return { event, actor: ctx.actorId, ...data };
}

module.exports = { DomainError, audit };
