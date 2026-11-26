// Only http(s) links from the server are ever rendered as clickable anchors.
// A stored "javascript:" or "data:" link must never become an href.
export function safeHttpUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const u = new URL(value.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch { return null; }
}
