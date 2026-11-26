// Small global notice for controls whose feature this build does not provide.
// Every such control says so out loud instead of doing nothing.
import { useEffect, useState } from 'react';
import './Toast.css';

const EVT = 'collabspace:notice';
export function notify(message) {
  window.dispatchEvent(new CustomEvent(EVT, { detail: message }));
}

export function ToastHost() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let timer;
    const on = (e) => { setMsg(e.detail); clearTimeout(timer); timer = setTimeout(() => setMsg(''), 4200); };
    window.addEventListener(EVT, on);
    return () => { window.removeEventListener(EVT, on); clearTimeout(timer); };
  }, []);
  if (!msg) return null;
  return <div className="toast" role="status">{msg}</div>;
}
