// Tasks kanban board - follows frame "Tasks Page" (node 107-11473):
// four tinted columns (To-do / In Progress / In Review / Completed Tasks),
// dashed Add Task button per column, task cards with priority chip,
// progress bar (In Progress) or reviewer line (In Review), avatars, meta row.
import { Select } from '../components/Pickers';
import { me } from '../api/auth';
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Search, ChevronDown, Plus, List, Calendar, MoreVertical } from 'lucide-react';
import { CreateTaskModal } from '../components/Modals';
import Dropdown from '../components/Dropdown';
import { AvatarStack, PriorityChip, InitialsAvatar, shortDate } from '../components/Bits';
import { useApi, ApiGate } from '../api/useApi.jsx';
import { boardWithFallback } from '../api/board';
import { listAllProjects, getKanban, createTask, setTaskStatus, uploadAll } from '../api/resources';
import { arr, mapKanban, mapProject } from '../api/map';
import './Tasks.css';

// One kanban task card; shared with the Alpha/Tasks tab (ProjectDetail).
// Draggable when the board supplies drag callbacks.
export function TaskCard({ t, drag, onOpen, onMove, colKey }) {
  return (
    <article className="task-card"
      draggable={!!drag}
      onClick={onOpen ? () => onOpen(t) : undefined}
      style={onOpen ? { cursor: 'pointer' } : undefined}
      title={onOpen ? 'Click to edit' : undefined}
      onDragStart={drag ? (e) => { e.dataTransfer.setData('text/collabspace-task', String(t.id)); e.dataTransfer.effectAllowed = 'move'; } : undefined}>
      <div className="task-top">
        <strong>{t.title}</strong>
        <PriorityChip value={t.priority} />
      </div>
      <p className="muted task-desc">{t.desc}</p>
      {t.progress !== undefined && (
        <div className="progress-row">
          <span className="muted">Progress</span><span className="muted">{t.progress}%</span>
          <div className="progress"><div style={{ width: `${t.progress}%` }} /></div>
        </div>
      )}
      {t.reviewer && <p className="muted task-reviewer"><InitialsAvatar name={t.reviewer} size={26} /><span className="task-reviewer-meta">{t.reviewer}<span>Reviewer</span></span></p>}
      {onMove && (
        <label className="task-move">Move to
          <Select stop ariaLabel="Move task" className="pk-trigger pk-small" value={colKey} onChange={(v) => onMove(t.id, v)} options={[{ value: 'todo', label: 'To-do' }, { value: 'in_progress', label: 'In Progress' }, { value: 'in_review', label: 'In Review' }, { value: 'completed', label: 'Completed' }]} />
        </label>
      )}
      <div className="task-meta">
        <AvatarStack ids={t.members} size={26} />
        <span className="muted meta-item">{t.comments} <List size={13} /></span>
        <span className="muted meta-item">{shortDate(t.due)} <Calendar size={13} /></span>
      </div>
    </article>
  );
}

