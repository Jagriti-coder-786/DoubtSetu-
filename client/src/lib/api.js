export async function apiFetch(path, { method = 'GET', body, signal } = {}) {
  const isFormData = body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    signal,
    headers: isFormData ? {} : body ? { 'Content-Type': 'application/json' } : {},
    body: isFormData ? body : body ? JSON.stringify(body) : undefined,
  });

  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error('API unavailable. Start the backend or explore the sample workspace.');
  }

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
