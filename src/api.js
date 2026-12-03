let refreshing;

export async function api(path, { method = 'GET', body, signal, retry = true } = {}) {
  const form = body instanceof FormData;
  const res = await fetch('/api' + path, {
    method,
    credentials: 'same-origin',
    signal,
    headers: body && !form ? { 'Content-Type': 'application/json' } : {},
    body: body ? (form ? body : JSON.stringify(body)) : undefined,
  });

  if (res.status === 401 && retry && !path.startsWith('/auth/')) {
    refreshing ??= api('/auth/refresh', { method: 'POST', retry: false }).finally(
      () => (refreshing = null)
    );
    await refreshing;
    return api(path, { method, body, signal, retry: false });
  }

  const data = await res.json().catch(() => ({ error: 'Unexpected server response' }));
  if (!res.ok) throw Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const post = (p, body) => api(p, { method: 'POST', body });
export const patch = (p, body) => api(p, { method: 'PATCH', body });
export const del = (p, body) => api(p, { method: 'DELETE', body });

// Actual upstream SSE streaming with AbortSignal support for stopping generation.
export async function streamTutor(body, onProgress, signal = undefined, retry = true, path = '/tutor') {
  const res = await fetch('/api' + path, {
    method: 'POST',
    credentials: 'same-origin',
    signal,
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(body),
  });

  if (res.status === 401 && retry) {
    refreshing ??= api('/auth/refresh', { method: 'POST', retry: false }).finally(
      () => (refreshing = null)
    );
    await refreshing;
    return streamTutor(body, onProgress, signal, false, path);
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw Error(data.error || `Request failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let result;

  function consume(event) {
    const type = event
      .split('\n')
      .find((l) => l.startsWith('event:'))
      ?.slice(6)
      .trim();
    const line = event.split('\n').find((l) => l.startsWith('data:'));
    if (!line) return;
    const data = JSON.parse(line.slice(5));
    if (type === 'progress') onProgress?.(data);
    if (type === 'result') result = data;
    if (type === 'error') throw Error(data.error);
  }

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const events = buf.split('\n\n');
      buf = events.pop();
      events.forEach(consume);
    }
    buf += decoder.decode();
    if (buf.trim()) consume(buf);
    if (!result) throw Error('AI stream ended before a validated response was received.');
    return result;
  } finally {
    reader.releaseLock();
  }
}

export const streamAcademic = (body, onProgress, signal = undefined) =>
  streamTutor(body, onProgress, signal, true, '/academic/generate');
