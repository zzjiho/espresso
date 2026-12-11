// Network layer: sends what lib/requests.js builds, either concurrently or
// through the Message Batches API (half price, asynchronous).
//
// Every result carries the served model; a mismatch with the requested model
// is an error, not a data point. Infra failures (HTTP errors after retries)
// are returned as { error } so the caller can keep them out of the scores.

const Anthropic = require('@anthropic-ai/sdk');

const Client = Anthropic.default || Anthropic;

function makeClient() {
  return new Client({ maxRetries: 6, timeout: 10 * 60 * 1000 });
}

function checkServed(params, message) {
  if (message && message.model && message.model !== params.model) {
    return `served model ${message.model} != requested ${params.model}`;
  }
  return null;
}

// Runs jobs with bounded concurrency. `shouldStop` is checked before each job
// starts, so a spend cap stops new work without abandoning work in flight.
async function runSync(client, jobs, { concurrency = 8, onResult, shouldStop = () => false }) {
  let next = 0;
  async function worker() {
    while (next < jobs.length) {
      if (shouldStop()) return;
      const job = jobs[next++];
      const t0 = Date.now();
      try {
        const message = await client.messages.create(job.params);
        const mismatch = checkServed(job.params, message);
        onResult(job, mismatch ? { error: mismatch } : { message, latencyMs: Date.now() - t0 });
      } catch (e) {
        onResult(job, { error: `${e.status || ''} ${e.message}`.trim() });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, worker));
}

// Submits in chunks and checks the spend cap between them: a batch cannot be
// stopped once submitted, so the chunk size bounds how far past the cap a run
// can go.
async function runBatch(client, jobs, { onResult, pollMs = 20000, log = () => {}, chunk: CHUNK = 400, shouldStop = () => false }) {
  for (let i = 0; i < jobs.length; i += CHUNK) {
    if (shouldStop()) { log(`spend cap reached — ${jobs.length - i} requests not submitted`); return; }
    const chunk = jobs.slice(i, i + CHUNK);
    const byId = new Map(chunk.map((j) => [j.id, j]));
    const batch = await client.messages.batches.create({
      requests: chunk.map((j) => ({ custom_id: j.id, params: j.params })),
    });
    log(`batch ${batch.id}: ${chunk.length} requests submitted`);
    let status = batch;
    while (status.processing_status !== 'ended') {
      await new Promise((r) => setTimeout(r, pollMs));
      status = await client.messages.batches.retrieve(batch.id);
      const c = status.request_counts;
      log(`batch ${batch.id}: ${status.processing_status} — ok ${c.succeeded}, err ${c.errored}, processing ${c.processing}`);
    }
    const seen = new Set();
    for await (const r of await client.messages.batches.results(batch.id)) {
      const job = byId.get(r.custom_id);
      if (!job) continue;
      seen.add(r.custom_id);
      if (r.result.type === 'succeeded') {
        const mismatch = checkServed(job.params, r.result.message);
        onResult(job, mismatch ? { error: mismatch } : { message: r.result.message, latencyMs: null, batch: true });
      } else {
        const detail = r.result.error ? JSON.stringify(r.result.error).slice(0, 300) : '';
        onResult(job, { error: `batch ${r.result.type} ${detail}`.trim() });
      }
    }
    for (const j of chunk) if (!seen.has(j.id)) onResult(j, { error: 'missing from batch results' });
  }
}

module.exports = { makeClient, runSync, runBatch };
