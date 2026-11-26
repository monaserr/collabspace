// Reports - follows frame "Reports": three KPI cards and four cards below.
// Everything shown comes from GET /reports/tasks, /reports/projects and
// /reports/teams. The API sends no time series, so the charts show the
// current numbers (status counts, progress per project, completion per team).
import { Select } from '../components/Pickers';
import { useState } from 'react';
import { ChevronDown, Calendar } from 'lucide-react';
import { AiText } from '../components/AiMark';
import { useApi, ApiGate } from '../api/useApi.jsx';
import { projectReports, taskReports, teamReports } from '../api/resources';
import { BarChart, ColumnChart } from '../components/Charts';
import Dropdown from '../components/Dropdown';
import './Reports.css';

const pct = (v) => (v == null ? '—' : `${Math.round(v)} %`);
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export default function Reports() {
  const [only, setOnly] = useState('All Projects');
  const state = useApi(async () => {
    const [t, pr, tm] = await Promise.all([taskReports(), projectReports(), teamReports()]);
    return { tasks: t?.data ?? t, projects: pr?.data ?? pr, teams: tm?.data ?? tm };
  }, null);
  if (state.loading || state.error || !state.data) {
    return <div className="page reports-page"><ApiGate state={state}>{() => null}</ApiGate></div>;
  }
  const { tasks, projects, teams } = state.data;
  const ts = tasks?.summary; const ps = projects?.summary; const tms = teams?.summary;
  const kpis = [
    { label: 'Task Completion Rate', value: pct(ts?.completion_rate) },
    { label: 'Projects Completion Rate', value: pct(ps?.average_completion_rate) },
    { label: 'Teams Activity Rate', value: tms ? `${tms.total_teams} teams` : '—' },
  ];
  const projList = Array.isArray(projects?.projects) ? projects.projects : [];
  const shownProjects = projList.filter((p) => only === 'All Projects' || p.name === only);
  const teamList = Array.isArray(teams?.teams) ? teams.teams : [];
  const statusRows = ts ? [
    { label: 'Completed', value: num(ts.completed_tasks), color: '#16A34A' },
    { label: 'In progress', value: num(ts.in_progress_tasks), color: '#005AFB' },
    { label: 'In review', value: num(ts.in_review_tasks), color: '#DB2777' },
    { label: 'Pending', value: num(ts.pending_tasks), color: '#F59E0B' },
    { label: 'Overdue', value: num(ts.overdue_tasks), color: '#F04452' },
  ] : [];
  return (
    <div className="page reports-page">
      <div className="reports-grid">
        {kpis.map((k) => (
          <div key={k.label} className="card kpi">
            <p className="kpi-label">{k.label}</p>
            <p className="kpi-value">{k.value}</p>
          </div>
        ))}
        <div className="card chart-card">
          <div className="row-between"><h3 className="card-title">Task Completion vs Deadline</h3></div>
          <ColumnChart points={statusRows.map((r) => ({ label: r.label, value: r.value }))} colors={statusRows.map((r) => r.color)} label="Task counts by status" empty="No tasks yet." />
          {ts && <p className="muted" style={{ margin: '8px 0 0' }}>On-time completion: {pct(ts.on_time_completion_rate)}</p>}
        </div>
        <div className="card chart-card">
          <div className="row-between">
            <h3 className="card-title">Projects Progress</h3>
            <Dropdown label={only} items={['All Projects', ...projList.map((p) => p.name)]} onPick={setOnly} icon={<ChevronDown size={14} />} />
          </div>
          <BarChart rows={shownProjects.map((p) => ({ label: p.name, value: num(p.progress_percentage), text: `${Math.round(num(p.progress_percentage))}%` }))} max={100} empty="No projects yet." />
        </div>
        <div className="card chart-card">
          <div className="row-between"><h3 className="card-title">Team Completion Rate</h3></div>
          <BarChart rows={teamList.map((t) => ({ label: t.team_name, value: num(t.completion_rate), text: `${Math.round(num(t.completion_rate))}% of ${num(t.total_tasks)}` }))} max={100} empty="No teams yet." />
        </div>
        <div className="card chart-card">
          <div className="row-between"><h3 className="card-title">Submit a detailed report</h3><AiText /></div>
          <fieldset disabled className="report-form" style={{ border: 0, padding: 0, margin: 0, opacity: 0.8 }}>
            <div className="field"><Select disabled options={[]} placeholder="Select Report Type" /></div>
            <input className="field" placeholder="Add Note" />
            <div className="date-row">
              <label className="field date-field"><input placeholder="Start Date" /><Calendar size={15} /></label>
              <label className="field date-field"><input placeholder="End Date" /><Calendar size={15} /></label>
            </div>
            <button className="btn-primary report-submit" type="button">Submit</button>
          </fieldset>
          <p className="muted" style={{ margin: '10px 0 0' }}>Submitting reports isn't supported: the server only provides report data to read.</p>
        </div>
      </div>
    </div>
  );
}
