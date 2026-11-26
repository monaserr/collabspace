// Ask AI page - rebuilt from the UI Design "Ask Ai" and "Ask Ai/ chat" frames.
// Empty state: page title, sparkle icon, "Hi There 👋", input with mic + Submit.
// Chat state: no page title; CB assistant bubbles with timestamps + action row,
// user bubbles with avatar, input "Message to ChatBot...".
// Questions go to the real POST /ai/ask; failures show as an error bubble.
import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { AiStars } from '../components/AiMark';
import { Sparkles, Mic, SendHorizonal, Send, Volume2, Copy, RotateCcw, Link2, User, Plus, X } from 'lucide-react';
import { askAi, listAllProjects } from '../api/resources';
import waveUrl from '../assets/wave.svg';
import './AskAi.css';

const storeKey = () => 'collabspace.ai.thread';
function loadThread() { try { return JSON.parse(sessionStorage.getItem(storeKey())) || []; } catch { return []; } }

export default function AskAi() {
  const [messages, setMessages] = useState(loadThread);
  const [input, setInput] = useState('');
  // The "+" menu: POST /ai/ask accepts an optional project_id, so the user can scope a question to one project.
  const [scope, setScope] = useState(null); // { id, name } | null
  const [menu, setMenu] = useState(false);
  const inputRef = useRef(null);
  const [projs, setProjs] = useState({ loading: false, error: '', list: null });
  async function openMenu() {
    setMenu((v) => !v);
    if (projs.list || projs.loading) return;
    setProjs({ loading: true, error: '', list: null });
    try { setProjs({ loading: false, error: '', list: (await listAllProjects()).map((p) => ({ id: p.id, name: p.name })) }); }
    catch (err) { setProjs({ loading: false, error: err.message || 'Could not load projects.', list: null }); }
  }
  // Voice input uses the browser's own speech recognition (no server involved).
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);
  function toggleMic() {
    if (listening) { recRef.current?.stop(); return; }
    const rec = new SR();
    rec.lang = 'en-US'; rec.interimResults = false;
    rec.onresult = (e) => setInput((p) => `${p} ${e.results[0][0].transcript}`.trim());
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec; setListening(true); rec.start();
  }
  const loc = useLocation();
  const asked = useRef(false);
  const scrollRef = useRef(null);


  // Keep the conversation across navigation and reload (this browser tab).
  useEffect(() => {
    sessionStorage.setItem(storeKey(), JSON.stringify(messages.filter((m) => !m.pending && !m.typing)));
  }, [messages]);

  // Keep the newest message in view (also after reload / coming back to the page).
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function ask(text) {
    const now = new Date().toTimeString().slice(0, 5);
    const isUrl = /^https?:\/\/\S+$/i.test(text);
    let host = '';
    if (isUrl) { try { host = new URL(text).hostname; } catch { /* not a URL after all */ } }
    const userMsg = host ? { from: 'user', kind: 'link', url: text, title: host, time: now, text } : { from: 'user', text, time: now };
    setMessages((m) => [...m, userMsg, { from: 'ai', text: '…', time: now, pending: true }]);
    try {
      const res = await askAi(text, scope?.id);
      const answer = res?.data?.answer ?? res?.answer ?? '(empty answer)';
      setMessages((m) => m.map((x) => (x.pending ? { from: 'ai', text: answer, time: now, actions: true } : x)));
    } catch (err) {
      setMessages((m) => m.map((x) => (x.pending ? { from: 'ai', text: `Could not get an answer: ${err.message}`, time: now } : x)));
    }
  }

  function speak(text) {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }
  function retry(i) {
    const q = [...messages.slice(0, i)].reverse().find((x) => x.from === 'user')?.text;
    if (q) ask(q);
  }

  function send(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setInput('');
    ask(text);
  }

  // A question typed on the dashboard card arrives here and is sent once.
  useEffect(() => {
    const q = loc.state?.ask;
    if (q && !asked.current) {
      asked.current = true;
      window.history.replaceState({}, '');
      ask(q);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const chatting = messages.length > 0;
  const plusMenu = (
            <span className="ai-plus-wrap">
              <button type="button" className="link-btn ai-plus" aria-label="Choose a project to ask about" aria-expanded={menu} onClick={openMenu}><Plus size={18} /></button>
              {menu && (
                <div className="ai-plus-menu" role="menu">
                  <p className="muted">Ask about a project</p>
                  {projs.loading && <p className="muted">Loading…</p>}
                  {projs.error && <p className="muted">{projs.error}</p>}
                  {projs.list && projs.list.length === 0 && <p className="muted">No projects yet.</p>}
                  {scope && <button type="button" role="menuitem" onClick={() => { setScope(null); setMenu(false); }}>All projects</button>}
                  {(projs.list ?? []).map((p) => <button type="button" role="menuitem" key={p.id} onClick={() => { setScope({ id: p.id, name: p.name }); setMenu(false); }}>{p.name}</button>)}
                  <p className="muted ai-plus-note">File attachments aren't supported by the assistant API.</p>
                </div>
              )}
            </span>
  );

  return (
    <div className={chatting ? 'ai ai-chatting' : 'ai'}>
      {/* Source frames: the empty state shows the page title, the chat state
          drops it. */}
      {!chatting && (
        <div className="ai-title-row">
          <h1 className="page-title" style={{ margin: 0 }}>Collabspace AI</h1>
        </div>
      )}
      <div className="ai-scroll" ref={scrollRef}>
        {!chatting ? (
          <div className="ai-empty">
            <button type="button" className="ai-spark" aria-label="Start chatting: focus the message box" onClick={() => inputRef.current?.focus()}><AiStars size={34} /></button>
            <h2>Hi There <img className="ai-wave" src={waveUrl} alt="wave" /></h2>
            <p>Start chatting with Collabspace</p>
          </div>
        ) : (
          <div className="ai-thread">
            {messages[0]?.from !== 'ai' && (
              <div className="ai-msg asst">
                <span className="ai-badge">CB</span>
                <div className="ai-col"><div className="ai-bubble"><p>Hello! I'm your personal AI Assistant, How can i help you?</p></div></div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`ai-msg ${m.from === 'ai' ? 'asst' : 'user'}${i === 0 ? ' ai-first' : ''}`}>
                {m.from === 'ai' && <span className="ai-badge">CB</span>}
                {m.from === 'ai' && (
                  <div className="ai-col">
                    {m.typing ? (
                      <span className="ai-typing"><i /><i /><i /></span>
                    ) : (
                      <div className="ai-bubble">
                        <p>{m.text}</p>
                        <span className="ai-time">{m.time} ✓✓</span>
                      </div>
                    )}
                    {m.actions && !m.typing && (
                      <div className="ai-actions">
                        <button type="button" className="link-btn" aria-label="Read aloud" title="Read aloud" onClick={() => speak(m.text)}><Volume2 size={14} /></button>
                        <button type="button" className="link-btn" aria-label="Copy answer" title="Copy" onClick={() => navigator.clipboard?.writeText(m.text)}><Copy size={14} /></button>
                        <button type="button" className="link-btn" aria-label="Ask again" title="Ask again" onClick={() => retry(i)}><RotateCcw size={14} /></button>
                      </div>
                    )}
                  </div>
                )}
                {m.from === 'user' && (
                  <>
                    {m.typing ? (
                      <span className="ai-typing"><i /><i /><i /></span>
                    ) : m.kind === 'link' ? (
                      <div className="ai-linkcard">
                        <div className="ai-linkcard-inset">
                          <div className="ai-linkcard-top">
                            <strong>{m.title}</strong>
                            <Link2 size={17} />
                          </div>
                          <p>{m.desc}</p>
                        </div>
                        <div className="ai-linkcard-url">
                          <span>{m.url}</span>
                          <span className="ai-time">{m.time} ✓✓</span>
                        </div>
                      </div>
                    ) : (
                      <div className="ai-bubble">
                        <p>{m.text}</p>
                        <span className="ai-time">{m.time} ✓✓</span>
                      </div>
                    )}
                    {/* Neutral icon: a stock photo would falsely claim to be the signed-in account. */}
                    <span className="avatar avatar-initials ai-user-ava" style={{ width: 32, height: 32 }}><User size={16} /></span>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <form className="ai-inputbar" onSubmit={send}>
        {scope && <div className="ai-scope"><span>Asking about: <strong>{scope.name}</strong></span><button type="button" className="link-btn" aria-label="Clear project" onClick={() => setScope(null)}><X size={13} /></button></div>}
        <div className="ai-bar-top">
          {chatting && plusMenu}
          <input ref={inputRef} placeholder={chatting ? 'Message to ChatBot...' : 'ask me anything about...'} value={input} onChange={(e) => setInput(e.target.value)} />
        </div>
        <div className="ai-bar-row">
          {!chatting && plusMenu}
          {SR ? <button type="button" className={`link-btn ai-mic${listening ? ' on' : ''}`} aria-label="Voice input" aria-pressed={listening} title={listening ? 'Stop listening' : 'Speak your question'} onClick={toggleMic}><Mic size={17} /></button>
            : <button type="button" className="link-btn ai-mic" aria-label="Voice input (not supported by this browser)" title="This browser has no speech recognition" disabled><Mic size={17} /></button>}
          <button type="submit" className="ai-send">Submit <Send size={15} /></button>
        </div>
      </form>
    </div>
  );
}
