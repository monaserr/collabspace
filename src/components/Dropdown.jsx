// Generic dropdown used for the filter buttons and row/card menus.
// Menu contents come from the overlay frames (Project overlay, My task overlays,
// Duration overlay, Language overlay, Teams filter).
// The panel is portaled to <body> and positioned from the button rect, so it
// escapes scrolling/clipping containers (tables, cards) and flips upward near
// the viewport bottom.
import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { notify } from './Toast';
import './Dropdown.css';

export default function Dropdown({ label, items, onPick, align = 'left', buttonClass = 'filter-btn', icon, force = false, note, ariaLabel }) {
  const [open, setOpen] = useState(force);
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const panelRef = useRef(null);

  // Close on a press outside BOTH the button and the (portaled) panel. The panel lives in <body>,
  // so without the panelRef check a press on an item closed the menu before its click fired.
  useEffect(() => {
    function close(e) {
      if (btnRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return;
      setOpen(false);
    }
    function onScroll(e) { if (!panelRef.current?.contains(e.target)) setOpen(false); }
    document.addEventListener('pointerdown', close);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => { document.removeEventListener('pointerdown', close); window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', onScroll); };
  }, []);

  function computePos() {
    const r = btnRef.current.getBoundingClientRect();
    const panelH = items.length * 36 + 16;
    const below = window.innerHeight - r.bottom - 14;
    const above = r.top - 14;
    const up = panelH > below && above > below;
    // Long lists (a real account can have dozens of projects) scroll inside the panel.
    const maxHeight = Math.max(120, Math.min(panelH, up ? above : below, 420));
    setPos({
      maxHeight,
      left: align === 'right' ? Math.max(8, r.right - 190) : Math.min(r.left, window.innerWidth - 200),
      top: up ? undefined : r.bottom + 6,
      bottom: up ? window.innerHeight - r.top + 6 : undefined,
    });
  }

  useEffect(() => { if (force && btnRef.current) computePos(); }, []);

  function toggle() {
    if (note) { notify(note); return; }
    if (!open && btnRef.current) computePos();
    setOpen((v) => !v);
  }

  return (
    <div className="dd">
      <button type="button" ref={btnRef} className={buttonClass} aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} onClick={toggle}>{label}{icon}</button>
      {open && pos && createPortal(
        <div ref={panelRef} className="dd-panel" style={{ position: 'fixed', left: pos.left, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxHeight }}>
          {items.map((i) => (
            <button type="button" key={i} className="dd-item" onClick={() => { onPick?.(i); setOpen(false); }}>{i}</button>
          ))}
        </div>, document.body)}
    </div>
  );
}
