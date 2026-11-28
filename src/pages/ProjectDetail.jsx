// Project detail ("Alpha") - follows frames 181-1158 (Overview), 181-1418 (Tasks),
// 181-1982 (Teams), 181-2367 (Files): breadcrumb, title + completion chip,
// Due Date card, Overview/Tasks/Teams/Files tabs.
import FileIcon from '../components/FileIcon';
import { notify } from '../components/Toast';
import { useNavigate, NavLink, useParams, Routes, Route } from 'react-router-dom';
import { useRef, useState } from 'react';
import { Calendar, CheckCircle, Info, BadgeCheck } from 'lucide-react';
import { Gauge, ColumnChart } from '../components/Charts';
import { InitialsAvatar, DownloadButton, shortDate } from '../components/Bits';
import { TaskCard } from './Tasks';
import { useApi, ApiGate } from '../api/useApi.jsx';
import { getProjectTeams, listFiles, uploadFile, listAllProjects, getKanban } from '../api/resources';
import { arr, mapTeam, mapFileItem, formatDateTime, mapProject, mapKanban } from '../api/map';
import { Plus, MoreVertical } from 'lucide-react';
import { loadStats, loadOverview } from '../api/stats';
import { useOverview } from '../components/OverviewChart';
import './ProjectDetail.css';

// Task counts for one project, from its kanban board.
function useBoard(id) {
  return useApi(async () => mapKanban(await getKanban(id)), [], [id]);
}
function countsOf(cols) {
  const n = (k) => (cols || []).find((c) => c.key === k)?.tasks.length ?? 0;
  const total = (cols || []).reduce((a, c) => a + c.tasks.length, 0);
  const pending = n('todo'); const progress = n('in_progress') + n('in_review'); const done = n('completed');
  return { total, pending, progress, review: n('in_review'), inProg: n('in_progress'), done, rate: total ? Math.round((done / total) * 100) : 0 };
}

