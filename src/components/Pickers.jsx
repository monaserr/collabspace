// App-styled replacements for native <select>, <input type=date> and <input type=time>.
// Each renders a button trigger + a portaled panel (same look as Dropdown) and keeps a real
// named input so <form> FormData and `required` validation keep working.
import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import './Dropdown.css';
import './Pickers.css';

function usePopover(width) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const btn = useRef(null);
  const panel = useRef(null);
  useEffect(() => {
    const close = (e) => { if (btn.current?.contains(e.target) || panel.current?.contains(e.target)) return; setOpen(false); };
    const onScroll = (e) => { if (!panel.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('pointerdown', close); window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', onScroll); document.removeEventListener('keydown', onKey, true); };
  }, []);
  function toggle(want = 300) {
    if (!open && btn.current) {
      const r = btn.current.getBoundingClientRect();
      const below = window.innerHeight - r.bottom - 14;
      const above = r.top - 14;
      const up = want > below && above > below;
      const w = Math.max(width || 0, r.width);
      setPos({
        maxHeight: Math.max(140, Math.min(want, up ? above : below, 420)),
        left: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)),
        width: w,
        top: up ? undefined : r.bottom + 6,
        bottom: up ? window.innerHeight - r.top + 6 : undefined,
      });
    }
    setOpen((v) => !v);
  }
  return { open, setOpen, pos, btn, panel, toggle };
}

function Panel({ p, className = '', children }) {
  if (!p.open || !p.pos) return null;
  const { pos } = p;
  return createPortal(
    <div ref={p.panel} className={`dd-panel pk-panel ${className}`} style={{ position: 'fixed', left: pos.left, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxHeight, width: pos.width, zIndex: 200 }}>{children}</div>,
    document.body);
}

// Hidden-but-validating input: carries `name`, value and `required` for the form.
function FormValue({ name, value, required, onValue }) {
  return <input className="pk-req" tabIndex={-1} aria-hidden="true" name={name} value={value} required={required} onChange={(e) => onValue?.(e.target.value)} />;
}

export function Select({ name, options, value: cv, defaultValue = '', onChange, placeholder = 'Select', required, disabled, className = 'pk-trigger', ariaLabel, stop }) {
  const [iv, setIv] = useState(defaultValue);
  const value = cv !== undefined ? cv : iv;
  const p = usePopover(0);
  const cur = options.find((o) => String(o.value) === String(value));
  function pick(v) { if (cv === undefined) setIv(v); onChange?.(v); p.setOpen(false); }
  useLayoutEffect(() => { if (p.open) p.panel.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }, [p.open]);
  return (
    <span className="pk-wrap" onClick={stop ? (e) => e.stopPropagation() : undefined}>
      <button type="button" ref={p.btn} className={className} disabled={disabled} aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={p.open} onClick={() => p.toggle(options.length * 36 + 16)}>
        <span className={cur ? 'pk-val' : 'pk-val ph'}>{cur ? cur.label : placeholder}</span>
        <ChevronDown size={15} className="pk-chev" />
      </button>
      {name && <FormValue name={name} value={value} required={required} onValue={(v) => { if (cv === undefined) setIv(v); onChange?.(v); }} />}
      <Panel p={p}>
        {options.length === 0 && <div className="dd-item pk-empty">No options</div>}
        {options.map((o) => (
          <button type="button" key={o.value} role="option" aria-selected={String(o.value) === String(value)} className={`dd-item${String(o.value) === String(value) ? ' on' : ''}`} onClick={(e) => { if (stop) e.stopPropagation(); pick(o.value); }}>{o.label}</button>
        ))}
      </Panel>
    </span>
  );
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
function parseIso(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null; }

export function DateField({ name, value: cv, defaultValue = '', onChange, required, placeholder = 'Select date', className = 'pk-trigger' }) {
  const [iv, setIv] = useState(defaultValue);
  const value = cv !== undefined ? cv : iv;
  const sel = parseIso(value);
  const today = new Date();
  const [view, setView] = useState({ y: (sel || { y: today.getFullYear() }).y, m: (sel || { m: today.getMonth() }).m });
  const p = usePopover(290);
  function open() { const s = parseIso(value); if (s && !p.open) setView({ y: s.y, m: s.m }); p.toggle(340); }
  const first = new Date(view.y, view.m, 1).getDay();
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  function shift(n) { const d = new Date(view.y, view.m + n, 1); setView({ y: d.getFullYear(), m: d.getMonth() }); }
  function pick(v) { if (cv === undefined) setIv(v); onChange?.(v); p.setOpen(false); }
  const todayIso = iso(today.getFullYear(), today.getMonth(), today.getDate());
  const label = sel ? `${MONTHS[sel.m].slice(0, 3)} ${sel.d}, ${sel.y}` : '';
  return (
    <span className="pk-wrap">
      <button type="button" ref={p.btn} className={className} aria-haspopup="dialog" aria-expanded={p.open} onClick={open}>
        <span className={label ? 'pk-val' : 'pk-val ph'}>{label || placeholder}</span>
        <ChevronDown size={15} className="pk-chev" />
      </button>
      <FormValue name={name} value={value} required={required} onValue={(v) => { if (cv === undefined) setIv(v); onChange?.(v); }} />
      <Panel p={p} className="pk-cal">
        <div className="pk-cal-head">
          <button type="button" className="pk-nav" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={16} /></button>
          <span>{MONTHS[view.m]} {view.y}</span>
          <button type="button" className="pk-nav" aria-label="Next month" onClick={() => shift(1)}><ChevronRight size={16} /></button>
        </div>
        <div className="pk-cal-grid">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="pk-dow">{d}</span>)}
          {cells.map((d, i) => d === null ? <span key={i} /> : (
            <button type="button" key={i} className={`pk-day${iso(view.y, view.m, d) === value ? ' on' : ''}${iso(view.y, view.m, d) === todayIso ? ' today' : ''}`} onClick={() => pick(iso(view.y, view.m, d))}>{d}</button>
          ))}
        </div>
        <button type="button" className="pk-today" onClick={() => pick(todayIso)}>Today</button>
      </Panel>
    </span>
  );
}

const TIMES = Array.from({ length: 96 }, (_, i) => { const h = Math.floor(i / 4), m = (i % 4) * 15; const v = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; const hh = h % 12 || 12; return { value: v, label: `${hh}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}` }; });

export function TimeField({ name, required, placeholder = 'Select time', ...rest }) {
  return <Select name={name} required={required} options={TIMES} placeholder={placeholder} {...rest} />;
}