export default function Tasks() {
  const [showNew, setShowNew] = useState(false);
  const loc = useLocation();
  const [projectId, setProjectId] = useState(loc.state?.projectId ?? null);
  // Project picker: lists the account's projects; switching reloads that project's kanban board.
  const [reload, setReload] = useState(0);
  const [moveError, setMoveError] = useState('');
  const [q, setQ] = useState('');
  const [mine, setMine] = useState(false);
  const [newStatus, setNewStatus] = useState(null); // column the new task starts in (null = server default)
  const [sortBy, setSortBy] = useState({}); // per column: 'due' | 'priority'
  const meState = useApi(me, null);
  const myId = meState.data?.user?.id ?? null;
  const projState0 = useApi(async () => (await listAllProjects()).map(mapProject), []);
  const projects = projState0.data || [];
  const selectedId = projectId ?? projects[0]?.id;
  const state = useApi(async () => {
    if (!selectedId) return [];
    return (await boardWithFallback(selectedId)).cols;
  }, [], [selectedId, reload]);

  // Create: POST /tasks against the selected project, then refetch the board.
  async function onCreateTask(payload) {
    if (!selectedId) throw new Error('Create a project first - tasks belong to a project.');
    const res = await createTask({
      name: payload.name,
      project_id: selectedId,
      due_date: payload.endDate || null,
      ...(payload.assigneeId ? { assigned_to: payload.assigneeId } : {}),
      ...(newStatus ? { status: newStatus } : {}),
    });
    const newId = (res?.data ?? res)?.id;
    const failed = payload.files?.length ? await uploadAll(payload.files, { project_id: selectedId, task_id: newId }) : [];
    setReload((n) => n + 1);
    if (failed.length) throw Object.assign(new Error(`The task was created (do not add it again), but these files did not upload: ${failed.join('; ')}. Add them from the project's Files tab.`), { partial: true });
  }

  // Drag a card to another column -> PATCH /tasks/{id}/status, then refetch.
  // Column keys come from the API (todo / in_progress / in_review / completed);
  // they map to the contract's status enum. No optimistic update: the board
  // only changes after the server accepts, so it can never lie about state.
  const COL_STATUS = { todo: 'Pending', in_progress: 'In Progress', in_review: 'In Review', completed: 'Completed' };
  async function moveTask(id, colKey) { await onDropTask({ preventDefault() {}, dataTransfer: { getData: () => String(id) } }, colKey); }
  async function onDropTask(e, colKey) {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/collabspace-task');
    if (!id) return;
    const status = COL_STATUS[colKey];
    if (!status) return;
    setMoveError('');
    try {
      await setTaskStatus(Number(id), status);
      setReload((n) => n + 1);
    } catch (err) {
      setMoveError(err?.message || 'Could not move the task.');
    }
  }
  const selectedName = projects.find((p) => String(p.id) === String(selectedId))?.name ?? 'Project';
  return (
    <div className="page tasks-page">
      <div className="toolbar">
        <label className="toolbar-search"><Search size={20} strokeWidth={2.6} /><input placeholder="Search" title="Searches the tasks of the selected project" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <Dropdown label={selectedName} items={projects.map((p) => p.name)}
          onPick={(name) => { const p = projects.find((x) => x.name === name); if (p) setProjectId(p.id); }}
          icon={<ChevronDown size={14} />} />
        <Dropdown label={mine ? 'My Tasks' : 'All Tasks'} items={['All Tasks', 'My Tasks']} onPick={(v) => setMine(v === 'My Tasks')} icon={<ChevronDown size={14} />} />
        <span style={{ marginLeft: 'auto' }}></span>
        <button className="btn-primary" onClick={() => { setNewStatus(null); setShowNew(true); }}>Create Task <Plus size={16} /></button>
        {showNew && <CreateTaskModal onClose={() => setShowNew(false)} onCreate={onCreateTask} />}
      </div>

      {moveError && <p className="muted" style={{ color: '#D64545', margin: '0 0 12px' }}>{moveError}</p>}
      {(state.loading || state.error) ? <ApiGate state={state}>{() => null}</ApiGate> : (
      <>
      {(state.data || []).every((c) => c.tasks.length === 0) && <p className="muted" style={{ margin: '0 0 12px' }}>The server returned no tasks for {selectedName}. Use Create Task to add one.</p>}
      <div className="kanban">
        {(state.data || []).map((col) => (
          <section key={col.key} className="kanban-col">
            <header className="kanban-head" style={{ background: col.tint }}>
              <span className="kanban-dot" style={{ background: col.dot }} /> {col.title}
              <span style={{ marginLeft: 'auto' }}>
                <Dropdown label="" icon={<MoreVertical size={16} />} buttonClass="kanban-menu-btn" align="right"
                  items={['Add task', sortBy[col.key] === 'due' ? 'Sort by due date (on)' : 'Sort by due date', sortBy[col.key] === 'priority' ? 'Sort by priority (on)' : 'Sort by priority', 'Clear sorting']}
                  onPick={(v) => {
                    if (v === 'Add task') { setNewStatus(COL_STATUS[col.key] ?? null); setShowNew(true); }
                    else if (v.startsWith('Sort by due')) setSortBy((s) => ({ ...s, [col.key]: 'due' }));
                    else if (v.startsWith('Sort by priority')) setSortBy((s) => ({ ...s, [col.key]: 'priority' }));
                    else setSortBy((s) => ({ ...s, [col.key]: null }));
                  }} />
              </span>
            </header>
            <div className="kanban-body"
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
              onDrop={(e) => onDropTask(e, col.key)}>
              <button className="btn-dashed" onClick={() => { setNewStatus(COL_STATUS[col.key] ?? null); setShowNew(true); }}>Add Task <Plus size={14} /></button>
              {col.tasks
                .filter((t) => !mine || (myId != null && t.assigneeId === myId))
                .filter((t) => !q.trim() || `${t.title} ${t.desc ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()))
                .sort((a, b) => {
                  const m = sortBy[col.key];
                  if (m === 'due') return String(a.due || '9999').localeCompare(String(b.due || '9999'));
                  if (m === 'priority') { const r = { Critical: 0, High: 1, Medium: 2, Low: 3 }; return (r[a.priority] ?? 9) - (r[b.priority] ?? 9); }
                  return 0;
                })
                .map((t) => <TaskCard key={t.id} t={t} drag colKey={col.key} onMove={(id, key) => moveTask(id, key)} />)}
            </div>
          </section>
        ))}
      </div>
      </>
      )}
    </div>
  );
}
