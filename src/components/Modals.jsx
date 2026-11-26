// Modal layer rebuilt from the UI Design overlay frames:
import { Select, DateField, TimeField } from './Pickers';
import { InitialsAvatar } from './Bits';
// "New Project", "Create Task" (captures fig_newproject / fig_createtask) and "Add Meeting" (frame 139-2808).
import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, ClipboardList, ChevronDown, UploadCloud, Clock, Link as LinkIcon } from 'lucide-react';
import './Modals.css';
import { listAllProjects, listUsers } from '../api/resources';
import { useApi } from '../api/useApi.jsx';
import { arr } from '../api/map';

export function Modal({ title, onClose, children }) {
  return (
    <div className="md-backdrop" onClick={onClose}>
      <div className="md-card" onClick={(e) => e.stopPropagation()}>
        <header className="md-head">
          <h3>{title}</h3>
          <button className="md-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        {children}
      </div>
    </div>
  );
}

function PField({ label, Comp, ...props }) {
  return (
    <div className="md-field">
      <span className="md-float">{label}</span>
      <Comp {...props} />
    </div>
  );
}

function Field({ label, icon: Icon, ...props }) {
  return (
    <label className="md-field">
      <span className="md-float">{label}</span>
      {Icon && <Icon size={15} className="md-field-icon" />}
      <input {...props} />
    </label>
  );
}

// Guests come from the real user directory (GET /users). The picker lists
// people by name; if the account may not read the directory, it says so.
function useUsers() {
  const st = useApi(async () => arr(await listUsers()).map((u) => ({ id: u.id, name: u.name, email: u.email })), []);
  return st;
}

function Guests({ users, ids, setIds, label = 'Add Guests', single = false }) {
  const [value, setValue] = useState('');
  const [msg, setMsg] = useState('');
  const list = users.data || [];
  const byId = (id) => list.find((u) => u.id === id);
  const [sug, setSug] = useState(null);
  const inRef = useRef(null);
  const sugRef = useRef(null);
  const q = value.trim().toLowerCase();
  const matches = list.filter((u) => !q || u.name.toLowerCase().includes(q)).slice(0, 50);
  function showSug() {
    const r = inRef.current?.getBoundingClientRect(); if (!r) return;
    const below = window.innerHeight - r.bottom - 14; const above = r.top - 14; const up = below < 160 && above > below;
    const f = inRef.current.closest('.md-field').getBoundingClientRect();
    setSug({ left: f.left, width: f.width, top: up ? undefined : f.bottom + 6, bottom: up ? window.innerHeight - f.top + 6 : undefined, maxHeight: Math.max(120, Math.min(220, up ? above : below)) });
  }
  useEffect(() => {
    const close = (e) => { if (inRef.current?.contains(e.target) || sugRef.current?.contains(e.target)) return; setSug(null); };
    const sc = (e) => { if (!sugRef.current?.contains(e.target)) setSug(null); };
    document.addEventListener('pointerdown', close); window.addEventListener('scroll', sc, true);
    return () => { document.removeEventListener('pointerdown', close); window.removeEventListener('scroll', sc, true); };
  }, []);
  if (users.loading) return <div className="md-field md-guests"><span className="md-float">{label}</span><input disabled readOnly value="" placeholder="Loading people…" /></div>;
  if (users.error || list.length === 0) {
    return <p className="muted" style={{ margin: 0, fontSize: 12 }}>{label}: the server did not return a list of people for your account, so nobody can be added here.</p>;
  }
  function add() {
    const v = value.trim().toLowerCase();
    if (!v) return;
    const u = list.find((x) => x.name.toLowerCase() === v || x.email?.toLowerCase() === v)
      || list.filter((x) => x.name.toLowerCase().includes(v)).slice(0, 2).reduce((a, x, _, arr2) => (arr2.length === 1 ? x : null), null);
    if (!u) { setMsg('Pick a name from the list.'); return; }
    setMsg('');
    setIds(single ? [u.id] : ids.includes(u.id) ? ids : [...ids, u.id]);
    setValue('');
  }
  return (
    <>
      <div className="md-field md-guests">
        <span className="md-float">{label}</span>
        <input ref={inRef} placeholder="Type a name" value={value} autoComplete="off" onChange={(e) => { setValue(e.target.value); showSug(); }} onFocus={showSug}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } if (e.key === 'Escape') setSug(null); }} />
        {sug && matches.length > 0 && createPortal(
          <div ref={sugRef} className="dd-panel pk-panel" style={{ position: 'fixed', left: sug.left, top: sug.top, bottom: sug.bottom, maxHeight: sug.maxHeight, width: sug.width, zIndex: 200 }}>
            {matches.map((u) => (
              <button type="button" key={u.id} className="dd-item" onMouseDown={(e) => e.preventDefault()} onClick={() => { setIds(single ? [u.id] : ids.includes(u.id) ? ids : [...ids, u.id]); setValue(''); setMsg(''); setSug(null); }}>{u.name}</button>
            ))}
          </div>, document.body)}
        <button type="button" className="md-add" onClick={add}>{single ? 'Set' : 'Add +'}</button>
      </div>
      {msg && <p className="md-error" style={{ margin: '4px 0 0' }}>{msg}</p>}
      <div className="md-chips">
        {ids.map((id) => (
          <button type="button" key={id} title={`${byId(id)?.name ?? 'Person'} (click to remove)`} className="link-btn" onClick={() => setIds(ids.filter((x) => x !== id))}>
            <InitialsAvatar name={byId(id)?.name ?? '?'} size={32} />
          </button>
        ))}
      </div>
    </>
  );
}

