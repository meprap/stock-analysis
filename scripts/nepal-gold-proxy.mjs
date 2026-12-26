export const FENEGOSIDA_API_URL = 'https://api.fenegosida.org/api/website/v1/Dashboard/today';

const UPSTREAM_TIMEOUT_MS = 8000;

export async function fetchFenegosidaGold(fetchImpl) {
  const activeFetch = typeof fetchImpl === 'function' ? fetchImpl : globalThis.fetch;
  if (typeof activeFetch !== 'function') {
    throw new Error('fetch is unavailable');
  }

  const requestOptions = {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  };
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    requestOptions.signal = AbortSignal.timeout(UPSTREAM_TIMEOUT_MS);
  }

  const response = await activeFetch(FENEGOSIDA_API_URL, requestOptions);
  if (!response || !response.ok) {
    throw new Error('FENEGOSIDA request failed with HTTP ' + (response ? response.status : 'no response'));
  }

  const payload = await response.json();
  if (!Array.isArray(payload) || payload.length === 0) {
    throw new Error('FENEGOSIDA returned an invalid payload');
  }
  return payload;
}
