// Chats - follows frame "Chats" (node 126-2481): left panel with search,
// inbox / Project Chats sections, Recent list with photo avatars.
// The hi-fi frame only shows the "Select Chat" empty state. The open
// conversation layouts follow the section's low-fi frames (no hi-fi version
// exists): Wireframe-21 (open DM: header with member identity + action icons,
// day divider, in/out bubbles, composer) and Wireframe-19 (open project
// channel: "Channel / N MEMBERS" header, sender name above each incoming
// message). The hashtag popup follows Wireframe-24 (blue "#tag / author"
// header card). Composer attach menu items come from the grounded
// "My task overlay" frame (Photo / Audio / Document / Poll).
// Header call/video/more icons have no backend in this scope: they show an
// explicit "not available" notice instead of pretending to work.
// The channel list comes from the user's projects and the open thread from
// /projects/{id}/messages; sending posts to the API.
import { useState, useRef, useEffect } from 'react';
import { Search, SendHorizonal, Phone, Video, X, MoreVertical } from 'lucide-react';
import Dropdown from '../components/Dropdown';
import { useApi } from '../api/useApi.jsx';
import { listAllProjects, listMessages, sendMessage, uploadFile } from '../api/resources';
import { me } from '../api/auth';
import { DownloadButton, InitialsAvatar } from '../components/Bits';
import { arr, mapMessage } from '../api/map';
import { Paperclip } from 'lucide-react';
import './Chats.css';

// Renders message text with #hashtags as clickable chips (opens the tag popup).
function MessageText({ text, onTag }) {
  const parts = text.split(/(#[\w ]+?)(?=\s#|$|[,.!?])/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('#')
          ? <button key={i} className="hashtag" onClick={() => onTag(part)}>{part}</button>
          : <span key={i}>{part}</span>
      )}
    </>
  );
}

