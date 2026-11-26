// Per-project facts from GET /projects/{id}/overview (documented ProjectOverviewResource:
// tasks_statistics {total, pending, in_progress, in_review, completed, completion_rate}, direct_members[], counts{}).
// The contract types the response `data` loosely, so the reader searches the response a few levels deep
// instead of trusting one envelope. Fields read: tasks_statistics (or any object with pending/in_progress/completed/total keys),
// direct_members (or members / team_members), progress_percentage.
import { getProjectOverview, getProjectTeams } from './resources';

const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const STAT_KEYS = ['pending', 'in_progress', 'in_review', 'completed', 'total', 'pending_tasks', 'in_progress_tasks', 'completed_tasks', 'total_tasks', 'todo', 'done'];

function find(root, test, depth = 4) {
  const queue = [[root, 0]];
  while (queue.length) {
    const [o, d] = queue.shift();
    if (!o || typeof o !== 'object') continue;
    if (!Array.isArray(o) && test(o)) return o;
    if (d < depth) (Array.isArray(o) ? o : Object.values(o)).forEach((v) => { if (v && typeof v === 'object') queue.push([v, d + 1]); });
  }
  return null;
}

export function statsFrom(res) {
  const s = find(res, (o) => o.tasks_statistics && typeof o.tasks_statistics === 'object')?.tasks_statistics
    ?? find(res, (o) => STAT_KEYS.filter((k) => k in o).length >= 2);
  if (!s) return null;
  const pending = n(s.pending ?? s.pending_tasks ?? s.todo); const inProg = n(s.in_progress ?? s.in_progress_tasks); const review = n(s.in_review ?? s.in_review_tasks);
  const done = n(s.completed ?? s.completed_tasks ?? s.done);
  const total = n(s.total ?? s.total_tasks) || pending + inProg + review + done;
  return { total, pending, inProg, review, progress: inProg + review, done, rate: total ? Math.round((done / total) * 100) : n(s.completion_rate) };
}

const person = (u, j) => ({ id: u?.id ?? j, name: u?.name ?? u?.full_name ?? '', avatar: u?.avatar_url || u?.avatar || null, role: u?.job_title ?? u?.role ?? '' });
export function membersFrom(res) {
  const o = find(res, (x) => Array.isArray(x.direct_members) || Array.isArray(x.members) || Array.isArray(x.team_members));
  const list = o ? (o.direct_members ?? o.members ?? o.team_members) : [];
  return list.map(person);
}

// -> { stats, members, keys } for one project; every part is null/[] when the response lacks it.
export async function loadOverview(id) {
  let res = null;
  try { res = await getProjectOverview(id); } catch { /* reported as empty */ }
  let members = membersFrom(res);
  if (!members.length) { // members of the project's teams (GET /projects/{id}/teams)
    try {
      const teams = await getProjectTeams(id);
      const seen = new Map();
      const rows = Array.isArray(teams?.data) ? teams.data : Array.isArray(teams?.data?.data) ? teams.data.data : [];
      rows.forEach((t) => (t.members || []).forEach((m, j) => { if (!seen.has(m.id)) seen.set(m.id, person(m, j)); }));
      members = [...seen.values()];
    } catch { /* none */ }
  }
  const d = res?.data?.data ?? res?.data ?? res;
  return { stats: statsFrom(res), members, keys: d && typeof d === 'object' ? Object.keys(d).slice(0, 30) : [] };
}
export async function loadStats(ids) {
  const out = {};
  await Promise.all(ids.map(async (id) => { try { out[id] = (await loadOverview(id)).stats; } catch { out[id] = null; } }));
  return out;
}
