// "Project overview" area chart (Dashboard and Project details).
// Data: real tasks from the board (GET /projects/{id}/tasks/kanban), counted per month by their
// completed_at date (the task resource's own field). One board is read per project.
// Limit: the API has no history/analytics endpoint, so only tasks that carry a completed_at date are counted;
// completed tasks without one are reported under the chart instead of being guessed into a month.
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import Dropdown from './Dropdown';
import { AreaChart } from './Charts';
import { useApi } from '../api/useApi.jsx';
import { getKanban } from '../api/resources';
import { mapKanban, mapTask, arr } from '../api/map';
import { request } from '../api/client';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const asDate = (v) => { const d = v ? new Date(String(v).replace(' ', 'T')) : null; return d && !Number.isNaN(d.getTime()) ? d : null; };
// Date a task counts under: completed_at, else updated_at, else due date (flagged as approximate).
export const doneReal = (t) => asDate(t.completedAt) || asDate(t.updatedAt);
export const doneAt = (t) => asDate(t.completedAt) || asDate(t.updatedAt) || asDate(t.due);
export function monthSeries(tasks, year) {
  const now = new Date();
  const last = year === now.getFullYear() ? now.getMonth() : 11;
  const vals = Array(12).fill(0);
  let undated = 0; let approx = 0;
  tasks.forEach((t) => {
    if (!t._done) return;
    const d = doneAt(t);
    if (!d) { undated += 1; return; }
    if (!asDate(t.completedAt)) approx += 1;
    if (d.getFullYear() === year) vals[d.getMonth()] += 1;
  });
  return { points: MONTHS.slice(0, Math.max(1, last + 1)).map((m, i) => ({ label: m, value: vals[i] })), undated, approx };
}

// projects: [{id, name}]. fixed: id of the project page's own project (its name is the first menu item).
export function useOverview(projects = [], fixed = null) {
  const [pick, setPick] = useState(fixed != null ? fixed : null); // null = all projects
  const [yearBack, setYearBack] = useState(0);
  const year = new Date().getFullYear() - yearBack;
  const ids = pick != null ? [pick] : projects.map((p) => p.id).slice(0, 15);
  const state = useApi(async () => {
    const boards = await Promise.all(ids.map((id) => getKanban(id).then(mapKanban).catch(() => null)));
    const ok = boards.filter(Boolean);
    const base = { failed: boards.length - ok.length, tasks: ok.flatMap((cols) => cols.flatMap((c) => c.tasks.map((t) => ({ ...t, projectId: pick ?? null, _done: c.key === 'completed' })))), source: 'boards' };
    if (base.tasks.length) return base;
    const fb = await loadTasks(ids); // boards empty: global task list fallback
    return { ...fb, tasks: pick == null ? fb.tasks : fb.tasks.filter((t) => String(t.projectId) === String(pick)), failed: base.failed };
  }, null, [ids.join(',')]);
  const name = pick == null ? 'All Projects' : (projects.find((p) => p.id === pick)?.name ?? 'This project');
  const names = ['All Projects', ...projects.map((p) => p.name)];
  const controls = (
    <div className="ov-controls">
      <Dropdown label={name} items={names} onPick={(n) => setPick(projects.find((p) => p.name === n)?.id ?? null)}
        buttonClass="db-dropdown db-dropdown-flip" icon={<ChevronDown size={14} />} />
      <Dropdown label={yearBack ? 'Last Year' : 'This Year'} items={['This Year', 'Last Year']} onPick={(n) => setYearBack(n === 'Last Year' ? 1 : 0)}
        buttonClass="db-dropdown db-dropdown-flip" icon={<ChevronDown size={14} />} />
    </div>
  );
  let body;
  if (state.loading && !state.data) body = <p className="muted bar-empty">Loading…</p>;
  else if (state.error || !state.data) body = <p className="muted bar-empty">Could not load task history.</p>;
  else {
    const { points, undated, approx } = monthSeries(state.data.tasks, year);
    body = (
      <>
        <AreaChart points={points} label={`Tasks completed per month, ${year}`} unit=" completed" color="#4285F4" strokeWidth={2.5} plain />
        <p className="muted ov-note">Tasks completed per month ({year}, by completion date){approx ? ` · ${approx} task(s) without a completion date placed by last update or due date` : ''}{undated ? ` · ${undated} completed without any date not shown` : ''}{state.data.source !== 'boards' ? ` · source: ${state.data.source}` : ''}{state.data.failed ? ` · ${state.data.failed} board(s) could not be read` : ''}</p>
      </>
    );
  }
  return { controls, body };
}

