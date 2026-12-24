export const UNAUTHORIZED_EVENT = 'stok:unauthorized';

async function request(method, url, body) {
  const isForm = body instanceof FormData;
  const response = await fetch(`/api${url}`, {
    method,
    headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    body: isForm || !body ? body : JSON.stringify(body),
  }).catch(() => { throw new Error('Sunucuya ulaşılamıyor'); });
  const isJson = response.headers.get('content-type')?.includes('json');
  const payload = isJson ? await response.json() : null;
  if (response.ok) return payload;
  if (response.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  throw new Error(payload?.message || 'İşlem başarısız');
}

export const withQuery = (url, params = {}) => {
  const filled = Object.entries(params).filter(([, value]) => value || value === 0);
  return filled.length ? `${url}?${new URLSearchParams(filled)}` : url;
};

export const api = {
  get: (url, params) => request('GET', withQuery(url, params)),
  post: (url, body) => request('POST', url, body),
  put: (url, body) => request('PUT', url, body),
  patch: (url, body) => request('PATCH', url, body),
  delete: (url) => request('DELETE', url),
};