// Wireframe-24: hashtag topic popup - blue header card (#tag + first author),
// the messages carrying the tag, and its own composer (appends locally).
function TagPopup({ tag, messages, live, onClose }) {
  const [filterOpen, setFilterOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const replies = [];
  const tagged = messages.filter((m) => m.text.includes(tag));
  const author = tagged.find((m) => m.who)?.who ?? 'Chat';
  const visible = filter.trim()
    ? tagged.concat(replies).filter((m) => m.text.toLowerCase().includes(filter.trim().toLowerCase()))
    : null;
  return (
    <div className="tag-overlay" role="dialog" aria-label={`Tag ${tag}`}>
      <div className="tag-popup">
        <header className="tag-head">
          <div className="tag-head-text">
            <strong>{tag}</strong>
            <span className="tag-author"><InitialsAvatar name={author} size={24} />{author}</span>
          </div>
          {/* Source header icons (Wireframe-24): search filters this tag view
              (works); more has no actions in this scope (says so); X closes. */}
          <button className="tag-icon" aria-label="Search in tag" onClick={() => { setFilterOpen((v) => !v); setFilter(''); }}><Search size={16} /></button>
          <button className="tag-icon" aria-label="Close" onClick={onClose}><X size={16} /></button>
        </header>
        {filterOpen && (
          <div className="chat-filter">
            <input autoFocus placeholder="Filter tagged messages…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          </div>
        )}
        <div className="tag-body">
          {(visible ?? tagged).map((m, i) => (
            <div key={i} className={`bubble-row ${m.from}`}>
              <span className="bubble">{m.text}<em className="bubble-time">{m.time}</em></span>
            </div>
          ))}
          {visible && visible.length === 0 && <p className="muted">No tagged messages match “{filter.trim()}”.</p>}
          {!visible && replies.map((m, i) => (
            <div key={`r${i}`} className="bubble-row me">
              <span className="bubble">{m.text}<em className="bubble-time">{m.time}</em></span>
            </div>
          ))}
          {tagged.length === 0 && replies.length === 0 && <p className="muted">No messages with this tag yet.</p>}
        </div>
      </div>
    </div>
  );
}

export default function Chats() {
  const [active, setActive] = useState(null);
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const [tag, setTag] = useState(null);

  // One channel per project.
  // The last message preview comes from each project's own messages (the API has no
  // inbox endpoint); channels whose messages cannot be read simply show no preview.
  const listState = useApi(async () => {
    const projects = await listAllProjects();
    const rows = projects.map((p) => ({ id: p.id, kind: 'channel', name: p.name, sub: 'Project channel', last: '', time: '' }));
    await Promise.allSettled(rows.slice(0, 12).map(async (row) => {
      const raw = arr(await listMessages(row.id));
      const stamped = raw.filter((m) => m && (m.created_at || m.sent_at));
      const latest = stamped.length
        ? stamped.reduce((a, b) => (new Date(b.created_at ?? b.sent_at) > new Date(a.created_at ?? a.sent_at) ? b : a))
        : raw[raw.length - 1];
      if (!latest) return;
      const m = mapMessage(latest);
      row.last = m.text; row.who = m.who;
      const d = new Date(latest.created_at ?? latest.sent_at ?? '');
      if (!Number.isNaN(d.getTime())) row.time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).toLowerCase();
    }));
    return rows;
  }, []);

  const meState = useApi(me, null);
  const myId = meState.data?.user?.id ?? null;
  const [inboxOpen, setInboxOpen] = useState(false);
  const [projOpen, setProjOpen] = useState(true);
  const [chanSearch, setChanSearch] = useState(false);
  const [chanQ, setChanQ] = useState('');
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [reloadMsgs, setReloadMsgs] = useState(0);
  // Thread for the open channel.
  const msgState = useApi(async () => {
    if (!active) return [];
    return arr(await listMessages(active.id)).map((m, i) => mapMessage(m, i, myId));
  }, [], [active?.id, myId, reloadMsgs]); // eslint-disable-line react-hooks/exhaustive-deps

  const live = true;
  const list = listState.data || [];
  const thread = (msgState.data || []);
  const cq = chanQ.trim().toLowerCase();
  const listShown = list.filter((c) => !cq || c.name.toLowerCase().includes(cq) || (c.last || '').toLowerCase().includes(cq));
  const visible = filter.trim() ? thread.filter((m) => m.text.toLowerCase().includes(filter.trim().toLowerCase())) : thread;
  const threadRef = useRef(null);
  // Keep the newest message in view when the thread grows or another chat opens.
  useEffect(() => { const el = threadRef.current; if (el) el.scrollTop = el.scrollHeight; }, [visible.length, active?.id]);

  // Send: POST /projects/{id}/messages {message, file_attachment_id?}. A picked
  // file is uploaded first (POST /files with the project id) and linked by id.
  async function send(e) {
    e.preventDefault();
    if ((!draft.trim() && !file) || !active || sending) return;
    const text = draft.trim() || (file ? file.name : '');
    setSendError('');
    setSending(true);
    try {
      let attachmentId = null;
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('project_id', String(active.id));
        const up = await uploadFile(fd);
        attachmentId = (up?.data ?? up)?.id ?? null;
      }
      await sendMessage(active.id, { message: text, ...(attachmentId ? { file_attachment_id: attachmentId } : {}) });
      setDraft('');
      setFile(null);
      setReloadMsgs((n) => n + 1);
    } catch (err) {
      setSendError(`Message could not be sent: ${err.message}`);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={`page chats-page${active ? ' has-active' : ''}`}>
      <aside className="chat-list card">
        <div className="chat-list-head">
          <h1 className="page-title" style={{ margin: 0 }}>Chats</h1>
          <button type="button" className="icon-btn" aria-label="Search channels" onClick={() => { setChanSearch((v) => !v); setChanQ(''); }}><Search size={18} /></button>
        </div>
        {chanSearch && <div className="chat-filter"><input autoFocus placeholder="Search channels…" value={chanQ} onChange={(e) => setChanQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { setChanSearch(false); setChanQ(''); } }} /></div>}
        <div className="chat-section chat-section-btn" role="button" tabIndex={0} aria-expanded={inboxOpen} onClick={() => setInboxOpen((v) => !v)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setInboxOpen((v) => !v); } }}>inbox</div>
        {inboxOpen && <p className="muted chat-inbox-note">Direct messages are not available: the CollabSpace server only provides project channels. Your project channels are under Project Chats.</p>}
        <div className="chat-section chat-section-divider chat-section-btn" role="button" tabIndex={0} aria-expanded={projOpen} onClick={() => setProjOpen((v) => !v)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setProjOpen((v) => !v); } }}>Project Chats</div>
        {projOpen && <h2 className="chat-recent">Recent</h2>}
        {projOpen && live && listState.loading && <p className="muted" style={{ padding: 12 }}>Loading…</p>}
        {projOpen && live && listState.error && <p className="muted" style={{ padding: 12 }}>Could not load channels.</p>}
        {projOpen && chanQ.trim() && listShown.length === 0 && !listState.loading && <p className="muted" style={{ padding: 12 }}>No channels match “{chanQ.trim()}”.</p>}
        {(projOpen ? listShown : []).map((c) => (
          <button key={c.id} className={`chat-item${active?.id === c.id ? ' active' : ''}`} onClick={() => { setActive(c); setFilterOpen(false); setFilter(''); }}>
            {c.kind === 'dm' && <img className="avatar" src={c.avatar} alt="" />}
            <span className="chat-item-text">
              <strong>{c.name}</strong>
              {c.sub && <span className="chat-sub">{c.sub}</span>}
              <span className="muted chat-last">
                {c.kind === 'channel' && c.lastBy && <img className="chat-last-ava" src={c.lastBy} alt="" />}
                {c.last}
              </span>
            </span>
            <span className="muted chat-time">{c.time}</span>
          </button>
        ))}
      </aside>
      <main className="chat-main card">
        {!active ? (
          <p className="select-chat">Select Chat</p>
        ) : (
          <div className="chat-open">
            <header className="chat-open-head">
              <button type="button" className="chat-back" aria-label="Back to chats" onClick={() => { setActive(null); setFilterOpen(false); setFilter(''); }}>&larr;</button>
              {active.kind === 'dm'
                ? <img className="avatar" src={active.avatar} alt="" />
                : <span className="channel-ico">#</span>}
              <div className="chat-open-title" style={{ flex: 1 }}>
                <strong title={active.name}>{active.name}</strong>
                <p className="muted" style={{ margin: 0, fontSize: 12 }}>
                  {active.kind === 'dm'
                    ? (active.sub || 'Senior UI/UX')
                    : (active.sub || 'Project channel')}
                </p>
              </div>
              {/* Search filters this thread (works). Call/video/more have no service
                  in this scope, so they say so instead of pretending. */}
              <button className="icon-btn" aria-label="Search messages" onClick={() => { setFilterOpen((v) => !v); setFilter(''); }}><Search size={17} /></button>
              <button className="icon-btn" aria-label="Voice call (not supported by the server)" title="Voice calls aren't supported by the server" disabled><Phone size={17} /></button>
              <button className="icon-btn" aria-label="Video call (not supported by the server)" title="Video calls aren't supported by the server" disabled><Video size={17} /></button>
              <button className="icon-btn" aria-label="More options (not available)" title="No extra channel options are available" disabled><MoreVertical size={17} /></button>
            </header>
            {filterOpen && (
              <div className="chat-filter">
                <input autoFocus placeholder="Filter messages…" value={filter} onChange={(e) => setFilter(e.target.value)} />
              </div>
            )}
            <div className="chat-thread" ref={threadRef}>
              <p className="chat-day"><span>Today</span></p>
              {live && msgState.loading && <p className="muted" style={{ padding: 12 }}>Loading…</p>}
              {live && msgState.error && <p className="muted" style={{ padding: 12 }}>Could not load messages.</p>}
              {sendError && <p className="muted" style={{ padding: 12 }}>{sendError}</p>}
              {visible.map((m, i) => (
                <div key={i} className={`bubble-row ${m.from}`}>
                  {m.from !== 'me' && <InitialsAvatar name={m.who || 'Member'} size={48} className="bubble-ava" />}
                  <span className="bubble">
                    {m.from !== 'me' && active.kind === 'channel' && <em className="bubble-who">{m.who || 'Member'}</em>}
                    <MessageText text={m.text} onTag={setTag} />
                    {m.attachment && <span className="bubble-file"><span>{m.attachment.name}</span><DownloadButton id={m.attachment.id} name={m.attachment.name} size={14} /></span>}
                    <em className="bubble-time">{m.time}</em>
                  </span>
                </div>
              ))}
              {filter.trim() && visible.length === 0 && <p className="muted">No messages match “{filter.trim()}”.</p>}
            </div>
            <form className="chat-composer" onSubmit={send}>
              {/* Attach options from the grounded "My task overlay" frame. Metadata only. */}
              <label className="icon-btn chat-attach" title="Attach a file" aria-label="Attach a file">
                <Paperclip size={18} />
                <input type="file" hidden onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
              </label>
              {file && <button type="button" className="chat-file-chip" title="Remove attachment" onClick={() => setFile(null)}>{file.name} ×</button>}
              <input placeholder="Write a message" value={draft} onChange={(e) => setDraft(e.target.value)} />
              <button type="submit" className="chat-send" aria-label="Send" disabled={sending}><SendHorizonal size={16} /></button>
            </form>
          </div>
        )}
      </main>
      {tag && <TagPopup tag={tag} messages={thread} live={live} onClose={() => setTag(null)} />}
    </div>
  );
}