// All tasks (with dates) for the given project ids, read from each project's board. Shared by Reports.
const DONE = /^(completed|complete|done)$/i;
async function pages(path) {
  const rows = [];
  for (let page = 1; page <= 10; page++) {
    const res = await request(`${path}${path.includes('?') ? '&' : '?'}page=${page}&per_page=50`);
    const list = arr(res); rows.push(...list);
    const last = res?.data?.meta?.last_page ?? res?.meta?.last_page ?? 1;
    if (!list.length || page >= last) break;
  }
  return rows;
}
// Boards first (per project). If they give no tasks at all, fall back to the global task list, then to the signed-in user's own tasks.
export async function loadTasks(ids) {
  const boards = await Promise.all(ids.map((id) => getKanban(id).then(mapKanban).then((cols) => cols.flatMap((c) => c.tasks.map((t) => ({ ...t, projectId: id, _done: c.key === 'completed' })))).catch(() => null)));
  let tasks = boards.filter(Boolean).flat();
  let source = 'boards';
  if (!tasks.length) {
    for (const [path, label] of [['/tasks', 'task list'], ['/auth/profile/tasks', "the signed-in user's own tasks"]]) {
      try {
        const rows = (await pages(path)).map((t, i) => ({ ...mapTask(t, i), projectId: t.project_id ?? t.project?.id ?? null }));
        if (rows.length) { tasks = rows.map((t) => ({ ...t, _done: DONE.test(String(t.status).replace(/[\s-]/g, '_')) })); source = label; break; }
      } catch { /* try the next source */ }
    }
  }
  return { failed: boards.filter((b) => !b).length, tasks, source };
}
const when = (v) => { const d = v ? new Date(String(v).replace(' ', 'T')) : null; return d && !Number.isNaN(d.getTime()) ? d : null; };
// Monthly series for a year (Jan..current month): on-time completion %, cumulative project completion %, completions.
export function reportSeries(tasks, year) {
  const now = new Date();
  const last = year === now.getFullYear() ? now.getMonth() : 11;
  const months = MONTHS.slice(0, last + 1);
  const done = tasks.filter((t) => t._done);
  const onTime = months.map((label, m) => {
    const inM = done.filter((t) => { const c = doneReal(t); return c && c.getFullYear() === year && c.getMonth() === m && when(t.due); });
    const ok = inM.filter((t) => doneReal(t) <= new Date(when(t.due).getTime() + 864e5 - 1)).length;
    return { label, value: inM.length ? Math.round((ok / inM.length) * 100) : 0, n: inM.length };
  });
  const cumulative = months.map((label, m) => {
    const end = new Date(year, m + 1, 0, 23, 59, 59);
    const total = tasks.filter((t) => { const c = when(t.createdAt); return !c || c <= end; }).length;
    const d = done.filter((t) => { const c = doneAt(t); return c && c <= end; }).length;
    return { label, value: total ? Math.round((d / total) * 100) : 0 };
  });
  const perMonth = months.map((label, m) => ({ label, value: done.filter((t) => { const c = doneAt(t); return c && c.getFullYear() === year && c.getMonth() === m; }).length }));
  return { onTime, cumulative, perMonth };
}
