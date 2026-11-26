// Meeting page - follows the "Meetings / Join Meeting" frame: breadcrumb, title,
// meta chips, video area, AI Summary / Note / Comments tabs, and the transcript column.
// Meeting details come from GET /meetings/{id}; the tabs (MeetingTabs.jsx) use the summary, notes and comments endpoints.
// The API has no recording or transcript, so those areas say so.
import { safeHttpUrl } from '../api/safeUrl';
import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Play, Search, Briefcase, Calendar, Clock, ExternalLink } from 'lucide-react';
import { useApi, ApiGate } from '../api/useApi.jsx';
import { getMeeting } from '../api/resources';
import { arr } from '../api/map';
import LanguageMenu from '../components/LanguageMenu';
import { SummaryTab, NotesTab, CommentsTab } from './MeetingTabs.jsx';
import './MeetingRoom.css';

const unwrap = (r) => r?.data?.data ?? r?.data ?? r;
const fmtDate = (v) => {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
};

export default function MeetingRoom() {
  const { id } = useParams();
  const [tab, setTab] = useState('summary');
  const state = useApi(async () => {
    const meeting = unwrap(await getMeeting(id));
    return { meeting };
  }, null, [id]);

  return (
    <div className="page meeting-room">
      <ApiGate state={state}>{(d) => {
        const m = d?.meeting || {};
        const title = m.title ?? m.subject ?? 'Meeting';
        const when = fmtDate(m.meeting_date ?? m.start_time ?? m.date);
        const span = m.start_time && m.end_time ? `${String(m.start_time).slice(-8, -3) || m.start_time} - ${String(m.end_time).slice(-8, -3) || m.end_time}` : '';
        const project = m.project?.name ?? m.project_name;
        const link = safeHttpUrl(m.meeting_link ?? m.link);
        const people = arr(m.attendees ?? m.participants);
        return (
          <>
            <p className="muted breadcrumb"><Link to="/meetings">Meetings</Link> &gt; <strong>{title}</strong></p>
            <div className="meeting-grid">
              <div className="meeting-left">
                <h1 className="page-title" style={{ color: 'var(--ink-strong)' }}>{title}</h1>
                <div className="meeting-meta">
                  {project && <span className="chip chip-purple"><span className="chip-ico"><Briefcase size={15} /></span> {project}</span>}
                  {people.length > 0 && <span className="muted">{people.length} attendees</span>}
                  {when && <span className="muted meta-item"><Calendar size={15} /> {when}</span>}
                  {span && <span className="muted meta-item"><Clock size={15} /> {span}</span>}
                  {link && <a className="muted meta-item" href={link} target="_blank" rel="noreferrer noopener"><ExternalLink size={15} /> Open meeting link</a>}
                </div>
                <div className="video-still" style={{ background: '#EEF0F4', display: 'grid', placeItems: 'center' }}>
                  <span className="play-btn" aria-hidden="true" title="No recording is available for this meeting" style={{ position: 'static', opacity: .5 }}><Play size={40} fill="#fff" color="#fff" /></span>
                </div>
                <div className="tabs">
                  {[['summary', 'AI Summary'], ['note', 'Note'], ['comments', 'Comments']].map(([k, l]) => (
                    <button key={k} className={`tab${tab === k ? ' active' : ''}`} onClick={() => setTab(k)}>{l}</button>
                  ))}
                </div>
                {tab === 'summary' && <SummaryTab meetingId={id} />}
                {tab === 'note' && <NotesTab meetingId={id} />}
                {tab === 'comments' && <CommentsTab meetingId={id} />}
              </div>
              <aside className="card transcripts">
                <div className="row-between">
                  <h3 className="card-title">Meeting Transcripts</h3>
                  <LanguageMenu />
                </div>
                <label className="toolbar-search" style={{ width: '100%' }}><Search size={15} /><input placeholder="Search Transcript" disabled /></label>
                <p className="muted">No transcript is available for this meeting.</p>
              </aside>
            </div>
          </>
        );
      }}</ApiGate>
    </div>
  );
}
