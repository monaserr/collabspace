// Profile page - rebuilt against the PDF "Profile-overview", "Profile-tasks"
// and "Profile-files" frames:
// Header (photo, name, role, join date) with two stat cards on the right
// (label top, big value below, tinted icon circle right).
// Overview = single-column flow: About paragraph, then Recent Activates
// (doc icon + verb phrase + right-aligned time).
// Tasks = To do / Done columns with per-row progress bars (blue partial on
// To do, full green + check on Done).
// Files = the same 3-column card grid as the project Files tab.
// /auth/me feeds the header, stats and activities;
// /auth/profile/tasks feeds the Tasks tab; /auth/profile/files feeds Files.
import FileIcon from '../components/FileIcon';
import { useState } from 'react';
import { CalendarDays, Briefcase, Clock, FileText, CheckCircle2 , BadgeCheck} from 'lucide-react';
import { InitialsAvatar, DownloadButton } from '../components/Bits';
import { useApi, ApiGate } from '../api/useApi.jsx';
import { me, myTasks, myFiles } from '../api/auth';
import { arr, mapMe, mapFileItem, timeAgo } from '../api/map';
import './Profile.css';

function Header({ user, stats }) {
  return (
    <section className="pf-head">
      <span className="pf-ava-wrap">
        {user.avatar
          ? <img className="pf-avatar" src={user.avatar} alt={user.name} />
          : <InitialsAvatar name={user.name} size={92} className="pf-avatar" />}
        <BadgeCheck size={20} className="pf-ava-badge" />
      </span>
      <div className="pf-id">
        <h2>{user.name}</h2>
        {/* Source identity line: role + calendar + join date only, no role icon/bullet. */}
        <p>{user.role} <CalendarDays size={13} /> {user.joined}</p>
      </div>
      <div className="pf-stats">
        {stats.map((s) => (
          <div className="pf-stat" key={s.label}>
            <div className="pf-stat-text"><small>{s.label}</small><strong>{s.value}</strong></div>
            <span className="pf-stat-icon" style={{ background: s.tint, color: s.color }}><s.icon size={18} /></span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Overview({ about, activities, live }) {
  return (
    <div className="pf-overview">
      <section className="pf-block">
        <h3>About</h3>
        <p>{about}</p>
      </section>
      <section className="pf-block">
        <h3>Recent Activates</h3>
        {live && activities.length === 0 && <p className="muted">No recent activity yet.</p>}
        {activities.map((a, i) => (
          <div className="pf-activity" key={`${a.text}-${i}`}>
            <span className="pf-activity-text"><FileText size={14} className="pf-doc" /> {a.text}</span>
            <small>{a.when}</small>
          </div>
        ))}
      </section>
    </div>
  );
}

function TaskCol({ kind, title, items, count }) {
  return (
    <section className="pf-card pf-col">
      <header className={`pf-col-head ${kind}`}><h3>{title}</h3><span>{count ?? items.length}</span></header>
      <div className="pf-col-sub"><span>Name</span><span>Tasks</span></div>
      {items.map((t, i) => {
        const name = typeof t === 'string' ? t : t.name;
        const pct = typeof t === 'string' ? 100 : t.pct;
        return (
          <div className={`pf-taskrow ${kind}`} key={`${name}-${i}`}>
            <span className="pf-taskname">{name}</span>
            {pct == null
              ? <span className="pf-taskbar" role="img" aria-label="Progress not available for this task" title="Progress not available for this task" />
              : <span className="pf-taskbar"><i style={{ width: `${pct}%` }} /></span>}
            {kind === 'done' && <CheckCircle2 size={18} className="pf-check" />}
          </div>
        );
      })}
    </section>
  );
}

function Files({ items, live }) {
  return (
    <div className="pf-files">
      {live && items.length === 0 && <p className="muted">No files uploaded yet.</p>}
      {items.map((f, i) => (
        <div className="card pf-filecard" key={`${f.name}-${i}`}>
          <FileIcon name={f.name} size={34} className="pf-file-icon" />
          <div className="pf-file-text">
            <strong>{f.name}</strong>
            {f.by && <span className="muted">By {f.by}</span>}
            <span className="muted">{[f.size, f.ago || f.time].filter(Boolean).join(' • ')}</span>
          </div>
          <DownloadButton id={f.fileId} name={f.name} className="muted" />
        </div>
      ))}
    </div>
  );
}

export default function Profile() {
  const [tab, setTab] = useState('overview');
  const userState = useApi(me, null);
  const tasksState = useApi(myTasks, null);
  const filesState = useApi(myFiles, null);
  const live = true;

  const profile = userState.data ? mapMe(userState.data) : null;
  const user = profile
    ? { name: profile.user.name || 'User', role: profile.user.role || '—', avatar: profile.user.avatar, joined: profile.user.createdAt ? `Joined ${new Date(profile.user.createdAt).toLocaleString('en-US', { month: 'short', year: 'numeric' })}` : '' }
    : { name: '', role: '', avatar: null, joined: '' };
  const stats = profile?.stats
    ? [
        { label: 'Completed Tasks', value: profile.stats.completed_tasks ?? 0, icon: Briefcase, tint: 'var(--blue-soft)', color: 'var(--blue)' },
        { label: 'Hours Worked', value: Math.round(profile.stats.hours_worked ?? 0), icon: Clock, tint: '#FDE7F0', color: 'var(--pink)' },
      ]
    : [];
  // A missing bio renders an honest note.
  const about = profile ? (profile.user.about || 'No bio added yet.') : '';
  const activities = profile ? profile.activities.map((a) => ({ text: a.title ?? a.text, when: a.at ? timeAgo(a.at) : (a.when ?? '') })) : [];

  const myTaskList = arr(tasksState.data?.data ?? tasksState.data);
  // The documented API has NO per-task progress field (status only) - pass
    // progress through untouched; a missing value renders as unavailable,
    // never as an invented percent.
    const todo = myTaskList ? myTaskList.filter((t) => !['completed', 'done'].includes(String(t.status).toLowerCase())).map((t) => ({ name: t.name ?? t.title, pct: t.progress ?? null })) : [];
  const done = myTaskList ? myTaskList.filter((t) => ['completed', 'done'].includes(String(t.status).toLowerCase())).map((t) => t.name ?? t.title) : [];
  const files = arr(filesState.data).map(mapFileItem);

  if (live && (userState.loading || userState.error)) {
    return <div className="pf"><ApiGate state={userState}>{() => null}</ApiGate></div>;
  }
  return (
    <div className="pf">
      <Header user={user} stats={stats} />
      <nav className="pf-tabs">
        {[['overview', 'Overview'], ['tasks', 'Tasks'], ['files', 'Files']].map(([k, l]) => (
          <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </nav>
      {tab === 'overview' && <Overview about={about} activities={activities} live={live} />}
      {tab === 'tasks' && (
        live && (tasksState.loading || tasksState.error)
          ? <ApiGate state={tasksState}>{() => null}</ApiGate>
          : <div className="pf-tasks"><TaskCol kind="todo" title="To do" items={todo} /><TaskCol kind="done" title="Done" items={done} /></div>
      )}
      {tab === 'files' && (
        live && (filesState.loading || filesState.error)
          ? <ApiGate state={filesState}>{() => null}</ApiGate>
          : <Files items={files} live={live} />
      )}
    </div>
  );
}