function Overview() {
  const { id } = useParams();
  const board = useBoard(id);
  const projList = useApi(async () => (await listAllProjects()).map(mapProject), []);
  const proj = projList.data?.find((p) => String(p.id) === String(id));
  const known = !board.loading && !board.error;
  const bst = known ? countsOf(board.data) : null;
  const ov = useApi(() => loadOverview(id), null, [id]);
  const ostat = { data: ov.data?.stats ?? null };
  // Kanban counts when the board has tasks; otherwise the project's own task statistics (GET /projects/{id}/overview).
  const st = bst && bst.total > 0 ? bst : (ostat.data ?? bst);
  const dash = '—';
  const ovChart = useOverview(projList.data?.map((p) => ({ id: p.id, name: p.name })) ?? [], Number(id));
  const members = proj?.members?.length ? proj.members : (ov.data?.members || []);
  /* Source frame (Alpha-Overview): two columns. Left = Description, Project
     overview chart, Product Details. Right = Project Progress, Team Members.
     Column ratio 861:413 with 35px gaps, measured off the design export. */
  return (
    <div className="alpha-grid">
      <div className="alpha-col">
        <div className="card">
          <h3 className="card-title">Description</h3>
          <p className="muted" style={{ margin: 0 }}>{proj?.description || 'No description was added to this project.'}</p>
        </div>
        <div className="card alpha-chart-card">
          <div className="row-between">
            <h3 className="card-title">Project overview</h3>
            {ovChart.controls}
          </div>
          {ovChart.body}
        </div>
        <div className="card product-details">
          <h3 className="card-title">Product Details</h3>
          <div className="pd-grid">
            <span><span className="pd-tile purple"><span className="pd-sq" /></span><span className="pd-text"><span className="muted">Start Date</span><strong>{proj?.start || dash}</strong></span></span>
            <span><span className="pd-tile peach"><Calendar size={20} /></span><span className="pd-text"><span className="muted">Deadline</span><strong>{proj?.deadline || dash}</strong></span></span>
            <span><span className="pd-tile pink"><Info size={20} /></span><span className="pd-text"><span className="muted">Priority</span><strong>{proj?.priority || dash}</strong></span></span>
            <span><span className="pd-tile gray"><CheckCircle size={20} /></span><span className="pd-text"><span className="muted">Total Tasks</span><strong>{st ? st.total : dash}</strong></span></span>
          </div>
        </div>
      </div>
      <div className="alpha-col">
        <div className="card alpha-progress-card">
          <h3 className="card-title">Project Progress</h3>
          <Gauge value={st ? st.rate : 0} className="progress-gauge" />
          <p className="gauge-val">{st ? `${st.rate}%` : dash}</p>
          <p className="muted" style={{ textAlign: 'center', margin: '2px 0 16px' }}>Project Completed</p>
          <div className="progress-counts">
            <span><span className="pc-num"><strong>{st ? st.pending : dash}</strong><span className="muted">/{st ? st.total : dash}</span></span><span className="pc-label"><i className="pc-dot" style={{ background: '#C9CDD3' }} />Pending tasks</span></span>
            <span><span className="pc-num"><strong>{st ? st.progress : dash}</strong><span className="muted">/{st ? st.total : dash}</span></span><span className="pc-label"><i className="pc-dot" style={{ background: 'var(--blue)' }} />In progress tasks</span></span>
            <span><span className="pc-num"><strong>{st ? st.done : dash}</strong><span className="muted">/{st ? st.total : dash}</span></span><span className="pc-label"><i className="pc-dot" style={{ background: '#22C55E' }} />Completed tasks</span></span>
          </div>
          {st && st.total === 0 && <p className="muted" style={{ margin: '8px 0 0', fontSize: 12 }}>{ov.data?.stats ? 'The server reports 0 tasks for this project.' : `The server returned no task statistics for this project${ov.data?.keys?.length ? ` (fields: ${ov.data.keys.join(', ')})` : ''}.`}</p>}
        </div>
        <div className="card alpha-team-card">
          <h3 className="card-title">Team Members</h3>
          {members.length === 0 && <p className="muted" style={{ margin: 0 }}>No members listed for this project.</p>}
          <ul className="members">
            {members.map((m, i) => (
              <li key={m.id ?? i}>
                {m.avatar ? <img className="avatar" src={m.avatar} alt="" /> : <InitialsAvatar name={m.name} size={40} />}
                <strong>{m.name}</strong>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Files() {
  const { id } = useParams();
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const picker = useRef(null);
  // Lists the project's files (GET /files?project_id=); the
  // Upload button POSTs the picked file as multipart form-data, then refetches.
  const state = useApi(async () => {
    const res = await listFiles({ project_id: id });
    return arr(res?.data ?? res).map(mapFileItem);
  }, [], [id, reload]);

  async function onPick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('project_id', id);
      await uploadFile(fd);
      setReload((n) => n + 1);
    } catch (err) {
      setMsg(err?.message || 'Upload failed.');
    } finally {
      setBusy(false);
    }
  }

  const list = state.data || [];
  return (
    <div>
      <h3 className="card-title files-h" style={{ fontSize: 24 }}>Recent Files</h3>
      <div className="files-row">
        {list.slice(0, 3).map((f) => <FileCard key={f.id} f={f} />)}
        {!state.loading && list.length === 0 && <p className="muted">No files uploaded yet.</p>}
      </div>
      <div className="row-between files-allhead" style={{ margin: '48px 0 26px' }}>
        <h3 className="card-title" style={{ fontSize: 24, margin: 0 }}>All Files</h3>
        <span>
          {msg && <span className="muted" style={{ marginRight: 12 }}>{msg}</span>}
          <input ref={picker} type="file" hidden onChange={onPick} />
          <button className="btn-primary" disabled={busy} onClick={() => picker.current?.click()}>
            {busy ? 'Uploading…' : 'Upload File'} <Plus size={15} />
          </button>
        </span>
      </div>
      <div className="files-grid">
        {list.map((f) => <FileCard key={f.id} f={f} />)}
      </div>
    </div>
  );
}

function FileCard({ f }) {
  // Bytes stay on the server - the card only shows what the API returned.
  const meta = [f.size, f.ago ?? (f.time ? formatDateTime(f.time) : '')].filter(Boolean).join(' • ');
  return (
    <div className="card file-card">
      <FileIcon name={f.name} size={34} className="pdf-ico-img" />
      <div className="file-text">
        <strong>{f.name}</strong>
        {f.by && <span className="muted">By {f.by}</span>}
        {meta && <span className="muted">{meta}</span>}
      </div>
      <DownloadButton id={f.fileId} name={f.name} className="muted" />
    </div>
  );
}

// Alpha/Tasks (PDF frame "Alpha/Tasks"): the full FOUR-column board, same
// column set and card style as the main Tasks page.
// Source frame "Alpha/Tasks": tinted header band INSIDE a white enclosing
// column; gray cards below. Band tints pixel-sampled from the source.
const ALPHA_BAND_TINTS = { todo: '#F9FAFB', in_progress: '#E6EFFF', in_review: '#FAECF6', completed: '#EAF6EA' };
function AlphaTasks() {
  const navigate = useNavigate();
  const { id } = useParams();
  const state = useBoard(id);
  if (state.loading || state.error) return <ApiGate state={state}>{() => null}</ApiGate>;
  return (
    <div className="kanban">
      {state.data.map((col) => (
        <section key={col.key} className="kanban-col">
          <div className="kanban-body alpha-body">
            <header className="kanban-head alpha-band" style={{ background: ALPHA_BAND_TINTS[col.key] || col.tint }}>
              <span className="kanban-dot" /> {col.title}
              <button className="alpha-kebab" disabled aria-label="Column options (open the Tasks page for sorting and adding)" title="Column options are on the Tasks page"><MoreVertical size={16} /></button>
            </header>
            <button className="btn-dashed" onClick={() => navigate('/tasks', { state: { projectId: id } })}>Add Task <Plus size={14} /></button>
            {col.tasks.map((t) => <TaskCard key={t.id} t={t} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

// Alpha/teams frame (181-1982): one card per team with a TINTED header strip
// (tints pixel-sampled from the source capture: UI/UX lavender-pink, Frontend
// lavender-gray, Backend light blue, Marketing gray), team name left and its
// "% Completed" right in a darker shade of the same family; then Name | Tasks
// member rows on white. The percentage is computed from the real member rows.
const TEAM_TINTS = {
  'UI/UX': { bg: '#E8DEEB', fg: '#7E4A73' },
  'Frontend': { bg: '#E1DCE7', fg: '#66588A' },
  'Backend': { bg: '#D6E8EC', fg: '#2E7D8C' },
  'Marketing': { bg: '#E9E9EA', fg: '#5F5F62' },
};
const FALLBACK_TINTS = Object.values(TEAM_TINTS);

function Teams() {
  const { id } = useParams();
  const state = useApi(async () => arr(await getProjectTeams(id)).map(mapTeam), [], [id]);
  if (state.loading || state.error) return <ApiGate state={state}>{() => null}</ApiGate>;
  return (
    <div className="team-cols">
      {(state.data || []).map((team, i) => {
        const done = team.members.reduce((a, m) => a + m.done, 0);
        const total = team.members.reduce((a, m) => a + m.total, 0);
        const computed = total ? Math.round((done / total) * 100) : 0;
        const pct = computed;
        const tint = TEAM_TINTS[team.name] || FALLBACK_TINTS[i % FALLBACK_TINTS.length];
        return (
          <section className="card team-col" key={team.name}>
            <header className="team-col-head" style={{ background: tint.bg }}>
              <strong>{team.name}</strong>
              <span className="team-pct" style={{ color: tint.fg }}>{pct}% Completed</span>
            </header>
            <div className="team-sub"><span>Name</span><span>Tasks</span></div>
            {team.members.map((m, i) => (
              <div className="team-row" key={`${m.name}-${i}`}>
                <span className="team-ava">
                  {m.avatar ? <img className="avatar" src={m.avatar} alt="" /> : <InitialsAvatar name={m.name} size={34} />}
                  {/leader/i.test(m.role) && <BadgeCheck size={14} className="team-badge" />}
                </span>
                <span className="team-who"><strong>{m.name}</strong><span className="muted">{m.role}</span></span>
                <span className="team-tasks">{String(m.done).padStart(2, '0')}/{m.total}</span>
                <span className="team-bar"><i style={{ width: `${m.total ? (m.done / m.total) * 100 : 0}%` }} /></span>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}

export default function ProjectDetail() {
  const { id } = useParams();
  const liveList = useApi(async () => (await listAllProjects()).map(mapProject), []);
  const proj = liveList.data?.find((p) => String(p.id) === String(id));
  const board = useBoard(id);
  const name = proj?.name ?? 'Project';
  const ostat = useApi(async () => (await loadStats([id]))[id], null, [id]);
  const bc = !board.loading && !board.error ? countsOf(board.data) : null;
  const rate = bc && bc.total > 0 ? bc.rate : (ostat.data ? ostat.data.rate : (bc ? bc.rate : (proj?.progress != null ? Math.round(Number(proj.progress)) : null)));
  return (
    <div className="page">
      <div className="alpha-head">
        <div>
          <p className="muted breadcrumb pd-crumb"><span>Projects</span><span className="crumb-sep" aria-hidden="true">&rsaquo;</span><strong>{name}</strong></p>
          <h1 className="page-title" style={{ margin: 0 }}>{name} {rate != null && <span className="chip chip-green">{rate}% Completed</span>}</h1>
        </div>
        <div className="card due-card">
          <span className="due-title">Due Date</span>
          <div className="due-bar" />
          <div className="due-dates">
            <span className="muted">Start Date:&nbsp;<strong>{shortDate(proj?.start) || '—'}</strong></span>
            <span className="muted">Deadline:&nbsp;<strong>{shortDate(proj?.deadline || proj?.due) || '—'}</strong></span>
          </div>
        </div>
      </div>
      <nav className="tabs alpha-tabs">
        {['overview', 'tasks', 'teams', 'files'].map((t) => (
          <NavLink key={t} to={`/projects/${id}/${t}`} end className={({ isActive }) => `tab${isActive ? ' active' : ''}`}>
            {t[0].toUpperCase() + t.slice(1)}
          </NavLink>
        ))}
      </nav>
      <TabBody />
    </div>
  );
}

function TabBody() {
  return (
    <Routes>
      <Route path="overview" element={<Overview />} />
      <Route path="tasks" element={<AlphaTasks />} />
      <Route path="teams" element={<Teams />} />
      <Route path="files" element={<Files />} />
      <Route path="*" element={<Overview />} />
    </Routes>
  );
}
