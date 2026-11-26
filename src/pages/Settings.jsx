// Profile / Settings - follows frame "Profile/Settings" (node 214-8536):
// identity header with photo, Personal Info card, Experience card, full-width Save.
// Fields prefill from /auth/me and Save calls PUT /auth/profile.
import { Select } from '../components/Pickers';
import { useEffect, useRef, useState } from 'react';
import { User, Mail, ChevronDown, HelpCircle, Pencil } from 'lucide-react';
import { InitialsAvatar } from '../components/Bits';
import { useApi, ApiGate } from '../api/useApi.jsx';
import { me, updateProfile } from '../api/auth';
import { request } from '../api/client';
import { listAllProjects } from '../api/resources';
import Dropdown from '../components/Dropdown';
import { mapUser, mapProject, arr } from '../api/map';
import './Settings.css';

// Country codes for the phone field's picker. Picking one swaps only the dial-code prefix of the
// number; the national digits the user (or the server) already has are kept as they are.
const COUNTRIES = [
  { iso: 'EG', name: 'Egypt', dial: '20' }, { iso: 'SA', name: 'Saudi Arabia', dial: '966' }, { iso: 'AE', name: 'United Arab Emirates', dial: '971' },
  { iso: 'KW', name: 'Kuwait', dial: '965' }, { iso: 'QA', name: 'Qatar', dial: '974' }, { iso: 'JO', name: 'Jordan', dial: '962' },
  { iso: 'US', name: 'United States', dial: '1' }, { iso: 'GB', name: 'United Kingdom', dial: '44' }, { iso: 'DE', name: 'Germany', dial: '49' }, { iso: 'FR', name: 'France', dial: '33' },
];
const countryLabel = (c) => `${c.name} (+${c.dial})`;
export function countryOf(phone) {
  const d = String(phone || '').replace(/[^\d+]/g, '');
  if (!d.startsWith('+')) return null;
  return [...COUNTRIES].sort((a, b) => b.dial.length - a.dial.length).find((c) => d.slice(1).startsWith(c.dial)) || null;
}
export function withCountry(phone, c) {
  const raw = String(phone || '').trim();
  const cur = countryOf(raw);
  if (cur) return `+${c.dial}${raw.replace(/^\+\s*/, '').slice(cur.dial.length).replace(/^\s*/, ' ')}`.replace(/\s+$/, '');
  return `+${c.dial} ${raw.replace(/^\+?\s*/, '')}`.trim();
}
const EGYPT_FLAG = (<svg className="settings-flag-svg" viewBox="0 0 20 14" width="20" height="14" aria-label="Egypt"><rect width="20" height="4.67" fill="#CE1126"/><rect y="4.67" width="20" height="4.67" fill="#fff"/><rect y="9.33" width="20" height="4.67" fill="#000"/><rect x="9" y="5.4" width="2" height="3.2" rx="0.6" fill="#C09300"/></svg>);
const AVAIL = ['available', 'busy', 'away', 'offline'];
const cap = (v) => (v ? v[0].toUpperCase() + v.slice(1) : '');

const EMPTY_FORM = { name: '', email: '', phone: '', availability: '', job: '', years: '', team: '' };

