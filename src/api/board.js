// Board for one project: the kanban endpoint first; if it yields no tasks, the global task list (GET /tasks, all pages) filtered by project_id.
import { request } from './client';
import { getKanban } from './resources';
import { mapKanban, arr } from './map';

export async function boardWithFallback(projectId) {
  let cols = null; let err = null;
  try { cols = mapKanban(await getKanban(projectId)); } catch (e) { err = e; }
  if (cols && cols.some((c) => c.tasks.length)) return { cols, source: 'board' };
  try {
    const rows = [];
    for (let page = 1; page <= 10; page++) {
      const res = await request(`/tasks?page=${page}&per_page=50`);
      const list = arr(res); rows.push(...list);
      const last = res?.data?.meta?.last_page ?? res?.meta?.last_page ?? 1;
      if (!list.length || page >= last) break;
    }
    const mine = rows.filter((t) => String(t.project_id ?? t.project?.id) === String(projectId));
    if (mine.length) return { cols: mapKanban(mine), source: 'task list' };
  } catch { /* keep the board result */ }
  if (cols) return { cols, source: 'board', empty: true };
  throw err || new Error('Could not load tasks.');
}
