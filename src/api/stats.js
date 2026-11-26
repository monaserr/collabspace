// Per-project task counts from GET /projects/{id}/overview -> tasks_statistics (documented: total, pending, in_progress, in_review, completed, completion_rate).
// Used when the kanban board or the dashboard item gives no counts. Returns null when the response has no statistics.
import { getProjectOverview } from './resources';

const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
export function statsFrom(res) {
  const d = res?.data?.data ?? res?.data ?? res;
  const s = d?.tasks_statistics ?? d?.tasks_stats ?? d?.stats?.tasks;
  if (!s || typeof s !== 'object') return null;
  const total = n(s.total ?? s.total_tasks);
  const pending = n(s.pending ?? s.todo); const inProg = n(s.in_progress); const review = n(s.in_review); const done = n(s.completed ?? s.done);
  const sum = total || pending + inProg + review + done;
  return { total: sum, pending, inProg, review, progress: inProg + review, done, rate: sum ? Math.round((done / sum) * 100) : n(s.completion_rate) };
}
export async function loadStats(ids) {
  const out = {};
  await Promise.all(ids.map(async (id) => { try { out[id] = statsFrom(await getProjectOverview(id)); } catch { out[id] = null; } }));
  return out;
}
