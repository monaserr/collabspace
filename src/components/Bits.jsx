// Small shared building blocks used across pages.

// Members arrive as photo URLs from the API (api/map.js). Members without a photo are skipped.
export function AvatarStack({ ids = [], size = 28 }) {
  const list = ids.map((x, n) => (typeof x === 'string' ? (x.startsWith('http') ? { id: x, avatar: x, name: '' } : null) : x && { id: x.id ?? n, avatar: x.avatar, name: x.name })).filter(Boolean);
  return (
    <span className="avatar-stack">
      {list.map((p, n) => p.avatar
        ? <img key={`${p.id}-${n}`} className="avatar" style={{ width: size, height: size }} src={p.avatar} alt={p.name} />
        : <InitialsAvatar key={`${p.id}-${n}`} name={p.name} size={size} className="avatar" />)}
    </span>
  );
}

// Identity placeholder for an account with no avatar on the server:
// initials from the real name, never a stock photo posing as the user.
export function InitialsAvatar({ name = '', size = 32, className = '' }) {
  const initials = name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
  return (
    <span className={`avatar avatar-initials ${className}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}>
      {initials}
    </span>
  );
}



export function PriorityChip({ value }) {
  const v = String(value ?? '').toLowerCase();
  // Critical is the most urgent: dark red, never the "Low" green.
  const cls = v === 'critical' ? 'chip-critical' : v === 'high' ? 'chip-red' : v === 'medium' ? 'chip-yellow' : v === 'low' ? 'chip-green' : 'chip-grey';
  return <span className={`chip ${cls}`}>{value}</span>;
}

export function StatusChip({ value }) {
  if (value === 'Done') return <span className="chip chip-green">Done</span>;
  // Live rows map 'active' to the PDF's "In Progress" blue chip.
  return <span className="chip chip-blue">In Progress</span>;
}

// Download icon button for a stored file (GET /files/{id}/download).
import { Download } from 'lucide-react';
import { notify } from './Toast';
import { downloadFile } from '../api/resources';
export function DownloadButton({ id, name, size = 16, className = '' }) {
  if (id == null) return null;
  return (
    <button type="button" className={`link-btn ${className}`} aria-label={`Download ${name || 'file'}`} title="Download"
      onClick={async () => { try { await downloadFile(id, name); } catch (e) { notify(e.message || 'Download failed.'); } }}>
      <Download size={size} />
    </button>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-12-12" or an ISO timestamp -> "Dec 12"; "Today" for today's date. Anything unparseable is returned unchanged. */
export function shortDate(v) {
  if (v == null || v === '') return v;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
  if (!m) return v;
  const mo = Number(m[2]) - 1; const d = Number(m[3]);
  if (mo < 0 || mo > 11) return v;
  const now = new Date();
  if (Number(m[1]) === now.getFullYear() && mo === now.getMonth() && d === now.getDate()) return 'Today';
  return `${MONTHS[mo]} ${d}`;
}
