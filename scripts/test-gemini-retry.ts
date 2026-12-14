import assert from 'node:assert/strict';
import http from 'node:http';
import {
  AI_RETRYING_MESSAGE,
  AI_UNAVAILABLE_MESSAGE,
  GEMINI_RETRY_DELAYS_MS,
  HttpStatusError,
  RETRYABLE_HTTP_STATUSES,
  extractGeminiErrorInfo,
  withGeminiRetry,
} from '../src/lib/geminiRetry.ts';

async function testErrorClassification() {
  const err503 = new Error(
    JSON.stringify({
      error: {
        code: 503,
        message: 'This model is currently experiencing high demand. Please try again later.',
        status: 'UNAVAILABLE',
      },
    })
  );
  const info503 = extractGeminiErrorInfo(err503);
  assert.equal(info503.status, 503);
  assert.equal(info503.retryable, true);
  assert.equal(info503.code, 'UNAVAILABLE');

  const info429 = extractGeminiErrorInfo({ status: 429, message: 'RESOURCE_EXHAUSTED' });
  assert.equal(info429.status, 429);
  assert.equal(info429.retryable, true);

  const info500 = extractGeminiErrorInfo({ status: 500, message: 'INTERNAL' });
  assert.equal(info500.status, 500);
  assert.equal(info500.retryable, true);

  for (const status of [400, 401, 403, 404]) {
    const info = extractGeminiErrorInfo({ status, message: `Error ${status}` });
    assert.equal(info.status, status);
    assert.equal(info.retryable, false, `Status ${status} must NOT be retryable`);
  }
  console.log('PASS: Error classification (503/429/500 retryable; 400/401/403/404 non-retryable)');
}

async function testBackoffAndMaxRetries() {
  // Verify exact default delay schedule is [1000, 2000, 4000] (max 3 retries)
  assert.deepEqual([...GEMINI_RETRY_DELAYS_MS], [1000, 2000, 4000]);

  const recordedDelays: number[] = [];
  const retryStatuses: string[] = [];
  let attempts = 0;

  // Simulated 503 -> 429 -> 500 -> 200 success on 3rd retry (attempt 4)
  const result = await withGeminiRetry(
    async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error(JSON.stringify({ error: { code: 503, status: 'UNAVAILABLE', message: 'High demand' } }));
      }
      if (attempts === 2) {
        throw { status: 429, message: 'Too Many Requests' };
      }
      if (attempts === 3) {
        throw { status: 500, message: 'Internal Server Error' };
      }
      return { reply: 'Move to the upper floor immediately and submit your SOS.' };
    },
    {
      delaysMs: [10, 20, 40],
      onRetry: ({ attempt, maxRetries, delayMs }) => {
        recordedDelays.push(delayMs);
        retryStatuses.push(`${attempt}/${maxRetries}:${AI_RETRYING_MESSAGE}`);
      },
    }
  );

  assert.equal(attempts, 4);
  assert.deepEqual(recordedDelays, [10, 20, 40]);
  assert.equal(retryStatuses.length, 3);
  assert.equal(result.reply, 'Move to the upper floor immediately and submit your SOS.');
  console.log('PASS: Retry recovery across simulated 503 -> 429 -> 500 -> 200');
}

async function testRetryExhaustionOn503_429_500() {
  for (const status of [503, 429, 500]) {
    let attempts = 0;
    const delays: number[] = [];
    let finalError: unknown = null;

    try {
      await withGeminiRetry(
        async () => {
          attempts += 1;
          throw { status, message: `Simulated ${status}` };
        },
        {
          delaysMs: [5, 10, 20],
          onRetry: ({ delayMs }) => delays.push(delayMs),
        }
      );
    } catch (err) {
      finalError = err;
    }

    assert.equal(attempts, 4, `Status ${status} must stop after 1 initial + 3 retries`);
    assert.deepEqual(delays, [5, 10, 20]);
    assert.equal(extractGeminiErrorInfo(finalError).status, status);
  }
  console.log('PASS: Exhausted retries stop at 3 retries (4 total attempts) for 503, 429, and 500');
}

async function testNoRetryOnAuthAndInvalidRequest() {
  for (const status of [400, 401, 403, 404]) {
    let attempts = 0;
    let retries = 0;
    try {
      await withGeminiRetry(
        async () => {
          attempts += 1;
          throw new HttpStatusError(`Simulated ${status}`, status, 'NON_RETRYABLE', false);
        },
        {
          delaysMs: [5, 10, 20],
          onRetry: () => {
            retries += 1;
          },
        }
      );
    } catch {
      // expected
    }
    assert.equal(attempts, 1, `Status ${status} must execute once`);
    assert.equal(retries, 0, `Status ${status} must NOT retry`);
  }
  console.log('PASS: Authentication (401/403) and invalid request (400/404) errors do not retry');
}

