// Meetings - rebuilt against the PDF "Meetings" frame: a WEEK TIME-GRID.
// Left gutter with hourly time labels (9:00-13:00), five day columns
// (Today highlighted), meeting cards placed in their day+time slot,
// month arrows, "This Week" view selector, Add Meeting button.
// A real calendar: columns are actual dates
// (Today + the following days), meetings sit in their real day and hour
// slot, and empty slots stay empty. The PDF frame's repeated "Mon 18"
// labels in every cell are placeholder art, not reproduced.
import { ChevronLeft, ChevronRight, ChevronDown, Plus } from 'lucide-react';
import { useState, useEffect, Fragment } from 'react';
import { Link } from 'react-router-dom';
import { AddMeetingModal } from '../components/Modals';
import { createMeeting } from '../api/resources';
import Dropdown from '../components/Dropdown';
import { AvatarStack } from '../components/Bits';
import { useApi, ApiGate } from '../api/useApi.jsx';
import { listAllMeetings } from '../api/resources';
import { arr, mapMeeting } from '../api/map';
import './Meetings.css';

const TIMES = ['9:00', '10:00', '11:00', '12:00', '13:00'];

function weekColumns(offset, base) {
  base = new Date(base.getFullYear(), base.getMonth() + offset, base.getDate());
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    return {
      label: i === 0 && offset === 0 ? 'Today' : d.toLocaleString('en-US', { weekday: 'short' }),
      date: d.getDate(),
      month: d.getMonth(),
      year: d.getFullYear(),
      today: i === 0 && offset === 0,
      key: `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`,
    };
  });
}

// Builds Mon-first grid cells (with leading/trailing other-month days) for any month.
function buildCells(year, month) {
  const cells = [];
  const firstDow = (new Date(year, month, 1).getDay() + 6) % 7; // Monday = 0
  const days = new Date(year, month + 1, 0).getDate();
  const prevDays = new Date(year, month, 0).getDate();
  for (let i = firstDow - 1; i >= 0; i--) cells.push({ day: prevDays - i, other: true });
  for (let d = 1; d <= days; d++) cells.push({ day: d, other: false });
  let n = 1;
  while (cells.length % 7 !== 0) cells.push({ day: n++, other: true });
  return cells;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thurs', 'Fri', 'Sat', 'Sun'];
const monthLabel = (year, month) =>
  new Date(year, month, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });

