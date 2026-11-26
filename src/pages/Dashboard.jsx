// Dashboard page - rebuilt from the UI Design "Dashboard" frame capture.
// Content below mirrors the frame: 4 KPI cards, Project overview area chart,
// Active Projects, Recent Files, Tasks progress, Teams, Upcoming meetings, Ask AI card.
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ClipboardList, ClipboardCheck, Briefcase, FileText, FileCode2, Database, ChevronDown, CalendarDays, Bot, SendHorizonal , BadgeCheck} from 'lucide-react';
import { Gauge, ColumnChart } from '../components/Charts';
import aiRobot from '../assets/ai-robot.png';
import Dropdown from '../components/Dropdown';
import { AvatarStack, PriorityChip, InitialsAvatar, DownloadButton, shortDate } from '../components/Bits';
import { useApi, ApiGate } from '../api/useApi.jsx';
import { getDashboard, listTeams, getTeam } from '../api/resources';
import { mapDashboard, arr } from '../api/map';

import './Dashboard.css';

function Card({ title, action, children, className = '' }) {
  return (
    <section className={`db-card ${className}`}>
      {(title || action) && (
        <header className="db-card-head">
          <h3>{title}</h3>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [aiQ, setAiQ] = useState('');
  // One /dashboard call feeds every section. Sections with no items render an
  // honest empty line.
  const state = useApi(getDashboard, null);
  // Team picker: real teams from GET /teams; choosing one shows its members (GET /teams/{id}).
  const [teamId, setTeamId] = useState(null);
  const teamList = useApi(async () => arr(await listTeams()).map((t) => ({ id: t.id, name: t.name })), []);
  const teamDetail = useApi(async () => (teamId == null ? null : getTeam(teamId)), null, [teamId]);
  const teams = teamList.data || [];
  const pickedTeam = teams.find((t) => t.id === teamId);
  const live = !state.loading && !state.error && state.data ? mapDashboard(state.data) : null;
  const [ovProject, setOvProject] = useState(null);
  const rawKpis = live?.kpis ?? [];
  const totalTasks = rawKpis.reduce((a, k) => a + (Number(k.value) || 0), 0);
  const kpiStyle = { pending: [ClipboardList, '#FFF3E0', '#F59E0B'], progress: [ClipboardList, '#E8F0FF', '#005AFB'], done: [ClipboardCheck, '#E6F6EC', '#16A34A'] };
  const kpiList = rawKpis.map((k) => {
    const [icon, tint, color] = kpiStyle[k.icon] || [];
    const v = Number(k.value) || 0;
    return { ...k, icon, tint, color, bar: color, frac: `${v}/${totalTasks}`, fill: totalTasks ? (v / totalTasks) * 100 : 0 };
  });
  const actives = live?.activeProjects ?? [];
  const files = live?.recentFiles ?? [];
  const tasks = live?.taskRows ?? [];
  const members = live?.teamMembers ?? [];
  const meetings = live?.upcoming ?? [];
  const completion = live?.completionRate != null ? Math.round(live.completionRate) : null;
  if (state.loading || state.error || !live) {
    return <div className="db"><ApiGate state={state}>{() => null}</ApiGate></div>;
  }
  return (
    <div className="db">
      <div className="db-kpis">
        {kpiList.map((k) => (
          <section className="db-card db-kpi" key={k.label}>
            <div className="db-kpi-head">
              <p className="db-kpi-label">{k.label}</p>
              {k.icon && typeof k.icon !== 'string' && (
                <span className="db-kpi-icon" style={{ background: k.tint, color: k.color }}><k.icon size={18} /></span>
              )}
            </div>
            <p className="db-kpi-value">{k.value} {k.delta ? <span className="db-kpi-delta">↗ {k.delta}</span> : null}</p>
            {k.frac && (
              <div className="db-kpi-frac">
                <span>{k.frac}</span>
                <div className="db-bar"><i style={{ width: `${k.fill ?? (k.value / 94) * 100}%`, background: k.bar }} /></div>
              </div>
            )}
          </section>
        ))}
        <section className="db-card db-kpi">
          <div className="db-kpi-head">
            <p className="db-kpi-label">Completion Rate</p>
            <Gauge hideText className="db-gauge" value={completion ?? 0} />
          </div>
          <p className="db-kpi-value">{completion != null ? `${completion}%` : '—'}</p>
        </section>
      </div>

      <div className="db-row2">
        <Card title="Project overview" className="db-overview" action={actives.length > 0 && (
          <Dropdown label={ovProject != null ? (actives.find((p) => p.id === ovProject)?.name ?? 'All Projects') : 'All Projects'}
            items={['All Projects', ...actives.map((p) => p.name)]}
            onPick={(n) => setOvProject(actives.find((p) => p.name === n)?.id ?? null)}
            buttonClass="db-dropdown" icon={<ChevronDown size={14} />} />
        )}>
          {/* Real counts only (GET /dashboard sends no time series): task status for all projects, or done vs open for one project. */}
          <ColumnChart colors={['#F59E0B', '#005AFB', '#16A34A']} label="Task counts"
            points={ovProject != null
              ? (() => { const p = actives.find((x) => x.id === ovProject); return p ? [{ label: 'Open', value: Math.max(0, p.total - p.done) }, { label: 'Done', value: p.done }, { label: 'Total', value: p.total }] : []; })()
              : rawKpis.map((k) => ({ label: k.label.replace(" Tasks", ""), value: Number(k.value) || 0 }))}
            empty="No tasks yet." />
        </Card>
        <Card title="Active Projects" action={<Link className="db-viewall" to="/projects">View All</Link>}>
          {actives.length === 0 && <p className="muted">No active projects yet.</p>}
          {actives.map((p) => (
            <div className="db-active" key={p.name}>
              <div className="db-active-head">
                <span className="db-active-icon" style={{ background: p.tint, color: p.color }}><Briefcase size={15} /></span>
                <strong>{p.name}</strong>
              </div>
              <div className="db-bar" style={{ background: p.tint }}><i style={{ width: `${p.total ? (p.done / p.total) * 100 : 0}%`, background: p.color }} /></div>
              <span className="db-active-count">Task: {p.label ?? `${p.done} /${p.total}`}</span>
            </div>
          ))}
        </Card>
        <Card title="Recent Files" action={<Link className="db-viewall" to="/projects">View All</Link>}>
          {files.length === 0 && <p className="muted">No recent files yet.</p>}
          {files.map((f) => (
            <div className="db-file" key={f.name}>
              <span className="db-file-icon" style={{ background: f.tint ?? '#EAF1FF', color: f.color ?? 'var(--blue)' }}>{f.img ? <img className="db-file-img" src={f.img} alt="" /> : f.icon ? <f.icon size={16} /> : <FileText size={16} />}</span>
              <div className="db-file-meta"><strong>{f.name}</strong><small>By {f.by} • {f.time}</small></div>
              <DownloadButton id={f.id} name={f.name} className="db-file-dl-btn" />
            </div>
          ))}
        </Card>
      </div>

      <div className="db-row3">
        <Card title="Tasks" action={<Link className="db-viewall" to="/tasks">View All</Link>}>
          {tasks.length === 0 && <p className="muted">No tasks yet.</p>}
          {tasks.map((t) => (
            <div className="db-task" key={t.title}>
              <div className="db-task-top"><strong>{t.title}</strong><PriorityChip value={t.priority} /></div>
              <div className="db-task-mid"><small>due {shortDate(t.due)}</small>{t.progress != null && <small className="db-task-pct">{t.progress}%</small>}</div>
              <div className="db-bar" role={t.progress == null ? 'img' : undefined} aria-label={t.progress == null ? 'Progress not available for this task' : undefined} title={t.progress == null ? 'Progress not available for this task' : undefined}>{t.progress != null && <i style={{ width: `${t.fill ?? t.progress}%` }} />}</div>
            </div>
          ))}
        </Card>
        <Card title={<span className="db-teams-title">Teams {teams.length > 0 && (
          <Dropdown label={pickedTeam ? pickedTeam.name : 'All Teams'} items={['All Teams', ...teams.map((t) => t.name)]}
            onPick={(n) => setTeamId(teams.find((t) => t.name === n)?.id ?? null)}
            buttonClass="db-dropdown" icon={<ChevronDown size={14} />} />
        )}</span>}>
          {pickedTeam ? (
            <>
              <div className="db-teams-head"><span>Name</span><span>Role</span></div>
              {teamDetail.loading && <p className="muted">Loading members…</p>}
              {teamDetail.error && <p className="muted">Could not load this team: {teamDetail.error.message}</p>}
              {!teamDetail.loading && !teamDetail.error && arr(teamDetail.data?.members).length === 0 && <p className="muted">This team has no members yet.</p>}
              {!teamDetail.loading && !teamDetail.error && arr(teamDetail.data?.members).map((m) => (
                <div className="db-member" key={m.id}>
                  <span className="db-member-ava">
                    {m.avatar_url ? <img src={m.avatar_url} alt={m.name} /> : <InitialsAvatar name={m.name} size={36} />}
                    {m.is_leader && <BadgeCheck size={13} className="db-member-badge" />}
                  </span>
                  <div className="db-member-meta">
                    <div className="db-member-name"><strong>{m.name}</strong>{m.job_title && <small>{m.job_title}</small>}</div>
                  </div>
                  <small className="db-member-count">{m.role_in_team}</small>
                </div>
              ))}
            </>
          ) : (
            <>
              <div className="db-teams-head"><span>Name</span><span>Members</span></div>
              {members.length === 0 && <p className="muted">No teams yet.</p>}
              {members.map((m) => (
                <div className="db-member" key={m.name}>
                  <span className="db-member-ava"><InitialsAvatar name={m.name} size={36} /></span>
                  <div className="db-member-meta">
                    <div className="db-member-name"><strong>{m.name}</strong>{m.role && <small>{m.role}</small>}</div>
                  </div>
                  <small className="db-member-count">{m.total}</small>
                </div>
              ))}
            </>
          )}
        </Card>
        <Card title="Upcoming meetings" action={<Link className="db-viewall" to="/meetings">View All</Link>}>
          {meetings.length === 0 && <p className="muted">No upcoming meetings.</p>}
          {meetings.map((m) => (
            <div className="db-meeting" key={m.title}>
              <div className="db-meeting-head"><strong>{m.title}</strong><span className="db-meeting-when"><CalendarDays size={13} /> {shortDate(m.when)}</span></div>
              <div className="db-meeting-sub"><AvatarStack ids={m.members} size={34} />{m.extra > 0 ? <span>+{m.extra}</span> : <span />}<span className="db-meeting-time">{m.time}</span></div>
            </div>
          ))}
        </Card>
        <Card title="Ask AI">
          <div className="db-ai">
            <button type="button" className="db-ai-open" aria-label="Open Ask AI" onClick={() => navigate('/ask-ai')}><img className="db-ai-img" src={aiRobot} alt="" /></button>
            <p>ask me anything about...</p>
            <form className="db-ai-input" onSubmit={(e) => { e.preventDefault(); const q = aiQ.trim(); if (q.length < 2) return; navigate('/ask-ai', { state: { ask: q } }); }}>
              <input placeholder="ask me anything about..." value={aiQ} onChange={(e) => setAiQ(e.target.value)} />
              <button type="submit" aria-label="Send"><SendHorizonal size={20} strokeWidth={1.6} /></button>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}
