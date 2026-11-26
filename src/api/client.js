// Thin fetch wrapper for the CollabSpace AI REST API.
// Contract source: the CollabSpace backend's API documentation (not bundled with this repo).
// All calls go to {BASE_URL}/... and carry the bearer token saved by the auth module.
// Resolved per call. The session token rides with every request, so the base
// URL is NOT overridable in production builds: an overridden origin would
// receive the token, and even a loopback override could hand it to any local
// process. The override (used for the local mock server) is honored in dev
// builds only; production always uses the fixed CollabSpace origin.
const PROD_API = 'https://collabspace.huma-volve.com/api/v1';
const baseUrl = () => {
  if (import.meta.env.DEV) {
    const override = localStorage.getItem('collabspace.api_base');
    if (override) return override;
  }
  return PROD_API;
};

export const apiBase = baseUrl;
const TOKEN_KEY = 'collabspace.token';
const token0 = () => localStorage.getItem('collabspace.token');
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export class ApiError extends Error {
  constructor(status, payload) {
    super(payload?.message || `Request failed (${status})`);
    this.status = status;
    this.errors = payload?.errors ?? null; // Laravel-style validation errors object
  }
}

export async function request(path, { method = 'GET', body, auth = true, formData } = {}) {
  const headers = {};
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined && !formData) headers['Content-Type'] = 'application/json';
  // A request that never answers must not leave a page on "Loading..." forever.
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  let res;
  try {
    res = await fetch(`${baseUrl()}${path}`, {
      method,
      headers,
      body: formData ?? (body !== undefined ? JSON.stringify(body) : undefined),
      signal: ctl.signal,
    });
  } catch (err) {
    throw new ApiError(0, { message: err.name === 'AbortError' ? 'The server did not answer in time. Try again in a moment.' : 'Could not reach the server. Check your connection.' });
  } finally {
    clearTimeout(timer);
  }
  const payload = await res.json().catch(() => null);
  // An expired or stale saved login: return to Sign In instead of showing errors on every page.
  if (res.status === 401 && auth && token0()) {
    setToken(null);
    if (!location.hash.startsWith('#/signin')) { location.hash = '/signin'; location.reload(); }
  }
  if (!res.ok) throw new ApiError(res.status, payload);
  return payload; // Laravel envelope: { success, message, data }
}
