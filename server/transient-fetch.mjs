// The AI gateway can sit behind a local proxy that drops the first
// connection (ECONNRESET / connect timeout). Those surface as `fetch failed`
// (TypeError) or a timeout DOMException, and are worth retrying; an HTTP error
// response is not, because the request itself was answered.

function isTransient(error) {
  if (!error) return false;
  if (error instanceof TypeError) return true;
  return error.name === 'TimeoutError' || error.name === 'AbortError';
}

export async function fetchWithTransientRetry(request, { attempts = 4, delayMs = 400 } = {}) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await request();
    } catch (error) {
      lastError = error;
      if (!isTransient(error) || attempt === attempts - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
    }
  }
  throw lastError;
}