// Files picked here are uploaded after the item is created (POST /files with its id).
function Dropzone({ label, note }) {
  const [names, setNames] = useState([]);
  const [err, setErr] = useState('');
  return (
    <div className="md-drop-wrap">
      <span className="md-label">{label}</span>
      <label className="md-drop">
        <input type="file" name="files" multiple hidden onChange={(e) => { const fs = [...e.target.files]; const big = fs.find((f) => f.size > 20480 * 1024); if (big) { setErr(`${big.name} is over the 20 MB limit.`); e.target.value = ''; setNames([]); return; } setErr(''); setNames(fs.map((f) => f.name)); }} />
        <UploadCloud size={18} />
        <span>{names.length ? names.join(', ') : 'Drag and drop files or click to upload'}</span>
      </label>
      {err && <p role="alert" style={{ margin: '6px 0 0', fontSize: 12, color: '#C62828' }}>{err}</p>}
      {note && <p className="muted" style={{ margin: '6px 0 0', fontSize: 12 }}>{note}</p>}
    </div>
  );
}

// Submit flow shared by the create modals: collect the form values, hand a
// payload to the page's onCreate, and keep the modal open with the server's
// error message when the create call fails. onCreate returns a promise.
function useSubmit(onCreate, onClose, build) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // After a create that succeeded but had a follow-up problem (e.g. a file upload), the form must not
  // be resubmittable: another submit would create a duplicate.
  const [done, setDone] = useState(false);
  return {
    busy, error, done,
    onSubmit: async (e) => {
      e.preventDefault();
      if (busy) return;
      if (done) { onClose(); return; }
      setBusy(true);
      setError('');
      try {
        await onCreate?.(build(new FormData(e.currentTarget)));
        onClose();
      } catch (err) {
        if (err?.partial) { setDone(true); setError(err.message); return; }
        // Verified live: the backend returns 403 "This action is unauthorized."
        // when the account's system role (e.g. Team Member) may not create the
        // resource. Say that plainly instead of showing the raw server string.
        setError(err?.status === 403
          ? "The server refused this action: your account role doesn't allow it (creating projects or teams needs a Project Manager or Administrator role)."
          : err?.message || 'Could not save.');
      } finally {
        setBusy(false);
      }
    },
  };
}

export function NewProjectModal({ onClose, onCreate }) {
  const users = useUsers();
  const [guestIds, setGuestIds] = useState([]);
  const { busy, error, done, onSubmit } = useSubmit(onCreate, onClose, (fd) => ({
    name: fd.get('name'),
    priority: fd.get('priority'),
    startDate: fd.get('start'),
    endDate: fd.get('end'),
    memberIds: guestIds,
    files: fd.getAll('files').filter((f) => f && f.size > 0),
  }));
  return (
    <Modal title="New Project" onClose={onClose}>
      <form className="md-form" onSubmit={onSubmit}>
        <div className="md-grid2">
          <Field label="Project Name" icon={ClipboardList} placeholder="Project Name" name="name" required />
          <label className="md-field">
            <span className="md-float">Priority</span>
            <Select name="priority" defaultValue="High" options={['Critical', 'High', 'Medium', 'Low'].map((v) => ({ value: v, label: v }))} />
          </label>
        </div>
        <Guests users={users} ids={guestIds} setIds={setGuestIds} label="Add Members" />
        <div className="md-grid2">
          <PField label="Start Date" Comp={DateField} name="start" required />
          <PField label="End Date" Comp={DateField} name="end" required />
        </div>
        <Dropzone label="Add Project Files" />
        {error && <p className="md-error">{error}</p>}
        <button className="md-submit" type="submit" disabled={busy}>{done ? 'Close' : busy ? 'Saving…' : 'Add Project'}</button>
      </form>
    </Modal>
  );
}