export default function Settings() {
  const [rv, setRv] = useState(0);
  const userState = useApi(me, null, [rv]);
  const projState = useApi(async () => (await listAllProjects()).map(mapProject), []);
  const [photoMsg, setPhotoMsg] = useState('');
  const liveUser = userState.data?.user ? mapUser(userState.data.user) : null;
  const [form, setForm] = useState(EMPTY_FORM);
  const [saveMsg, setSaveMsg] = useState('');
  const orig = useRef(EMPTY_FORM); // values as loaded from the server

  useEffect(() => {
    if (liveUser) {
      const snap = {
        name: liveUser.name ?? '',
        email: liveUser.email ?? '',
        phone: liveUser.phone ?? '',
        availability: liveUser.availableStatus || 'available',
        job: liveUser.role ?? '',
        years: liveUser.years != null ? `${liveUser.years} Years` : '',
        team: String(userState.data?.user?.current_project_id ?? ''),
      };
      orig.current = snap;
      setForm(snap);
    }
  }, [userState.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const cc = countryOf(form.phone);
  const pickCountry = (label) => { const c = COUNTRIES.find((x) => countryLabel(x) === label); if (c) setForm((f) => ({ ...f, phone: withCountry(f.phone, c) })); };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function save() {
    setSaveMsg('Saving…');
    try {
      // Send only what the user changed, so unchanged unique fields (email, phone) are never re-submitted.
      const ch = (k) => form[k] !== orig.current[k];
      const body = {
        ...(ch('name') ? { name: form.name } : {}),
        ...(ch('email') ? { email: form.email } : {}),
        ...(ch('phone') ? { phone: form.phone } : {}),
        ...(ch('job') ? { job_title: form.job } : {}),
        ...(ch('availability') ? { available_status: form.availability } : {}),
        ...(ch('years') && Number.isFinite(parseInt(form.years, 10)) ? { years_of_experience: parseInt(form.years, 10) } : {}),
        ...(ch('team') ? { current_project_id: form.team ? Number(form.team) : null } : {}),
      };
      if (Object.keys(body).length === 0) { setSaveMsg('Nothing changed.'); return; }
      await updateProfile(body);
      setSaveMsg('Saved.');
      setRv((n) => n + 1);
    } catch (err) {
      setSaveMsg(`Save failed: ${err.message}`);
    }
  }

  // Change photo: POST /auth/profile as multipart with the picked image.
  async function onPhoto(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!/^image\/(png|jpe?g|webp|gif)$/i.test(f.type)) { setPhotoMsg('Photo not changed: choose a PNG, JPG, WebP or GIF image.'); return; }
    if (f.size > 5 * 1024 * 1024) { setPhotoMsg('Photo not changed: the image is over 5 MB.'); return; }
    setPhotoMsg('Uploading photo…');
    try {
      const fd = new FormData();
      fd.append('avatar', f);
      await request('/auth/profile', { method: 'POST', formData: fd });
      setPhotoMsg('Photo updated.');
      setRv((n) => n + 1);
    } catch (err) {
      setPhotoMsg(`Photo not changed: ${err.message}`);
    }
  }

  if ((userState.loading || userState.error)) {
    return <div className="page"><ApiGate state={userState}>{() => null}</ApiGate></div>;
  }
  return (
    <div className="page settings-page">
      <div className="settings-id">
        <span className="settings-ava">
          {liveUser?.avatar
            ? <img className="avatar" style={{ width: 100, height: 100 }} src={liveUser.avatar} alt="" />
            : <InitialsAvatar name={liveUser?.name || form.name} size={100} />}
          <label className="settings-edit" role="button" tabIndex={0} aria-label="Change photo" style={{ cursor: 'pointer' }}><Pencil size={13} /><input type="file" accept="image/*" hidden onChange={onPhoto} /></label>
        </span>
        <h1 className="page-title" style={{ margin: 0 }}>{form.name}</h1>
        {photoMsg && <p className="muted" style={{ margin: 0 }}>{photoMsg}</p>}
      </div>
      <div className="settings-grid">
        <p className="settings-side"><strong>Personal Info</strong><br /><span className="muted">You can change your personal information settings here.</span></p>
        <div className="card settings-card">
          <div className="form-grid">
            <label>Full Name<span className="field field-ico"><User size={15} /><input value={form.name} onChange={set('name')} /></span></label>
            <label>Email Address<span className="field field-ico"><Mail size={15} /><input value={form.email} onChange={set('email')} /></span></label>
            <label>Phone Number<span className="field field-ico"><Dropdown buttonClass="settings-flag" label={cc ? (cc.iso === 'EG' ? EGYPT_FLAG : <span className="settings-iso">{cc.iso}</span>) : <span className="settings-iso">+?</span>} icon={<ChevronDown size={13} />} items={COUNTRIES.map(countryLabel)} onPick={pickCountry} ariaLabel="Country code" /><input value={form.phone} onChange={set('phone')} /><HelpCircle size={15} className="settings-help" /></span></label>
            <div className="settings-lab">Availability Status<Dropdown buttonClass="field settings-select" label={cap(form.availability) || 'Available'} icon={<ChevronDown size={14} />} items={AVAIL.map(cap)} onPick={(v) => setForm((f) => ({ ...f, availability: v.toLowerCase() }))} ariaLabel="Availability status" /></div>
          </div>
        </div>
        <p className="settings-side"><strong>Experience</strong><br /><span className="muted">You can change Experience settings here.</span></p>
        <div className="card settings-card">
          <div className="form-grid">
            <label>Job Title<input className="field" value={form.job} onChange={set('job')} /></label>
            <label>Years of Experience<input className="field" value={form.years} onChange={set('years')} /></label>
            <label style={{ gridColumn: '1 / -1' }}>Current Team / Project
              <div className="field"><Select value={form.team} onChange={(v) => set('team')({ target: { value: v } })} placeholder="None" options={[{ value: '', label: 'None' }, ...(projState.data || []).map((p) => ({ value: p.id, label: p.name }))]} /></div>
            </label>
          </div>
        </div>
      </div>
      <div className="save-divider" /><button className="btn-primary save-btn" onClick={save}>Save ✓</button>
      {saveMsg && <p className="muted" style={{ marginTop: 8 }}>{saveMsg}</p>}
    </div>
  );
}
