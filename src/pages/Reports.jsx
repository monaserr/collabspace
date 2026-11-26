// Reports - follows frame "Reports": three KPI cards and four cards below.
// Everything shown comes from GET /reports/tasks, /reports/projects and
// /reports/teams. The API sends no time series, so the charts show the
// current numbers (status counts, progress per project, completion per team).
import { Select } from '../components/Pickers';
import { useState } from 'react';
import { ChevronDown, Calendar } from 'lucide-react';
import { AiText } from '../components/AiMark';
import { useApi, ApiGate } from '../api/useApi.jsx';
import { projectReports, taskReports, teamReports, listAllProjects } from '../api/resources';
import { loadTasks, reportSeries } from '../components/OverviewChart';
import { AreaChart, ColumnChart } from '../components/Charts';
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
  const hist = useApi(async () => { const ps = await listAllProjects(); return { projects: ps.map((p) => ({ id: p.id, name: p.name })), ...(await loadTasks(ps.slice(0, 15).map((p) => p.id))) }; }, null);
  if (state.loading || state.error || !state.data) {
    return <div className="page reports-page"><ApiGate state={state}>{() => null}</ApiGate></div>;
  }
  const { tasks, projects, teams } = state.data;
  const ts = tasks?.summary; const ps = projects?.summary; const tms = teams?.summary;
  const kpis = [
    { label: 'Task Completion Rate', value: pct(ts?.completion_rate) },
    { label: 'Projects Completion Rate', value: pct(ps?.average_completion_rate) },
    { label: 'Teams Activity Rate', value: (() => { const l = (Array.isArray(teams?.teams) ? teams.teams : []).filter((t) => Number.isFinite(Number(t.completion_rate))); return l.length ? pct(l.reduce((a, t) => a + Number(t.completion_rate), 0) / l.length) : (tms ? `${tms.total_teams} teams` : '—'); })() },
  ];
  const projList = Array.isArray(projects?.projects) ? projects.projects : [];
  const shownProjects = projList.filter((p) => only === 'All Projects' || p.name === only);
  const teamList = Array.isArray(teams?.teams) ? teams.teams : [];
  const year = new Date().getFullYear();
  const h = !hist.loading && !hist.error ? hist.data : null;
  const pid = projList.find((p) => p.name === only)?.id ?? h?.projects.find((p) => p.name === only)?.id;
  const charts = h ? reportSeries(h.tasks, year) : null;
  const projCum = h ? reportSeries(only === 'All Projects' ? h.tasks : h.tasks.filter((t) => t.projectId === pid), year).cumulative : [];
  const histNote = <p className="muted bar-empty">{hist.error ? 'Could not load task history.' : 'Loading…'}</p>;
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
          <div className="row-between"><h3 className="card-title">Task Completion Time vs Deadline</h3></div>
          {charts ? <ColumnChart points={charts.onTime} colors={['#005AFB']} fixedTop={100} showValues={false} label="Tasks completed on or before their deadline, % per month" empty="No tasks yet." /> : histNote}
          <p className="muted rp-note">% of tasks completed on or before their due date, per month ({year}, by completion date, or last update when none){ts?.on_time_completion_rate != null ? ` · overall ${pct(ts.on_time_completion_rate)}` : ''}</p>
        </div>
        <div className="card chart-card">
          <div className="row-between">
            <h3 className="card-title">Projects Progress</h3>
            <Dropdown label={only} items={['All Projects', ...projList.map((p) => p.name)]} onPick={setOnly} icon={<ChevronDown size={14} />} />
          </div>
          {charts ? <AreaChart points={projCum} color="#22C55E" fixedTop={100} label="Project completion, cumulative % by month" unit=" %" /> : histNote}
          <p className="muted rp-note">Cumulative % of tasks completed by month end ({year}){only === 'All Projects' ? ', all projects' : `, ${only}`}</p>
        </div>
        <div className="card chart-card">
          <div className="row-between">
            <h3 className="card-title">Worker Activity Rate</h3>
            <Dropdown label="Monthly" items={['Monthly']} onPick={() => {}} icon={<ChevronDown size={14} />} />
          </div>
          {charts ? <AreaChart points={charts.perMonth} fill={false} label="Tasks completed per month" unit=" completed" /> : histNote}
          <p className="muted rp-note">Tasks completed per month ({year}) across all projects</p>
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