export function CreateTaskModal({ onClose, onCreate }) {
  const users = useUsers();
  const [guestIds, setGuestIds] = useState([]);
  const { busy, error, done, onSubmit } = useSubmit(onCreate, onClose, (fd) => ({
    name: fd.get('name'),
    startDate: fd.get('start'),
    endDate: fd.get('end'),
    assigneeId: guestIds[0] ?? null,
    files: fd.getAll('files').filter((f) => f && f.size > 0),
  }));
  return (
    <Modal title="Create Task" onClose={onClose}>
      <form className="md-form" onSubmit={onSubmit}>
        <Field label="Task Name" icon={ClipboardList} placeholder="Task Name" name="name" required />
        <div className="md-grid2">
          <PField label="Start Date" Comp={DateField} name="start" required />
          <PField label="End Date" Comp={DateField} name="end" required />
        </div>
        <Guests users={users} ids={guestIds} setIds={setGuestIds} label="Assign To" single />
        <Dropzone label="Add Task Files" />
        {error && <p className="md-error">{error}</p>}
        <button className="md-submit" type="submit" disabled={busy}>{done ? 'Close' : busy ? 'Saving…' : 'Create Task'}</button>
      </form>
    </Modal>
  );
}

// Two-step create. Step 1 is the frame's exact layout (subject/date/time/
// duration/guests/note). The API contract additionally requires a project and
// a meeting link that the frame never collects, so live mode continues to a
// second step for just those two fields instead of inventing values or
// changing the frame's layout.
export function AddMeetingModal({ onClose, onCreate }) {
  const [step, setStep] = useState(1);
  const [first, setFirst] = useState(null);
  const [projOk, setProjOk] = useState(false);
  const [linkOk, setLinkOk] = useState(false);
  const users = useUsers();
  const [guestIds, setGuestIds] = useState([]);
  const { busy, error, done, onSubmit } = useSubmit(onCreate, onClose, (fd) => ({
    ...first,
    participantIds: guestIds,
    projectId: Number(fd.get('project')),
    link: fd.get('link'),
  }));

  // Step 1: collect the frame's fields, then continue to step 2.
  function onStep1(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      subject: fd.get('subject'),
      date: fd.get('date'),
      time: fd.get('time'),
      durationMin: Number(String(fd.get('duration')).replace(/\D/g, '')) || 30,
      note: fd.get('note') || '',
    };
    setFirst(payload);
    setStep(2);
  }

  return (
    <Modal title="New Meeting" onClose={onClose}>
      {step === 1 ? (
        <form className="md-form" onSubmit={onStep1}>
          <Field label="Subject" icon={ClipboardList} placeholder="Meeting subject" name="subject" required />
          <div className="md-grid2">
            <PField label="Date" Comp={DateField} name="date" required />
            <PField label="Time" Comp={TimeField} name="time" required />
          </div>
          <label className="md-field">
            <span className="md-float">Duration</span>
            <Clock size={15} className="md-field-icon" />
            <Select name="duration" defaultValue="30 min" options={['30 min', '60 min', '90 min'].map((v) => ({ value: v, label: v }))} />
          </label>
          <Guests users={users} ids={guestIds} setIds={setGuestIds} />
          <label className="md-field md-note">
            <span className="md-float">Note</span>
            <textarea rows={3} placeholder="Add a note" name="note" />
          </label>
          <button className="md-submit" type="submit">Continue</button>
        </form>
      ) : (
        <form className="md-form" onSubmit={onSubmit}>
          <p className="muted" style={{ margin: 0 }}>
            One more step: pick the project this meeting belongs to and paste its call link.
          </p>
          <ProjectPick onValid={setProjOk} />
          <Field label="Meeting Link" icon={LinkIcon} placeholder="https://meet.google.com/..." name="link" type="url" required
                 onChange={(e) => setLinkOk(/^https?:\/\/.+\..+/.test(e.target.value.trim()))} />
          {error && <p className="md-error">{error}</p>}
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="md-back" onClick={() => setStep(1)}>Back</button>
            <button className="md-submit" type="submit" disabled={busy || !projOk || !linkOk} style={{ flex: 1 }}>{done ? 'Close' : busy ? 'Saving…' : 'Add Meeting'}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}

// Live project options for step 2; loaded only when step 2 renders.
function ProjectPick({ onValid }) {
  const [options, setOptions] = useState([]);
  const [loadError, setLoadError] = useState('');
  useEffect(() => {
    let on = true;
    listAllProjects().then((res) => {
      if (!on) return;
      const list = arr(res?.data ?? res).map((p) => ({ id: p.id, name: p.name ?? p.title ?? `Project ${p.id}` }));
      setOptions(list);
      if (list.length === 0) onValid?.(false);
    }).catch(() => { if (on) { setLoadError('Could not load projects.'); onValid?.(false); } });
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <label className="md-field">
      <span className="md-float">Project</span>
      <Select name="project" required options={options.map((o) => ({ value: o.id, label: o.name }))} onChange={(v) => onValid?.(v !== '')} placeholder={loadError || (options.length ? 'Choose a project' : 'No projects yet - create one from the Projects page first')} />
    </label>
  );
}
