// All Projects list - rebuilt against the PDF "All Projects" frame:
// page title + Add Project button, then Search left with All Projects / Newest
// pill dropdowns right, then a borderless table whose rows are white pills:
// Project Name | Start Date | Deadline | Status | Files | Teams | Priority.
// Status and Priority are plain colored text in the design, not chips.
import { useState } from 'react';
import { Search, ChevronDown, Plus, FileText, Briefcase } from 'lucide-react';
import Dropdown from '../components/Dropdown';
import { NewProjectModal } from '../components/Modals';
import { Link } from 'react-router-dom';
import { AvatarStack } from '../components/Bits';
import { useApi, ApiGate } from '../api/useApi.jsx';
import { listAllProjects, createProject, uploadAll } from '../api/resources';
import { arr, mapProject } from '../api/map';
import './Projects.css';

const PRI_COLOR = { Critical: '#C62828', High: '#F04452', Medium: '#D97706', Low: '#16A34A' };
const FALLBACK_ICOS = ['#7C3AED', '#0E9F8A', '#D97706', '#2563EB', '#DB2777'];
const FALLBACK_TINTS = ['#F3EFFF', '#E6F7F4', '#FFF6E0', '#E8F0FE', '#FDE8F2'];

export default function Projects() {
  const [showNew, setShowNew] = useState(false);
  const [reload, setReload] = useState(0);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('Newest');
  const [only, setOnly] = useState('All Projects'); // filter by project name
  const state = useApi(async () => (await listAllProjects()).map(mapProject), [], [reload]);
  // Create: POST /projects with the contract's required fields, then refetch.
  async function onCreate(payload) {
    const res = await createProject({
      name: payload.name,
      priority: payload.priority,
      start_date: payload.startDate,
      deadline: payload.endDate,
      ...(payload.memberIds?.length ? { members: payload.memberIds.map((user_id) => ({ user_id })) } : {}),
    });
    const newId = (res?.data ?? res)?.id;
    const failed = payload.files?.length ? await uploadAll(payload.files, { project_id: newId }) : [];
    setReload((n) => n + 1);
    // Never show success on faith: the new project must come back in the server's own list.
    const after = await listAllProjects();
    if (newId != null && !after.some((x) => x.id === newId)) {
      throw new Error(`The server accepted the project (id ${newId}) but its project list does not return it for this account. Do not add it again; check the project list again later.`);
    }
    if (failed.length) throw Object.assign(new Error(`The project was created (do not add it again), but these files did not upload: ${failed.join('; ')}. Add them from its Files tab.`), { partial: true });
  }
  return (
    <div className="page">
      <div className="pj-head">
        <h1 className="page-title" style={{ margin: 0 }}>All Projects</h1>
        <button className="btn-primary" onClick={() => setShowNew(true)}>Add Project <Plus size={16} /></button>
        {showNew && <NewProjectModal onClose={() => setShowNew(false)} onCreate={onCreate} />}
      </div>
      <div className="toolbar">
        <label className="toolbar-search"><Search size={16} /><input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <span className="toolbar-end">
          {/* Options from the "All Projects overlay" frame; sort options inferred. */}
          <Dropdown label={only} items={['All Projects', ...(state.data || []).map((p) => p.name)]} onPick={setOnly} icon={<ChevronDown size={14} />} buttonClass="dd-pill" />
          <Dropdown label={sort} items={['Newest', 'Oldest']} onPick={setSort} icon={<ChevronDown size={14} />} buttonClass="dd-pill" />
        </span>
      </div>
      {(state.loading || state.error) ? <ApiGate state={state}>{() => null}</ApiGate> : (
      <div className="pj-table-wrap">
      <table className="pj-table">
        <thead>
          <tr><th>Project Name</th><th>Start Date</th><th>Deadline</th><th>Status</th><th>Files</th><th>Teams</th><th>Priority</th></tr>
        </thead>
        <tbody>
          {(state.data || [])
            .filter((p) => only === 'All Projects' || p.name === only)
            .filter((p) => !q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()))
            .sort((a, b) => (sort === 'Newest' ? -1 : 1) * String(a.start ?? '').localeCompare(String(b.start ?? '')))
            .map((p, i) => (
            <tr key={p.id}>
              <td>
                <span className="pj-name">
                  <span className="pj-ico" style={{ background: p.tint ?? FALLBACK_TINTS[i % 5], color: p.ico ?? FALLBACK_ICOS[i % 5] }}><Briefcase size={15} /></span>
                  <Link to={`/projects/${p.id}`} className="proj-link">{p.name}</Link>
                </span>
              </td>
              <td>{p.start || '—'}</td>
              <td>{p.deadline || p.due || '—'}</td>
              <td>{p.status === 'Done' ? <span className="pj-done">Done</span> : <span className="pj-active">active</span>}</td>
              <td><span className="files-cell"><FileText size={14} /> {p.files ?? 0} Files</span></td>
              <td><AvatarStack ids={p.members} /></td>
              <td><span style={{ color: PRI_COLOR[p.priority] ?? '#D97706', fontWeight: 500 }}>{p.priority}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      )}
    </div>
  );
}
