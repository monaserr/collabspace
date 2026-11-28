// Reports - follows frame "Reports": three KPI cards and four cards below.
// Everything shown comes from GET /reports/tasks, /reports/projects and
// /reports/teams. The API sends no time series, so the charts show the
// current numbers (status counts, progress per project, completion per team).
import { Select, DateField } from '../components/Pickers';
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
          {charts ? <AreaChart points={projCum} color="#22C55E" plain fillTop={0.45} strokeWidth={1.5} fixedTop={100} label="Project completion, cumulative % by month" unit=" %" /> : histNote}
          <p className="muted rp-note">Cumulative % of tasks completed by month end ({year}){only === 'All Projects' ? ', all projects' : `, ${only}`}</p>
        </div>
        <div className="card chart-card">
          <div className="row-between">
            <h3 className="card-title">Worker Activity Rate</h3>
            <Dropdown label="Monthly" items={['Monthly']} onPick={() => {}} icon={<ChevronDown size={14} />} />
          </div>
          {charts ? <AreaChart points={charts.perMonth} fill={false} plain strokeWidth={3.5} label="Tasks completed per month" unit=" completed" /> : histNote}
          <p className="muted rp-note">Tasks completed per month ({year}) across all projects</p>
        </div>
        <div className="card chart-card">
          <div className="row-between"><h3 className="card-title">Submit a detailed report</h3><AiText /></div>
          <ReportForm data={{ tasks, projects, teams }} />
        </div>
      </div>
    </div>
  );
}

// The API has no endpoint that accepts a report (reports/* are read-only), so this form prepares a report on this device:
// the entered type, note and dates plus the current numbers of the chosen report. Nothing is sent to the server.
const TYPES = [
  { value: 'tasks', label: 'Tasks report' },
  { value: 'projects', label: 'Projects report' },
  { value: 'teams', label: 'Teams report' },
];
function ReportForm({ data }) {
  const [type, setType] = useState('');
  const [note, setNote] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [errs, setErrs] = useState({});
  const [done, setDone] = useState(null);
  function submit(e) {
    e.preventDefault();
    const er = {};
    if (!type) er.type = 'Choose a report type.';
    if (!note.trim()) er.note = 'Add a short note.';
    if (start && end && end < start) er.end = 'End date must be on or after the start date.';
    setErrs(er);
    if (Object.keys(er).length) return;
    const body = data[type];
    const report = {
      prepared_on_this_device_only: true,
      type: TYPES.find((t) => t.value === type).label,
      note: note.trim(), start_date: start || null, end_date: end || null,
      prepared_at: new Date().toISOString(),
      data_note: 'Figures are the current values from the report endpoint; they are not filtered by the dates.',
      data: body?.summary ?? body,
    };
    const text = JSON.stringify(report, null, 2);
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `collabspace-${type}-report.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setDone({ label: report.type, text });
  }
  return (
    <form className="report-form" onSubmit={submit} noValidate>
      <div><Select options={TYPES} value={type} onChange={(v) => { setType(v); setDone(null); }} placeholder="Select Report Type" ariaLabel="Report type" className="pk-trigger report-field" />
        {errs.type && <p className="report-err">{errs.type}</p>}</div>
      <div><textarea className="field report-note" rows={2} placeholder="Add Note" value={note} onChange={(e) => { setNote(e.target.value); setDone(null); }} aria-label="Report note" />
        {errs.note && <p className="report-err">{errs.note}</p>}</div>
      <div className="date-row">
        <DateField value={start} onChange={setStart} placeholder="Start Date" className="pk-trigger report-field" />
        <div><DateField value={end} onChange={setEnd} placeholder="End Date" className="pk-trigger report-field" />{errs.end && <p className="report-err">{errs.end}</p>}</div>
      </div>
      <button className="btn-primary report-submit" type="submit">Submit</button>
      {done && (
        <div className="report-done" role="status">
          <strong>{done.label} prepared.</strong> A JSON file was downloaded to this device. It was not sent to the server (the API has no way to store reports).
          <pre>{done.text.slice(0, 600)}{done.text.length > 600 ? '\n…' : ''}</pre>
        </div>
      )}
    </form>
  );
}