export default function Meetings() {
  const [showNew, setShowNew] = useState(false);
  const [reload, setReload] = useState(0);
  const [view, setView] = useState('This Week');
  // Month arrows shift the whole displayed period (week columns and month grid).
  const [offset, setOffset] = useState(0);
  const base = new Date();
  const shown = new Date(base.getFullYear(), base.getMonth() + offset, 1);
  const cols = weekColumns(offset, base);
  const monthCells = buildCells(shown.getFullYear(), shown.getMonth());

  // Meetings from the API, grouped by calendar day.
  const state = useApi(async () => {
    const byDay = {};
    (await listAllMeetings()).map(mapMeeting).forEach((m) => {
      if (m.day != null) (byDay[`${m.year}-${m.month - 1}-${m.day}`] ||= []).push(m);
    });
    return byDay;
  }, {}, [offset, reload]);

  // Create: POST /meetings with the contract's required fields, then refetch.
  // project_id and meeting_link come from the modal's second step - the frame's
  // form has no spot for them and the server rejects the call without them.
  async function onCreateMeeting(payload) {
    const [h, m] = String(payload.time).split(':').map(Number);
    const end = new Date(2000, 0, 1, h, m + payload.durationMin);
    const endTime = `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`;
    await createMeeting({
      title: payload.subject,
      description: payload.note || null,
      meeting_date: payload.date,
      start_time: payload.time,
      end_time: endTime,
      meeting_link: payload.link,
      project_id: payload.projectId,
      ...(payload.participantIds?.length ? { participants: payload.participantIds } : {}),
    });
    setReload((n) => n + 1);
  }

  // Week-grid cards: a meeting sits in the row of its start hour (first row if unknown).
  const showCols = cols;
  // Rows 9:00-13:00 as in the design, plus any other hour that has a meeting in this period (so none is hidden).
  const hourOf = (m) => Number(/(\d{1,2}):(\d{2})/.exec(m.span || '')?.[1]);
  const extraHours = new Set();
  (view === 'Today' ? cols.slice(0, 1) : cols).forEach((c) => (state.data?.[c.key] || []).forEach((m) => { const h = hourOf(m); if (Number.isFinite(h) && !TIMES.includes(`${h}:00`)) extraHours.add(h); }));
  const times = [...new Set([...TIMES, ...[...extraHours].map((h) => `${h}:00`)])].sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  const periodCount = view === 'This Month'
    ? Object.entries(state.data || {}).filter(([k]) => k.startsWith(`${shown.getFullYear()}-${shown.getMonth()}-`)).reduce((a, [, v]) => a + v.length, 0)
    : (view === 'Today' ? cols.slice(0, 1) : cols).reduce((a, c) => a + (state.data?.[c.key]?.length || 0), 0);
  // Phones: slide the week grid to the first day that has a meeting, so the user does not land on an empty column.
  useEffect(() => {
    const g = document.querySelector('.cal-timegrid');
    if (!g || g.scrollWidth <= g.clientWidth + 4) return;
    const card = g.querySelector('.meeting-card');
    g.scrollLeft = card ? Math.max(0, card.closest('.cal-slot').offsetLeft - 64) : 0;
  }, [state.data, offset, view]);
  function cardsFor(col, time) {
    return (state.data?.[col.key] || []).filter((m) => {
      const hour = /(\d{1,2}):(\d{2})/.exec(m.span || '')?.[1];
      return (hour ? `${Number(hour)}:00` : TIMES[0]) === time;
    }).map((m) => ({ ...m, to: `/meetings/${m.id}` }));
  }
  const MeetingCard = ({ m, day }) => (
    <Link to={m.to} className="meeting-card">
      {day && <span className="mc-day">{day}</span>}
      <strong>{m.title}</strong>
      <span className="muted">{m.span}</span>
      <span className="meeting-card-foot">
        <AvatarStack ids={m.members.slice(0, 2)} size={29} />
        {m.extra > 0 && <span className="avatar-more">+{m.extra}</span>}
        <span className="join">Join <Plus size={12} /></span>
      </span>
    </Link>
  );

  return (
    <div className="page meetings-page">
      <div className="row-between">
        <h1 className="page-title">Meetings</h1>
        <button className="btn-primary" onClick={() => setShowNew(true)}>Add Meeting <Plus size={16} /></button>
        {showNew && <AddMeetingModal onClose={() => setShowNew(false)} onCreate={onCreateMeeting} />}
      </div>
      <div className="row-between" style={{ marginBottom: 16 }}>
        <div className="month-nav">
          <button className="icon-btn month-arrow" aria-label="Previous month" onClick={() => setOffset((o) => o - 1)}><ChevronLeft size={18} /></button>
          <strong>{monthLabel(shown.getFullYear(), shown.getMonth())}</strong>
          <button className="icon-btn month-arrow" aria-label="Next month" onClick={() => setOffset((o) => o + 1)}><ChevronRight size={18} /></button>
        </div>
        <Dropdown label={view} items={['Today', 'This Week', 'This Month']}
          onPick={setView} icon={<ChevronDown size={14} />} />
      </div>
      {!state.loading && !state.error && periodCount === 0 && <p className="muted" style={{ margin: '0 0 12px' }} role="status">No meetings in this period. Use the arrows or the view menu to look elsewhere, or Add Meeting.</p>}
      {(state.loading || state.error) ? <ApiGate state={state}>{() => null}</ApiGate> : (
        view === 'This Month' ? (
          <div className="card cal-card">
            <div className="cal-month">
              {monthCells.map((c, i) => {
                const cards = c.other ? [] : (state.data?.[`${shown.getFullYear()}-${shown.getMonth()}-${c.day}`] || []).map((m) => ({ ...m, to: `/meetings/${m.id}` }));
                return (
                  <div key={i} className={`cal-daycell${c.other ? ' other' : ''}${!c.other && offset === 0 && c.day === base.getDate() && shown.getMonth() === base.getMonth() && shown.getFullYear() === base.getFullYear() ? ' today' : ''}`}>
                    <span className="cal-daylabel">{WEEKDAYS[i % 7]}<br />{c.day}</span>
                    {cards.map((m) => <MeetingCard key={m.id ?? m.title} m={m} />)}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <>
          <p className="muted cal-swipe-hint">Swipe sideways to see the other days.</p>
          <div className="cal-timegrid" style={{ gridTemplateColumns: `var(--cal-time-col, 214px) repeat(${view === 'Today' ? 1 : 5}, minmax(var(--cal-day-min, 0px), 1fr))` }}>
            <span className="cal-time-head">Time</span>
            {(view === 'Today' ? showCols.slice(0, 1) : showCols).map((col) => (
              <span key={col.key} className={`cal-day${col.today ? ' today' : ''}`}>{col.label}{'\n'}{col.date}</span>
            ))}
            {times.map((t) => (
              <Fragment key={t}>
                <span className="cal-time">{t}</span>
                {(view === 'Today' ? showCols.slice(0, 1) : showCols).map((col) => {
                  const cards = cardsFor(col, t);
                  return (
                    <div key={col.key + t} className={`cal-slot${col.today ? ' today-col' : ''}`}>
                      {cards.length === 0 && !col.today && <span className="cal-slot-label" aria-hidden="true">{col.label}<br />{col.date}</span>}
                      {cards.map((m) => <MeetingCard key={m.id ?? m.title} m={m} day={`${col.label} ${col.date}`} />)}
                    </div>
                  );
                })}
              </Fragment>
            ))}
          </div>
          </>
        )
      )}
    </div>
  );
}