async function testSimulatedHttpRetryFlow() {
  let reqCount = 0;
  const server = http.createServer((req, res) => {
    reqCount += 1;
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/sim-503-recover') {
      if (reqCount <= 2) {
        res.writeHead(503);
        res.end(
          JSON.stringify({
            error: 'This model is currently experiencing high demand. Please try again later.',
            code: 'UNAVAILABLE',
            retryable: true,
          })
        );
        return;
      }
      res.writeHead(200);
      res.end(JSON.stringify({ reply: 'Stay away from electrical lines and submit your SOS.' }));
      return;
    }
    if (req.url === '/sim-503-fail') {
      res.writeHead(503);
      res.end(
        JSON.stringify({
          error: 'This model is currently experiencing high demand. Please try again later.',
          code: 'UNAVAILABLE',
          retryable: true,
        })
      );
      return;
    }
    if (req.url === '/sim-403') {
      res.writeHead(403);
      res.end(JSON.stringify({ error: 'API key permission denied', code: 'PERMISSION_DENIED', retryable: false }));
      return;
    }
    res.writeHead(400);
    res.end(JSON.stringify({ error: 'Invalid request', code: 'INVALID_ARGUMENT', retryable: false }));
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1) Simulated 503 twice then 200
    reqCount = 0;
    const statusMessages: string[] = [];
    const okData = await withGeminiRetry(
      async () => {
        const resp = await fetch(`${baseUrl}/sim-503-recover`, { method: 'POST' });
        const body = (await resp.json()) as { reply?: string; error?: string };
        if (!resp.ok) {
          throw new HttpStatusError(body.error || 'fail', resp.status, undefined, RETRYABLE_HTTP_STATUSES.has(resp.status));
        }
        return body;
      },
      {
        delaysMs: [10, 20, 40],
        shouldRetry: (e) => e instanceof HttpStatusError && RETRYABLE_HTTP_STATUSES.has(e.status),
        onRetry: () => statusMessages.push(AI_RETRYING_MESSAGE),
      }
    );
    assert.equal(reqCount, 3);
    assert.deepEqual(statusMessages, [AI_RETRYING_MESSAGE, AI_RETRYING_MESSAGE]);
    assert.equal(okData.reply, 'Stay away from electrical lines and submit your SOS.');

    // 2) Simulated persistent 503 -> throws after 3 retries -> UI displays AI_UNAVAILABLE_MESSAGE
    reqCount = 0;
    let unavailableShown = '';
    try {
      await withGeminiRetry(
        async () => {
          const resp = await fetch(`${baseUrl}/sim-503-fail`, { method: 'POST' });
          const body = (await resp.json()) as { error?: string };
          throw new HttpStatusError(body.error || 'fail', resp.status, undefined, RETRYABLE_HTTP_STATUSES.has(resp.status));
        },
        {
          delaysMs: [10, 20, 40],
          shouldRetry: (e) => e instanceof HttpStatusError && RETRYABLE_HTTP_STATUSES.has(e.status),
        }
      );
    } catch (err) {
      if (err instanceof HttpStatusError && RETRYABLE_HTTP_STATUSES.has(err.status)) {
        unavailableShown = AI_UNAVAILABLE_MESSAGE;
      }
    }
    assert.equal(reqCount, 4);
    assert.equal(
      unavailableShown,
      'The AI assistant is temporarily unavailable. Please try again shortly. If this is an emergency, contact emergency services.'
    );

    // 3) Simulated 403 -> no retries
    reqCount = 0;
    try {
      await withGeminiRetry(
        async () => {
          const resp = await fetch(`${baseUrl}/sim-403`, { method: 'POST' });
          const body = (await resp.json()) as { error?: string };
          throw new HttpStatusError(body.error || 'fail', resp.status, undefined, RETRYABLE_HTTP_STATUSES.has(resp.status));
        },
        {
          delaysMs: [10, 20, 40],
          shouldRetry: (e) => e instanceof HttpStatusError && RETRYABLE_HTTP_STATUSES.has(e.status),
        }
      );
    } catch (err) {
      assert.equal((err as HttpStatusError).status, 403);
    }
    assert.equal(reqCount, 1);
    console.log('PASS: Simulated HTTP client retry flow (503 recovery, 503 exhaustion, 403 no-retry)');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

async function main() {
  await testErrorClassification();
  await testBackoffAndMaxRetries();
  await testRetryExhaustionOn503_429_500();
  await testNoRetryOnAuthAndInvalidRequest();
  await testSimulatedHttpRetryFlow();
  console.log('ALL GEMINI RETRY & ERROR HANDLING TESTS PASSED');
}

main().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
