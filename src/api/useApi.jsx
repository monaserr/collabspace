// Data hook shared by all pages: one real backend, no sample data.
//
// - The app needs a signed-in session (see App.jsx), so every page fetches from
//   the API. While fetching it shows a loading state; if the call fails it
//   shows an error with the reason. Nothing is ever replaced by invented data.
// - A 401 clears the session and returns to Sign In (api/client.js).
import { useEffect, useState } from 'react';

// Last good response per call site + inputs (in memory, this tab only).
// A revisited page paints its previous data at once and refreshes in the
// background; a first visit shows a skeleton. The key includes the session
// token, so another account never sees someone else's cached data.
const cache = new Map();
const cacheKey = (fetcher, deps) => {
  let tok = '';
  try { tok = localStorage.getItem('collabspace.token') || ''; } catch { /* storage blocked */ }
  return `${tok.slice(-12)}|${fetcher.toString()}|${JSON.stringify(deps)}`;
};

// Second argument is the value shown before the first response (usually [] or null).
export function useApi(fetcher, initial = null, deps = []) {
  const key = cacheKey(fetcher, deps);
  const [state, setState] = useState(() => {
    const hit = cache.get(key);
    return hit !== undefined
      ? { data: hit, loading: false, error: null, live: true, refreshing: true }
      : { data: initial, loading: true, error: null, live: true };
  });
  useEffect(() => {
    let on = true;
    const hit = cache.get(key);
    if (hit !== undefined) setState({ data: hit, loading: false, error: null, live: true, refreshing: true });
    else setState((p) => ({ ...p, data: initial, loading: true, error: null }));
    fetcher()
      .then((res) => {
        const data = res?.data ?? res;
        cache.set(key, data);
        if (on) setState({ data, loading: false, error: null, live: true });
      })
      .catch((error) => {
        // Keep showing cached data if a background refresh fails.
        if (on) setState(hit !== undefined ? { data: hit, loading: false, error: null, live: true } : { data: initial, loading: false, error, live: true });
      });
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

// Standard loading / error block. Renders children(data) once loaded.
export function ApiGate({ state, children }) {
  if (state.loading) {
    return (
      <div className="skel" role="status" aria-label="Loading">
        <i className="skel-bar" style={{ width: '38%', height: 22 }} />
        <div className="skel-row"><i className="skel-box" /><i className="skel-box" /><i className="skel-box" /></div>
        <i className="skel-bar" style={{ width: '100%', height: 140 }} />
        <i className="skel-bar" style={{ width: '72%' }} />
        <i className="skel-bar" style={{ width: '55%' }} />
      </div>
    );
  }
  if (state.error) {
    return (
      <div className="card" style={{ padding: 24 }}>
        <strong>Could not load data</strong>
        <p className="muted">{state.error.message}</p>
      </div>
    );
  }
  return children(state.data);
}

export const isLive = () => true;
