import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Search, Bell, X } from 'lucide-react';
import { useApi } from '../api/useApi.jsx';
import { listNotifications, searchAll } from '../api/resources';
import { me } from '../api/auth';
import { InitialsAvatar } from './Bits';
import { arr, mapNotification, mapMe } from '../api/map';
import './TopNav.css';

const LINKS = ['Dashboard', 'Projects', 'Tasks', 'Chats', 'Meetings', 'Reports'];

// Where a search hit opens. Unknown kinds do nothing rather than guess a route.
function hitTarget(h) {
  const k = String(h.kind).toLowerCase();
  if (h.id == null) return null;
  if (k.startsWith('project')) return `/projects/${h.id}`;
  if (k.startsWith('task')) return h.projectId ? `/projects/${h.projectId}/tasks` : '/tasks';
  if (k.startsWith('file')) return h.projectId ? `/projects/${h.projectId}/files` : '/projects';
  if (k.startsWith('meeting')) return `/meetings/${h.id}`;
  return null;
}

export default function TopNav() {
  const loc = useLocation();
  const navigate = useNavigate();
  const minimal = false; // search, bell and user menu stay available on every page (Profile and Settings too)
  const [panel, setPanel] = useState(null); // 'bell' | 'search' | 'user' | null
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState(null); // null = no live search run yet
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState('');
  const [pos, setPos] = useState(null);
  const ref = useRef(null);
  const headRef = useRef(null);
  const pillsRef = useRef(null);
  const [moreRight, setMoreRight] = useState(false);
  useEffect(() => {
    const el = pillsRef.current; if (!el) return undefined;
    const upd = () => setMoreRight(el.scrollWidth - el.scrollLeft - el.clientWidth > 4);
    const a = el.querySelector('.pill.active');
    if (a && el.scrollWidth > el.clientWidth) { const want = a.offsetLeft - (el.clientWidth - a.offsetWidth) / 2; el.scrollLeft = Math.max(0, want); }
    upd();
    el.addEventListener('scroll', upd, { passive: true }); window.addEventListener('resize', upd);
    return () => { el.removeEventListener('scroll', upd); window.removeEventListener('resize', upd); };
  }, [loc.pathname]);
  useEffect(() => {
    const el = headRef.current; if (!el) return undefined;
    const apply = () => document.documentElement.style.setProperty('--nav-h', `${el.getBoundingClientRect().height}px`);
    apply();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null;
    ro?.observe(el); window.addEventListener('resize', apply);
    return () => { ro?.disconnect(); window.removeEventListener('resize', apply); };
  }, []);
  // Real notifications and the signed-in user, re-fetched on each navigation
  // so the nav always reflects the current session. Fetchers unwrap the API
  // envelope ({success, data}) before mapping.
  const notifState = useApi(async () => { const res = await listNotifications(); return arr(res?.data ?? res).map(mapNotification); }, [], [loc.key]);
  const userState = useApi(async () => { const res = await me(); return mapMe(res?.data ?? res); }, null, [loc.key]);
  const user = userState.data?.user ?? { name: '', role: '' };
  const notifs = notifState.data || [];

  // Fixed positioning clamped to the viewport, so panels never overflow
  // even when the nav row scrolls on narrow screens.
  function openPanel(kind, e) {
    if (panel === kind) { setPanel(null); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const w = kind === 'bell' ? 300 : kind === 'user' ? 190 : 280;
    setPos({ left: Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)), top: r.bottom + 10 });
    setPanel(kind);
  }

  // The design frames show no logout control; the user chip opens one so a
  // session is never a trap.
  function exitSession() {
    localStorage.removeItem('collabspace.token');
    sessionStorage.removeItem('collabspace.ai.thread');
    location.hash = '/signin';
    location.reload();
  }

  useEffect(() => {
    function close(e) { if (e.target.closest?.('.nav-panel')) return; if (ref.current && !ref.current.contains(e.target)) setPanel(null); }
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  // Live search: debounce the query and call GET /search. The contract types
  // data.results loosely (string), so parse defensively and render whatever
  // groups come back ({projects:[...], tasks:[...], ...} or a flat array).
  useEffect(() => {
    if (query.trim().length < 2) { setHits(null); setSearchErr(''); return undefined; }
    let on = true;
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await searchAll(query.trim());
        const data = res?.data ?? res;
        let results = data?.results;
        if (typeof results === 'string') { try { results = JSON.parse(results); } catch { results = []; } }
        if (!on) return;
        setSearchErr('');
        setHits(results ?? []);
      } catch (e) {
        if (on) { setHits([]); setSearchErr(e?.message || 'Search failed.'); }
      } finally {
        if (on) setSearching(false);
      }
    }, 350);
    return () => { on = false; clearTimeout(t); };
  }, [query]);

  // Flatten search groups into {kind, id, label} rows.
  const hitRows = [];
  if (hits) {
    if (Array.isArray(hits)) {
      hits.forEach((h) => hitRows.push({ kind: h.type ?? h.kind ?? 'result', id: h.id, projectId: h.project_id, label: h.title ?? h.name ?? String(h.id ?? '') }));
    } else {
      Object.entries(hits).forEach(([kind, list]) => {
        (Array.isArray(list) ? list : []).forEach((h) => hitRows.push({ kind, id: h.id, projectId: h.project_id, label: h.title ?? h.name ?? h.subject ?? String(h.id ?? '') }));
      });
    }
  }

  return (
    <header className="topnav" ref={headRef}>
      <div className="topnav-inner" ref={ref}>
        <span className="logo">Collabspace</span>
        <nav className={`nav-pills${moreRight ? ' more-right' : ''}`} ref={pillsRef}>
          {LINKS.map((l) => (
            <NavLink key={l} to={`/${l.toLowerCase()}`} className={({ isActive }) => `pill${isActive ? ' active' : ''}`}>
              {l}
            </NavLink>
          ))}
        </nav>
        {<div className="topnav-right">
          <div className="nav-anchor">
            <label className="nav-search">
              <Search size={16} />
              <input placeholder="Search" value={query} onChange={(e) => { setQuery(e.target.value); if (panel !== 'search') openPanel('search', e); }} onFocus={(e) => { if (panel !== 'search') openPanel('search', e); }} />
            </label>
            {panel === 'search' && pos && createPortal(
              <div className="nav-panel" style={{ position: 'fixed', left: pos.left, top: pos.top }}>
                {query.trim().length >= 2 ? (
                  <>
                    <p className="nav-panel-sub">{searching ? 'Searching…' : 'Results'}</p>
                    {!searching && searchErr && <p className="nav-panel-sub">Search failed: {searchErr}</p>}
                    {!searching && !searchErr && hitRows.length === 0 && <p className="nav-panel-sub">No results.</p>}
                    {!searching && hitRows.map((h) => (
                      <div className="nav-recent" role="link" tabIndex={0} style={{ cursor: 'pointer' }} key={`${h.kind}-${h.id}`}
                        onClick={() => { const to = hitTarget(h); if (to) { navigate(to); setPanel(null); } }}>
                        <span>{h.label}</span>
                        <span className="muted" style={{ fontSize: 11 }}>{h.kind}</span>
                      </div>
                    ))}
                  </>
                ) : (
                  <p className="nav-panel-sub">Type at least 2 characters to search projects, tasks and files.</p>
                )}
              </div>
            , document.body)}
          </div>
          <div className="nav-anchor">
            <button className="icon-btn" aria-label="Notifications" onClick={(e) => openPanel('bell', e)}><Bell size={18} /></button>
            {panel === 'bell' && pos && createPortal(
              <div className="nav-panel nav-notif" style={{ position: 'fixed', left: pos.left, top: pos.top }}>
                <p className="nav-panel-title">Notifications</p>
                {notifState.loading && <p className="nav-panel-sub">Loading…</p>}
                {notifState.error && <p className="nav-panel-sub">Could not load notifications.</p>}
                {!notifState.loading && !notifState.error && notifs.length === 0 && <p className="nav-panel-sub">No notifications yet.</p>}
                {notifs.map((n) => (
                  <div className={`nav-notif-row${n.fresh ? ' fresh' : ''}`} key={n.title}>
                    <div className="nav-notif-head"><strong>{n.title}</strong><span>{n.time}</span></div>
                    <p>{n.body}</p>
                  </div>
                ))}
              </div>
            , document.body)}
          </div>
          <div className="nav-user" role="button" tabIndex={0} title="Account menu"
               onClick={(e) => openPanel('user', e)}
               onKeyDown={(e) => { if (e.key === 'Enter') openPanel('user', e); }}>
            <div className="nav-user-text">
              <strong>{user.name}</strong>
              <span className="muted">{user.role}</span>
            </div>
            {user.avatar
              ? <img className="avatar" src={user.avatar} alt={user.name} />
              : <InitialsAvatar name={user.name} size={32} />}
            {panel === 'user' && pos && createPortal(
              <div className="nav-panel" style={{ position: 'fixed', left: pos.left, top: pos.top }}>
                <button className="nav-user-menuitem" onClick={() => { setPanel(null); navigate('/profile'); }}>View profile</button>
                <button className="nav-user-menuitem" onClick={() => { setPanel(null); navigate('/settings'); }}>Settings</button>
                <button className="nav-user-menuitem" onClick={exitSession}>
                  Sign out
                </button>
              </div>
            , document.body)}
          </div>
        </div>}
      </div>
    </header>
  );
}
