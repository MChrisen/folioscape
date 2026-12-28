// Talks to server.mjs: JSON in both directions, a time limit, and errors that say what went wrong.
/** Throws an Error with .status (0: no connection) and .reason (the server's own word for it: 'locked', 'invalid', 'busy' …) */
export async function request(url, { method = 'GET', body, timeout = 8000 } = {}) {
  let r;
  try {
    r = await fetch(url, {
      method,
      cache: 'no-store',
      signal: AbortSignal.timeout(timeout),
      ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch (e) {
    throw Object.assign(new Error('no connection'), { status: 0, reason: 'offline', cause: e });
  }
  const answer = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Object.assign(new Error('answer ' + r.status), {
      status: r.status,
      reason: answer.error || 'failed',
      answer,
    });
  return answer;
}
