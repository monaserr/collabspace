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
import { mapKanban } from '../api/map';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthSeries(tasks, year) {
  const now = new Date();
  const last = year === now.getFullYear() ? now.getMonth() : 11;
  const vals = Array(12).fill(0);
  let undated = 0;
  tasks.forEach((t) => {
    if (t.status && !/^(completed|complete|done)$/i.test(String(t.status).replace(/[\s-]/g, '_')) && !t._done) return;
    const d = t.completedAt ? new Date(String(t.completedAt).replace(' ', 'T')) : null;
    if (!d || Number.isNaN(d.getTime())) { undated += 1; return; }
    if (d.getFullYear() === year) vals[d.getMonth()] += 1;
  });
  return { points: MONTHS.slice(0, Math.max(1, last + 1)).map((m, i) => ({ label: m, value: vals[i] })), undated };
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
    return { failed: boards.length - ok.length, tasks: ok.flatMap((cols) => cols.flatMap((c) => c.tasks.map((t) => ({ ...t, _done: c.key === 'completed' })))) };
  }, null, [ids.join(',')]);
  const name = pick == null ? 'All Projects' : (projects.find((p) => p.id === pick)?.name ?? 'This project');
  const names = ['All Projects', ...projects.map((p) => p.name)];
  const controls = (
    <div className="ov-controls">
      <Dropdown label={name} items={names} onPick={(n) => setPick(projects.find((p) => p.name === n)?.id ?? null)}
        buttonClass="db-dropdown" icon={<ChevronDown size={14} />} />
      <Dropdown label={yearBack ? 'Last Year' : 'This Year'} items={['This Year', 'Last Year']} onPick={(n) => setYearBack(n === 'Last Year' ? 1 : 0)}
        buttonClass="db-dropdown" icon={<ChevronDown size={14} />} />
    </div>
  );
  let body;
  if (state.loading && !state.data) body = <p className="muted bar-empty">Loading…</p>;
  else if (state.error || !state.data) body = <p className="muted bar-empty">Could not load task history.</p>;
  else {
    const { points, undated } = monthSeries(state.data.tasks, year);
    body = (
      <>
        <AreaChart points={points} label={`Tasks completed per month, ${year}`} unit=" completed" />
        <p className="muted ov-note">Tasks completed per month ({year}, by completion date){undated ? ` · ${undated} completed without a date not shown` : ''}{state.data.failed ? ` · ${state.data.failed} board(s) could not be read` : ''}</p>
      </>
    );
  }
  return { controls, body };
}
